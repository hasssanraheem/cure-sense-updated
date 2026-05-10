'use strict';

const axios = require('axios');
const FormData = require('form-data');

const TRANSCRIBER_URL      = process.env.TRANSCRIBER_URL      || 'http://localhost:5001';
const TRANSCRIBE_ENDPOINT  = process.env.TRANSCRIBE_ENDPOINT  || '/transcribe';

function log(level, msg) {
  console.log(`[${new Date().toISOString()}] [TRANSCRIPTION-CLIENT] [${level}] ${msg}`);
}

/**
 * Send an audio buffer to the Kaggle Whisper server and return the result.
 * @param {Buffer} audioBuffer  Raw WAV bytes
 * @param {string} format       Audio format hint (always 'wav' from the controller)
 * @returns {Promise<{englishText, urduText, processingTime, methodUsed}>}
 */
async function transcribe(audioBuffer, format = 'wav') {
  const form = new FormData();
  form.append('audio', audioBuffer, {
    filename: `audio.${format}`,
    contentType: `audio/${format}`,
  });

  log('INFO', `Sending ${audioBuffer.length} bytes to ${TRANSCRIBER_URL}${TRANSCRIBE_ENDPOINT}`);

  try {
    const { data } = await axios.post(`${TRANSCRIBER_URL}${TRANSCRIBE_ENDPOINT}`, form, {
      headers: form.getHeaders(),
      timeout: 300_000,
    });
    log('INFO', `Response received — method: ${data.methodUsed}, time: ${data.processingTime}s`);
    return data;
  } catch (err) {
    const status = err.response?.status;
    const body   = JSON.stringify(err.response?.data)?.slice(0, 300);
    log('ERROR', `Kaggle request failed — HTTP ${status ?? 'no-response'}: ${err.message} | body: ${body}`);
    throw err;
  }
}

/**
 * Call once at startup to verify the Kaggle server is reachable.
 * Logs the result but never throws — a missing server should not crash the app.
 */
async function connectTranscriptionService() {
  try {
    const { data } = await axios.get(`${TRANSCRIBER_URL}/health`, { timeout: 10_000 });
    log('INFO', `Kaggle Whisper server reachable — status: ${JSON.stringify(data)}`);
  } catch (err) {
    log('ERROR', `Kaggle Whisper server not reachable at ${TRANSCRIBER_URL} — ${err.message}`);
    log('ERROR', 'Voice transcription will fail until the server is available.');
  }
}

module.exports = { transcribe, connectTranscriptionService };
