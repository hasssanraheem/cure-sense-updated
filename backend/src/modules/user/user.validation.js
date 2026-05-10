const { z } = require('zod');

const BLOOD_TYPES = ['A+', 'A-', 'B+', 'B-', 'AB+', 'AB-', 'O+', 'O-'];

const SPECIALIZATIONS = [
  'General Physician', 'Cardiologist', 'Dermatologist', 'Endocrinologist',
  'ENT Specialist', 'Gastroenterologist', 'General Surgeon', 'Gynecologist',
  'Hematologist', 'Nephrologist', 'Neurologist', 'Oncologist',
  'Ophthalmologist', 'Orthopedic Surgeon', 'Pediatrician', 'Psychiatrist',
  'Pulmonologist', 'Radiologist', 'Rheumatologist', 'Urologist', 'Other',
];

const profileSchema = z.object({
  firstName: z.string().min(1).optional(),
  lastName: z.string().min(1).optional(),
  phone: z.string().optional(),
  dateOfBirth: z.string().optional(),
  gender: z.enum(['male', 'female', 'other']).optional(),
  address: z.string().optional(),
  bloodType: z.enum(BLOOD_TYPES).optional(),
  emergencyContact: z
    .object({
      name: z.string().optional(),
      phone: z.string().optional(),
      relation: z.string().optional(),
    })
    .optional(),
  allergies: z.array(z.string()).optional(),
  medications: z.array(z.string()).optional(),

  // Doctor-specific
  pmdcNumber: z.string().min(1).optional(),
  specialization: z.enum(SPECIALIZATIONS).optional(),
  qualification: z.string().min(1).optional(),
  experience: z.number().min(0).max(60).optional(),
  hospital: z
    .object({
      name: z.string().optional(),
      city: z.string().optional(),
      address: z.string().optional(),
    })
    .optional(),
});

const registerSchema = z
  .object({
    email: z.string().email(),
    password: z.string().min(8, 'Password must be at least 8 characters'),
    confirmPassword: z.string(),
    role: z.enum(['patient', 'doctor', 'admin']),
    profile: profileSchema.optional(),
  })
  .refine((d) => d.password === d.confirmPassword, {
    message: 'Passwords do not match',
    path: ['confirmPassword'],
  });

const loginSchema = z.object({
  email: z.string().trim().email(),
  password: z.string().trim().min(1, 'Password is required'),
});

const refreshSchema = z.object({
  refreshToken: z.string(),
});

const forgotPasswordSchema = z.object({
  email: z.string().email(),
});

const resetPasswordSchema = z.object({
  token: z.string(),
  password: z.string().min(8, 'Password must be at least 8 characters'),
});

const updateProfileSchema = z.object({
  profile: profileSchema.optional(),
});

const changePasswordSchema = z.object({
  currentPassword: z.string().min(1),
  newPassword: z.string().min(8, 'Password must be at least 8 characters'),
});

const updateStatusSchema = z.object({
  isActive: z.boolean().optional(),
  isApproved: z.boolean().optional(),
  role: z.enum(['patient', 'doctor', 'admin']).optional(),
});

module.exports = {
  registerSchema,
  loginSchema,
  refreshSchema,
  forgotPasswordSchema,
  resetPasswordSchema,
  updateProfileSchema,
  changePasswordSchema,
  updateStatusSchema,
  SPECIALIZATIONS,
};