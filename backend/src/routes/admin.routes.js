const express = require('express');
const { authenticate } = require('../middleware/auth');
const { authorize } = require('../middleware/rbac');
const { validate } = require('../middleware/validate');
const {
  createDoctorSchema, updateDoctorSchema, specialisationSchema,
  workingHoursSchema, leaveSchema, updateUserStatusSchema,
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
  const normalizedEmail = email.trim().toLowerCase();

  const existing = await prisma.user.findUnique({ where: { email: normalizedEmail } });
  if (existing) throw new AppError('Email already registered', 409);

  const passwordHash = await bcrypt.hash(password, 12);

  const user = await prisma.user.create({
    data: {
      email: normalizedEmail,
      passwordHash,
      role: 'DOCTOR',
      firstName: firstName.trim(),
      lastName: lastName.trim(),
      phone: phone || null,
      doctor: { create: { specialisationId, licenseNumber: licenseNumber.trim(), bio: bio || null } },
    },
    select: {
      id: true,
      email: true,
      role: true,
      firstName: true,
      lastName: true,
      phone: true,
      isActive: true,
      doctor: { include: { specialisation: true } },
    },
  });

  logger.info(`Admin created doctor: ${normalizedEmail}`);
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
        ...(firstName !== undefined && { firstName: firstName.trim() }),
        ...(lastName !== undefined && { lastName: lastName.trim() }),
        ...(phone !== undefined && { phone: phone || null }),
        ...(isActive !== undefined && { isActive }),
      },
    }),
    prisma.doctor.update({
      where: { id: req.params.id },
      data: {
        ...(specialisationId && { specialisationId }),
        ...(licenseNumber && { licenseNumber: licenseNumber.trim() }),
        ...(bio !== undefined && { bio: bio || null }),
        ...(isActive !== undefined && { isActive }),
      },
    }),
  ]);

  const updated = await prisma.doctor.findUnique({
    where: { id: req.params.id },
    include: { user: { select: { firstName: true, lastName: true, email: true, phone: true, isActive: true } }, specialisation: true },
  });

  res.json({ message: 'Doctor updated', doctor: updated });
}));

// DELETE /api/admin/doctors/:id (soft delete)
router.delete('/doctors/:id', asyncHandler(async (req, res) => {
  const doctor = await prisma.doctor.findUnique({ where: { id: req.params.id } });
  if (!doctor) throw new AppError('Doctor not found', 404);

  await prisma.$transaction([
    prisma.doctor.update({ where: { id: req.params.id }, data: { isActive: false } }),
    prisma.user.update({ where: { id: doctor.userId }, data: { isActive: false } }),
  ]);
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
  const existing = await prisma.doctorWorkingHours.findFirst({
    where: { id: req.params.whId, doctorId: req.params.doctorId },
  });
  if (!existing) throw new AppError('Working hours entry not found', 404);

  const hours = await prisma.doctorWorkingHours.update({
    where: { id: req.params.whId },
    data: req.body,
  });
  res.json(hours);
}));

// DELETE /api/admin/doctors/:doctorId/working-hours/:whId
router.delete('/doctors/:doctorId/working-hours/:whId', asyncHandler(async (req, res) => {
  const existing = await prisma.doctorWorkingHours.findFirst({
    where: { id: req.params.whId, doctorId: req.params.doctorId },
  });
  if (!existing) throw new AppError('Working hours entry not found', 404);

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

    prisma.notification.create({
      data: {
        userId: appt.patient.user.id,
        type: 'LEAVE_NOTIFICATION',
        channel: 'IN_APP',
        subject: 'Doctor Leave — Appointment Cancelled',
        body: `Dr. ${doctor.user.firstName} ${doctor.user.lastName} is on leave on ${formatDate(req.body.leaveDate)}. Your ${formatTime(appt.startTime)} appointment was cancelled.`,
        status: 'SENT',
      },
    }).catch(err => logger.error('In-app leave notification failed:', err.message));
  }

  res.status(201).json({
    message: 'Leave added',
    leave: result.leave,
    affectedAppointments: result.affectedAppointments.length,
  });
}));

// DELETE /api/admin/doctors/:doctorId/leave/:leaveId
router.delete('/doctors/:doctorId/leave/:leaveId', asyncHandler(async (req, res) => {
  const existing = await prisma.doctorLeave.findFirst({
    where: { id: req.params.leaveId, doctorId: req.params.doctorId },
  });
  if (!existing) throw new AppError('Leave entry not found', 404);

  await leaveService.removeLeave(req.params.leaveId);
  res.json({ message: 'Leave removed' });
}));

// ─── User Management ───

// GET /api/admin/users
router.get('/users', asyncHandler(async (req, res) => {
  const { role, search } = req.query;
  const where = {};
  if (role && ['PATIENT', 'DOCTOR', 'ADMIN'].includes(role)) {
    where.role = role;
  }
  if (search && search.trim()) {
    const q = search.trim();
    where.OR = [
      { firstName: { contains: q, mode: 'insensitive' } },
      { lastName: { contains: q, mode: 'insensitive' } },
      { email: { contains: q, mode: 'insensitive' } },
    ];
  }

  const users = await prisma.user.findMany({
    where,
    select: {
      id: true,
      email: true,
      role: true,
      firstName: true,
      lastName: true,
      phone: true,
      isActive: true,
      createdAt: true,
      patient: { select: { id: true, gender: true, dateOfBirth: true } },
      doctor: { select: { id: true, licenseNumber: true, isActive: true, specialisation: { select: { name: true } } } },
    },
    orderBy: { createdAt: 'desc' },
  });

  res.json(users);
}));

// PUT /api/admin/users/:id/status
router.put('/users/:id/status', validate(updateUserStatusSchema), asyncHandler(async (req, res) => {
  if (req.params.id === req.user.id && !req.body.isActive) {
    throw new AppError('You cannot deactivate your own account', 400);
  }

  const user = await prisma.user.findUnique({
    where: { id: req.params.id },
    include: { doctor: true },
  });
  if (!user) throw new AppError('User not found', 404);

  await prisma.$transaction(async (tx) => {
    await tx.user.update({
      where: { id: req.params.id },
      data: { isActive: req.body.isActive },
    });
    if (user.doctor) {
      await tx.doctor.update({
        where: { id: user.doctor.id },
        data: { isActive: req.body.isActive },
      });
    }
  });

  res.json({ message: `User ${req.body.isActive ? 'activated' : 'deactivated'}` });
}));

// ─── Dashboard stats ───
router.get('/stats', asyncHandler(async (req, res) => {
  const todayStr = new Date().toISOString().split('T')[0];
  const today = new Date(`${todayStr}T00:00:00.000Z`);
  const tomorrow = new Date(today);
  tomorrow.setUTCDate(tomorrow.getUTCDate() + 1);

  const [
    totalDoctors,
    totalPatients,
    todayAppointments,
    totalAppointments,
    confirmedAppointments,
    completedAppointments,
    cancelledAppointments,
  ] = await Promise.all([
    prisma.doctor.count({ where: { isActive: true } }),
    prisma.patient.count(),
    prisma.appointment.count({ where: { appointmentDate: { gte: today, lt: tomorrow }, status: 'CONFIRMED' } }),
    prisma.appointment.count(),
    prisma.appointment.count({ where: { status: 'CONFIRMED' } }),
    prisma.appointment.count({ where: { status: 'COMPLETED' } }),
    prisma.appointment.count({ where: { status: 'CANCELLED' } }),
  ]);

  res.json({
    totalDoctors,
    totalPatients,
    todayAppointments,
    totalAppointments,
    confirmedAppointments,
    completedAppointments,
    cancelledAppointments,
  });
}));

module.exports = router;
