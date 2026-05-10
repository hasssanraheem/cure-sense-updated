'use strict';

const DialogueSession = require('../models/DialogueSession');
const User            = require('../modules/user/user.model');
const { notFound, forbidden, formatName } = require('../utils/respond');

// ─── shareSession ─────────────────────────────────────────────────────────────
// POST /api/v1/dialogue/share
// Patient marks their own session as shared with all doctors.

const shareSession = async (req, res, next) => {
  try {
    const { sessionId } = req.body;
    const userId = req.user.userId;

    if (!sessionId) {
      return res.status(400).json({ success: false, error: 'sessionId is required' });
    }

    const session = await DialogueSession.findOne({ sessionId, userId });
    if (!session) return notFound(res, 'Session not found');
    if (session.sharedWithDoctors) {
      return res.status(200).json({ success: true, message: 'Already shared' });
    }

    session.sharedWithDoctors = true;
    session.sharedAt = new Date();
    await session.save();

    res.status(200).json({ success: true, sharedAt: session.sharedAt });
  } catch (err) {
    next(err);
  }
};

// ─── getPendingSessions ───────────────────────────────────────────────────────
// GET /api/v1/sessions/pending
// Doctor-only. Returns all dialogue sessions that have been shared but have no
// prescription attached yet.

const getPendingSessions = async (req, res, next) => {
  try {
    const sessions = await DialogueSession.find(
      {
        sharedWithDoctors: true,
        'prescription.prescriptionText': { $exists: false },
      },
      'sessionId userId clinicalSummary summary sharedAt turnCount status',
    )
      .sort({ sharedAt: -1 })
      .lean();

    // Attach patient name from User collection
    const userIds  = [...new Set(sessions.map(s => s.userId?.toString()).filter(Boolean))];
    const patients = await User.find(
      { _id: { $in: userIds } },
      'profile.firstName profile.lastName email',
    ).lean();

    const patientMap = Object.fromEntries(
      patients.map(p => [p._id.toString(), formatName(p.profile, p.email)]),
    );

    const result = sessions.map(s => ({
      sessionId:   s.sessionId,
      patientName: patientMap[s.userId?.toString()] ?? 'Unknown Patient',
      summary:     s.clinicalSummary ?? s.summary ?? null,
      sharedAt:    s.sharedAt,
      turnCount:   s.turnCount,
      status:      s.status,
    }));

    res.status(200).json({ success: true, sessions: result });
  } catch (err) {
    next(err);
  }
};

// ─── getSessionDetail ─────────────────────────────────────────────────────────
// GET /api/v1/sessions/:sessionId/detail
// Doctor: any shared session. Patient: only their own session.

const getSessionDetail = async (req, res, next) => {
  try {
    const { sessionId } = req.params;
    const { userId, role } = req.user;

    const session = await DialogueSession.findOne({ sessionId }).lean();
    if (!session) return notFound(res, 'Session not found');

    if (role === 'patient' && session.userId?.toString() !== userId)
      return forbidden(res, 'Forbidden');

    if (role === 'doctor' && !session.sharedWithDoctors)
      return forbidden(res, 'Session has not been shared with doctors');

    res.status(200).json({
      success: true,
      session: {
        sessionId:         session.sessionId,
        status:            session.status,
        sharedWithDoctors: session.sharedWithDoctors,
        sharedAt:          session.sharedAt,
        summary:           session.clinicalSummary ?? session.summary ?? null,
        conversationLog:   session.conversationLog ?? [],
        extractedEntities: session.extractedEntities ?? [],
        prescription:      session.prescription ?? null,
        turnCount:         session.turnCount,
        startedAt:         session.startedAt,
        lastActivityAt:    session.lastActivityAt,
      },
    });
  } catch (err) {
    next(err);
  }
};

// ─── getPatientSessions ───────────────────────────────────────────────────────
// GET /api/v1/patients/:patientId/sessions
// Doctor-only. Returns all shared dialogue sessions for a specific patient.

const getPatientSessions = async (req, res, next) => {
  try {
    const { patientId } = req.params;

    const sessions = await DialogueSession.find(
      { userId: patientId, sharedWithDoctors: true },
      'sessionId clinicalSummary summary sharedAt turnCount status prescription',
    )
      .sort({ sharedAt: -1 })
      .lean();

    const result = sessions.map((s) => ({
      sessionId:       s.sessionId,
      summary:         s.clinicalSummary ?? s.summary ?? null,
      sharedAt:        s.sharedAt,
      turnCount:       s.turnCount,
      status:          s.status,
      hasPrescription: !!s.prescription?.prescriptionText,
    }));

    res.status(200).json({ success: true, sessions: result });
  } catch (err) {
    next(err);
  }
};

// ─── getCompletedSessions ─────────────────────────────────────────────────────
// GET /api/v1/sessions/completed
// Doctor-only. Returns all sessions that have a prescription attached.

const getCompletedSessions = async (req, res, next) => {
  try {
    const sessions = await DialogueSession.find(
      { sharedWithDoctors: true, 'prescription.prescriptionText': { $exists: true } },
      'sessionId userId clinicalSummary summary sharedAt turnCount prescription',
    )
      .sort({ 'prescription.sentAt': -1 })
      .lean();

    const userIds  = [...new Set(sessions.map(s => s.userId?.toString()).filter(Boolean))];
    const patients = await User.find(
      { _id: { $in: userIds } },
      'profile.firstName profile.lastName email',
    ).lean();

    const patientMap = Object.fromEntries(
      patients.map(p => [p._id.toString(), formatName(p.profile, p.email)]),
    );

    const result = sessions.map(s => ({
      sessionId:       s.sessionId,
      patientName:     patientMap[s.userId?.toString()] ?? 'Unknown Patient',
      summary:         s.clinicalSummary ?? s.summary ?? null,
      sharedAt:        s.sharedAt,
      turnCount:       s.turnCount,
      prescriptionText: s.prescription.prescriptionText,
      prescribedAt:    s.prescription.sentAt,
    }));

    res.status(200).json({ success: true, sessions: result });
  } catch (err) {
    next(err);
  }
};

module.exports = { shareSession, getPendingSessions, getSessionDetail, getPatientSessions, getCompletedSessions };
