// Runs during Docker build to pre-download the Whisper model into the image layer.
// Generates a short tone so voice-activity detection doesn't discard the audio
// before the model loader is reached. Transcription result is ignored.

import * as echogarden from 'echogarden';

const WHISPER_MODEL = 'small';

// 2 seconds of 440 Hz sine wave — 16 kHz, 16-bit mono PCM WAV
const sampleRate = 16_000;
const numSamples = sampleRate * 2;
const dataBytes  = numSamples * 2;
const wav        = Buffer.alloc(44 + dataBytes);

wav.write('RIFF', 0);               wav.writeUInt32LE(36 + dataBytes, 4);
wav.write('WAVE', 8);               wav.write('fmt ', 12);
wav.writeUInt32LE(16, 16);          wav.writeUInt16LE(1, 20);
wav.writeUInt16LE(1, 22);           wav.writeUInt32LE(sampleRate, 24);
wav.writeUInt32LE(sampleRate * 2, 28); wav.writeUInt16LE(2, 32);
wav.writeUInt16LE(16, 34);          wav.write('data', 36);
wav.writeUInt32LE(dataBytes, 40);

for (let i = 0; i < numSamples; i++) {
  const s = Math.round(32767 * Math.sin(2 * Math.PI * 440 * i / sampleRate));
  wav.writeInt16LE(s, 44 + i * 2);
}

console.log(`[warmup] Pre-downloading Whisper "${WHISPER_MODEL}" model…`);

try {
  await echogarden.recognize(wav, {
    engine:   'whisper',
    language: 'ur',
    whisper:  { model: WHISPER_MODEL, language: 'ur' },
  });
  console.log(`[warmup] Model "${WHISPER_MODEL}" ready.`);
} catch (err) {
  // Transcription of a pure tone will fail — that's fine, the download already happened.
  console.log(`[warmup] Download complete (transcription skipped: ${err.message})`);
}
