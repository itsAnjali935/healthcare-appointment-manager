/**
 * Generate time slots for a doctor on a given date.
 * @param {string} startTime - "09:00" format
 * @param {string} endTime - "17:00" format
 * @param {number} slotDurationMinutes - e.g. 30
 * @param {Date} date - the target date
 * @returns {Array<{start: Date, end: Date, startStr: string, endStr: string}>}
 */
function generateTimeSlots(startTime, endTime, slotDurationMinutes, date) {
  const slots = [];
  const dateStr = date.toISOString().split('T')[0]; // YYYY-MM-DD

  const [startH, startM] = startTime.split(':').map(Number);
  const [endH, endM] = endTime.split(':').map(Number);

  let currentMinutes = startH * 60 + startM;
  const endMinutes = endH * 60 + endM;

  while (currentMinutes + slotDurationMinutes <= endMinutes) {
    const slotStartH = Math.floor(currentMinutes / 60);
    const slotStartM = currentMinutes % 60;
    const slotEndMinutes = currentMinutes + slotDurationMinutes;
    const slotEndH = Math.floor(slotEndMinutes / 60);
    const slotEndM = slotEndMinutes % 60;

    const startStr = `${String(slotStartH).padStart(2, '0')}:${String(slotStartM).padStart(2, '0')}`;
    const endStr = `${String(slotEndH).padStart(2, '0')}:${String(slotEndM).padStart(2, '0')}`;

    const start = new Date(`${dateStr}T${startStr}:00.000Z`);
    const end = new Date(`${dateStr}T${endStr}:00.000Z`);

    slots.push({ start, end, startStr, endStr });
    currentMinutes = slotEndMinutes;
  }

  return slots;
}

/**
 * Filter out already booked slots.
 * @param {Array} allSlots - generated slots
 * @param {Array} bookedAppointments - existing appointments
 * @returns {Array} available slots
 */
function filterAvailableSlots(allSlots, bookedAppointments) {
  return allSlots.filter(slot => {
    return !bookedAppointments.some(appt => {
      const apptStart = new Date(appt.startTime).getTime();
      const apptEnd = new Date(appt.endTime).getTime();
      const slotStart = slot.start.getTime();
      const slotEnd = slot.end.getTime();
      // Overlap check
      return slotStart < apptEnd && slotEnd > apptStart;
    });
  });
}

module.exports = { generateTimeSlots, filterAvailableSlots };
