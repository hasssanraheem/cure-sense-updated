'use strict';

const { Router } = require('express');
const { authenticate } = require('../../middleware/auth');
const { sendMessage, getSession, listSessions } = require('./diagnose.controller');

const router = Router();

router.use(authenticate);

router.post('/message', sendMessage);
router.get('/',         listSessions);
router.get('/:sessionId', getSession);

module.exports = router;
