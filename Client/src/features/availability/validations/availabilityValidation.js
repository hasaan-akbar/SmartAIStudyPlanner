export const WEEKDAY_DEFINITIONS = [
  { key: 'mon', weekday: 1, label: 'Monday', short: 'Mon' },
  { key: 'tue', weekday: 2, label: 'Tuesday', short: 'Tue' },
  { key: 'wed', weekday: 3, label: 'Wednesday', short: 'Wed' },
  { key: 'thu', weekday: 4, label: 'Thursday', short: 'Thu' },
  { key: 'fri', weekday: 5, label: 'Friday', short: 'Fri' },
  { key: 'sat', weekday: 6, label: 'Saturday', short: 'Sat' },
  { key: 'sun', weekday: 0, label: 'Sunday', short: 'Sun' },
];

export const DEFAULT_WEEKLY_AVAILABILITY = [
  {
    key: 'mon',
    weekday: 1,
    label: 'Monday',
    short: 'Mon',
    available: true,
    capacity: 3.5,
    windows: [
      { start: '09:00', end: '11:30' },
      { start: '18:30', end: '20:30' },
    ],
  },
  {
    key: 'tue',
    weekday: 2,
    label: 'Tuesday',
    short: 'Tue',
    available: true,
    capacity: 3.0,
    windows: [{ start: '14:00', end: '17:30' }],
  },
  {
    key: 'wed',
    weekday: 3,
    label: 'Wednesday',
    short: 'Wed',
    available: true,
    capacity: 3.5,
    windows: [
      { start: '09:00', end: '11:00' },
      { start: '19:00', end: '21:00' },
    ],
  },
  {
    key: 'thu',
    weekday: 4,
    label: 'Thursday',
    short: 'Thu',
    available: true,
    capacity: 3.0,
    windows: [{ start: '15:00', end: '18:30' }],
  },
  {
    key: 'fri',
    weekday: 5,
    label: 'Friday',
    short: 'Fri',
    available: true,
    capacity: 3.0,
    windows: [{ start: '10:00', end: '13:30' }],
  },
  {
    key: 'sat',
    weekday: 6,
    label: 'Saturday',
    short: 'Sat',
    available: true,
    capacity: 4.0,
    windows: [{ start: '10:00', end: '14:30' }],
  },
  {
    key: 'sun',
    weekday: 0,
    label: 'Sunday',
    short: 'Sun',
    available: false,
    capacity: 0,
    windows: [],
  },
];

export function cloneWeeklyAvailability(schedule) {
  return schedule.map((day) => ({
    key: day.key,
    weekday: day.weekday,
    label: day.label,
    short: day.short,
    available: Boolean(day.available),
    capacity: Number(day.capacity || 0),
    windows: (day.windows || []).map((w) => ({
      start: String(w.start ?? ''),
      end: String(w.end ?? ''),
    })),
  }));
}

const TIME_24H_REGEX = /^([01]\d|2[0-3]):([0-5]\d)$/;

export function parseTimeToMinutes(timeStr) {
  const value = String(timeStr ?? '').trim();
  const match = TIME_24H_REGEX.exec(value);
  if (!match) return Number.NaN;
  return Number(match[1]) * 60 + Number(match[2]);
}

export function suggestNextWindow(existingWindows = []) {
  const last = existingWindows[existingWindows.length - 1];
  if (last && last.end) {
    const endMins = parseTimeToMinutes(last.end);
    if (!Number.isNaN(endMins) && endMins + 120 <= 23 * 60) {
      const startHour = Math.floor((endMins + 60) / 60);
      const endHour = Math.min(23, startHour + 2);
      return {
        start: `${String(startHour).padStart(2, '0')}:00`,
        end: `${String(endHour).padStart(2, '0')}:00`,
      };
    }
  }
  return { start: '18:00', end: '20:00' };
}

export function validateAvailabilityDay(day) {
  const errors = [];
  const invalidIndices = {};

  if (!day.available) {
    return {
      errors: [],
      invalidIndices: {},
      totalWindowMinutes: 0,
      totalWindowHours: 0,
    };
  }

  const windows = Array.isArray(day.windows) ? day.windows : [];
  if (windows.length === 0) {
    errors.push(`Add at least one time window or mark ${day.label} unavailable.`);
    return {
      errors,
      invalidIndices,
      totalWindowMinutes: 0,
      totalWindowHours: 0,
    };
  }

  let totalWindowMinutes = 0;
  const parsed = windows.map((win, idx) => {
    const startMins = parseTimeToMinutes(win.start);
    const endMins = parseTimeToMinutes(win.end);

    if (Number.isNaN(startMins) || Number.isNaN(endMins) || endMins <= startMins) {
      invalidIndices[idx] = true;
      errors.push(
        `Window ${idx + 1} (${win.start || '--:--'} – ${win.end || '--:--'}) must end after it starts.`
      );
    } else {
      totalWindowMinutes += endMins - startMins;
    }

    return { idx, startMins, endMins };
  });

  // Pairwise interval overlap detection (adjacent slots where a.end === b.start are allowed)
  for (let i = 0; i < parsed.length; i += 1) {
    for (let j = i + 1; j < parsed.length; j += 1) {
      const a = parsed[i];
      const b = parsed[j];
      if (!invalidIndices[a.idx] && !invalidIndices[b.idx]) {
        if (a.startMins < b.endMins && b.startMins < a.endMins) {
          invalidIndices[a.idx] = true;
          invalidIndices[b.idx] = true;
          errors.push(`Window ${a.idx + 1} overlaps with Window ${b.idx + 1}.`);
        }
      }
    }
  }

  const cap = Number(day.capacity);
  if (Number.isNaN(cap) || cap < 0.5 || cap > 12) {
    errors.push('Daily study capacity must be between 0.5 and 12 hours.');
  }

  return {
    errors,
    invalidIndices,
    totalWindowMinutes,
    totalWindowHours: totalWindowMinutes / 60,
  };
}

export function validateWeeklySchedule(schedule) {
  const dayResults = {};
  let activeDays = 0;
  let totalWeeklyCapacityHours = 0;
  let totalFreeWindowHours = 0;
  let hasIntervalErrors = false;

  for (const day of schedule) {
    const result = validateAvailabilityDay(day);
    dayResults[day.key] = result;
    if (day.available) {
      activeDays += 1;
      totalWeeklyCapacityHours += Number(day.capacity || 0);
      totalFreeWindowHours += result.totalWindowHours;
    }
    if (result.errors.length > 0) {
      hasIntervalErrors = true;
    }
  }

  let formError = '';
  if (activeDays === 0) {
    formError = 'Mark at least one day available to generate your weekly study plan.';
  } else if (hasIntervalErrors) {
    formError =
      'Please resolve the highlighted overlapping or invalid time intervals before continuing.';
  }

  return {
    isValid: activeDays > 0 && !hasIntervalErrors,
    formError,
    activeDays,
    totalWeeklyCapacityHours,
    totalFreeWindowHours,
    dayResults,
  };
}

/**
 * Serializes UI weekly schedule to canonical SRS §11 `availability_rules` rows
 * so scheduling & AI planning algorithms consume one consistent structure.
 */
export function serializeScheduleToAvailabilityPayload(schedule) {
  const rules = [];
  const dailyCapacities = [];

  for (const day of schedule) {
    const capacityMinutes = day.available ? Math.round(Number(day.capacity || 0) * 60) : 0;
    dailyCapacities.push({
      weekday: day.weekday,
      is_active: Boolean(day.available),
      max_study_minutes: capacityMinutes,
    });

    if (!day.available) continue;

    for (const win of day.windows || []) {
      const startMins = parseTimeToMinutes(win.start);
      const endMins = parseTimeToMinutes(win.end);
      if (!Number.isNaN(startMins) && !Number.isNaN(endMins) && endMins > startMins) {
        rules.push({
          weekday: day.weekday,
          start_time: `${win.start}:00`,
          end_time: `${win.end}:00`,
          is_active: true,
        });
      }
    }
  }

  return {
    rules,
    daily_capacities: dailyCapacities,
  };
}

/**
 * Hydrates UI Mon–Sun weekly schedule from backend SRS §11 `availability_rules`.
 */
export function hydrateScheduleFromAvailabilityPayload(payload) {
  const rawRules = Array.isArray(payload?.rules)
    ? payload.rules
    : Array.isArray(payload)
      ? payload
      : [];
  const rawCaps = Array.isArray(payload?.daily_capacities)
    ? payload.daily_capacities
    : [];

  if (rawRules.length === 0 && rawCaps.length === 0) {
    return null;
  }

  const capByWeekday = new Map();
  for (const item of rawCaps) {
    capByWeekday.set(Number(item.weekday), item);
  }

  return WEEKDAY_DEFINITIONS.map((def) => {
    const dayRules = rawRules
      .filter((r) => Number(r.weekday) === def.weekday && r.is_active !== false)
      .map((r) => ({
        start: String(r.start_time ?? r.start ?? '').slice(0, 5),
        end: String(r.end_time ?? r.end ?? '').slice(0, 5),
      }))
      .sort((a, b) => parseTimeToMinutes(a.start) - parseTimeToMinutes(b.start));

    const capEntry = capByWeekday.get(def.weekday);
    const available = capEntry ? Boolean(capEntry.is_active) : dayRules.length > 0;
    const totalHours = dayRules.reduce((sum, w) => {
      const s = parseTimeToMinutes(w.start);
      const e = parseTimeToMinutes(w.end);
      return !Number.isNaN(s) && !Number.isNaN(e) && e > s ? sum + (e - s) / 60 : sum;
    }, 0);

    const capacity = capEntry
      ? Number((Number(capEntry.max_study_minutes || 0) / 60).toFixed(1))
      : available
        ? Math.max(0.5, Math.min(12, Number(totalHours.toFixed(1)) || 3.0))
        : 0;

    return {
      ...def,
      available,
      capacity: available ? capacity : 0,
      windows: available ? dayRules : [],
    };
  });
}

const DATE_ISO_REGEX = /^(\d{4})-(\d{2})-(\d{2})$/;

/**
 * Validates a strict YYYY-MM-DD calendar date (rejects rollover like 2026-02-30).
 */
export function isValidCalendarDate(dateStr) {
  const match = DATE_ISO_REGEX.exec(String(dateStr ?? '').trim());
  if (!match) return false;
  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  if (year < 2020 || year > 2100 || month < 1 || month > 12 || day < 1 || day > 31) {
    return false;
  }
  const probe = new Date(year, month - 1, day);
  return (
    probe.getFullYear() === year &&
    probe.getMonth() === month - 1 &&
    probe.getDate() === day
  );
}

/**
 * Formats an HH:MM 24-hour string into either 24h ("14:30") or 12h ("2:30 PM") display format.
 */
export function formatTimeDisplay(timeStr, timeFormat = '24h') {
  const mins = parseTimeToMinutes(timeStr);
  if (Number.isNaN(mins)) return String(timeStr ?? '');
  const hours24 = Math.floor(mins / 60);
  const minutes = mins % 60;
  const paddedMin = String(minutes).padStart(2, '0');

  if (timeFormat === '12h') {
    const suffix = hours24 >= 12 ? 'PM' : 'AM';
    const hours12 = hours24 % 12 === 0 ? 12 : hours24 % 12;
    return `${hours12}:${paddedMin} ${suffix}`;
  }

  return `${String(hours24).padStart(2, '0')}:${paddedMin}`;
}

export function normalizeUnavailableException(raw, fallbackIdx = 0) {
  if (!raw || typeof raw !== 'object') return null;
  const date = String(raw.date ?? raw.exception_date ?? raw.exceptionDate ?? '').slice(0, 10);
  const start = String(raw.start ?? raw.start_time ?? raw.startTime ?? '').slice(0, 5);
  const end = String(raw.end ?? raw.end_time ?? raw.endTime ?? '').slice(0, 5);
  if (!isValidCalendarDate(date)) return null;
  const startMins = parseTimeToMinutes(start);
  const endMins = parseTimeToMinutes(end);
  if (Number.isNaN(startMins) || Number.isNaN(endMins) || endMins <= startMins) return null;

  const rawId = raw.id ?? raw.exception_id ?? `ex-${date}-${start}-${fallbackIdx}`;
  return {
    id: String(rawId),
    date,
    start,
    end,
    reason: String(raw.reason ?? raw.label ?? 'Unavailable period').trim() || 'Unavailable period',
  };
}

export function normalizeUnavailableExceptions(payload) {
  const root =
    payload && typeof payload === 'object' && !Array.isArray(payload)
      ? payload.data && typeof payload.data === 'object'
        ? payload.data
        : payload
      : payload;

  let list = [];
  if (Array.isArray(root)) list = root;
  else if (root && typeof root === 'object') {
    if (Array.isArray(root.exceptions)) list = root.exceptions;
    else if (Array.isArray(root.availability_exceptions)) list = root.availability_exceptions;
    else if (Array.isArray(root.unavailable_periods)) list = root.unavailable_periods;
    else if (Array.isArray(root.items)) list = root.items;
  }

  return list
    .map((item, idx) => normalizeUnavailableException(item, idx))
    .filter(Boolean)
    .sort((a, b) => a.date.localeCompare(b.date) || a.start.localeCompare(b.start));
}

export function serializeUnavailableExceptions(exceptions = []) {
  return (Array.isArray(exceptions) ? exceptions : [])
    .filter((ex) => isValidCalendarDate(ex?.date))
    .map((ex) => ({
      ...(ex.id && !String(ex.id).startsWith('local-') ? { id: ex.id } : {}),
      date: ex.date,
      exception_date: ex.date,
      start_time: `${ex.start}:00`,
      end_time: `${ex.end}:00`,
      reason: String(ex.reason ?? 'Unavailable period').trim() || 'Unavailable period',
    }));
}

export function validateUnavailableException(candidate, existingExceptions = []) {
  const errors = {};
  const date = String(candidate?.date ?? '').trim();
  const start = String(candidate?.start ?? '').trim();
  const end = String(candidate?.end ?? '').trim();
  const reason = String(candidate?.reason ?? '').trim();

  if (!isValidCalendarDate(date)) {
    errors.date = 'Select a valid calendar date.';
  }

  const startMins = parseTimeToMinutes(start);
  const endMins = parseTimeToMinutes(end);
  if (Number.isNaN(startMins) || Number.isNaN(endMins)) {
    errors.time = 'Provide valid start and end times.';
  } else if (endMins <= startMins) {
    errors.time = 'End time must be after start time.';
  }

  if (reason.length > 120) {
    errors.reason = 'Reason must be 120 characters or fewer.';
  }

  if (!errors.date && !errors.time && Array.isArray(existingExceptions)) {
    const overlapping = existingExceptions.find((ex) => {
      if (ex.date !== date) return false;
      const exStart = parseTimeToMinutes(ex.start);
      const exEnd = parseTimeToMinutes(ex.end);
      return startMins < exEnd && exStart < endMins;
    });
    if (overlapping) {
      errors.time = `Overlaps with "${overlapping.reason}" (${overlapping.start}–${overlapping.end}) on ${date}.`;
    }
  }

  return {
    isValid: Object.keys(errors).length === 0,
    errors,
  };
}

