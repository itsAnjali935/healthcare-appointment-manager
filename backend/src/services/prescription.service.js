const prisma = require('../config/database');
const { AppError } = require('../middleware/errorHandler');
const logger = require('../config/logger');

class PrescriptionService {
  /**
   * Create a prescription for an appointment.
   */
  async createPrescription(appointmentId, doctorId, { medications, notes }) {
    const appointment = await prisma.appointment.findUnique({
      where: { id: appointmentId },
      include: { visitNote: true },
    });

    if (!appointment) throw new AppError('Appointment not found', 404);
    if (appointment.doctorId !== doctorId) throw new AppError('Not authorized', 403);

    const prescription = await prisma.prescription.create({
      data: {
        appointmentId,
        visitNoteId: appointment.visitNote?.id || null,
        patientId: appointment.patientId,
        doctorId,
        medications,
        notes,
      },
      include: {
        patient: { include: { user: { select: { firstName: true, lastName: true, email: true } } } },
        doctor: { include: { user: { select: { firstName: true, lastName: true } } } },
      },
    });

    // Create medication reminders
    await this._createReminders(prescription);

    logger.info(`Prescription created: ${prescription.id} for appointment ${appointmentId}`);
    return prescription;
  }

  /**
   * Get prescriptions for a patient.
   */
  async getPatientPrescriptions(patientId, page = 1, limit = 20) {
    const [prescriptions, total] = await Promise.all([
      prisma.prescription.findMany({
        where: { patientId },
        include: {
          doctor: { include: { user: { select: { firstName: true, lastName: true } }, specialisation: true } },
          appointment: { select: { appointmentDate: true, startTime: true } },
        },
        orderBy: { createdAt: 'desc' },
        skip: (page - 1) * limit,
        take: limit,
      }),
      prisma.prescription.count({ where: { patientId } }),
    ]);

    return { prescriptions, total, page, totalPages: Math.ceil(total / limit) };
  }

  /**
   * Get prescription by ID.
   */
  async getPrescriptionById(prescriptionId) {
    const prescription = await prisma.prescription.findUnique({
      where: { id: prescriptionId },
      include: {
        doctor: { include: { user: { select: { firstName: true, lastName: true } }, specialisation: true } },
        patient: { include: { user: { select: { firstName: true, lastName: true } } } },
        appointment: { select: { appointmentDate: true, startTime: true } },
        reminders: { orderBy: { scheduledAt: 'asc' } },
      },
    });
    if (!prescription) throw new AppError('Prescription not found', 404);
    return prescription;
  }

  /**
   * Get upcoming medication reminders for a patient.
   */
  async getPatientReminders(patientId) {
    return prisma.medicationReminder.findMany({
      where: {
        patientId,
        status: 'PENDING',
      },
      include: {
        prescription: {
          include: {
            doctor: { include: { user: { select: { firstName: true, lastName: true } } } }
          }
        }
      },
      orderBy: { scheduledAt: 'asc' },
      take: 50,
    });
  }

  /**
   * Create medication reminders based on prescription frequency.
   */
  async _createReminders(prescription) {
    const meds = prescription.medications;
    if (!Array.isArray(meds)) return;

    const reminders = [];
    const now = new Date();

    for (const med of meds) {
      // Parse frequency (e.g., "twice daily", "3 times daily", "once daily")
      const timesPerDay = this._parseFrequency(med.frequency);
      const durationDays = this._parseDuration(med.duration);

      // Generate reminders for the duration
      for (let day = 0; day < Math.min(durationDays, 30); day++) { // cap at 30 days
        for (let dose = 0; dose < timesPerDay; dose++) {
          const hour = 8 + Math.floor((14 * dose) / timesPerDay); // Spread from 8AM to 10PM
          const scheduledAt = new Date(now);
          scheduledAt.setDate(scheduledAt.getDate() + day);
          scheduledAt.setHours(hour, 0, 0, 0);

          if (scheduledAt > now) {
            reminders.push({
              prescriptionId: prescription.id,
              patientId: prescription.patientId,
              medicationName: med.name,
              scheduledAt,
            });
          }
        }
      }
    }

    if (reminders.length > 0) {
      await prisma.medicationReminder.createMany({ data: reminders });
      logger.info(`Created ${reminders.length} medication reminders for prescription ${prescription.id}`);
    }
  }

  _parseFrequency(freq) {
    const lower = (freq || '').toLowerCase();
    if (lower.includes('three') || lower.includes('3') || lower.includes('thrice')) return 3;
    if (lower.includes('twice') || lower.includes('2') || lower.includes('bid')) return 2;
    if (lower.includes('four') || lower.includes('4') || lower.includes('qid')) return 4;
    return 1; // default once daily
  }

  _parseDuration(duration) {
    const lower = (duration || '').toLowerCase();
    const match = lower.match(/(\d+)/);
    if (!match) return 7; // default 7 days
    const num = parseInt(match[1], 10);
    if (lower.includes('week')) return num * 7;
    if (lower.includes('month')) return num * 30;
    return num; // assume days
  }
}

module.exports = new PrescriptionService();
