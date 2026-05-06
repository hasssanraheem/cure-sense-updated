const mongoose = require('mongoose');

const ACTION_TYPES = [
  'register',
  'login',
  'logout',
  'profile_update',
  'password_change',
  'password_reset',
  'diagnosis_started',
  'ehr_viewed',
  'report_uploaded',
];

const interactionHistorySchema = new mongoose.Schema(
  {
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
    actionType: {
      type: String,
      enum: ACTION_TYPES,
      required: true,
    },
    metadata: { type: mongoose.Schema.Types.Mixed, default: {} },
  },
  { timestamps: true }
);

interactionHistorySchema.index({ userId: 1, createdAt: -1 });

module.exports = mongoose.model('InteractionHistory', interactionHistorySchema);