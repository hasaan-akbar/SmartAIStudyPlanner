import { isValidIanaTimezone } from '../../utils/dateUtils.js';
import {
  DATE_ONLY_REGEX,
  idParamSchema,
  isNonEmptyString,
  isPositiveId,
  isValidIsoDate,
} from '../../validators/common.validation.js';

export const ALLOWED_SESSION_MINUTES = Object.freeze([25, 45, 60, 90, 120]);
export const ALLOWED_STRATEGIES = Object.freeze([
  'exam-first',
  'deadline-first',
  'difficulty-first',
  'balanced',
]);
export const ALLOWED_PLAN_STATUSES = Object.freeze(['draft', 'active', 'archived']);
const IDEMPOTENCY_KEY_REGEX = /^[a-zA-Z0-9._:-]{4,128}$/;
const JOB_ID_REGEX = /^[a-zA-Z0-9._:-]{1,80}$/;

function isValidCalendarDate(value) {
  if (typeof value !== 'string' || !DATE_ONLY_REGEX.test(value.trim())) return false;
  const [y, m, d] = value.trim().split('-').map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d));
  return dt.getUTCFullYear() === y && dt.getUTCMonth() === m - 1 && dt.getUTCDate() === d;
}

function diffDaysInclusive(startStr, endStr) {
  const [sy, sm, sd] = startStr.split('-').map(Number);
  const [ey, em, ed] = endStr.split('-').map(Number);
  return Math.round((Date.UTC(ey, em - 1, ed) - Date.UTC(sy, sm - 1, sd)) / 86_400_000) + 1;
}

function validateIdArray(raw, fieldName, errors) {
  if (raw === undefined || raw === null) return undefined;
  if (!Array.isArray(raw)) {
    errors[fieldName] = `${fieldName} must be an array of numeric IDs.`;
    return undefined;
  }
  if (raw.length > 200) {
    errors[fieldName] = `${fieldName} cannot exceed 200 items.`;
    return undefined;
  }
  const normalized = [];
  for (const item of raw) {
    if (!isPositiveId(item)) {
      errors[fieldName] = `${fieldName} must contain only valid positive numeric identifiers.`;
      return undefined;
    }
    normalized.push(Number(item));
  }
  return Array.from(new Set(normalized));
}

/**
 * Validation schemas for study plan generation, listing, job status, review,
 * confirmation, regeneration, and deletion (FR-PLAN-01..05).
 */
export const planIdSchema = idParamSchema('id');

export const jobIdSchema = {
  params(params = {}) {
    const errors = {};
    const jobId = String(params.jobId || '').trim();
    if (!JOB_ID_REGEX.test(jobId)) {
      errors.jobId = 'jobId must be a valid non-empty job identifier.';
    }
    return { errors, value: { jobId } };
  },
};

export const listPlansSchema = {
  query(query = {}) {
    const errors = {};
    const status = query.status ? String(query.status).trim().toLowerCase() : 'all';
    if (!['all', ...ALLOWED_PLAN_STATUSES].includes(status)) {
      errors.status = `Status filter must be one of: all, ${ALLOWED_PLAN_STATUSES.join(', ')}.`;
    }
    return {
      errors,
      value: {
        status: status === 'all' ? null : status,
      },
    };
  },
};

export const generatePlanSchema = {
  body(body = {}, req = null) {
    const errors = {};
    if (!body || typeof body !== 'object' || Array.isArray(body)) {
      return { errors: { body: 'Request body must be a JSON object.' } };
    }

    let horizonDays = body.horizon_days !== undefined ? Number(body.horizon_days) : undefined;
    if (horizonDays !== undefined) {
      if (!Number.isInteger(horizonDays) || horizonDays < 1 || horizonDays > 90) {
        errors.horizon_days = 'Planning horizon must be an integer between 1 and 90 days.';
      }
    }

    let startDate = body.start_date !== undefined ? String(body.start_date).trim().slice(0, 10) : undefined;
    let endDate = body.end_date !== undefined ? String(body.end_date).trim().slice(0, 10) : undefined;

    if (body.start_date !== undefined && !isValidCalendarDate(startDate)) {
      errors.start_date = 'Start date must be a valid calendar date (YYYY-MM-DD).';
    }
    if (body.end_date !== undefined && !isValidCalendarDate(endDate)) {
      errors.end_date = 'End date must be a valid calendar date (YYYY-MM-DD).';
    }
    if (startDate && endDate && !errors.start_date && !errors.end_date) {
      const span = diffDaysInclusive(startDate, endDate);
      if (span < 1) {
        errors.end_date = 'End date must be on or after start date.';
      } else if (span > 90) {
        errors.end_date = 'Planning window cannot exceed 90 days.';
      } else {
        horizonDays = span;
      }
    }

    let dailyCapacityMinutes;
    if (body.daily_capacity_minutes !== undefined) {
      const mins = Number(body.daily_capacity_minutes);
      if (!Number.isFinite(mins) || mins < 30 || mins > 720) {
        errors.daily_capacity_minutes = 'Daily study capacity must be between 30 and 720 minutes.';
      } else {
        dailyCapacityMinutes = Math.round(mins);
      }
    } else if (body.daily_capacity_hours !== undefined) {
      const hrs = Number(body.daily_capacity_hours);
      if (!Number.isFinite(hrs) || hrs < 0.5 || hrs > 12) {
        errors.daily_capacity_hours = 'Daily study capacity must be between 0.5 and 12.0 hours.';
      } else {
        dailyCapacityMinutes = Math.round(hrs * 60);
      }
    }

    let preferredSessionMinutes;
    if (body.preferred_session_minutes !== undefined) {
      const mins = Number(body.preferred_session_minutes);
      if (!ALLOWED_SESSION_MINUTES.includes(mins)) {
        errors.preferred_session_minutes = `Preferred session duration must be one of: ${ALLOWED_SESSION_MINUTES.join(', ')} minutes.`;
      } else {
        preferredSessionMinutes = mins;
      }
    }

    if (
      dailyCapacityMinutes !== undefined &&
      preferredSessionMinutes !== undefined &&
      preferredSessionMinutes > dailyCapacityMinutes
    ) {
      errors.preferred_session_minutes =
        'Preferred session duration cannot exceed your daily study capacity.';
    }

    let priorityStrategy;
    if (body.priority_strategy !== undefined) {
      const strategy = String(body.priority_strategy).trim().toLowerCase();
      if (!ALLOWED_STRATEGIES.includes(strategy)) {
        errors.priority_strategy = `Priority strategy must be one of: ${ALLOWED_STRATEGIES.join(', ')}.`;
      } else {
        priorityStrategy = strategy;
      }
    }

    let timezone;
    if (body.timezone !== undefined) {
      const tz = String(body.timezone).trim();
      if (!isValidIanaTimezone(tz)) {
        errors.timezone = 'Please provide a valid IANA timezone identifier.';
      } else {
        timezone = tz;
      }
    }

    let title;
    if (body.title !== undefined && body.title !== null && String(body.title).trim() !== '') {
      if (!isNonEmptyString(body.title, { min: 1, max: 160 })) {
        errors.title = 'Plan title must be between 1 and 160 characters.';
      } else {
        title = String(body.title).trim();
      }
    }

    const subjectIds = validateIdArray(body.subject_ids, 'subject_ids', errors);
    const taskIds = validateIdArray(body.task_ids, 'task_ids', errors);
    const examIds = validateIdArray(body.exam_ids, 'exam_ids', errors);

    const rawIdempotencyKey =
      (typeof req?.get === 'function'
        ? req.get('X-Idempotency-Key') || req.get('Idempotency-Key')
        : null) ||
      body.idempotency_key ||
      null;

    let idempotencyKey = null;
    if (rawIdempotencyKey !== null && rawIdempotencyKey !== undefined && String(rawIdempotencyKey).trim() !== '') {
      const trimmedKey = String(rawIdempotencyKey).trim();
      if (!IDEMPOTENCY_KEY_REGEX.test(trimmedKey)) {
        errors.idempotency_key =
          'Idempotency key must be 4–128 characters using letters, numbers, dots, colons, dashes, or underscores.';
      } else {
        idempotencyKey = trimmedKey;
      }
    }

    return {
      errors,
      value: {
        title,
        horizon_days: horizonDays,
        start_date: startDate,
        end_date: endDate,
        subject_ids: subjectIds,
        task_ids: taskIds,
        exam_ids: examIds,
        daily_capacity_minutes: dailyCapacityMinutes,
        preferred_session_minutes: preferredSessionMinutes,
        priority_strategy: priorityStrategy,
        timezone,
        idempotency_key: idempotencyKey,
      },
    };
  },
};

export const updatePlanSchema = {
  params: planIdSchema.params,
  body(body = {}) {
    const errors = {};
    if (!body || typeof body !== 'object' || Array.isArray(body)) {
      return { errors: { body: 'Request body must be a JSON object.' } };
    }

    let title;
    if (body.title !== undefined) {
      if (!isNonEmptyString(body.title, { min: 1, max: 160 })) {
        errors.title = 'Plan title must be between 1 and 160 characters.';
      } else {
        title = String(body.title).trim();
      }
    }

    let status;
    if (body.status !== undefined) {
      const s = String(body.status).trim().toLowerCase();
      if (!ALLOWED_PLAN_STATUSES.includes(s)) {
        errors.status = "Plan status must be 'draft', 'active', or 'archived'.";
      } else {
        status = s;
      }
    }

    if (body.confirmed !== undefined && typeof body.confirmed !== 'boolean') {
      errors.confirmed = 'confirmed must be a boolean.';
    }
    if (
      body.preserve_completed_sessions !== undefined &&
      typeof body.preserve_completed_sessions !== 'boolean'
    ) {
      errors.preserve_completed_sessions = 'preserve_completed_sessions must be a boolean.';
    }

    let normalizedSessions;
    if (body.sessions !== undefined) {
      if (!Array.isArray(body.sessions)) {
        errors.sessions = 'Sessions must be provided as an array.';
      } else if (body.sessions.length > 250) {
        errors.sessions = 'A study plan cannot contain more than 250 sessions.';
      } else {
        normalizedSessions = [];
        for (let i = 0; i < body.sessions.length; i += 1) {
          const item = body.sessions[i];
          if (!item || typeof item !== 'object' || Array.isArray(item)) {
            errors[`sessions[${i}]`] = 'Each session must be an object.';
            continue;
          }

          const sTitle = String(item.title ?? '').trim();
          if (!sTitle || sTitle.length > 160) {
            errors[`sessions[${i}].title`] = 'Session title must be between 1 and 160 characters.';
          }

          if (!isValidIsoDate(item.starts_at) || !isValidIsoDate(item.ends_at)) {
            errors[`sessions[${i}].starts_at`] = 'Session starts_at and ends_at must be valid ISO timestamps.';
          } else {
            const startMs = new Date(item.starts_at).getTime();
            const endMs = new Date(item.ends_at).getTime();
            if (endMs <= startMs) {
              errors[`sessions[${i}].ends_at`] = 'Session ends_at must be strictly after starts_at.';
            }
          }

          if (
            item.subject_id !== undefined &&
            item.subject_id !== null &&
            String(item.subject_id).trim() !== '' &&
            !isPositiveId(item.subject_id)
          ) {
            errors[`sessions[${i}].subject_id`] = 'subject_id must be a positive numeric ID.';
          }

          if (
            item.task_id !== undefined &&
            item.task_id !== null &&
            String(item.task_id).trim() !== '' &&
            !isPositiveId(item.task_id)
          ) {
            errors[`sessions[${i}].task_id`] = 'task_id must be a positive numeric ID.';
          }

          const startMs = isValidIsoDate(item.starts_at) ? new Date(item.starts_at).getTime() : NaN;
          const endMs = isValidIsoDate(item.ends_at) ? new Date(item.ends_at).getTime() : NaN;
          const computedMinutes =
            !Number.isNaN(startMs) && !Number.isNaN(endMs) && endMs > startMs
              ? Math.round((endMs - startMs) / 60_000)
              : Number(item.planned_minutes || 60);

          normalizedSessions.push({
            id: item.id !== undefined && item.id !== null ? String(item.id) : undefined,
            subject_id:
              item.subject_id !== undefined && item.subject_id !== null && String(item.subject_id).trim() !== ''
                ? Number(item.subject_id)
                : null,
            task_id:
              item.task_id !== undefined && item.task_id !== null && String(item.task_id).trim() !== ''
                ? Number(item.task_id)
                : null,
            title: sTitle,
            starts_at: isValidIsoDate(item.starts_at) ? new Date(item.starts_at).toISOString() : item.starts_at,
            ends_at: isValidIsoDate(item.ends_at) ? new Date(item.ends_at).toISOString() : item.ends_at,
            planned_minutes: computedMinutes,
          });
        }
      }
    }

    return {
      errors,
      value: {
        title,
        status,
        confirmed: body.confirmed,
        preserve_completed_sessions: body.preserve_completed_sessions ?? true,
        sessions: normalizedSessions,
      },
    };
  },
};

export const regeneratePlanSchema = {
  params: planIdSchema.params,
  body(body = {}, req = null) {
    const errors = {};
    if (!body || typeof body !== 'object' || Array.isArray(body)) {
      return { errors: { body: 'Request body must be a JSON object.' } };
    }

    if (
      body.preserve_completed_sessions !== undefined &&
      typeof body.preserve_completed_sessions !== 'boolean'
    ) {
      errors.preserve_completed_sessions = 'preserve_completed_sessions must be a boolean.';
    }

    if (body.priority_strategy !== undefined && !ALLOWED_STRATEGIES.includes(body.priority_strategy)) {
      errors.priority_strategy = `Priority strategy must be one of: ${ALLOWED_STRATEGIES.join(', ')}.`;
    }

    if (
      body.preferred_session_minutes !== undefined &&
      !ALLOWED_SESSION_MINUTES.includes(Number(body.preferred_session_minutes))
    ) {
      errors.preferred_session_minutes = `Preferred session duration must be one of: ${ALLOWED_SESSION_MINUTES.join(', ')} minutes.`;
    }

    let dailyCapacityMinutes;
    if (body.daily_capacity_minutes !== undefined) {
      const mins = Number(body.daily_capacity_minutes);
      if (!Number.isFinite(mins) || mins < 30 || mins > 720) {
        errors.daily_capacity_minutes = 'Daily study capacity must be between 30 and 720 minutes.';
      } else {
        dailyCapacityMinutes = Math.round(mins);
      }
    } else if (body.daily_capacity_hours !== undefined) {
      const hrs = Number(body.daily_capacity_hours);
      if (!Number.isFinite(hrs) || hrs < 0.5 || hrs > 12) {
        errors.daily_capacity_hours = 'Daily study capacity must be between 0.5 and 12.0 hours.';
      } else {
        dailyCapacityMinutes = Math.round(hrs * 60);
      }
    }

    const rawIdempotencyKey =
      (typeof req?.get === 'function'
        ? req.get('X-Idempotency-Key') || req.get('Idempotency-Key')
        : null) ||
      body.idempotency_key ||
      null;

    let idempotencyKey = null;
    if (rawIdempotencyKey !== null && rawIdempotencyKey !== undefined && String(rawIdempotencyKey).trim() !== '') {
      const trimmed = String(rawIdempotencyKey).trim();
      if (!IDEMPOTENCY_KEY_REGEX.test(trimmed)) {
        errors.idempotency_key = 'Invalid idempotency key format.';
      } else {
        idempotencyKey = trimmed;
      }
    }

    return {
      errors,
      value: {
        preserve_completed_sessions: body.preserve_completed_sessions ?? true,
        priority_strategy: body.priority_strategy,
        preferred_session_minutes:
          body.preferred_session_minutes !== undefined ? Number(body.preferred_session_minutes) : undefined,
        daily_capacity_minutes: dailyCapacityMinutes,
        idempotency_key: idempotencyKey,
      },
    };
  },
};

export default {
  planIdSchema,
  jobIdSchema,
  listPlansSchema,
  generatePlanSchema,
  updatePlanSchema,
  regeneratePlanSchema,
};
