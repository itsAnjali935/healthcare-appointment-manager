const { GoogleGenerativeAI } = require('@google/generative-ai');
const prisma = require('../config/database');
const env = require('../config/env');
const logger = require('../config/logger');

class AiService {
  constructor() {
    this.genAI = null;
    this.model = null;
    const isRealKey = env.GEMINI_API_KEY && !env.GEMINI_API_KEY.startsWith('your-');
    if (isRealKey) {
      try {
        this.genAI = new GoogleGenerativeAI(env.GEMINI_API_KEY);
        this.model = this.genAI.getGenerativeModel({ model: 'gemini-1.5-flash' });
        logger.info('✅ Gemini AI initialized');
      } catch (err) {
        logger.warn('Gemini AI initialization failed:', err.message);
      }
    } else {
      logger.warn('GEMINI_API_KEY not set. AI features will use fallback summaries.');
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
      return this._fallbackResponse(prompt);
    }

    try {
      const structuredPrompt = prompt.includes('urgency level')
        ? `${prompt}\nRespond strictly as valid JSON without markdown code fences using keys: urgencyLevel ("Low" | "Medium" | "High"), chiefComplaint (string), suggestedQuestions (array of 3 strings).`
        : prompt;
      const result = await this.model.generateContent(structuredPrompt);
      const text = result.response.text();
      return text.replace(/^```(?:json)?\s*/i, '').replace(/\s*```$/i, '').trim();
    } catch (err) {
      logger.warn('Gemini generation failed, using fallback summary:', err.message);
      return this._fallbackResponse(prompt);
    }
  }

  _fallbackResponse(prompt) {
    logger.info('Using fallback AI response');
    if (prompt.includes('urgency level')) {
      return JSON.stringify({
        urgencyLevel: 'Medium',
        chiefComplaint: 'Patient reports symptoms requiring medical evaluation',
        suggestedQuestions: [
          'When did the symptoms first appear and how have they progressed?',
          'Have you taken any medication or tried any remedies for these symptoms?',
          'Do you have any known allergies or pre-existing medical conditions?',
        ],
      });
    }
    return 'Based on your visit, please follow the clinical advice and prescribed medication schedule discussed with your physician. Contact your healthcare provider if symptoms persist or worsen.';
  }
}

module.exports = new AiService();
