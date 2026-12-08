const { google } = require('googleapis');
const prisma = require('../config/database');
const env = require('../config/env');
const logger = require('../config/logger');

class CalendarService {
  constructor() {
    this.enabled = Boolean(
      env.GOOGLE_CLIENT_ID &&
      env.GOOGLE_CLIENT_SECRET &&
      !env.GOOGLE_CLIENT_ID.startsWith('your-') &&
      !env.GOOGLE_CLIENT_SECRET.startsWith('your-')
    );
    if (this.enabled) {
      logger.info('✅ Google Calendar integration enabled');
    } else {
      logger.warn('Google Calendar credentials not set. Calendar integration disabled.');
    }
  }

  _getOAuth2Client() {
    return new google.auth.OAuth2(
      env.GOOGLE_CLIENT_ID,
      env.GOOGLE_CLIENT_SECRET,
      env.GOOGLE_REDIRECT_URI
    );
  }

  /**
   * Generate OAuth consent URL.
   */
  getAuthUrl(userId) {
    const client = this._getOAuth2Client();
    return client.generateAuthUrl({
      access_type: 'offline',
      scope: ['https://www.googleapis.com/auth/calendar'],
      state: userId,
      prompt: 'consent',
    });
  }

  /**
   * Handle OAuth callback and store tokens.
   */
  async handleCallback(code, userId) {
    const client = this._getOAuth2Client();
    const { tokens } = await client.getToken(code);

    await prisma.user.update({
      where: { id: userId },
      data: { googleCalendarRefreshToken: tokens.refresh_token },
    });

    logger.info(`Google Calendar connected for user ${userId}`);
    return tokens;
  }

  /**
   * Create a calendar event for a user.
   */
  async createEvent(userId, appointmentId, eventData) {
    if (!this.enabled) {
      logger.info(`[MOCK CALENDAR] Create event for user ${userId}`);
      return this._createRecord(appointmentId, userId, 'mock-event-id', 'CREATED');
    }

    try {
      const calendar = await this._getCalendar(userId);
      if (!calendar) {
        return this._createRecord(appointmentId, userId, null, 'FAILED', 'Calendar not connected');
      }

      const event = await calendar.events.insert({
        calendarId: 'primary',
        resource: {
          summary: eventData.summary,
          description: eventData.description,
          start: { dateTime: eventData.startTime, timeZone: 'UTC' },
          end: { dateTime: eventData.endTime, timeZone: 'UTC' },
          reminders: { useDefault: false, overrides: [{ method: 'popup', minutes: 30 }] },
        },
      });

      return this._createRecord(appointmentId, userId, event.data.id, 'CREATED');
    } catch (err) {
      logger.error(`Calendar event creation failed for user ${userId}:`, err.message);
      return this._createRecord(appointmentId, userId, null, 'FAILED', err.message);
    }
  }

  /**
   * Update a calendar event.
   */
  async updateEvent(userId, appointmentId, eventData) {
    if (!this.enabled) {
      logger.info(`[MOCK CALENDAR] Update event for user ${userId}`);
      return null;
    }

    try {
      const record = await prisma.calendarEvent.findFirst({
        where: { appointmentId, userId, status: { in: ['CREATED', 'UPDATED'] } },
      });
      if (!record || !record.googleEventId) return null;

      const calendar = await this._getCalendar(userId);
      if (!calendar) return null;

      await calendar.events.update({
        calendarId: 'primary',
        eventId: record.googleEventId,
        resource: {
          summary: eventData.summary,
          description: eventData.description,
          start: { dateTime: eventData.startTime, timeZone: 'UTC' },
          end: { dateTime: eventData.endTime, timeZone: 'UTC' },
        },
      });

      return prisma.calendarEvent.update({
        where: { id: record.id },
        data: { status: 'UPDATED' },
      });
    } catch (err) {
      logger.error(`Calendar event update failed:`, err.message);
      return null;
    }
  }

  /**
   * Delete a calendar event.
   */
  async deleteEvent(userId, appointmentId) {
    if (!this.enabled) {
      logger.info(`[MOCK CALENDAR] Delete event for user ${userId}`);
      return null;
    }

    try {
      const record = await prisma.calendarEvent.findFirst({
        where: { appointmentId, userId, status: { in: ['CREATED', 'UPDATED'] } },
      });
      if (!record || !record.googleEventId) return null;

      const calendar = await this._getCalendar(userId);
      if (!calendar) return null;

      await calendar.events.delete({
        calendarId: 'primary',
        eventId: record.googleEventId,
      });

      return prisma.calendarEvent.update({
        where: { id: record.id },
        data: { status: 'DELETED' },
      });
    } catch (err) {
      logger.error(`Calendar event delete failed:`, err.message);
      return null;
    }
  }

  async _getCalendar(userId) {
    const user = await prisma.user.findUnique({ where: { id: userId } });
    if (!user?.googleCalendarRefreshToken) return null;

    const client = this._getOAuth2Client();
    client.setCredentials({ refresh_token: user.googleCalendarRefreshToken });

    return google.calendar({ version: 'v3', auth: client });
  }

  async _createRecord(appointmentId, userId, googleEventId, status, errorMessage = null) {
    return prisma.calendarEvent.create({
      data: { appointmentId, userId, googleEventId, status, errorMessage },
    });
  }
}

module.exports = new CalendarService();
