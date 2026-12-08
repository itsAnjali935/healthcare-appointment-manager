/**
 * Format appointmentDate (@db.Date stored as UTC midnight) without timezone shifting.
 */
export function formatDateUTC(dateInput, options = { weekday: 'short', month: 'short', day: 'numeric', year: 'numeric' }) {
  if (!dateInput) return '—';
  const d = new Date(dateInput);
  if (isNaN(d.getTime())) return '—';
  return d.toLocaleDateString('en-US', { ...options, timeZone: 'UTC' });
}

/**
 * Format slot startTime/endTime (stored as UTC wall-clock time) consistently with slot.startStr.
 */
export function formatTimeUTC(dateInput) {
  if (!dateInput) return '—';
  const d = new Date(dateInput);
  if (isNaN(d.getTime())) return '—';
  return d.toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit', hour12: true, timeZone: 'UTC' });
}

/**
 * Format a YYYY-MM-DD input string cleanly without timezone shift.
 */
export function formatDateStr(dateStr, options = { weekday: 'long', month: 'long', day: 'numeric', year: 'numeric' }) {
  if (!dateStr) return '—';
  const normalized = String(dateStr).split('T')[0];
  const d = new Date(`${normalized}T00:00:00.000Z`);
  if (isNaN(d.getTime())) return '—';
  return d.toLocaleDateString('en-US', { ...options, timeZone: 'UTC' });
}

/**
 * Get YYYY-MM-DD in local calendar with optional day offset.
 */
export function getLocalDateStr(offsetDays = 0) {
  const d = new Date();
  d.setDate(d.getDate() + offsetDays);
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

/**
 * Extract readable API validation or error message.
 */
export function getApiErrorMessage(err, fallback = 'Something went wrong') {
  const data = err?.response?.data;
  if (!data) return err?.message || fallback;
  if (Array.isArray(data.details) && data.details.length > 0) {
    return data.details.map((d) => (d.field ? `${d.field}: ${d.message}` : d.message)).join(', ');
  }
  return data.error || data.message || fallback;
}

/**
 * Safely parse AI pre-visit JSON even if wrapped in markdown code fences.
 */
export function parseAiPreVisit(raw) {
  if (!raw || typeof raw !== 'string') return null;
  const cleaned = raw.replace(/^```(?:json)?\s*/i, '').replace(/\s*```$/i, '').trim();
  try {
    const parsed = JSON.parse(cleaned);
    if (parsed && typeof parsed === 'object') return parsed;
    return null;
  } catch {
    return null;
  }
}

export const DAY_NAMES = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
export const DAY_SHORT = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
