const { z } = require('zod');

const registerSchema = z.object({
  email: z.string().email('Valid email required'),
  password: z.string().min(8, 'Password must be at least 8 characters'),
  firstName: z.string().min(1, 'First name is required').max(50),
  lastName: z.string().min(1, 'Last name is required').max(50),
  phone: z.string().optional(),
  dateOfBirth: z.string().optional(),
  gender: z.string().optional(),
  address: z.string().optional(),
});

const loginSchema = z.object({
  email: z.string().email('Valid email required'),
  password: z.string().min(1, 'Password is required'),
});

const refreshSchema = z.object({
  refreshToken: z.string().min(1, 'Refresh token is required'),
});

// ─── Admin: Doctor management ───
const createDoctorSchema = z.object({
  email: z.string().email(),
  password: z.string().min(8),
  firstName: z.string().min(1).max(50),
  lastName: z.string().min(1).max(50),
  phone: z.string().optional(),
  specialisationId: z.string().uuid(),
  licenseNumber: z.string().min(1),
  bio: z.string().optional(),
});

const updateDoctorSchema = z.object({
  firstName: z.string().min(1).max(50).optional(),
  lastName: z.string().min(1).max(50).optional(),
  phone: z.string().optional(),
  specialisationId: z.string().uuid().optional(),
  licenseNumber: z.string().min(1).optional(),
  bio: z.string().optional(),
  isActive: z.boolean().optional(),
});

// ─── Specialisation ───
const specialisationSchema = z.object({
  name: z.string().min(1).max(100),
  description: z.string().optional(),
});

// ─── Profile & Password ───
const updateProfileSchema = z.object({
  firstName: z.string().min(1, 'First name is required').max(50).optional(),
  lastName: z.string().min(1, 'Last name is required').max(50).optional(),
  phone: z.string().max(30).optional().nullable(),
  dateOfBirth: z.string().optional().nullable(),
  gender: z.string().max(30).optional().nullable(),
  address: z.string().max(255).optional().nullable(),
  medicalHistory: z.string().max(2000).optional().nullable(),
  bio: z.string().max(2000).optional().nullable(),
});

const changePasswordSchema = z.object({
  currentPassword: z.string().min(1, 'Current password is required'),
  newPassword: z.string().min(8, 'New password must be at least 8 characters'),
});

const updateUserStatusSchema = z.object({
  isActive: z.boolean(),
});

// ─── Working Hours ───
const workingHoursSchema = z.object({
  dayOfWeek: z.number().int().min(0).max(6),
  startTime: z.string().regex(/^\d{2}:\d{2}$/, 'Format: HH:MM'),
  endTime: z.string().regex(/^\d{2}:\d{2}$/, 'Format: HH:MM'),
  slotDurationMinutes: z.number().int().min(5).max(120).default(30),
}).refine((data) => data.startTime < data.endTime, {
  message: 'End time must be after start time',
  path: ['endTime'],
});

// ─── Leave ───
const leaveSchema = z.object({
  leaveDate: z.string().min(1, 'Leave date required'),
  reason: z.string().optional(),
});

// ─── Appointment ───
const holdSlotSchema = z.object({
  doctorId: z.string().uuid(),
  appointmentDate: z.string().min(1),
  startTime: z.string().min(1),
  endTime: z.string().min(1),
});

const confirmAppointmentSchema = z.object({
  symptoms: z.string().min(1, 'Please describe your symptoms'),
});

const cancelAppointmentSchema = z.object({
  reason: z.string().optional(),
});

const rescheduleAppointmentSchema = z.object({
  newDate: z.string().min(1),
  newStartTime: z.string().min(1),
  newEndTime: z.string().min(1),
});

// ─── Visit Notes ───
const visitNoteSchema = z.object({
  clinicalNotes: z.string().min(1, 'Clinical notes are required'),
  diagnosis: z.string().optional(),
});

// ─── Prescription ───
const prescriptionSchema = z.object({
  medications: z.array(z.object({
    name: z.string().min(1),
    dosage: z.string().min(1),
    frequency: z.string().min(1),
    duration: z.string().min(1),
    instructions: z.string().optional(),
  })).min(1, 'At least one medication is required'),
  notes: z.string().optional(),
});

// ─── Query params ───
const dateQuerySchema = z.object({
  date: z.string().min(1, 'Date is required'),
});

const doctorSearchSchema = z.object({
  specialisation: z.string().optional(),
  search: z.string().optional(),
  page: z.string().optional(),
  limit: z.string().optional(),
});

module.exports = {
  registerSchema,
  loginSchema,
  refreshSchema,
  updateProfileSchema,
  changePasswordSchema,
  updateUserStatusSchema,
  createDoctorSchema,
  updateDoctorSchema,
  specialisationSchema,
  workingHoursSchema,
  leaveSchema,
  holdSlotSchema,
  confirmAppointmentSchema,
  cancelAppointmentSchema,
  rescheduleAppointmentSchema,
  visitNoteSchema,
  prescriptionSchema,
  dateQuerySchema,
  doctorSearchSchema,
};
