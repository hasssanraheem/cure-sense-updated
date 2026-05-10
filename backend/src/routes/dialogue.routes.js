'use strict';

const { Router } = require('express');
const { authenticate } = require('../middleware/auth');
const {
  startSession,
  respondToSession,
  getSession,
  getSessions,
  deleteSession,
} = require('../controllers/dialogue.controller');

const router = Router();

router.post('/start',             authenticate, startSession);
router.post('/respond',           authenticate, respondToSession);
router.get('/',                   authenticate, getSessions);
router.get('/:sessionId',         authenticate, getSession);
router.delete('/:sessionId',      authenticate, deleteSession);

module.exports = router;
