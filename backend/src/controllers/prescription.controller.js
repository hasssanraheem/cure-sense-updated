'use strict';

const mongoose        = require('mongoose');
const DialogueSession = require('../models/DialogueSession');
const DiagnoseSession = require('../modules/diagnose/diagnoseSession.model');
const ClinicalSession = require('../models/ClinicalSession');
const Prescription    = require('../models/Prescription');
const { notFound, forbidden } = require('../utils/respond');

// ─── sendPrescription ─────────────────────────────────────────────────────────
// POST /api/v1/prescription/send
// Doctor-only. Creates a Prescription document, embeds a copy into the
// DialogueSession, and marks both the DialogueSession and the patient's most
// recent DiagnoseSession as verified.

const sendPrescription = async (req, res, next) => {
  try {
    const { sessionId, prescriptionText, instructions } = req.body;
    const doctorId = req.user.userId;

    if (!sessionId || !prescriptionText?.trim()) {
      return res.status(400).json({
        success: false,
        error: 'sessionId and prescriptionText are required',
      });
    }

    // Resolve the dialogue session
    const dialogueSession = await DialogueSession.findOne({ sessionId });
    if (!dialogueSession) return notFound(res, 'Session not found');
    if (!dialogueSession.sharedWithDoctors)
      return forbidden(res, 'Session has not been shared with doctors');

    const patientId    = dialogueSession.userId;
    const sentAt       = new Date();
    const isRealDoctor = mongoose.isValidObjectId(doctorId);

    // Create the standalone Prescription document
    const prescription = await Prescription.create({
      sessionId:        dialogueSession._id,
      patientId,
      ...(isRealDoctor && { doctorId }),
      prescriptionText: prescriptionText.trim(),
      instructions:     instructions?.trim() ?? '',
      sentAt,
    });

    // Embed a summary copy into the dialogue session and mark verified
    dialogueSession.prescription = {
      prescriptionText: prescriptionText.trim(),
      instructions:     instructions?.trim() ?? '',
      sentAt,
      ...(isRealDoctor && { doctorId }),
    };
    dialogueSession.verificationStatus = 'verified';
    await dialogueSession.save();

    // Best-effort: mark the patient's most recent closed DiagnoseSession as verified
    await DiagnoseSession.findOneAndUpdate(
      { patientId, status: 'closed' },
      {
        verificationStatus: 'verified',
        prescription: {
          prescriptionText: prescriptionText.trim(),
          instructions:     instructions?.trim() ?? '',
          sentAt,
          doctorId,
        },
      },
      { sort: { updatedAt: -1 } },
    ).catch(() => null);

    // Best-effort: stamp the linked ClinicalSession (if dialogue session came from a clinical interview)
    await ClinicalSession.findOneAndUpdate(
      { linkedDialogueSessionId: sessionId },
      {
        verificationStatus: 'verified',
        prescription: {
          prescriptionText: prescriptionText.trim(),
          instructions:     instructions?.trim() ?? '',
          sentAt,
          ...(isRealDoctor && { doctorId }),
        },
      },
    ).catch(() => null);

    res.status(201).json({ success: true, prescription });
  } catch (err) {
    next(err);
  }
};

// ─── getPrescription ──────────────────────────────────────────────────────────
// GET /api/v1/prescription/:sessionId
// Returns the prescription for a session.
// Patients can only fetch their own; doctors can fetch any.

const getPrescription = async (req, res, next) => {
  try {
    const { sessionId } = req.params;
    const { userId, role } = req.user;

    // Resolve the dialogue session to get its _id and owner
    const dialogueSession = await DialogueSession.findOne({ sessionId }).lean();
    if (!dialogueSession) return notFound(res, 'Session not found');

    if (role === 'patient' && dialogueSession.userId?.toString() !== userId)
      return forbidden(res, 'Forbidden');

    const prescription = await Prescription.findOne({ sessionId: dialogueSession._id })
      .populate('doctorId', 'profile.firstName profile.lastName profile.specialization email')
      .lean();

    if (!prescription) return notFound(res, 'No prescription found for this session');

    // Mark as viewed if the patient is fetching it for the first time
    if (role === 'patient' && !prescription.viewedByPatient) {
      await Prescription.updateOne({ _id: prescription._id }, { viewedByPatient: true });
      prescription.viewedByPatient = true;
    }

    res.status(200).json({ success: true, prescription });
  } catch (err) {
    next(err);
  }
};

module.exports = { sendPrescription, getPrescription };
