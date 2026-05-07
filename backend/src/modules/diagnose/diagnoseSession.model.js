'use strict';

const mongoose = require('mongoose');

const messageSchema = new mongoose.Schema({
  role:      { type: String, enum: ['patient', 'assistant'], required: true },
  content:   { type: String, required: true },
  timestamp: { type: Date, default: Date.now },
}, { _id: true });

const diagnoseSessionSchema = new mongoose.Schema({
  patientId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
  sessionId: { type: String, required: true, unique: true },
  status:    { type: String, enum: ['active', 'closed'], default: 'active' },
  messages:  [messageSchema],
}, { timestamps: true });

module.exports = mongoose.model('DiagnoseSession', diagnoseSessionSchema);
