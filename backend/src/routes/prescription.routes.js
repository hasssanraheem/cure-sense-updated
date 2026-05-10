'use strict';

const { Router } = require('express');
const { authenticate } = require('../middleware/auth');
const { allow }        = require('../middleware/rbac');
const {
  sendPrescription,
  getPrescription,
} = require('../controllers/prescription.controller');

const router = Router();

// Doctor sends a prescription for a shared session
router.post('/send',          authenticate, allow('doctor'), sendPrescription);

// Doctor or owning patient retrieves the prescription for a session
router.get('/:sessionId',     authenticate,                  getPrescription);

module.exports = router;
