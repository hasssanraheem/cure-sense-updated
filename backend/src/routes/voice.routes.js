'use strict';

const { Router } = require('express');
const multer     = require('multer');
const { authenticate } = require('../middleware/auth');
const controller = require('../controllers/voice.controller');

const upload = multer({
  storage: multer.memoryStorage(),
  limits:  { fileSize: 25 * 1024 * 1024 }, // 25 MB
});

const router = Router();

router.post('/voice/transcribe', authenticate, upload.single('audio'), controller.transcribeAudio);

module.exports = router;
