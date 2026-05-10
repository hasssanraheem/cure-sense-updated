'use strict';

const { Router } = require('express');
const { authenticate } = require('../middleware/auth');
const { allow }        = require('../middleware/rbac');
const {
  shareSession,
  getPendingSessions,
  getSessionDetail,
  getPatientSessions,
  getCompletedSessions,
} = require('../controllers/sharing.controller');

const router = Router();

// Patient shares their completed session with all registered doctors
router.post('/dialogue/share',                    authenticate,               shareSession);

// Doctor fetches all sessions awaiting a prescription
router.get('/sessions/pending',                   authenticate, allow('doctor'), getPendingSessions);

// Doctor or owning patient retrieves full session detail
router.get('/sessions/:sessionId/detail',         authenticate,               getSessionDetail);

// Doctor retrieves all shared sessions for a specific patient
router.get('/patients/:patientId/sessions',       authenticate, allow('doctor'), getPatientSessions);

// Doctor fetches all sessions where a prescription has been sent
router.get('/sessions/completed',                 authenticate, allow('doctor'), getCompletedSessions);

module.exports = router;
