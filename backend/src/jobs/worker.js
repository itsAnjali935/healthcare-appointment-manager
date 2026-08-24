/**
 * Background job worker for:
 * - Expired hold cleanup (every 1 min)
 * - Appointment reminders (every 15 min)
 * - Medication reminders (every 5 min)
 * - Failed email retries (every 10 min)
 */
const env = require('../config/env');
const logger = require('../config/logger');
const prisma = require('../config/database');
const appointmentService = require('../services/appointment.service');
const emailService = require('../services/email.service');
const { formatDate, formatTime } = require('../utils/helpers');

let useRedis = false;
let Queue, Worker;

try {
  const bullmq = require('bullmq');
  Queue = bullmq.Queue;
  Worker = bullmq.Worker;
  const { getRedisConnection } = require('../config/redis');
  const conn = getRedisConnection();
  if (conn) useRedis = true;
} catch {
  logger.info('BullMQ/Redis not available. Using in-process scheduling.');
}

// ─── In-process fallback scheduler ───

async function cleanupExpiredHolds() {
  try {
    const count = await appointmentService.cleanupExpiredHolds();
    if (count > 0) logger.info(`Hold cleanup: ${count} expired holds cleared`);
  } catch (err) {
    logger.error('Hold cleanup error:', err.message);
  }
}

async function processAppointmentReminders() {
  try {
    const tomorrow = new Date();
    tomorrow.setDate(tomorrow.getDate() + 1);
    const dayAfter = new Date(tomorrow);
    dayAfter.setDate(dayAfter.getDate() + 1);

    const upcoming = await prisma.appointment.findMany({
      where: {
        status: 'CONFIRMED',
        appointmentDate: { gte: tomorrow, lt: dayAfter },
      },
      include: {
        patient: { include: { user: { select: { firstName: true, lastName: true, email: true } } } },
        doctor: { include: { user: { select: { firstName: true, lastName: true } } } },
      },
    });

    for (const appt of upcoming) {
      const template = emailService.appointmentReminder({
        patientName: `${appt.patient.user.firstName} ${appt.patient.user.lastName}`,
        doctorName: `${appt.doctor.user.firstName} ${appt.doctor.user.lastName}`,
        date: formatDate(appt.appointmentDate),
        time: formatTime(appt.startTime),
      });

      emailService.sendEmail({ to: appt.patient.user.email, ...template })
        .catch(err => logger.error(`Reminder email failed for ${appt.id}:`, err.message));
    }

    if (upcoming.length > 0) {
      logger.info(`Sent ${upcoming.length} appointment reminders`);
    }
  } catch (err) {
    logger.error('Appointment reminder error:', err.message);
  }
}

async function processMedicationReminders() {
  try {
    const now = new Date();
    const windowEnd = new Date(now.getTime() + 5 * 60 * 1000); // 5 min window

    const due = await prisma.medicationReminder.findMany({
      where: {
        status: 'PENDING',
        scheduledAt: { lte: windowEnd },
      },
      include: {
        patient: { include: { user: { select: { firstName: true, lastName: true, email: true } } } },
        prescription: true,
      },
      take: 50,
    });

    for (const reminder of due) {
      try {
        const med = (reminder.prescription.medications || []).find(m => m.name === reminder.medicationName);
        const template = emailService.medicationReminder({
          patientName: `${reminder.patient.user.firstName} ${reminder.patient.user.lastName}`,
          medicationName: reminder.medicationName,
          dosage: med?.dosage || '',
          instructions: med?.instructions || '',
        });

        await emailService.sendEmail({ to: reminder.patient.user.email, ...template });
        await prisma.medicationReminder.update({
          where: { id: reminder.id },
          data: { status: 'SENT' },
        });
      } catch (err) {
        await prisma.medicationReminder.update({
          where: { id: reminder.id },
          data: { retryCount: { increment: 1 }, status: reminder.retryCount >= 2 ? 'FAILED' : 'PENDING' },
        });
        logger.error(`Medication reminder ${reminder.id} failed:`, err.message);
      }
    }

    if (due.length > 0) logger.info(`Processed ${due.length} medication reminders`);
  } catch (err) {
    logger.error('Medication reminder error:', err.message);
  }
}

async function retryFailedEmails() {
  try {
    const failed = await prisma.notification.findMany({
      where: { status: 'FAILED', retryCount: { lt: 3 } },
      include: { user: { select: { email: true } } },
      take: 20,
    });

    for (const notif of failed) {
      try {
        await emailService.sendEmail({
          to: notif.user.email,
          subject: notif.subject,
          html: notif.body,
          text: notif.body,
        });

        await prisma.notification.update({
          where: { id: notif.id },
          data: { status: 'SENT', sentAt: new Date() },
        });
      } catch (err) {
        await prisma.notification.update({
          where: { id: notif.id },
          data: { retryCount: { increment: 1 }, errorMessage: err.message },
        });
      }
    }

    if (failed.length > 0) logger.info(`Retried ${failed.length} failed emails`);
  } catch (err) {
    logger.error('Email retry error:', err.message);
  }
}

// ─── Start workers ───

function startInProcessWorkers() {
  logger.info('🔧 Starting in-process background workers...');

  // Cleanup expired holds every 60 seconds
  setInterval(cleanupExpiredHolds, 60 * 1000);

  // Appointment reminders every 15 minutes
  setInterval(processAppointmentReminders, 15 * 60 * 1000);

  // Medication reminders every 5 minutes
  setInterval(processMedicationReminders, 5 * 60 * 1000);

  // Failed email retries every 10 minutes
  setInterval(retryFailedEmails, 10 * 60 * 1000);

  // Run immediately on startup
  cleanupExpiredHolds();
  processAppointmentReminders();

  logger.info('✅ Background workers started (in-process mode)');
}

// ─── Main ───
startInProcessWorkers();
logger.info('🎯 Worker process running. Press Ctrl+C to stop.');

// Graceful shutdown
process.on('SIGTERM', async () => {
  logger.info('Shutting down workers...');
  await prisma.$disconnect();
  process.exit(0);
});

process.on('SIGINT', async () => {
  logger.info('Shutting down workers...');
  await prisma.$disconnect();
  process.exit(0);
});
