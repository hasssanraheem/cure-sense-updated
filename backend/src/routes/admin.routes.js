'use strict';

const { Router } = require('express');
const { authenticate } = require('../middleware/auth');
const { allow }        = require('../middleware/rbac');
const {
  getPatients,
  getDoctors,
  getPendingDoctors,
  approveDoctor,
  rejectDoctor,
  getRejectedDoctors,
} = require('../controllers/admin.controller');

const router = Router();

router.get('/patients',             authenticate, allow('admin', 'doctor'), getPatients);
router.get('/doctors',              authenticate, allow('admin'), getDoctors);
router.get('/pending-doctors',      authenticate, allow('admin'), getPendingDoctors);
router.get('/rejected-doctors',     authenticate, allow('admin'), getRejectedDoctors);
router.patch('/approve/:doctorId',  authenticate, allow('admin'), approveDoctor);
router.patch('/reject/:doctorId',   authenticate, allow('admin'), rejectDoctor);

module.exports = router;
