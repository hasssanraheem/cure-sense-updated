/**
 * CureSense Transcription Microservice
 *
 * WebSocket server that accepts raw audio (base64) and returns:
 *   - urduText  : Whisper speech-to-text in Urdu (step 1)
 *   - englishText: Urdu → English translation      (step 2 / fallback)
 *
 * TWO-STEP PIPELINE
 * ─────────────────
 * Step 1 — recognize() with language:'ur'
 *   Whisper transcribes the audio into Urdu text.
 *   We also capture word-level timestamps from the returned timeline.
 *
 * Step 2a — translateText() on the Urdu string
 *   Attempts a text-to-text translation (echogarden's translate engine).
 *   This is preferred because it can produce cleaner output than
 *   asking Whisper to do recognition + translation in one shot.
 *
 * Step 2b — FALLBACK: recognize() with task:'translate'
 *   If 2a fails for any reason (model not available, API mismatch, etc.)
 *   we send the original audio back through Whisper in "translate" mode,
 *   which directly produces English without going through Urdu text.
 *   We still surface the Urdu text captured in step 1.
 *
 * CONCURRENCY
 * ───────────
 * Whisper is GPU/CPU-bound and not thread-safe within a single process.
 * All requests are processed one at a time through a simple async queue.
 * Callers are not dropped — they wait in-queue up to REQUEST_TIMEOUT_MS.
 */

import { WebSocketServer } from 'ws';
import * as echogarden from 'echogarden';

// ─── Configuration ────────────────────────────────────────────────────────────

const PORT = parseInt(process.env.TRANSCRIBER_PORT || '45054', 10);
// onnxruntime-node (CPU) only supports float32 ONNX models.
// large-v3-turbo is fp16 (GPU-only). large-v1/v2/v3 are size-blocked by echogarden.
// medium echogarden ONNX is ~1.5 GB — too large to download within any reasonable
// per-request timeout on CPU. small (~500 MB) downloads in ~2 min and runs on CPU.
// Upgrade to medium/large via whisper.cpp when a GPU or pre-baked volume is available.
const REQUEST_TIMEOUT_MS = 600_000; // 10 minutes — covers cold-start model download
const WHISPER_MODEL = 'small';

// ─── Logger ───────────────────────────────────────────────────────────────────

function log(level, message) {
  const ts = new Date().toISOString();
  console.log(`[${ts}] [${level}] ${message}`);
}

// ─── Timeout helper ───────────────────────────────────────────────────────────

function withTimeout(promise, ms, label) {
  const timeout = new Promise((_, reject) =>
    setTimeout(
      () => reject(new Error(`Timeout: "${label}" exceeded ${ms}ms`)),
      ms
    )
  );
  return Promise.race([promise, timeout]);
}

// ─── Simple async queue (one-at-a-time) ───────────────────────────────────────

const queue = [];
let processing = false;

/**
 * Push a task function onto the queue.
 * Returns a Promise that resolves/rejects when the task completes.
 */
function enqueue(task) {
  return new Promise((resolve, reject) => {
    queue.push({ task, resolve, reject });
    drainQueue();
  });
}

async function drainQueue() {
  // If already running a task, the finally-block will call us again.
  if (processing || queue.length === 0) return;

  processing = true;
  const { task, resolve, reject } = queue.shift();

  log('INFO', `Queue: starting task. ${queue.length} remaining in queue.`);
  try {
    resolve(await task());
  } catch (err) {
    reject(err);
  } finally {
    processing = false;
    drainQueue(); // pick up the next item
  }
}

// ─── Model warm-up ────────────────────────────────────────────────────────────

/**
 * Echogarden loads the Whisper model lazily on the first recognize() call
 * and then keeps it in memory for subsequent calls.
 *
 * We set a flag here and log the intent; the actual model load happens
 * automatically on the first real request. There is no lightweight
 * "ping" API to force a pre-load without real audio data.
 */
let modelWarmed = false;

function markModelWarm() {
  if (!modelWarmed) {
    modelWarmed = true;
    log('INFO', `Model warm: Whisper "${WHISPER_MODEL}" will be loaded on first request and kept in memory.`);
  }
}

// ─── Core transcription logic ─────────────────────────────────────────────────

/**
 * Run the two-step Urdu→English pipeline on a raw audio Buffer.
 *
 * @param {Buffer} audioBuffer  Raw PCM / WAV / MP3 bytes.
 * @param {string} format       Audio format hint (e.g. 'wav', 'mp3').
 * @returns {Promise<{urduText, englishText, wordTimestamps, processingTime, methodUsed}>}
 */
async function transcribe(audioBuffer, format) {
  const t0 = Date.now();
  log('INFO', `Transcription start. Bytes: ${audioBuffer.length}, format: ${format}`);

  // ── STEP 1: Speech → Urdu text ─────────────────────────────────────────────
  log('INFO', 'Step 1: recognize() — Whisper (language: ur)');

  // language at the top level tells echogarden to skip auto-detection (which
  // downloads whisper-tiny separately). It is also passed under whisper so the
  // engine itself uses the correct vocabulary.
  const urduResult = await echogarden.recognize(audioBuffer, {
    engine: 'whisper',
    language: 'ur',
    whisper: {
      model: WHISPER_MODEL,
      language: 'ur',
    },
  });

  // Mark model as warmed after first successful call
  markModelWarm();

  const urduText = urduResult.transcript ?? '';
  log('INFO', `Step 1 done. Urdu (${urduText.length} chars): "${urduText.slice(0, 100)}"`);

  // Extract word-level timestamps from the recognition timeline.
  // Echogarden returns a nested timeline: [ segment → [ word ] ]
  const wordTimestamps = (urduResult.timeline ?? []).flatMap((segment) =>
    (segment.timeline ?? []).map((word) => ({
      word: word.text,
      start: word.startTime,
      end: word.endTime,
    }))
  );

  // ── STEP 2a: Urdu text → English text (text-to-text translation) ───────────
  let englishText = '';
  let methodUsed = '';

  try {
    log('INFO', 'Step 2a: translateText() — Urdu text → English');

    const translateResult = await echogarden.translateText(urduText, {
      targetLanguage: 'en',
    });

    // echogarden translateText result structure (v1.x):
    //   { lines: [{ translatedText: '...' }], translatedText: '...', transcript: '<original>' }
    // We walk every known field until we find non-Urdu text.
    if (typeof translateResult === 'string') {
      englishText = translateResult;
    } else {
      const candidates = [
        translateResult.translatedText,
        translateResult.lines?.[0]?.translatedText,
        translateResult.text,
      ];
      englishText = candidates.find(
        (c) => typeof c === 'string' && c.trim().length > 0 && c !== urduText
      ) ?? '';
    }
    log('DEBUG', `translateResult keys: ${Object.keys(translateResult ?? {}).join(', ')}`);
    log('DEBUG', `translatedText field: ${translateResult?.translatedText?.slice?.(0,80)}`);

    methodUsed = 'two-step: whisper-ur + translateText';
    log('INFO', `Step 2a success. English (${englishText.length} chars): "${englishText.slice(0, 100)}"`);

  } catch (step2aErr) {
    // ── STEP 2b: FALLBACK — audio → English directly via Whisper translate task
    //
    // Whisper has a built-in "translate" task that reads audio in any language
    // and outputs English transcription in one shot. We still surface the Urdu
    // text from step 1.
    log('WARN', `Step 2a failed (${step2aErr.message}). Falling back to Whisper translate task on audio.`);

    try {
      log('INFO', 'Step 2b: recognize() — Whisper (task: translate, language: ur)');

      const fallbackResult = await echogarden.recognize(audioBuffer, {
        engine: 'whisper',
        language: 'ur',
        whisper: {
          model: WHISPER_MODEL,
          task: 'translate',
          language: 'ur',
        },
      });

      englishText = fallbackResult.transcript ?? '';
      methodUsed = 'fallback: whisper translate-task on audio';
      log('INFO', `Step 2b success. English (${englishText.length} chars): "${englishText.slice(0, 100)}"`);

    } catch (step2bErr) {
      // Both translation strategies failed — surface the error upstream.
      log('ERROR', `Step 2b also failed: ${step2bErr.message}`);
      throw new Error(`Translation failed — step2a: ${step2aErr.message} | step2b: ${step2bErr.message}`);
    }
  }

  const processingTime = Date.now() - t0;
  log('INFO', `Transcription complete in ${processingTime}ms. Method: ${methodUsed}`);

  return { urduText, englishText, wordTimestamps, processingTime, methodUsed };
}

// ─── WebSocket server ─────────────────────────────────────────────────────────

const wss = new WebSocketServer({ port: PORT });

wss.on('listening', () => {
  log('INFO', `WebSocket server listening on ws://0.0.0.0:${PORT}`);
  log('INFO', `Request timeout: ${REQUEST_TIMEOUT_MS / 1000}s | Whisper model: ${WHISPER_MODEL}`);
});

wss.on('connection', (ws, req) => {
  const clientIp = req.socket.remoteAddress ?? 'unknown';
  log('INFO', `Client connected: ${clientIp}`);

  ws.on('message', async (raw) => {
    let requestId = null;

    try {
      // ── Parse incoming message ──────────────────────────────────────────────
      let message;
      try {
        message = JSON.parse(raw.toString());
      } catch {
        ws.send(JSON.stringify({ success: false, error: 'Invalid JSON' }));
        return;
      }

      requestId = message.requestId ?? null;

      if (!requestId) {
        ws.send(JSON.stringify({ success: false, error: 'Missing requestId' }));
        return;
      }
      if (!message.audioBuffer) {
        ws.send(JSON.stringify({ requestId, success: false, error: 'Missing audioBuffer' }));
        return;
      }

      log('INFO', `Request queued: ${requestId} | Queue depth before: ${queue.length}`);

      // Decode base64 audio
      const audioBuffer = Buffer.from(message.audioBuffer, 'base64');
      const format = message.format ?? 'wav';

      // ── Queue + timeout ─────────────────────────────────────────────────────
      const result = await withTimeout(
        enqueue(() => transcribe(audioBuffer, format)),
        REQUEST_TIMEOUT_MS,
        requestId
      );

      // ── Send success response ───────────────────────────────────────────────
      ws.send(JSON.stringify({
        requestId,
        success: true,
        englishText: result.englishText,
        urduText: result.urduText,
        processingTime: result.processingTime,
        methodUsed: result.methodUsed,
        wordTimestamps: result.wordTimestamps,
      }));

      log('INFO', `Response sent for: ${requestId} (${result.processingTime}ms)`);

    } catch (err) {
      log('ERROR', `Request ${requestId ?? 'unknown'} error: ${err.message}`);
      try {
        ws.send(JSON.stringify({
          requestId,
          success: false,
          error: err.message,
        }));
      } catch {
        // ws may already be closed
      }
    }
  });

  ws.on('close', () => log('INFO', `Client disconnected: ${clientIp}`));
  ws.on('error', (err) => log('ERROR', `WebSocket error from ${clientIp}: ${err.message}`));
});

wss.on('error', (err) => log('ERROR', `Server error: ${err.message}`));

// ─── Graceful shutdown ────────────────────────────────────────────────────────

function shutdown(signal) {
  log('INFO', `Received ${signal}. Closing WebSocket server...`);

  wss.close(() => {
    log('INFO', 'All connections closed. Exiting cleanly.');
    process.exit(0);
  });

  // Force-kill if graceful close takes too long
  setTimeout(() => {
    log('WARN', 'Graceful shutdown timed out after 5s. Force exiting.');
    process.exit(1);
  }, 5_000);
}

process.on('SIGTERM', () => shutdown('SIGTERM'));
process.on('SIGINT',  () => shutdown('SIGINT'));
