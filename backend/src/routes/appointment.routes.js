const express = require('express');
const { authenticate } = require('../middleware/auth');
const { authorize } = require('../middleware/rbac');
const { validate } = require('../middleware/validate');
const {
  holdSlotSchema, confirmAppointmentSchema,
  cancelAppointmentSchema, rescheduleAppointmentSchema,
  visitNoteSchema, prescriptionSchema,
} = require('../validators/schemas');
const appointmentService = require('../services/appointment.service');
const aiService = require('../services/ai.service');
const emailService = require('../services/email.service');
const calendarService = require('../services/calendar.service');
const prescriptionService = require('../services/prescription.service');
const prisma = require('../config/database');
const { asyncHandler, formatDate, formatTime } = require('../utils/helpers');
const { AppError } = require('../middleware/errorHandler');
const logger = require('../config/logger');

const router = express.Router();
router.use(authenticate);

// POST /api/appointments/hold — Patient holds a slot
router.post('/hold', authorize('PATIENT'), validate(holdSlotSchema), asyncHandler(async (req, res) => {
  const appointment = await appointmentService.holdSlot(req.user.patientId, req.body);
  res.status(201).json({ message: 'Slot held for 5 minutes', appointment, expiresAt: appointment.holdExpiresAt });
}));

// POST /api/appointments/:id/confirm — Patient confirms with symptoms
router.post('/:id/confirm', authorize('PATIENT'), validate(confirmAppointmentSchema), asyncHandler(async (req, res) => {
  const appointment = await appointmentService.confirmAppointment(
    req.params.id, req.user.patientId, req.body.symptoms
  );

  // Fire-and-forget: email, calendar, AI
  const doctorName = `${appointment.doctor.user.firstName} ${appointment.doctor.user.lastName}`;
  const patientName = `${appointment.patient.user.firstName} ${appointment.patient.user.lastName}`;
  const dateStr = formatDate(appointment.appointmentDate);
  const timeStr = formatTime(appointment.startTime);

  // Send confirmation emails
  const patientEmail = emailService.bookingConfirmation({
    patientName, doctorName,
    specialisation: appointment.doctor.specialisation?.name || '',
    date: dateStr, time: timeStr,
  });
  emailService.sendEmail({ to: appointment.patient.user.email, ...patientEmail })
    .catch(err => logger.error('Booking email to patient failed:', err.message));

  emailService.sendEmail({
    to: appointment.doctor.user.email,
    subject: `📋 New Appointment: ${patientName} — ${dateStr}`,
    html: `<p>New appointment with <strong>${patientName}</strong> on ${dateStr} at ${timeStr}.</p>`,
    text: `New appointment with ${patientName} on ${dateStr} at ${timeStr}.`,
  }).catch(err => logger.error('Booking email to doctor failed:', err.message));

  // Create calendar events
  const eventData = {
    summary: `Appointment: ${patientName} ↔ Dr. ${doctorName}`,
    description: `Healthcare appointment`,
    startTime: appointment.startTime.toISOString(),
    endTime: appointment.endTime.toISOString(),
  };
  calendarService.createEvent(appointment.patient.user.id, appointment.id, eventData)
    .catch(err => logger.error('Calendar event (patient) failed:', err.message));
  calendarService.createEvent(appointment.doctor.user.id, appointment.id, eventData)
    .catch(err => logger.error('Calendar event (doctor) failed:', err.message));

  // Generate AI pre-visit summary
  aiService.generatePreVisitSummary(appointment.id)
    .catch(err => logger.error('AI pre-visit generation failed:', err.message));

  // Create in-app notifications for patient and doctor
  prisma.notification.createMany({
    data: [
      {
        userId: appointment.patient.user.id,
        type: 'BOOKING_CONFIRMATION',
        channel: 'IN_APP',
        subject: 'Appointment Confirmed',
        body: `Confirmed appointment with Dr. ${doctorName} on ${dateStr} at ${timeStr}.`,
        status: 'SENT',
      },
      {
        userId: appointment.doctor.user.id,
        type: 'BOOKING_CONFIRMATION',
        channel: 'IN_APP',
        subject: 'New Appointment Scheduled',
        body: `New appointment with ${patientName} on ${dateStr} at ${timeStr}.`,
        status: 'SENT',
      },
    ],
  }).catch(err => logger.error('In-app booking notification failed:', err.message));

  res.json({ message: 'Appointment confirmed', appointment });
}));

// GET /api/appointments — List appointments
router.get('/', asyncHandler(async (req, res) => {
  const { status, page, limit } = req.query;
  const result = await appointmentService.getAppointments(req.user.id, req.user.role, {
    status, page: parseInt(page) || 1, limit: parseInt(limit) || 20,
  });
  res.json(result);
}));

// GET /api/appointments/:id — Get appointment detail
router.get('/:id', asyncHandler(async (req, res) => {
  const appointment = await appointmentService.getAppointmentById(req.params.id, req.user.id);
  res.json(appointment);
}));

// PUT /api/appointments/:id/cancel — Cancel
router.put('/:id/cancel', validate(cancelAppointmentSchema), asyncHandler(async (req, res) => {
  const appointment = await appointmentService.cancelAppointment(
    req.params.id, req.user.id, req.body.reason, req.user.role
  );

  // Send cancellation emails
  const doctorName = `${appointment.doctor.user.firstName} ${appointment.doctor.user.lastName}`;
  const patientName = `${appointment.patient.user.firstName} ${appointment.patient.user.lastName}`;
  const dateStr = formatDate(appointment.appointmentDate);
  const timeStr = formatTime(appointment.startTime);

  const template = emailService.cancellationNotice({
    recipientName: patientName, doctorName, patientName,
    date: dateStr, time: timeStr, reason: req.body.reason,
  });
  emailService.sendEmail({ to: appointment.patient.user.email, ...template })
    .catch(err => logger.error('Cancel email failed:', err.message));
  emailService.sendEmail({
    to: appointment.doctor.user.email,
    ...emailService.cancellationNotice({
      recipientName: `Dr. ${doctorName}`, doctorName, patientName,
      date: dateStr, time: timeStr, reason: req.body.reason,
    }),
  }).catch(err => logger.error('Cancel email to doctor failed:', err.message));

  // Delete calendar events
  calendarService.deleteEvent(appointment.patient.user.id, appointment.id)
    .catch(err => logger.error('Calendar delete (patient) failed:', err.message));
  calendarService.deleteEvent(appointment.doctor.user.id, appointment.id)
    .catch(err => logger.error('Calendar delete (doctor) failed:', err.message));

  prisma.notification.createMany({
    data: [
      {
        userId: appointment.patient.user.id,
        type: 'CANCELLATION',
        channel: 'IN_APP',
        subject: 'Appointment Cancelled',
        body: `Appointment with Dr. ${doctorName} on ${dateStr} at ${timeStr} was cancelled.`,
        status: 'SENT',
      },
      {
        userId: appointment.doctor.user.id,
        type: 'CANCELLATION',
        channel: 'IN_APP',
        subject: 'Appointment Cancelled',
        body: `Appointment with ${patientName} on ${dateStr} at ${timeStr} was cancelled.`,
        status: 'SENT',
      },
    ],
  }).catch(err => logger.error('In-app cancel notification failed:', err.message));

  res.json({ message: 'Appointment cancelled', appointment });
}));

// PUT /api/appointments/:id/reschedule — Reschedule
router.put('/:id/reschedule', authorize('PATIENT'), validate(rescheduleAppointmentSchema), asyncHandler(async (req, res) => {
  const { updatedAppt, oldAppt } = await appointmentService.rescheduleAppointment(
    req.params.id, req.user.patientId, req.body
  );

  const doctorName = `${updatedAppt.doctor.user.firstName} ${updatedAppt.doctor.user.lastName}`;
  const patientName = `${updatedAppt.patient.user.firstName} ${updatedAppt.patient.user.lastName}`;
  const oldDateStr = formatDate(oldAppt.appointmentDate);
  const oldTimeStr = formatTime(oldAppt.startTime);
  const newDateStr = formatDate(updatedAppt.appointmentDate);
  const newTimeStr = formatTime(updatedAppt.startTime);

  // Send reschedule emails
  const template = emailService.rescheduleNotice({
    recipientName: patientName, doctorName, patientName,
    oldDate: oldDateStr, oldTime: oldTimeStr, newDate: newDateStr, newTime: newTimeStr,
  });
  emailService.sendEmail({ to: updatedAppt.patient.user.email, ...template })
    .catch(err => logger.error('Reschedule email failed:', err.message));
  
  emailService.sendEmail({
    to: updatedAppt.doctor.user.email,
    ...emailService.rescheduleNotice({
      recipientName: `Dr. ${doctorName}`, doctorName, patientName,
      oldDate: oldDateStr, oldTime: oldTimeStr, newDate: newDateStr, newTime: newTimeStr,
    })
  }).catch(err => logger.error('Reschedule email to doctor failed:', err.message));

  // Update calendar events
  const eventData = {
    summary: `Appointment (Rescheduled): ${patientName} ↔ Dr. ${doctorName}`,
    description: `Rescheduled healthcare appointment`,
    startTime: updatedAppt.startTime.toISOString(),
    endTime: updatedAppt.endTime.toISOString(),
  };
  calendarService.updateEvent(updatedAppt.patient.user.id, updatedAppt.id, eventData)
    .catch(err => logger.error('Calendar reschedule (patient) failed:', err.message));
  calendarService.updateEvent(updatedAppt.doctor.user.id, updatedAppt.id, eventData)
    .catch(err => logger.error('Calendar reschedule (doctor) failed:', err.message));

  prisma.notification.createMany({
    data: [
      {
        userId: updatedAppt.patient.user.id,
        type: 'RESCHEDULE',
        channel: 'IN_APP',
        subject: 'Appointment Rescheduled',
        body: `Appointment with Dr. ${doctorName} moved from ${oldDateStr} ${oldTimeStr} to ${newDateStr} at ${newTimeStr}.`,
        status: 'SENT',
      },
      {
        userId: updatedAppt.doctor.user.id,
        type: 'RESCHEDULE',
        channel: 'IN_APP',
        subject: 'Appointment Rescheduled',
        body: `${patientName} rescheduled appointment to ${newDateStr} at ${newTimeStr}.`,
        status: 'SENT',
      },
    ],
  }).catch(err => logger.error('In-app reschedule notification failed:', err.message));

  res.json({ message: 'Appointment rescheduled', appointment: updatedAppt });
}));

// PUT /api/appointments/:id/complete — Doctor completes
router.put('/:id/complete', authorize('DOCTOR'), asyncHandler(async (req, res) => {
  const result = await appointmentService.completeAppointment(req.params.id, req.user.doctorId);
  res.json({ message: 'Appointment completed', appointment: result });
}));

// ─── Visit Notes ───

// POST /api/appointments/:id/visit-notes
router.post('/:id/visit-notes', authorize('DOCTOR'), validate(visitNoteSchema), asyncHandler(async (req, res) => {
  const appointment = await prisma.appointment.findUnique({ where: { id: req.params.id } });
  if (!appointment) throw new AppError('Appointment not found', 404);
  if (appointment.doctorId !== req.user.doctorId) throw new AppError('Not authorized', 403);
  if (!['CONFIRMED', 'COMPLETED'].includes(appointment.status)) {
    throw new AppError('Visit notes can only be added to confirmed or completed appointments', 400);
  }

  const visitNote = await prisma.visitNote.upsert({
    where: { appointmentId: req.params.id },
    update: {
      clinicalNotes: req.body.clinicalNotes,
      diagnosis: req.body.diagnosis || null,
    },
    create: {
      appointmentId: req.params.id,
      doctorId: req.user.doctorId,
      clinicalNotes: req.body.clinicalNotes,
      diagnosis: req.body.diagnosis || null,
    },
  });

  // Generate AI post-visit summary (fire-and-forget)
  aiService.generatePostVisitSummary(req.params.id, req.body.clinicalNotes)
    .catch(err => logger.error('AI post-visit generation failed:', err.message));

  res.status(201).json({ message: 'Visit notes saved', visitNote });
}));

// GET /api/appointments/:id/visit-notes
router.get('/:id/visit-notes', asyncHandler(async (req, res) => {
  await appointmentService.getAppointmentById(req.params.id, req.user.id);
  const note = await prisma.visitNote.findUnique({ where: { appointmentId: req.params.id } });
  res.json(note);
}));

// ─── Prescriptions ───

// POST /api/appointments/:id/prescriptions
router.post('/:id/prescriptions', authorize('DOCTOR'), validate(prescriptionSchema), asyncHandler(async (req, res) => {
  const prescription = await prescriptionService.createPrescription(
    req.params.id, req.user.doctorId, req.body
  );
  res.status(201).json({ message: 'Prescription created', prescription });
}));

// ─── AI Summaries ───

// GET /api/appointments/:id/ai-summary/:type
router.get('/:id/ai-summary/:type', asyncHandler(async (req, res) => {
  await appointmentService.getAppointmentById(req.params.id, req.user.id);
  const type = req.params.type.toUpperCase();
  if (!['PRE_VISIT', 'POST_VISIT'].includes(type)) {
    throw new AppError('Invalid summary type', 400);
  }
  const summary = await aiService.getSummary(req.params.id, type);
  res.json(summary);
}));

module.exports = router;
