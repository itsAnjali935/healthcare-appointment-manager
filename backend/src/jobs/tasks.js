const env = require('../config/env');
const logger = require('../config/logger');
const prisma = require('../config/database');
const appointmentService = require('../services/appointment.service');
const emailService = require('../services/email.service');
const { formatDate, formatTime } = require('../utils/helpers');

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
    const todayStr = new Date().toISOString().split('T')[0];
    const tomorrow = new Date(`${todayStr}T00:00:00.000Z`);
    tomorrow.setUTCDate(tomorrow.getUTCDate() + 1);
    const dayAfter = new Date(tomorrow);
    dayAfter.setUTCDate(dayAfter.getUTCDate() + 1);

    const upcoming = await prisma.appointment.findMany({
      where: {
        status: 'CONFIRMED',
        appointmentDate: { gte: tomorrow, lt: dayAfter },
      },
      include: {
        patient: { include: { user: { select: { id: true, firstName: true, lastName: true, email: true } } } },
        doctor: { include: { user: { select: { firstName: true, lastName: true } } } },
      },
    });

    const recentWindow = new Date(Date.now() - 20 * 60 * 60 * 1000);
    let sentCount = 0;

    for (const appt of upcoming) {
      const dateStr = formatDate(appt.appointmentDate);
      const timeStr = formatTime(appt.startTime);
      const template = emailService.appointmentReminder({
        patientName: `${appt.patient.user.firstName} ${appt.patient.user.lastName}`,
        doctorName: `${appt.doctor.user.firstName} ${appt.doctor.user.lastName}`,
        date: dateStr,
        time: timeStr,
      });

      const alreadySent = await prisma.notification.findFirst({
        where: {
          userId: appt.patient.user.id,
          type: 'APPOINTMENT_REMINDER',
          body: { contains: appt.id },
          createdAt: { gte: recentWindow },
        },
      });
      if (alreadySent) continue;

      try {
        await emailService.sendEmail({ to: appt.patient.user.email, ...template });
        await prisma.notification.create({
          data: {
            userId: appt.patient.user.id,
            type: 'APPOINTMENT_REMINDER',
            channel: 'EMAIL',
            subject: template.subject,
            body: `${template.text} [appt:${appt.id}]`,
            status: 'SENT',
            sentAt: new Date(),
          },
        });
        sentCount += 1;
      } catch (err) {
        logger.error(`Reminder email failed for ${appt.id}:`, err.message);
      }
    }

    if (sentCount > 0) {
      logger.info(`Sent ${sentCount} appointment reminders`);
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

module.exports = {
  cleanupExpiredHolds,
  processAppointmentReminders,
  processMedicationReminders,
  retryFailedEmails
};
