'use strict';

const { Router } = require('express');
const { authenticate } = require('../middleware/auth');
const {
  startSession,
  sendMessage,
  getSessions,
  getSession,
  deleteSession,
  shareClinicalSession,
} = require('../controllers/clinical.controller');

const router = Router();

router.post('/start',         authenticate, startSession);
router.post('/message',       authenticate, sendMessage);
router.post('/share',         authenticate, shareClinicalSession);
router.get('/',               authenticate, getSessions);
router.get('/:sessionId',     authenticate, getSession);
router.delete('/:sessionId',  authenticate, deleteSession);

module.exports = router;
