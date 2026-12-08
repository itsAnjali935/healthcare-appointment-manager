const prisma = require('../config/database');
const { AppError } = require('../middleware/errorHandler');
const { slotLockKey } = require('../utils/helpers');
const logger = require('../config/logger');

const HOLD_DURATION_MS = 5 * 60 * 1000; // 5 minutes

class AppointmentService {
  /**
   * Hold a slot with advisory lock to prevent race conditions.
   */
  async holdSlot(patientId, { doctorId, appointmentDate, startTime, endTime }) {
    const parsedDate = new Date(appointmentDate);
    const start = new Date(startTime);
    const end = new Date(endTime);
    if (isNaN(parsedDate.getTime()) || isNaN(start.getTime()) || isNaN(end.getTime())) {
      throw new AppError('Invalid appointment date or time', 400);
    }
    if (start >= end) {
      throw new AppError('End time must be after start time', 400);
    }

    const normalizedDateStr = parsedDate.toISOString().split('T')[0];
    const date = new Date(`${normalizedDateStr}T00:00:00.000Z`);
    const todayUtc = new Date(`${new Date().toISOString().split('T')[0]}T00:00:00.000Z`);
    const now = new Date();
    const holdExpiresAt = new Date(now.getTime() + HOLD_DURATION_MS);

    // Validate the date is not in the past
    if (date < todayUtc) {
      throw new AppError('Cannot book appointments in the past', 400);
    }

    // Verify doctor exists and is active
    const doctor = await prisma.doctor.findUnique({
      where: { id: doctorId },
      include: { user: { select: { isActive: true } } },
    });
    if (!doctor || !doctor.isActive || !doctor.user?.isActive) {
      throw new AppError('Doctor not found or inactive', 404);
    }

    // Check if doctor is on leave
    const leave = await prisma.doctorLeave.findUnique({
      where: { doctorId_leaveDate: { doctorId, leaveDate: date } },
    });
    if (leave) throw new AppError('Doctor is on leave on this date', 400);

    // Use a transaction with advisory lock
    const lockKey = slotLockKey(doctorId, startTime);

    const appointment = await prisma.$transaction(async (tx) => {
      // Acquire advisory lock
      await tx.$executeRaw`SELECT pg_advisory_xact_lock(${lockKey})`;

      // Clean up any expired holds on this doctor's slot first
      await tx.appointment.updateMany({
        where: {
          doctorId,
          status: 'HELD',
          holdExpiresAt: { lte: now },
        },
        data: { status: 'CANCELLED', cancellationReason: 'Hold expired automatically' },
      });

      // Check for overlapping booking in this slot
      const existing = await tx.appointment.findFirst({
        where: {
          doctorId,
          startTime: { lt: end },
          endTime: { gt: start },
          OR: [
            { status: 'CONFIRMED' },
            { status: 'HELD', holdExpiresAt: { gt: now } },
          ],
        },
      });

      if (existing) {
        throw new AppError('This slot is no longer available', 409);
      }

      // Check patient doesn't already have an active hold
      const patientHold = await tx.appointment.findFirst({
        where: {
          patientId,
          status: 'HELD',
        },
      });
      if (patientHold) {
        // Cancel the old hold
        await tx.appointment.update({
          where: { id: patientHold.id },
          data: { status: 'CANCELLED', cancellationReason: 'Replaced by new hold' },
        });
      }

      return tx.appointment.create({
        data: {
          patientId,
          doctorId,
          appointmentDate: date,
          startTime: start,
          endTime: end,
          status: 'HELD',
          holdExpiresAt,
        },
        include: {
          doctor: {
            include: {
              user: { select: { firstName: true, lastName: true } },
              specialisation: true,
            },
          },
        },
      });
    });

    logger.info(`Slot held: ${appointment.id} for patient ${patientId}`);
    return appointment;
  }

  /**
   * Confirm a held appointment with symptoms.
   */
  async confirmAppointment(appointmentId, patientId, symptoms) {
    const appointment = await prisma.appointment.findUnique({
      where: { id: appointmentId },
      include: {
        doctor: { include: { user: { select: { id: true, email: true, firstName: true, lastName: true } } } },
        patient: { include: { user: { select: { id: true, email: true, firstName: true, lastName: true } } } },
      },
    });

    if (!appointment) throw new AppError('Appointment not found', 404);
    if (appointment.patientId !== patientId) throw new AppError('Not authorized', 403);
    if (appointment.status !== 'HELD') throw new AppError('Appointment is not in held status', 400);

    // Check if hold expired
    if (appointment.holdExpiresAt && new Date() > appointment.holdExpiresAt) {
      await prisma.appointment.update({
        where: { id: appointmentId },
        data: { status: 'CANCELLED', cancellationReason: 'Hold expired' },
      });
      throw new AppError('Hold expired. Please book again.', 410);
    }

    // Confirm and create symptom record
    const confirmed = await prisma.$transaction(async (tx) => {
      const updated = await tx.appointment.update({
        where: { id: appointmentId },
        data: { status: 'CONFIRMED', holdExpiresAt: null },
        include: {
          doctor: { include: { user: { select: { id: true, email: true, firstName: true, lastName: true } }, specialisation: true } },
          patient: { include: { user: { select: { id: true, email: true, firstName: true, lastName: true } } } },
        },
      });

      await tx.symptom.create({
        data: {
          appointmentId,
          description: symptoms,
        },
      });

      // Create AI pre-visit summary (PENDING)
      await tx.aiSummary.create({
        data: {
          appointmentId,
          type: 'PRE_VISIT',
          prompt: `Analyse these symptoms and return: urgency level (Low / Medium / High), chief complaint, and three suggested questions for the doctor. Symptoms: ${symptoms}`,
          status: 'PENDING',
        },
      });

      return updated;
    });

    logger.info(`Appointment confirmed: ${appointmentId}`);
    return confirmed;
  }

  /**
   * Cancel an appointment.
   */
  async cancelAppointment(appointmentId, userId, reason, role = null) {
    const appointment = await prisma.appointment.findUnique({
      where: { id: appointmentId },
      include: {
        patient: { include: { user: { select: { id: true } } } },
        doctor: { include: { user: { select: { id: true, email: true, firstName: true, lastName: true } } } },
      },
    });

    if (!appointment) throw new AppError('Appointment not found', 404);

    // Check authorization
    const isPatient = appointment.patient.user.id === userId;
    const isDoctor = appointment.doctor.user.id === userId;
    const isAdmin = role === 'ADMIN';
    if (!isPatient && !isDoctor && !isAdmin) throw new AppError('Not authorized', 403);

    if (['CANCELLED', 'COMPLETED'].includes(appointment.status)) {
      throw new AppError(`Appointment is already ${appointment.status.toLowerCase()}`, 400);
    }

    const cancelled = await prisma.appointment.update({
      where: { id: appointmentId },
      data: {
        status: 'CANCELLED',
        cancellationReason: reason || 'Cancelled by user',
      },
      include: {
        doctor: { include: { user: { select: { id: true, email: true, firstName: true, lastName: true } }, specialisation: true } },
        patient: { include: { user: { select: { id: true, email: true, firstName: true, lastName: true } } } },
      },
    });

    logger.info(`Appointment cancelled: ${appointmentId} by user ${userId}`);
    return cancelled;
  }

  /**
   * Reschedule an appointment.
   */
  async rescheduleAppointment(appointmentId, patientId, { newDate, newStartTime, newEndTime }) {
    const oldAppt = await prisma.appointment.findUnique({ where: { id: appointmentId } });
    if (!oldAppt) throw new AppError('Appointment not found', 404);
    if (oldAppt.patientId !== patientId) throw new AppError('Not authorized', 403);
    if (['CANCELLED', 'COMPLETED'].includes(oldAppt.status)) {
      throw new AppError('Cannot reschedule this appointment', 400);
    }

    const parsedDate = new Date(newDate);
    const start = new Date(newStartTime);
    const end = new Date(newEndTime);
    if (isNaN(parsedDate.getTime()) || isNaN(start.getTime()) || isNaN(end.getTime())) {
      throw new AppError('Invalid date or time provided', 400);
    }
    if (start >= end) {
      throw new AppError('End time must be after start time', 400);
    }

    const normalizedDateStr = parsedDate.toISOString().split('T')[0];
    const date = new Date(`${normalizedDateStr}T00:00:00.000Z`);
    const todayUtc = new Date(`${new Date().toISOString().split('T')[0]}T00:00:00.000Z`);
    if (date < todayUtc) {
      throw new AppError('Cannot reschedule to a past date', 400);
    }

    const leave = await prisma.doctorLeave.findUnique({
      where: { doctorId_leaveDate: { doctorId: oldAppt.doctorId, leaveDate: date } },
    });
    if (leave) throw new AppError('Doctor is on leave on this date', 400);

    const now = new Date();
    const lockKey = slotLockKey(oldAppt.doctorId, newStartTime);

    const updatedAppt = await prisma.$transaction(async (tx) => {
      await tx.$executeRaw`SELECT pg_advisory_xact_lock(${lockKey})`;

      // Check new slot availability (ignoring expired holds and the current appointment ID)
      const conflict = await tx.appointment.findFirst({
        where: {
          doctorId: oldAppt.doctorId,
          startTime: { lt: end },
          endTime: { gt: start },
          id: { not: appointmentId },
          OR: [
            { status: 'CONFIRMED' },
            { status: 'HELD', holdExpiresAt: { gt: now } },
          ],
        },
      });
      if (conflict) throw new AppError('New slot is not available', 409);

      // Update existing appointment
      return tx.appointment.update({
        where: { id: appointmentId },
        data: {
          appointmentDate: date,
          startTime: start,
          endTime: end,
          status: 'CONFIRMED',
          holdExpiresAt: null,
        },
        include: {
          doctor: { include: { user: { select: { id: true, email: true, firstName: true, lastName: true } }, specialisation: true } },
          patient: { include: { user: { select: { id: true, email: true, firstName: true, lastName: true } } } },
        },
      });
    });

    logger.info(`Appointment rescheduled: ${appointmentId} to new time ${updatedAppt.startTime}`);
    return { updatedAppt, oldAppt };
  }

  /**
   * Mark appointment as completed (doctor only).
   */
  async completeAppointment(appointmentId, doctorId) {
    const appointment = await prisma.appointment.findUnique({ where: { id: appointmentId } });
    if (!appointment) throw new AppError('Appointment not found', 404);
    if (appointment.doctorId !== doctorId) throw new AppError('Not authorized', 403);
    if (appointment.status !== 'CONFIRMED') throw new AppError('Only confirmed appointments can be completed', 400);

    return prisma.appointment.update({
      where: { id: appointmentId },
      data: { status: 'COMPLETED' },
    });
  }

  /**
   * Get appointments for a user with filters.
   */
  async getAppointments(userId, role, { status, page = 1, limit = 20 }) {
    const where = {};

    if (role === 'PATIENT') {
      const patient = await prisma.patient.findUnique({ where: { userId } });
      if (!patient) throw new AppError('Patient profile not found', 404);
      where.patientId = patient.id;
    } else if (role === 'DOCTOR') {
      const doctor = await prisma.doctor.findUnique({ where: { userId } });
      if (!doctor) throw new AppError('Doctor profile not found', 404);
      where.doctorId = doctor.id;
    }

    if (status) where.status = status;

    const [appointments, total] = await Promise.all([
      prisma.appointment.findMany({
        where,
        include: {
          doctor: { include: { user: { select: { firstName: true, lastName: true, email: true } }, specialisation: true } },
          patient: { include: { user: { select: { firstName: true, lastName: true, email: true } } } },
          symptoms: true,
          aiSummaries: true,
          visitNote: true,
          prescriptions: true,
        },
        orderBy: { startTime: 'desc' },
        skip: (page - 1) * limit,
        take: limit,
      }),
      prisma.appointment.count({ where }),
    ]);

    return { appointments, total, page, limit, totalPages: Math.ceil(total / limit) };
  }

  /**
   * Get single appointment detail.
   */
  async getAppointmentById(appointmentId, userId) {
    const appointment = await prisma.appointment.findUnique({
      where: { id: appointmentId },
      include: {
        doctor: { include: { user: { select: { firstName: true, lastName: true, email: true, id: true } }, specialisation: true } },
        patient: { include: { user: { select: { firstName: true, lastName: true, email: true, id: true } } } },
        symptoms: true,
        aiSummaries: true,
        visitNote: true,
        prescriptions: true,
      },
    });

    if (!appointment) throw new AppError('Appointment not found', 404);

    // Check access
    const isPatientUser = appointment.patient.user.id === userId;
    const isDoctorUser = appointment.doctor.user.id === userId;
    if (!isPatientUser && !isDoctorUser) {
      // Check if admin
      const user = await prisma.user.findUnique({ where: { id: userId } });
      if (user?.role !== 'ADMIN') throw new AppError('Not authorized', 403);
    }

    return appointment;
  }

  /**
   * Cleanup expired holds.
   */
  async cleanupExpiredHolds() {
    const result = await prisma.appointment.updateMany({
      where: {
        status: 'HELD',
        holdExpiresAt: { lt: new Date() },
      },
      data: {
        status: 'CANCELLED',
        cancellationReason: 'Hold expired automatically',
      },
    });
    if (result.count > 0) {
      logger.info(`Cleaned up ${result.count} expired holds`);
    }
    return result.count;
  }
}

module.exports = new AppointmentService();
