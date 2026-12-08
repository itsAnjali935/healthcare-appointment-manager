const nodemailer = require('nodemailer');
const env = require('../config/env');
const logger = require('../config/logger');

class EmailService {
  constructor() {
    const hasValidSmtp =
      env.SMTP_USER &&
      env.SMTP_PASS &&
      !env.SMTP_USER.startsWith('your-') &&
      !env.SMTP_PASS.startsWith('your-');
    if (hasValidSmtp) {
      this.transporter = nodemailer.createTransport({
        host: env.SMTP_HOST,
        port: env.SMTP_PORT,
        secure: env.SMTP_PORT === 465,
        auth: { user: env.SMTP_USER, pass: env.SMTP_PASS },
      });
      logger.info('✅ Email transporter configured');
    } else {
      this.transporter = null;
      logger.warn('SMTP not configured. Emails will be logged to console.');
    }
  }

  async sendEmail({ to, subject, html, text }) {
    if (!this.transporter) {
      logger.info(`📧 [MOCK EMAIL] To: ${to} | Subject: ${subject}`);
      logger.debug(`Email body: ${text || html}`);
      return { messageId: `mock-${Date.now()}`, mock: true };
    }

    const info = await this.transporter.sendMail({
      from: env.EMAIL_FROM,
      to,
      subject,
      html,
      text,
    });

    logger.info(`Email sent to ${to}: ${info.messageId}`);
    return info;
  }

  // ─── Email templates ───

  bookingConfirmation({ patientName, doctorName, specialisation, date, time }) {
    return {
      subject: '✅ Appointment Confirmed — Healthcare Manager',
      html: `
        <div style="font-family: 'Segoe UI', sans-serif; max-width: 600px; margin: 0 auto; padding: 20px;">
          <div style="background: linear-gradient(135deg, #0ea5e9, #6366f1); padding: 30px; border-radius: 12px; color: white; text-align: center;">
            <h1 style="margin: 0;">Appointment Confirmed ✓</h1>
          </div>
          <div style="padding: 24px; background: #f8fafc; border-radius: 0 0 12px 12px;">
            <p>Dear <strong>${patientName}</strong>,</p>
            <p>Your appointment has been successfully booked:</p>
            <table style="width: 100%; border-collapse: collapse; margin: 16px 0;">
              <tr><td style="padding: 8px; color: #64748b;">Doctor</td><td style="padding: 8px;"><strong>Dr. ${doctorName}</strong></td></tr>
              <tr><td style="padding: 8px; color: #64748b;">Specialisation</td><td style="padding: 8px;">${specialisation}</td></tr>
              <tr><td style="padding: 8px; color: #64748b;">Date</td><td style="padding: 8px;">${date}</td></tr>
              <tr><td style="padding: 8px; color: #64748b;">Time</td><td style="padding: 8px;">${time}</td></tr>
            </table>
            <p style="color: #64748b; font-size: 14px;">If you need to cancel or reschedule, please do so at least 24 hours in advance.</p>
          </div>
        </div>
      `,
      text: `Appointment Confirmed\nDoctor: Dr. ${doctorName}\nSpecialisation: ${specialisation}\nDate: ${date}\nTime: ${time}`,
    };
  }

  appointmentReminder({ patientName, doctorName, date, time }) {
    return {
      subject: '🔔 Appointment Reminder — Healthcare Manager',
      html: `
        <div style="font-family: 'Segoe UI', sans-serif; max-width: 600px; margin: 0 auto; padding: 20px;">
          <div style="background: linear-gradient(135deg, #f59e0b, #ef4444); padding: 30px; border-radius: 12px; color: white; text-align: center;">
            <h1 style="margin: 0;">Appointment Reminder</h1>
          </div>
          <div style="padding: 24px; background: #f8fafc; border-radius: 0 0 12px 12px;">
            <p>Dear <strong>${patientName}</strong>,</p>
            <p>This is a reminder that you have an upcoming appointment:</p>
            <p><strong>Dr. ${doctorName}</strong> — ${date} at ${time}</p>
            <p>Please arrive 10 minutes early.</p>
          </div>
        </div>
      `,
      text: `Reminder: Appointment with Dr. ${doctorName} on ${date} at ${time}`,
    };
  }

  cancellationNotice({ recipientName, doctorName, patientName, date, time, reason }) {
    return {
      subject: '❌ Appointment Cancelled — Healthcare Manager',
      html: `
        <div style="font-family: 'Segoe UI', sans-serif; max-width: 600px; margin: 0 auto; padding: 20px;">
          <div style="background: linear-gradient(135deg, #ef4444, #dc2626); padding: 30px; border-radius: 12px; color: white; text-align: center;">
            <h1 style="margin: 0;">Appointment Cancelled</h1>
          </div>
          <div style="padding: 24px; background: #f8fafc; border-radius: 0 0 12px 12px;">
            <p>Dear <strong>${recipientName}</strong>,</p>
            <p>The following appointment has been cancelled:</p>
            <p>Patient: ${patientName} | Doctor: Dr. ${doctorName}</p>
            <p>Date: ${date} at ${time}</p>
            ${reason ? `<p>Reason: ${reason}</p>` : ''}
          </div>
        </div>
      `,
      text: `Appointment cancelled. Doctor: ${doctorName}, Date: ${date} ${time}. Reason: ${reason || 'N/A'}`,
    };
  }

  rescheduleNotice({ recipientName, doctorName, patientName, oldDate, oldTime, newDate, newTime }) {
    return {
      subject: '🔄 Appointment Rescheduled — Healthcare Manager',
      html: `
        <div style="font-family: 'Segoe UI', sans-serif; max-width: 600px; margin: 0 auto; padding: 20px;">
          <div style="background: linear-gradient(135deg, #3b82f6, #2563eb); padding: 30px; border-radius: 12px; color: white; text-align: center;">
            <h1 style="margin: 0;">Appointment Rescheduled</h1>
          </div>
          <div style="padding: 24px; background: #f8fafc; border-radius: 0 0 12px 12px;">
            <p>Dear <strong>${recipientName}</strong>,</p>
            <p>The following appointment has been rescheduled:</p>
            <p>Patient: ${patientName} | Doctor: Dr. ${doctorName}</p>
            <p style="text-decoration: line-through; color: #64748b;">Old Time: ${oldDate} at ${oldTime}</p>
            <p><strong>New Time: ${newDate} at ${newTime}</strong></p>
          </div>
        </div>
      `,
      text: `Appointment rescheduled. Doctor: Dr. ${doctorName}, Patient: ${patientName}. New Time: ${newDate} ${newTime}`,
    };
  }

  leaveNotification({ patientName, doctorName, date, appointmentTime }) {
    return {
      subject: '⚠️ Doctor Leave — Appointment Affected — Healthcare Manager',
      html: `
        <div style="font-family: 'Segoe UI', sans-serif; max-width: 600px; margin: 0 auto; padding: 20px;">
          <div style="background: linear-gradient(135deg, #f59e0b, #d97706); padding: 30px; border-radius: 12px; color: white; text-align: center;">
            <h1 style="margin: 0;">Appointment Affected</h1>
          </div>
          <div style="padding: 24px; background: #f8fafc; border-radius: 0 0 12px 12px;">
            <p>Dear <strong>${patientName}</strong>,</p>
            <p>Dr. <strong>${doctorName}</strong> has taken leave on <strong>${date}</strong>.</p>
            <p>Your appointment at <strong>${appointmentTime}</strong> has been affected. Please reschedule at your convenience.</p>
          </div>
        </div>
      `,
      text: `Dr. ${doctorName} is on leave on ${date}. Your appointment at ${appointmentTime} is affected. Please reschedule.`,
    };
  }

  medicationReminder({ patientName, medicationName, dosage, instructions }) {
    return {
      subject: `💊 Medication Reminder: ${medicationName} — Healthcare Manager`,
      html: `
        <div style="font-family: 'Segoe UI', sans-serif; max-width: 600px; margin: 0 auto; padding: 20px;">
          <div style="background: linear-gradient(135deg, #10b981, #059669); padding: 30px; border-radius: 12px; color: white; text-align: center;">
            <h1 style="margin: 0;">💊 Medication Reminder</h1>
          </div>
          <div style="padding: 24px; background: #f8fafc; border-radius: 0 0 12px 12px;">
            <p>Dear <strong>${patientName}</strong>,</p>
            <p>Time to take your medication:</p>
            <p><strong>${medicationName}</strong> — ${dosage}</p>
            ${instructions ? `<p>Instructions: ${instructions}</p>` : ''}
          </div>
        </div>
      `,
      text: `Medication Reminder: ${medicationName} — ${dosage}. ${instructions || ''}`,
    };
  }
}

module.exports = new EmailService();
