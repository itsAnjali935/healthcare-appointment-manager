const { GoogleGenerativeAI } = require('@google/generative-ai');
const prisma = require('../config/database');
const env = require('../config/env');
const logger = require('../config/logger');

class AiService {
  constructor() {
    this.genAI = null;
    this.model = null;
    if (env.GEMINI_API_KEY) {
      try {
        this.genAI = new GoogleGenerativeAI(env.GEMINI_API_KEY);
        this.model = this.genAI.getGenerativeModel({ model: 'gemini-1.5-flash' });
        logger.info('✅ Gemini AI initialized');
      } catch (err) {
        logger.warn('Gemini AI initialization failed:', err.message);
      }
    } else {
      logger.warn('GEMINI_API_KEY not set. AI features will use mock responses.');
    }
  }

  /**
   * Generate pre-visit summary from symptoms.
   */
  async generatePreVisitSummary(appointmentId) {
    const summary = await prisma.aiSummary.findUnique({
      where: { appointmentId_type: { appointmentId, type: 'PRE_VISIT' } },
    });
    if (!summary) {
      logger.warn(`No pre-visit summary record found for appointment ${appointmentId}`);
      return null;
    }

    try {
      const response = await this._generate(summary.prompt);

      return prisma.aiSummary.update({
        where: { id: summary.id },
        data: { response, status: 'COMPLETED' },
      });
    } catch (err) {
      logger.error(`AI pre-visit generation failed for ${appointmentId}:`, err.message);
      return prisma.aiSummary.update({
        where: { id: summary.id },
        data: { status: 'FAILED', errorMessage: err.message },
      });
    }
  }

  /**
   * Generate post-visit summary from clinical notes.
   */
  async generatePostVisitSummary(appointmentId, clinicalNotes) {
    const prompt = `Convert these clinical notes into a patient-friendly summary with medication schedule and follow-up steps: ${clinicalNotes}`;

    try {
      // Create or update the AI summary record
      const existing = await prisma.aiSummary.findUnique({
        where: { appointmentId_type: { appointmentId, type: 'POST_VISIT' } },
      });

      const response = await this._generate(prompt);

      if (existing) {
        return prisma.aiSummary.update({
          where: { id: existing.id },
          data: { prompt, response, status: 'COMPLETED', errorMessage: null },
        });
      }

      return prisma.aiSummary.create({
        data: {
          appointmentId,
          type: 'POST_VISIT',
          prompt,
          response,
          status: 'COMPLETED',
        },
      });
    } catch (err) {
      logger.error(`AI post-visit generation failed for ${appointmentId}:`, err.message);

      const existing = await prisma.aiSummary.findUnique({
        where: { appointmentId_type: { appointmentId, type: 'POST_VISIT' } },
      });

      if (existing) {
        return prisma.aiSummary.update({
          where: { id: existing.id },
          data: { status: 'FAILED', errorMessage: err.message },
        });
      }

      return prisma.aiSummary.create({
        data: {
          appointmentId,
          type: 'POST_VISIT',
          prompt,
          status: 'FAILED',
          errorMessage: err.message,
        },
      });
    }
  }

  /**
   * Get AI summary for an appointment.
   */
  async getSummary(appointmentId, type) {
    return prisma.aiSummary.findUnique({
      where: { appointmentId_type: { appointmentId, type } },
    });
  }

  async _generate(prompt) {
    if (!this.model) {
      // Mock response for development
      logger.info('Using mock AI response (no API key configured)');
      if (prompt.includes('urgency level')) {
        return JSON.stringify({
          urgencyLevel: 'Medium',
          chiefComplaint: 'Patient reports symptoms requiring medical attention',
          suggestedQuestions: [
            'When did the symptoms first appear?',
            'Have you taken any medication for these symptoms?',
            'Do you have any known allergies or pre-existing conditions?',
          ],
        });
      }
      return 'Based on your visit, here is a summary of your consultation. Please follow the prescribed medication schedule and attend your follow-up appointment as directed by your doctor. Contact your healthcare provider if symptoms persist or worsen.';
    }

    const result = await this.model.generateContent(prompt);
    const response = result.response;
    return response.text();
  }
}

module.exports = new AiService();
