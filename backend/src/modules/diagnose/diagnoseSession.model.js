'use strict';

const mongoose = require('mongoose');

const messageSchema = new mongoose.Schema({
  role:      { type: String, enum: ['patient', 'assistant'], required: true },
  content:   { type: String, required: true },
  timestamp: { type: Date, default: Date.now },
}, { _id: true });

const prescriptionSubSchema = new mongoose.Schema(
  {
    prescriptionText: { type: String },
    instructions:     { type: String },
    sentAt:           { type: Date, default: Date.now },
    doctorId:         { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
  },
  { _id: false },
);

const diagnoseSessionSchema = new mongoose.Schema({
  patientId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
  sessionId: { type: String, required: true, unique: true },
  status:    { type: String, enum: ['active', 'closed'], default: 'active' },
  messages:  [messageSchema],

  // AI-generated summary of the session
  summary:            { type: String, default: null },
  // Doctor review state
  verificationStatus: { type: String, enum: ['pending', 'verified'], default: 'pending' },
  // Doctor-issued prescription attached to this session
  prescription:       { type: prescriptionSubSchema, default: null },
  // Whether this session has been shared with the patient's doctor list
  sharedWithDoctors:  { type: Boolean, default: false },
  sharedAt:           { type: Date, default: null },
}, { timestamps: true });

module.exports = mongoose.model('DiagnoseSession', diagnoseSessionSchema);
