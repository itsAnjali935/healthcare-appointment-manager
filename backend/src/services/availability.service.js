const prisma = require('../config/database');
const { generateTimeSlots, filterAvailableSlots } = require('../utils/slots');
const { AppError } = require('../middleware/errorHandler');

class AvailabilityService {
  /**
   * Get available slots for a doctor on a specific date.
   */
  async getAvailableSlots(doctorId, dateStr) {
    const date = new Date(dateStr);
    const dayOfWeek = date.getUTCDay();

    // Check doctor exists and is active
    const doctor = await prisma.doctor.findUnique({
      where: { id: doctorId },
      include: { user: { select: { firstName: true, lastName: true } } },
    });
    if (!doctor || !doctor.isActive) throw new AppError('Doctor not found or inactive', 404);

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

    // Get existing bookings (HELD or CONFIRMED)
    const bookedAppointments = await prisma.appointment.findMany({
      where: {
        doctorId,
        appointmentDate: date,
        status: { in: ['HELD', 'CONFIRMED'] },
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
    const leaves = await prisma.doctorLeave.findMany({
      where: { doctorId, leaveDate: { gte: new Date() } },
      orderBy: { leaveDate: 'asc' },
    });
    return leaves;
  }
}

module.exports = new AvailabilityService();
