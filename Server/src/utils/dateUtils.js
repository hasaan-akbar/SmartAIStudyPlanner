/**
 * UTC date, timezone validation, and scheduling overlap helpers (BR-02, BR-04, SRS §5).
 * All timestamps persisted to MySQL MUST be normalized to UTC.
 */

/**
 * Parses a Date or ISO-8601 string into a valid Date instance, or returns null.
 * @param {Date | string | number} value
 * @returns {Date | null}
 */
export function parseUtcDate(value) {
  if (!value) return null;
  const parsed = value instanceof Date ? new Date(value.getTime()) : new Date(value);
  return Number.isNaN(parsed.getTime()) ? null : parsed;
}

/**
 * Formats a Date into MySQL UTC DATETIME string (`YYYY-MM-DD HH:MM:SS`).
 * @param {Date | string | number} value
 * @returns {string | null}
 */
export function toMySqlUtcDateTime(value) {
  const date = parseUtcDate(value);
  if (!date) return null;
  return date.toISOString().slice(0, 19).replace('T', ' ');
}

/**
 * Checks whether an IANA timezone string is supported by the runtime Intl engine.
 * @param {string} timeZone
 * @returns {boolean}
 */
export function isValidIanaTimezone(timeZone) {
  if (typeof timeZone !== 'string' || !timeZone.trim()) return false;
  try {
    Intl.DateTimeFormat(undefined, { timeZone: timeZone.trim() });
    return true;
  } catch {
    return false;
  }
}

/**
 * Returns a new Date offset by the given minutes.
 * @param {Date | string | number} date
 * @param {number} minutes
 * @returns {Date | null}
 */
export function addMinutes(date, minutes) {
  const parsed = parseUtcDate(date);
  if (!parsed || !Number.isFinite(minutes)) return null;
  return new Date(parsed.getTime() + minutes * 60_000);
}

/**
 * Returns a new Date offset by the given days.
 * @param {Date | string | number} date
 * @param {number} days
 * @returns {Date | null}
 */
export function addDays(date, days) {
  return addMinutes(date, days * 24 * 60);
}

/**
 * Determines whether two half-open intervals `[startA, endA)` and `[startB, endB)` overlap.
 * Used for deterministic session conflict verification (BR-04, FR-PLAN-02).
 * @param {Date | string} startA
 * @param {Date | string} endA
 * @param {Date | string} startB
 * @param {Date | string} endB
 * @returns {boolean}
 */
export function hasTimeOverlap(startA, endA, startB, endB) {
  const a1 = parseUtcDate(startA);
  const a2 = parseUtcDate(endA);
  const b1 = parseUtcDate(startB);
  const b2 = parseUtcDate(endB);

  if (!a1 || !a2 || !b1 || !b2) return false;
  return a1.getTime() < b2.getTime() && b1.getTime() < a2.getTime();
}

/**
 * Checks whether a timestamp is strictly in the past relative to a reference UTC time.
 * @param {Date | string} value
 * @param {Date} [now]
 * @returns {boolean}
 */
export function isPastDate(value, now = new Date()) {
  const parsed = parseUtcDate(value);
  if (!parsed) return false;
  return parsed.getTime() < now.getTime();
}

export default {
  parseUtcDate,
  toMySqlUtcDateTime,
  isValidIanaTimezone,
  addMinutes,
  addDays,
  hasTimeOverlap,
  isPastDate,
};
