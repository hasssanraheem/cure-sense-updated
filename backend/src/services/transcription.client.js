'use strict';

/**
 * Transcription WebSocket client — singleton
 *
 * Maintains a single persistent connection to the Echogarden transcription
 * microservice. All callers share the connection and are matched to their
 * response via requestId.
 *
 * Reconnect strategy (exponential backoff):
 *   attempt 1 → wait 1 s
 *   attempt 2 → wait 2 s
 *   attempt 3 → wait 4 s  … max 30 s
 * Backoff resets to 1 s on every successful connection.
 */

const WebSocket = require('ws');
const { v4: uuidv4 } = require('uuid');

const HOST = process.env.TRANSCRIBER_HOST || 'transcriber';
const PORT = process.env.TRANSCRIBER_PORT || 45054;
const WS_URL = `ws://${HOST}:${PORT}`;

// 10 s more than the service-side 600 s timeout so we always get the
// service's own error message rather than timing out first on our end.
const REQUEST_TIMEOUT_MS = 610_000;

// ─── Logger ───────────────────────────────────────────────────────────────────

function log(level, msg) {
  console.log(`[${new Date().toISOString()}] [TRANSCRIPTION-CLIENT] [${level}] ${msg}`);
}

// ─── Client class ─────────────────────────────────────────────────────────────

class TranscriptionClient {
  constructor() {
    this.ws             = null;
    this.connected      = false;
    this.reconnecting   = false;
    this.reconnectDelay = 1_000;   // ms — doubles on each failure, max 30 s
    this._shutdown      = false;

    // Map<requestId, { resolve, reject, timer }>
    // Each in-flight transcribe() call parks itself here until the service
    // sends a matching response (or the per-request timer fires).
    this.pending = new Map();
  }

  // ── Public: initiate connection ─────────────────────────────────────────────

  connect() {
    if (this._shutdown) return;
    log('INFO', `Connecting to transcription service at ${WS_URL} …`);

    this.ws = new WebSocket(WS_URL, {
      // Request per-message deflate compression
      perMessageDeflate: {
        zlibDeflateOptions:   { chunkSize: 1024, memLevel: 7, level: 3 },
        zlibInflateOptions:   { chunkSize: 10 * 1024 },
        clientNoContextTakeover: true,
        serverNoContextTakeover: true,
        threshold: 1024,         // only compress messages > 1 KB
      },
    });

    this.ws.on('open', () => {
      this.connected      = true;
      this.reconnectDelay = 1_000; // reset backoff on clean connect
      log('INFO', `Connected to ${WS_URL}`);
    });

    this.ws.on('message', (data) => {
      let response;
      try {
        response = JSON.parse(data.toString());
      } catch {
        log('WARN', 'Received non-JSON message — ignored');
        return;
      }

      const { requestId } = response;
      if (!requestId) return;

      const pending = this.pending.get(requestId);
      if (!pending) return; // already timed out or duplicate

      clearTimeout(pending.timer);
      this.pending.delete(requestId);

      if (response.success) {
        log('INFO', `Response received for ${requestId} (${response.processingTime ?? '?'}ms)`);
        pending.resolve(response);
      } else {
        log('ERROR', `Service error for ${requestId}: ${response.error}`);
        pending.reject(new Error(response.error || 'Transcription failed'));
      }
    });

    this.ws.on('close', (code, reason) => {
      this.connected = false;
      log('WARN', `Disconnected — code: ${code}, reason: ${reason || 'none'}. In-flight requests: ${this.pending.size}`);

      // Immediately reject all in-flight requests so callers don't hang.
      for (const [id, { reject, timer }] of this.pending) {
        clearTimeout(timer);
        reject(new Error('Transcription service disconnected'));
        this.pending.delete(id);
      }

      this._scheduleReconnect();
    });

    this.ws.on('error', (err) => {
      // The 'close' event always fires after 'error', so reconnect is
      // handled there. Just log here.
      log('ERROR', `WebSocket error: ${err.message}`);
    });
  }

  // ── Internal: exponential back-off reconnect ────────────────────────────────

  _scheduleReconnect() {
    if (this._shutdown || this.reconnecting) return;
    this.reconnecting = true;

    const delay    = this.reconnectDelay;
    const nextDelay = Math.min(delay * 2, 30_000);
    log('INFO', `Reconnect in ${delay / 1000}s (next: ${nextDelay / 1000}s)`);

    setTimeout(() => {
      this.reconnecting   = false;
      this.reconnectDelay = nextDelay;
      this.connect();
    }, delay);
  }

  // ── Public: send audio, return promise of transcription result ──────────────

  transcribe(audioBuffer, format = 'wav') {
    return new Promise((resolve, reject) => {
      if (!this.connected || !this.ws || this.ws.readyState !== WebSocket.OPEN) {
        return reject(new Error('Transcription service is not connected'));
      }

      const requestId = uuidv4();
      log('INFO', `Sending transcription request ${requestId} (${audioBuffer.length} bytes, format: ${format})`);

      // Per-request timeout — fires if the service doesn't respond in time.
      const timer = setTimeout(() => {
        if (this.pending.has(requestId)) {
          this.pending.delete(requestId);
          log('ERROR', `Request ${requestId} timed out after ${REQUEST_TIMEOUT_MS}ms`);
          reject(new Error(`Transcription request timed out after ${REQUEST_TIMEOUT_MS}ms`));
        }
      }, REQUEST_TIMEOUT_MS);

      this.pending.set(requestId, { resolve, reject, timer });

      // Send — if ws.send() throws synchronously, clean up immediately.
      try {
        this.ws.send(JSON.stringify({
          requestId,
          audioBuffer: audioBuffer.toString('base64'),
          format,
        }));
      } catch (sendErr) {
        clearTimeout(timer);
        this.pending.delete(requestId);
        reject(sendErr);
      }
    });
  }

  // ── Public: clean shutdown (called on SIGTERM etc.) ─────────────────────────

  shutdown() {
    this._shutdown = true;
    log('INFO', 'Shutting down TranscriptionClient …');
    if (this.ws) this.ws.close();
  }
}

// ─── Singleton ────────────────────────────────────────────────────────────────

const transcriptionClient = new TranscriptionClient();

/**
 * Call this once at app startup (after DB connects) to open the WebSocket
 * connection. The client will self-heal from that point on.
 */
function connectTranscriptionService() {
  log('INFO', 'Initialising transcription service connection …');
  transcriptionClient.connect();
}

module.exports = { transcriptionClient, connectTranscriptionService };
