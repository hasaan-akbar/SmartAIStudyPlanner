import { idParamSchema } from '../../validators/common.validation.js';
import {
  formatMinutesToSqlTime,
  isValidTimezone,
  onboardingAvailabilitySchema,
  parseTimeToMinutes,
} from '../onboarding/onboarding.validation.js';
import { parseStrictIsoDate } from '../tasks/task.validation.js';

export const ALLOWED_TIME_FORMATS = new Set(['24h', '12h']);
export const ALLOWED_EXCEPTION_TYPES = new Set(['UNAVAILABLE', 'MODIFIED']);
export const MAX_AVAILABILITY_EXCEPTIONS = 60;
export const MAX_EXCEPTION_NOTES_LENGTH = 120;

const DATE_ONLY_PATTERN = /^(\d{4})-(\d{2})-(\d{2})$/;

function isPlainObject(value) {
  return Boolean(value) && typeof value === 'object' && !Array.isArray(value);
}

/**
 * Parses a single exception entry supporting both:
 * 1. Canonical ISO timestamps (`starts_at`, `ends_at`, `exception_type`, `notes`)
 * 2. Frontend date + time shape (`date` / `exception_date`, `start_time` / `start`, `end_time` / `end`, `reason`)
 */
export function parseExceptionPayload(input, errors, prefix = '') {
  const key = (field) => (prefix ? `${prefix}.${field}` : field);

  if (!isPlainObject(input)) {
    errors[prefix || 'body'] = 'Exception entry must be a valid JSON object.';
    return null;
  }

  let startsAt = null;
  let endsAt = null;

  const rawStartsAt = input.starts_at ?? input.startsAt;
  const rawEndsAt = input.ends_at ?? input.endsAt;

  if (rawStartsAt !== undefined || rawEndsAt !== undefined) {
    startsAt = parseStrictIsoDate(String(rawStartsAt ?? ''));
    endsAt = parseStrictIsoDate(String(rawEndsAt ?? ''));
    if (!startsAt) {
      errors[key('starts_at')] = 'A valid ISO-8601 start timestamp is required.';
    }
    if (!endsAt) {
      errors[key('ends_at')] = 'A valid ISO-8601 end timestamp is required.';
    }
  } else {
    const rawDate = String(input.date ?? input.exception_date ?? input.exceptionDate ?? '').trim();
    const dateMatch = DATE_ONLY_PATTERN.exec(rawDate);
    let validDateParts = null;

    if (!dateMatch) {
      errors[key('date')] = 'Provide a valid YYYY-MM-DD calendar date.';
    } else {
      const year = Number(dateMatch[1]);
      const month = Number(dateMatch[2]);
      const day = Number(dateMatch[3]);
      const check = new Date(Date.UTC(year, month - 1, day));
      if (
        year < 2020 ||
        year > 2100 ||
        check.getUTCFullYear() !== year ||
        check.getUTCMonth() !== month - 1 ||
        check.getUTCDate() !== day
      ) {
        errors[key('date')] = 'Provide a valid calendar date (2020–2100).';
      } else {
        validDateParts = { year, month, day };
      }
    }

    const startMins = parseTimeToMinutes(
      String(input.start_time ?? input.startTime ?? input.start ?? '')
    );
    const endMins = parseTimeToMinutes(String(input.end_time ?? input.endTime ?? input.end ?? ''));

    if (Number.isNaN(startMins)) {
      errors[key('start_time')] = 'Start time must be a valid 24-hour HH:MM time.';
    }
    if (Number.isNaN(endMins)) {
      errors[key('end_time')] = 'End time must be a valid 24-hour HH:MM time.';
    }

    if (validDateParts && !Number.isNaN(startMins) && !Number.isNaN(endMins)) {
      startsAt = new Date(
        Date.UTC(
          validDateParts.year,
          validDateParts.month - 1,
          validDateParts.day,
          Math.floor(startMins / 60),
          startMins % 60,
          0,
          0
        )
      );
      endsAt = new Date(
        Date.UTC(
          validDateParts.year,
          validDateParts.month - 1,
          validDateParts.day,
          Math.floor(endMins / 60),
          endMins % 60,
          0,
          0
        )
      );
    }
  }

  if (startsAt && endsAt && endsAt.getTime() <= startsAt.getTime()) {
    errors[key('ends_at')] = 'Exception end time must be strictly after start time.';
  }

  const rawType = input.exception_type ?? input.exceptionType ?? 'UNAVAILABLE';
  const exceptionType = String(rawType).trim().toUpperCase();
  if (!ALLOWED_EXCEPTION_TYPES.has(exceptionType)) {
    errors[key('exception_type')] = "Exception type must be 'UNAVAILABLE' or 'MODIFIED'.";
  }

  const rawNotes = input.notes ?? input.reason ?? input.label ?? null;
  let notes = null;
  if (rawNotes !== null && rawNotes !== undefined) {
    if (typeof rawNotes !== 'string') {
      errors[key('notes')] = 'Exception reason/notes must be a string.';
    } else if (rawNotes.trim().length > MAX_EXCEPTION_NOTES_LENGTH) {
      errors[key('notes')] = `Exception reason/notes must not exceed ${MAX_EXCEPTION_NOTES_LENGTH} characters.`;
    } else {
      notes = rawNotes.trim() || null;
    }
  }

  if (!startsAt || !endsAt || endsAt.getTime() <= startsAt.getTime()) {
    return null;
  }

  return {
    starts_at: startsAt,
    ends_at: endsAt,
    exception_type: ALLOWED_EXCEPTION_TYPES.has(exceptionType) ? exceptionType : 'UNAVAILABLE',
    notes,
  };
}

export const exceptionIdSchema = idParamSchema('id');

/**
 * Validates `PUT /api/v1/availability/rules`.
 * Reuses `onboardingAvailabilitySchema` for weekday/time/overlap validation, and additionally
 * validates optional `time_format` ('24h' | '12h') and optional embedded `exceptions[]`.
 */
export const updateAvailabilityRulesSchema = {
  body(body = {}) {
    if (!isPlainObject(body)) {
      return { errors: { body: 'Request body must be a valid JSON object.' } };
    }

    const baseResult = onboardingAvailabilitySchema.body(body);
    const errors = { ...(baseResult.errors || {}) };

    let timeFormat = null;
    const rawFormat = body.time_format ?? body.timeFormat;
    if (rawFormat !== undefined && rawFormat !== null && String(rawFormat).trim() !== '') {
      const normalized = String(rawFormat).trim().toLowerCase();
      if (!ALLOWED_TIME_FORMATS.has(normalized)) {
        errors.time_format = "Time format must be either '24h' or '12h'.";
      } else {
        timeFormat = normalized;
      }
    }

    if (body.timezone !== undefined && body.timezone !== null && String(body.timezone).trim() !== '') {
      if (!isValidTimezone(body.timezone)) {
        errors.timezone = 'Please provide a valid IANA timezone identifier.';
      }
    }

    let normalizedExceptions;
    if (body.exceptions !== undefined) {
      if (!Array.isArray(body.exceptions)) {
        errors.exceptions = 'exceptions must be an array of unavailable period objects.';
      } else if (body.exceptions.length > MAX_AVAILABILITY_EXCEPTIONS) {
        errors.exceptions = `At most ${MAX_AVAILABILITY_EXCEPTIONS} unavailable exceptions can be saved.`;
      } else {
        normalizedExceptions = [];
        body.exceptions.forEach((item, idx) => {
          const parsed = parseExceptionPayload(item, errors, `exceptions[${idx}]`);
          if (parsed) {
            normalizedExceptions.push({ ...parsed, _index: idx });
          }
        });

        // Pairwise overlap check across embedded exceptions
        normalizedExceptions.sort(
          (a, b) =>
            a.starts_at.getTime() - b.starts_at.getTime() ||
            a.ends_at.getTime() - b.ends_at.getTime()
        );
        for (let i = 1; i < normalizedExceptions.length; i += 1) {
          const prev = normalizedExceptions[i - 1];
          const curr = normalizedExceptions[i];
          if (curr.starts_at.getTime() < prev.ends_at.getTime()) {
            errors[`exceptions[${curr._index}]`] =
              'Unavailable exception overlaps with another exception period.';
          }
        }
        normalizedExceptions = normalizedExceptions.map(({ _index, ...rest }) => rest);
      }
    }

    return {
      errors,
      value: {
        rules: baseResult.value?.rules || [],
        timezone: baseResult.value?.timezone ?? null,
        time_format: timeFormat,
        ...(normalizedExceptions !== undefined ? { exceptions: normalizedExceptions } : {}),
      },
    };
  },
};

export const createExceptionSchema = {
  body(body = {}) {
    const errors = {};
    const parsed = parseExceptionPayload(body, errors);
    return {
      errors,
      value: parsed,
    };
  },
};

export { formatMinutesToSqlTime, parseTimeToMinutes };

export default {
  ALLOWED_TIME_FORMATS,
  ALLOWED_EXCEPTION_TYPES,
  exceptionIdSchema,
  updateAvailabilityRulesSchema,
  createExceptionSchema,
};
