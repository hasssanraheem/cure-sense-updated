'use strict';

const User            = require('../modules/user/user.model');
const DialogueSession = require('../models/DialogueSession');
const { notFound, formatName } = require('../utils/respond');

// GET /api/v1/admin/patients
const getPatients = async (req, res, next) => {
  try {
    const patients = await User.find({ role: 'patient' })
      .sort({ createdAt: -1 })
      .lean();

    const patientIds = patients.map((p) => p._id);
    const sessionCounts = await DialogueSession.aggregate([
      { $match: { userId: { $in: patientIds } } },
      { $group: { _id: '$userId', count: { $sum: 1 } } },
    ]);
    const countMap = {};
    sessionCounts.forEach((s) => { countMap[s._id.toString()] = s.count; });

    const result = patients.map((p) => ({
      _id: p._id,
      name: formatName(p.profile),
      email: p.email,
      registeredAt: p.createdAt,
      totalSessions: countMap[p._id.toString()] || 0,
    }));

    res.json({ success: true, patients: result });
  } catch (err) {
    next(err);
  }
};

// GET /api/v1/admin/doctors
const getDoctors = async (req, res, next) => {
  try {
    const doctors = await User.find({ role: 'doctor', isApproved: true })
      .sort({ updatedAt: -1 })
      .lean();

    const result = doctors.map((d) => ({
      _id: d._id,
      name: [d.profile?.firstName, d.profile?.lastName].filter(Boolean).join(' ') || '—',
      email: d.email,
      specialization: d.profile?.specialization || '—',
      pmdcNumber:     d.profile?.pmdcNumber     || '—',
      approvedAt:     d.updatedAt,
    }));

    res.json({ success: true, doctors: result });
  } catch (err) {
    next(err);
  }
};

// GET /api/v1/admin/pending-doctors
const getPendingDoctors = async (req, res, next) => {
  try {
    const doctors = await User.find({ role: 'doctor', isApproved: false })
      .sort({ createdAt: -1 })
      .lean();

    const result = doctors.map((d) => ({
      _id: d._id,
      name: [d.profile?.firstName, d.profile?.lastName].filter(Boolean).join(' ') || '—',
      email: d.email,
      specialization: d.profile?.specialization || '—',
      pmdcNumber:     d.profile?.pmdcNumber     || '—',
      registeredAt:   d.createdAt,
    }));

    res.json({ success: true, doctors: result });
  } catch (err) {
    next(err);
  }
};

// PATCH /api/v1/admin/approve/:doctorId
const approveDoctor = async (req, res, next) => {
  try {
    const { doctorId } = req.params;
    const doctor = await User.findOneAndUpdate(
      { _id: doctorId, role: 'doctor', isApproved: false },
      { isApproved: true, accountStatus: 'approved' },
      { new: true },
    );
    if (!doctor) return notFound(res, 'Doctor not found or already approved');
    res.json({ success: true, message: 'Doctor approved' });
  } catch (err) {
    next(err);
  }
};

// PATCH /api/v1/admin/reject/:doctorId
const rejectDoctor = async (req, res, next) => {
  try {
    const { doctorId } = req.params;
    const { reason } = req.body;
    const doctor = await User.findOneAndUpdate(
      { _id: doctorId, role: 'doctor', accountStatus: { $in: ['pending', 'approved'] } },
      {
        isApproved: false,
        isActive: false,
        accountStatus: 'rejected',
        ...(reason && { rejectionReason: reason }),
        rejectedAt: new Date(),
      },
      { new: true },
    );
    if (!doctor) return notFound(res, 'Doctor not found or already rejected');
    res.json({ success: true, message: 'Doctor rejected' });
  } catch (err) {
    next(err);
  }
};

// GET /api/v1/admin/rejected-doctors
const getRejectedDoctors = async (req, res, next) => {
  try {
    const doctors = await User.find({ role: 'doctor', accountStatus: 'rejected' })
      .sort({ rejectedAt: -1 })
      .lean();

    const result = doctors.map((d) => ({
      _id: d._id,
      name: [d.profile?.firstName, d.profile?.lastName].filter(Boolean).join(' ') || '—',
      email: d.email,
      specialization: d.profile?.specialization || '—',
      pmdcNumber:     d.profile?.pmdcNumber     || '—',
      rejectedAt:     d.rejectedAt,
      rejectionReason: d.rejectionReason || null,
    }));

    res.json({ success: true, doctors: result });
  } catch (err) {
    next(err);
  }
};

module.exports = { getPatients, getDoctors, getPendingDoctors, approveDoctor, rejectDoctor, getRejectedDoctors };
