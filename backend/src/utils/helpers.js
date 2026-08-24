/**
 * Wrap async route handlers to catch errors automatically.
 */
function asyncHandler(fn) {
  return (req, res, next) => {
    Promise.resolve(fn(req, res, next)).catch(next);
  };
}

/**
 * Create a hash key for advisory locking from doctor+slot.
 */
function slotLockKey(doctorId, startTime) {
  let hash = 0;
  const str = `${doctorId}-${new Date(startTime).toISOString()}`;
  for (let i = 0; i < str.length; i++) {
    const char = str.charCodeAt(i);
    hash = ((hash << 5) - hash) + char;
    hash = hash & hash; // Convert to 32bit integer
  }
  return Math.abs(hash);
}

/**
 * Format a date to YYYY-MM-DD
 */
function formatDate(date) {
  return new Date(date).toISOString().split('T')[0];
}

/**
 * Format time to HH:MM
 */
function formatTime(date) {
  const d = new Date(date);
  return `${String(d.getUTCHours()).padStart(2, '0')}:${String(d.getUTCMinutes()).padStart(2, '0')}`;
}

module.exports = { asyncHandler, slotLockKey, formatDate, formatTime };
