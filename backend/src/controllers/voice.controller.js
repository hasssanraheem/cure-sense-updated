'use strict';

const path = require('path');
const fs   = require('fs');
const { v4: uuidv4 } = require('uuid');
const ffmpeg = require('fluent-ffmpeg');
const { transcriptionClient } = require('../services/transcription.client');

// fluent-ffmpeg auto-detects the system ffmpeg binary (installed via apk in Docker,
// or brew/apt on a dev machine). ffmpeg-static ships a glibc binary that won't run
// on Alpine's musl libc, so we rely on the system binary instead.

const ALLOWED_EXTS = new Set(['mp3', 'wav', 'm4a', 'webm']);

const MIME_TO_EXT = {
  'audio/mpeg':  'mp3',
  'audio/mp3':   'mp3',
  'audio/wav':   'wav',
  'audio/wave':  'wav',
  'audio/x-wav': 'wav',
  'audio/mp4':   'm4a',
  'audio/m4a':   'm4a',
  'audio/webm':  'webm',
  'video/webm':  'webm',
};

function resolveExt(file) {
  const fromName = path.extname(file.originalname ?? '').slice(1).toLowerCase();
  if (fromName) return fromName;
  return MIME_TO_EXT[file.mimetype?.toLowerCase()] ?? '';
}

function convertToWav(inputPath, outputPath) {
  return new Promise((resolve, reject) => {
    ffmpeg(inputPath)
      .audioFrequency(16_000)
      .audioChannels(1)
      .audioCodec('pcm_s16le')
      .format('wav')
      .on('end', resolve)
      .on('error', reject)
      .save(outputPath);
  });
}

const transcribeAudio = async (req, res) => {
  if (!req.file) {
    return res.status(400).json({ success: false, error: 'No audio file provided (field: audio)' });
  }

  const ext = resolveExt(req.file);

  if (!ALLOWED_EXTS.has(ext)) {
    return res.status(400).json({
      success: false,
      error: `Unsupported audio format "${ext || req.file.mimetype}". Allowed: ${[...ALLOWED_EXTS].join(', ')}`,
    });
  }

  const id         = uuidv4();
  const inputPath  = `/tmp/${id}.${ext}`;
  const outputPath = `/tmp/${id}.wav`;

  try {
    fs.writeFileSync(inputPath, req.file.buffer);
    await convertToWav(inputPath, outputPath);
    const wavBuffer = fs.readFileSync(outputPath);

    const result = await transcriptionClient.transcribe(wavBuffer, 'wav');

    res.status(200).json({
      success:        true,
      englishText:    result.englishText,
      urduText:       result.urduText,
      processingTime: result.processingTime,
      methodUsed:     result.methodUsed,
      wordTimestamps: result.wordTimestamps,
    });
  } finally {
    for (const p of [inputPath, outputPath]) {
      try { fs.unlinkSync(p); } catch { /* already removed or never created */ }
    }
  }
};

module.exports = { transcribeAudio };
