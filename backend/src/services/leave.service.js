const prisma = require('../config/database');
const { AppError } = require('../middleware/errorHandler');
const logger = require('../config/logger');

class LeaveService {
  /**
   * Add leave for a doctor, handle affected appointments.
   */
  async addLeave(doctorId, leaveDate, reason) {
    const date = new Date(leaveDate);

    // Check for existing leave
    const existing = await prisma.doctorLeave.findUnique({
      where: { doctorId_leaveDate: { doctorId, leaveDate: date } },
    });
    if (existing) throw new AppError('Leave already exists for this date', 409);

    // Find affected appointments
    const affectedAppointments = await prisma.appointment.findMany({
      where: {
        doctorId,
        appointmentDate: date,
        status: { in: ['CONFIRMED', 'HELD'] },
      },
      include: {
        patient: { include: { user: { select: { id: true, email: true, firstName: true, lastName: true } } } },
      },
    });

    // Create leave and cancel affected appointments in a transaction
    const result = await prisma.$transaction(async (tx) => {
      const leave = await tx.doctorLeave.create({
        data: { doctorId, leaveDate: date, reason },
      });

      // Cancel affected appointments
      if (affectedAppointments.length > 0) {
        await tx.appointment.updateMany({
          where: {
            doctorId,
            appointmentDate: date,
            status: { in: ['CONFIRMED', 'HELD'] },
          },
          data: {
            status: 'CANCELLED',
            cancellationReason: `Doctor on leave: ${reason || 'Personal leave'}`,
          },
        });
      }

      return { leave, affectedAppointments };
    });

    logger.info(`Doctor ${doctorId} leave added for ${leaveDate}. ${affectedAppointments.length} appointments affected.`);
    return result;
  }

  /**
   * Remove leave.
   */
  async removeLeave(leaveId) {
    return prisma.doctorLeave.delete({ where: { id: leaveId } });
  }

  /**
   * Get all leaves for a doctor.
   */
  async getLeaves(doctorId) {
    return prisma.doctorLeave.findMany({
      where: { doctorId },
      orderBy: { leaveDate: 'asc' },
    });
  }
}

module.exports = new LeaveService();
