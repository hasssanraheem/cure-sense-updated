'use strict';

const fs   = require('fs');
const path = require('path');
const { v4: uuidv4 } = require('uuid');
const Groq = require('groq-sdk');

const groq = new Groq({ apiKey: process.env.GROQ_API_KEY });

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
  'audio/ogg':   'ogg',
  'audio/flac':  'flac',
};

function resolveExt(file) {
  const fromName = path.extname(file.originalname ?? '').slice(1).toLowerCase();
  if (fromName) return fromName;
  return MIME_TO_EXT[file.mimetype?.toLowerCase()] ?? 'm4a';
}

// POST /api/v1/voice/transcribe
// Accepts any audio format Whisper supports (m4a, mp3, wav, webm, …).
// Sends the file to Groq Whisper — no ffmpeg or external server required.
const transcribeAudio = async (req, res, next) => {
  if (!req.file) {
    return res.status(400).json({ success: false, error: 'No audio file provided (field: audio)' });
  }

  const ext     = resolveExt(req.file);
  const tmpPath = `/tmp/${uuidv4()}.${ext}`;
  const t0      = Date.now();

  try {
    fs.writeFileSync(tmpPath, req.file.buffer);

    // Urdu transcription
    const transcription = await groq.audio.transcriptions.create({
      file:            fs.createReadStream(tmpPath),
      model:           'whisper-large-v3',
      language:        'ur',
      response_format: 'json',
      temperature:     0.0,
    });
    const urduText = transcription.text?.trim() ?? '';

    // Urdu → English translation (needs a fresh stream)
    const translation = await groq.audio.translations.create({
      file:            fs.createReadStream(tmpPath),
      model:           'whisper-large-v3',
      response_format: 'json',
      temperature:     0.0,
    });
    const englishText = translation.text?.trim() ?? '';

    res.status(200).json({
      success:        true,
      englishText,
      urduText,
      processingTime: ((Date.now() - t0) / 1000).toFixed(2),
      methodUsed:     'groq-whisper-large-v3',
      wordTimestamps: [],
    });
  } catch (err) {
    next(err);
  } finally {
    try { fs.unlinkSync(tmpPath); } catch { /* already removed */ }
  }
};

module.exports = { transcribeAudio };
