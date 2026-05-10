const mongoose = require('mongoose');

const BLOOD_TYPES = ['A+', 'A-', 'B+', 'B-', 'AB+', 'AB-', 'O+', 'O-'];

const profileSchema = new mongoose.Schema(
  {
    firstName: { type: String, trim: true },
    lastName: { type: String, trim: true },
    phone: { type: String, trim: true },
    dateOfBirth: { type: Date },
    gender: { type: String, enum: ['male', 'female', 'other'] },
    address: { type: String, trim: true },
    bloodType: { type: String, enum: BLOOD_TYPES },
    emergencyContact: {
      name: String,
      phone: String,
      relation: String,
    },
    allergies: { type: [String], default: [] },
    medications: { type: [String], default: [] },

    // Doctor-specific fields
    pmdcNumber: { type: String, trim: true },
    specialization: { type: String, trim: true },
    qualification: { type: String, trim: true },
    experience: { type: Number },
    hospital: {
      name: { type: String, trim: true },
      city: { type: String, trim: true },
      address: { type: String, trim: true },
    },
  },
  { _id: false }
);

const userSchema = new mongoose.Schema(
  {
    email: {
      type: String,
      required: true,
      unique: true,
      lowercase: true,
      trim: true,
    },
    password: { type: String, required: true, select: false },
    role: {
      type: String,
      enum: ['patient', 'doctor', 'admin'],
      required: true,
    },
    isActive: { type: Boolean, default: true },
    // doctors start as unapproved; patients and admins are auto-approved
    isApproved: { type: Boolean, default: true },
    refreshToken: { type: String, select: false },
    passwordResetToken: { type: String, select: false },
    passwordResetExpires: { type: Date, select: false },
    profile: { type: profileSchema, default: () => ({}) },

    // All registered doctors visible to this patient (populated on doctor approval)
    assignedDoctors: [{ type: mongoose.Schema.Types.ObjectId, ref: 'User' }],

    rejectionReason: { type: String },
    rejectedAt:      { type: Date },

    // Account lifecycle status — doctors start pending until admin approves
    accountStatus: {
      type:    String,
      enum:    ['pending', 'approved', 'active', 'rejected'],
      default: 'active',
    },
  },
  { timestamps: true }
);

// Doctors default to pending until approved; patients and admins stay active
userSchema.pre('save', function () {
  if (this.isNew && this.role === 'doctor' && this.accountStatus === 'active') {
    this.accountStatus = 'pending';
  }
});

module.exports = mongoose.model('User', userSchema);