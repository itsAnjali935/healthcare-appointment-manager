const express = require('express');
const { authenticate } = require('../middleware/auth');
const { authorize } = require('../middleware/rbac');
const { validate } = require('../middleware/validate');
const {
  createDoctorSchema, updateDoctorSchema, specialisationSchema,
  workingHoursSchema, leaveSchema,
} = require('../validators/schemas');
const prisma = require('../config/database');
const bcrypt = require('bcryptjs');
const leaveService = require('../services/leave.service');
const emailService = require('../services/email.service');
const { asyncHandler, formatDate, formatTime } = require('../utils/helpers');
const { AppError } = require('../middleware/errorHandler');
const logger = require('../config/logger');

const router = express.Router();
router.use(authenticate, authorize('ADMIN'));

// ─── Doctor CRUD ───

// GET /api/admin/doctors
router.get('/doctors', asyncHandler(async (req, res) => {
  const doctors = await prisma.doctor.findMany({
    include: {
      user: { select: { firstName: true, lastName: true, email: true, phone: true, isActive: true } },
      specialisation: true,
      workingHours: { orderBy: { dayOfWeek: 'asc' } },
    },
    orderBy: { user: { firstName: 'asc' } },
  });
  res.json(doctors);
}));

// POST /api/admin/doctors
router.post('/doctors', validate(createDoctorSchema), asyncHandler(async (req, res) => {
  const { email, password, firstName, lastName, phone, specialisationId, licenseNumber, bio } = req.body;

  const existing = await prisma.user.findUnique({ where: { email } });
  if (existing) throw new AppError('Email already registered', 409);

  const passwordHash = await bcrypt.hash(password, 12);

  const user = await prisma.user.create({
    data: {
      email, passwordHash, role: 'DOCTOR', firstName, lastName, phone,
      doctor: { create: { specialisationId, licenseNumber, bio } },
    },
    include: { doctor: { include: { specialisation: true } } },
  });

  logger.info(`Admin created doctor: ${email}`);
  res.status(201).json({ message: 'Doctor created', doctor: user });
}));

// PUT /api/admin/doctors/:id
router.put('/doctors/:id', validate(updateDoctorSchema), asyncHandler(async (req, res) => {
  const { firstName, lastName, phone, specialisationId, licenseNumber, bio, isActive } = req.body;
  const doctor = await prisma.doctor.findUnique({ where: { id: req.params.id }, include: { user: true } });
  if (!doctor) throw new AppError('Doctor not found', 404);

  await prisma.$transaction([
    prisma.user.update({
      where: { id: doctor.userId },
      data: {
        ...(firstName && { firstName }),
        ...(lastName && { lastName }),
        ...(phone !== undefined && { phone }),
      },
    }),
    prisma.doctor.update({
      where: { id: req.params.id },
      data: {
        ...(specialisationId && { specialisationId }),
        ...(licenseNumber && { licenseNumber }),
        ...(bio !== undefined && { bio }),
        ...(isActive !== undefined && { isActive }),
      },
    }),
  ]);

  const updated = await prisma.doctor.findUnique({
    where: { id: req.params.id },
    include: { user: { select: { firstName: true, lastName: true, email: true, phone: true } }, specialisation: true },
  });

  res.json({ message: 'Doctor updated', doctor: updated });
}));

// DELETE /api/admin/doctors/:id (soft delete)
router.delete('/doctors/:id', asyncHandler(async (req, res) => {
  await prisma.doctor.update({ where: { id: req.params.id }, data: { isActive: false } });
  await prisma.user.update({
    where: { id: (await prisma.doctor.findUnique({ where: { id: req.params.id } })).userId },
    data: { isActive: false },
  });
  res.json({ message: 'Doctor deactivated' });
}));

// ─── Specialisations ───

// GET /api/admin/specialisations
router.get('/specialisations', asyncHandler(async (req, res) => {
  const specs = await prisma.specialisation.findMany({
    include: { _count: { select: { doctors: true } } },
    orderBy: { name: 'asc' },
  });
  res.json(specs);
}));

// POST /api/admin/specialisations
router.post('/specialisations', validate(specialisationSchema), asyncHandler(async (req, res) => {
  const spec = await prisma.specialisation.create({ data: req.body });
  res.status(201).json(spec);
}));

// PUT /api/admin/specialisations/:id
router.put('/specialisations/:id', validate(specialisationSchema), asyncHandler(async (req, res) => {
  const spec = await prisma.specialisation.update({ where: { id: req.params.id }, data: req.body });
  res.json(spec);
}));

// DELETE /api/admin/specialisations/:id
router.delete('/specialisations/:id', asyncHandler(async (req, res) => {
  await prisma.specialisation.delete({ where: { id: req.params.id } });
  res.json({ message: 'Specialisation deleted' });
}));

// ─── Working Hours ───

// GET /api/admin/doctors/:id/working-hours
router.get('/doctors/:id/working-hours', asyncHandler(async (req, res) => {
  const hours = await prisma.doctorWorkingHours.findMany({
    where: { doctorId: req.params.id },
    orderBy: { dayOfWeek: 'asc' },
  });
  res.json(hours);
}));

// POST /api/admin/doctors/:id/working-hours
router.post('/doctors/:id/working-hours', validate(workingHoursSchema), asyncHandler(async (req, res) => {
  const hours = await prisma.doctorWorkingHours.create({
    data: { doctorId: req.params.id, ...req.body },
  });
  res.status(201).json(hours);
}));

// PUT /api/admin/doctors/:doctorId/working-hours/:whId
router.put('/doctors/:doctorId/working-hours/:whId', validate(workingHoursSchema), asyncHandler(async (req, res) => {
  const hours = await prisma.doctorWorkingHours.update({
    where: { id: req.params.whId },
    data: req.body,
  });
  res.json(hours);
}));

// DELETE /api/admin/doctors/:doctorId/working-hours/:whId
router.delete('/doctors/:doctorId/working-hours/:whId', asyncHandler(async (req, res) => {
  await prisma.doctorWorkingHours.delete({ where: { id: req.params.whId } });
  res.json({ message: 'Working hours deleted' });
}));

// ─── Leave ───

// GET /api/admin/doctors/:id/leave
router.get('/doctors/:id/leave', asyncHandler(async (req, res) => {
  const leaves = await leaveService.getLeaves(req.params.id);
  res.json(leaves);
}));

// POST /api/admin/doctors/:id/leave
router.post('/doctors/:id/leave', validate(leaveSchema), asyncHandler(async (req, res) => {
  const doctor = await prisma.doctor.findUnique({
    where: { id: req.params.id },
    include: { user: { select: { firstName: true, lastName: true } } },
  });
  if (!doctor) throw new AppError('Doctor not found', 404);

  const result = await leaveService.addLeave(req.params.id, req.body.leaveDate, req.body.reason);

  // Send notification emails to affected patients (fire-and-forget)
  for (const appt of result.affectedAppointments) {
    const template = emailService.leaveNotification({
      patientName: `${appt.patient.user.firstName} ${appt.patient.user.lastName}`,
      doctorName: `${doctor.user.firstName} ${doctor.user.lastName}`,
      date: formatDate(req.body.leaveDate),
      appointmentTime: formatTime(appt.startTime),
    });

    emailService.sendEmail({
      to: appt.patient.user.email,
      ...template,
    }).catch(err => logger.error('Leave notification email failed:', err.message));
  }

  res.status(201).json({
    message: 'Leave added',
    leave: result.leave,
    affectedAppointments: result.affectedAppointments.length,
  });
}));

// DELETE /api/admin/doctors/:doctorId/leave/:leaveId
router.delete('/doctors/:doctorId/leave/:leaveId', asyncHandler(async (req, res) => {
  await leaveService.removeLeave(req.params.leaveId);
  res.json({ message: 'Leave removed' });
}));

// ─── Dashboard stats ───
router.get('/stats', asyncHandler(async (req, res) => {
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const tomorrow = new Date(today);
  tomorrow.setDate(tomorrow.getDate() + 1);

  const [totalDoctors, totalPatients, todayAppointments, totalAppointments] = await Promise.all([
    prisma.doctor.count({ where: { isActive: true } }),
    prisma.patient.count(),
    prisma.appointment.count({ where: { appointmentDate: { gte: today, lt: tomorrow }, status: 'CONFIRMED' } }),
    prisma.appointment.count(),
  ]);

  res.json({ totalDoctors, totalPatients, todayAppointments, totalAppointments });
}));

module.exports = router;
