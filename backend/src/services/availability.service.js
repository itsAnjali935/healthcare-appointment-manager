const prisma = require('../config/database');
const { generateTimeSlots, filterAvailableSlots } = require('../utils/slots');
const { AppError } = require('../middleware/errorHandler');

class AvailabilityService {
  /**
   * Get available slots for a doctor on a specific date.
   */
  async getAvailableSlots(doctorId, dateStr) {
    const parsed = new Date(dateStr);
    if (isNaN(parsed.getTime())) {
      throw new AppError('Invalid date format. Use YYYY-MM-DD', 400);
    }
    const normalizedStr = parsed.toISOString().split('T')[0];
    const date = new Date(`${normalizedStr}T00:00:00.000Z`);
    const dayOfWeek = date.getUTCDay();

    // Check doctor exists and is active
    const doctor = await prisma.doctor.findUnique({
      where: { id: doctorId },
      include: { user: { select: { firstName: true, lastName: true, isActive: true } } },
    });
    if (!doctor || !doctor.isActive || !doctor.user?.isActive) {
      throw new AppError('Doctor not found or inactive', 404);
    }

    // Check if on leave
    const leave = await prisma.doctorLeave.findUnique({
      where: { doctorId_leaveDate: { doctorId, leaveDate: date } },
    });
    if (leave) {
      return { doctor, slots: [], isOnLeave: true, leaveReason: leave.reason };
    }

    // Get working hours for this day
    const workingHours = await prisma.doctorWorkingHours.findUnique({
      where: { doctorId_dayOfWeek: { doctorId, dayOfWeek } },
    });
    if (!workingHours) {
      return { doctor, slots: [], isOnLeave: false, message: 'Doctor does not work on this day' };
    }

    // Generate all possible slots
    const allSlots = generateTimeSlots(
      workingHours.startTime,
      workingHours.endTime,
      workingHours.slotDurationMinutes,
      date
    );

    // Get existing active bookings (CONFIRMED or non-expired HELD)
    const now = new Date();
    const bookedAppointments = await prisma.appointment.findMany({
      where: {
        doctorId,
        appointmentDate: date,
        OR: [
          { status: 'CONFIRMED' },
          { status: 'HELD', holdExpiresAt: { gt: now } },
        ],
      },
      select: { startTime: true, endTime: true },
    });

    const available = filterAvailableSlots(allSlots, bookedAppointments);

    return {
      doctor,
      slots: available,
      isOnLeave: false,
      slotDuration: workingHours.slotDurationMinutes,
      workingHours: { start: workingHours.startTime, end: workingHours.endTime },
    };
  }

  /**
   * Get doctor working hours for all days.
   */
  async getDoctorSchedule(doctorId) {
    const hours = await prisma.doctorWorkingHours.findMany({
      where: { doctorId },
      orderBy: { dayOfWeek: 'asc' },
    });
    return hours;
  }

  /**
   * Get doctor leaves.
   */
  async getDoctorLeaves(doctorId) {
    const todayUtc = new Date(`${new Date().toISOString().split('T')[0]}T00:00:00.000Z`);
    const leaves = await prisma.doctorLeave.findMany({
      where: { doctorId, leaveDate: { gte: todayUtc } },
      orderBy: { leaveDate: 'asc' },
    });
    return leaves;
  }
}

module.exports = new AvailabilityService();
