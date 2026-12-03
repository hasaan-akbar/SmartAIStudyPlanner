import { isValidIanaTimezone } from '../../utils/dateUtils.js';
import {
  DATE_ONLY_REGEX,
  idParamSchema,
  isNonEmptyString,
  isPositiveId,
  isValidIsoDate,
  validatePaginationQuery,
} from '../../validators/common.validation.js';

export const ALLOWED_TIMETABLE_KINDS = Object.freeze([
  'session',
  'exam',
  'task',
  'availability',
  'personal',
  'reminder',
]);

export const STANDALONE_CALENDAR_EVENT_TYPES = Object.freeze(['personal', 'reminder']);

export const ALLOWED_TIMETABLE_STATUSES = Object.freeze([
  'all',
  'scheduled',
  'in_progress',
  'paused',
  'completed',
  'skipped',
  'pending',
  'overdue',
  'upcoming',
  'past',
]);

const KIND_ALIAS_MAP = Object.freeze({
  study: 'session',
  sessions: 'session',
  exams: 'exam',
  deadline: 'task',
  deadlines: 'task',
  tasks: 'task',
  exception: 'availability',
  unavailable: 'availability',
});

const FORBIDDEN_CLIENT_FIELDS = Object.freeze(['user_id', 'userId', 'reference_type', 'reference_id']);

function isValidDateOrIso(value) {
  if (typeof value !== 'string' || !value.trim()) return false;
  const trimmed = value.trim();
  if (DATE_ONLY_REGEX.test(trimmed)) {
    const [y, m, d] = trimmed.split('-').map(Number);
    const dt = new Date(Date.UTC(y, m - 1, d));
    return dt.getUTCFullYear() === y && dt.getUTCMonth() === m - 1 && dt.getUTCDate() === d;
  }
  return isValidIsoDate(trimmed);
}

function parseKindFilter(rawKind, errors) {
  if (!rawKind || String(rawKind).trim().toLowerCase() === 'all') {
    return null;
  }
  const parts = String(rawKind)
    .split(',')
    .map((p) => p.trim().toLowerCase())
    .filter(Boolean);

  const normalized = [];
  for (const part of parts) {
    const mapped = KIND_ALIAS_MAP[part] || part;
    if (!ALLOWED_TIMETABLE_KINDS.includes(mapped)) {
      errors.type = `Invalid event type '${part}'. Allowed values: all, ${ALLOWED_TIMETABLE_KINDS.join(', ')}.`;
      return null;
    }
    normalized.push(mapped);
  }
  return Array.from(new Set(normalized));
}

function checkForbiddenFields(body, errors) {
  if (!body || typeof body !== 'object') return;
  for (const field of FORBIDDEN_CLIENT_FIELDS) {
    if (Object.prototype.hasOwnProperty.call(body, field) && body[field] !== undefined) {
      errors[field] = `Field '${field}' is server-managed and cannot be supplied by clients.`;
    }
  }
}

/**
 * Validation schemas for Calendar & Timetable aggregation and standalone calendar events (SRS §9).
 */
export const calendarEventIdSchema = idParamSchema('id');

export const timetableQuerySchema = {
  query(query = {}) {
    const errors = {};

    const from = query.from ? String(query.from).trim() : null;
    const to = query.to ? String(query.to).trim() : null;

    if (from && !isValidDateOrIso(from)) {
      errors.from = 'from must be a valid YYYY-MM-DD date or ISO-8601 timestamp.';
    }
    if (to && !isValidDateOrIso(to)) {
      errors.to = 'to must be a valid YYYY-MM-DD date or ISO-8601 timestamp.';
    }

    let timezone = null;
    if (query.timezone !== undefined && String(query.timezone).trim() !== '') {
      const tz = String(query.timezone).trim();
      if (!isValidIanaTimezone(tz)) {
        errors.timezone = 'timezone must be a valid IANA timezone identifier.';
      } else {
        timezone = tz;
      }
    }

    const rawType = query.type ?? query.event_type ?? query.kind ?? 'all';
    const kinds = parseKindFilter(rawType, errors);

    const rawSubjectId = query.subject_id ?? query.subjectId;
    let subjectId = null;
    if (rawSubjectId !== undefined && String(rawSubjectId).trim() !== '' && String(rawSubjectId).trim().toLowerCase() !== 'all') {
      if (!isPositiveId(rawSubjectId)) {
        errors.subject_id = 'subject_id must be a valid positive numeric identifier.';
      } else {
        subjectId = Number(rawSubjectId);
      }
    }

    const rawPlanId = query.plan_id ?? query.planId;
    let planId = null;
    if (rawPlanId !== undefined && String(rawPlanId).trim() !== '') {
      if (!isPositiveId(rawPlanId)) {
        errors.plan_id = 'plan_id must be a valid positive numeric identifier.';
      } else {
        planId = Number(rawPlanId);
      }
    }

    const status = query.status ? String(query.status).trim().toLowerCase() : 'all';
    if (!ALLOWED_TIMETABLE_STATUSES.includes(status)) {
      errors.status = `status must be one of: ${ALLOWED_TIMETABLE_STATUSES.join(', ')}.`;
    }

    const includeAvailability =
      query.include_availability !== undefined
        ? !['false', '0', 'no'].includes(String(query.include_availability).trim().toLowerCase())
        : true;

    return {
      errors,
      value: {
        from,
        to,
        timezone,
        kinds,
        subjectId,
        planId,
        status: status === 'all' ? null : status,
        includeAvailability,
      },
    };
  },
};

export const listCalendarEventsSchema = {
  query(query = {}) {
    const { errors, normalized } = validatePaginationQuery(query, { maxLimit: 100 });

    const from = query.from ? String(query.from).trim() : null;
    const to = query.to ? String(query.to).trim() : null;
    if (from && !isValidDateOrIso(from)) {
      errors.from = 'from must be a valid YYYY-MM-DD date or ISO-8601 timestamp.';
    }
    if (to && !isValidDateOrIso(to)) {
      errors.to = 'to must be a valid YYYY-MM-DD date or ISO-8601 timestamp.';
    }

    const rawEventType = query.event_type ?? query.type;
    let eventType = null;
    if (rawEventType && String(rawEventType).trim().toLowerCase() !== 'all') {
      const t = String(rawEventType).trim().toLowerCase();
      if (!STANDALONE_CALENDAR_EVENT_TYPES.includes(t)) {
        errors.event_type = `Standalone event_type filter must be one of: all, ${STANDALONE_CALENDAR_EVENT_TYPES.join(', ')}.`;
      } else {
        eventType = t;
      }
    }

    let timezone = null;
    if (query.timezone !== undefined && String(query.timezone).trim() !== '') {
      const tz = String(query.timezone).trim();
      if (!isValidIanaTimezone(tz)) {
        errors.timezone = 'timezone must be a valid IANA timezone identifier.';
      } else {
        timezone = tz;
      }
    }

    return {
      errors,
      value: {
        from,
        to,
        eventType,
        timezone,
        page: normalized.page,
        limit: normalized.limit,
      },
    };
  },
};

export const createCalendarEventSchema = {
  body(body = {}) {
    const errors = {};
    if (!body || typeof body !== 'object' || Array.isArray(body)) {
      return { errors: { body: 'Request body must be a JSON object.' } };
    }
    checkForbiddenFields(body, errors);

    if (!isNonEmptyString(body.title, { min: 1, max: 160 })) {
      errors.title = 'Event title must be between 1 and 160 characters.';
    }

    const rawType = body.event_type ?? body.eventType ?? 'personal';
    const eventType = String(rawType).trim().toLowerCase();
    if (!STANDALONE_CALENDAR_EVENT_TYPES.includes(eventType)) {
      errors.event_type =
        "Standalone calendar events only support 'personal' or 'reminder'. Create exams via /api/v1/exams, tasks via /api/v1/tasks, and study sessions via /api/v1/sessions to avoid duplicate records.";
    }

    const startsAt = body.starts_at ?? body.startsAt;
    const endsAt = body.ends_at ?? body.endsAt;

    if (!isValidIsoDate(startsAt)) {
      errors.starts_at = 'starts_at must be a valid ISO-8601 timestamp.';
    }
    if (!isValidIsoDate(endsAt)) {
      errors.ends_at = 'ends_at must be a valid ISO-8601 timestamp.';
    }
    if (isValidIsoDate(startsAt) && isValidIsoDate(endsAt)) {
      if (new Date(endsAt).getTime() < new Date(startsAt).getTime()) {
        errors.ends_at = 'ends_at must be on or after starts_at.';
      }
    }

    let notes = null;
    if (body.notes !== undefined && body.notes !== null) {
      if (typeof body.notes !== 'string' || body.notes.length > 500) {
        errors.notes = 'Event notes must be a string up to 500 characters.';
      } else {
        notes = body.notes.trim() || null;
      }
    }

    return {
      errors,
      value: {
        title: typeof body.title === 'string' ? body.title.trim() : '',
        event_type: eventType,
        starts_at: isValidIsoDate(startsAt) ? new Date(startsAt).toISOString() : null,
        ends_at: isValidIsoDate(endsAt) ? new Date(endsAt).toISOString() : null,
        notes,
      },
    };
  },
};

export const updateCalendarEventSchema = {
  params: calendarEventIdSchema.params,
  body(body = {}) {
    const errors = {};
    if (!body || typeof body !== 'object' || Array.isArray(body)) {
      return { errors: { body: 'Request body must be a JSON object.' } };
    }
    checkForbiddenFields(body, errors);

    let title;
    if (body.title !== undefined) {
      if (!isNonEmptyString(body.title, { min: 1, max: 160 })) {
        errors.title = 'Event title must be between 1 and 160 characters.';
      } else {
        title = String(body.title).trim();
      }
    }

    let eventType;
    const rawType = body.event_type ?? body.eventType;
    if (rawType !== undefined) {
      const t = String(rawType).trim().toLowerCase();
      if (!STANDALONE_CALENDAR_EVENT_TYPES.includes(t)) {
        errors.event_type = "Standalone calendar events only support 'personal' or 'reminder'.";
      } else {
        eventType = t;
      }
    }

    const startsAt = body.starts_at ?? body.startsAt;
    const endsAt = body.ends_at ?? body.endsAt;
    if (startsAt !== undefined && !isValidIsoDate(startsAt)) {
      errors.starts_at = 'starts_at must be a valid ISO-8601 timestamp.';
    }
    if (endsAt !== undefined && !isValidIsoDate(endsAt)) {
      errors.ends_at = 'ends_at must be a valid ISO-8601 timestamp.';
    }
    if (startsAt !== undefined && endsAt !== undefined && isValidIsoDate(startsAt) && isValidIsoDate(endsAt)) {
      if (new Date(endsAt).getTime() < new Date(startsAt).getTime()) {
        errors.ends_at = 'ends_at must be on or after starts_at.';
      }
    }

    let notes;
    if (body.notes !== undefined) {
      if (body.notes === null) {
        notes = null;
      } else if (typeof body.notes !== 'string' || body.notes.length > 500) {
        errors.notes = 'Event notes must be a string up to 500 characters.';
      } else {
        notes = body.notes.trim() || null;
      }
    }

    return {
      errors,
      value: {
        title,
        event_type: eventType,
        starts_at: startsAt !== undefined && isValidIsoDate(startsAt) ? new Date(startsAt).toISOString() : undefined,
        ends_at: endsAt !== undefined && isValidIsoDate(endsAt) ? new Date(endsAt).toISOString() : undefined,
        notes,
      },
    };
  },
};

export default {
  ALLOWED_TIMETABLE_KINDS,
  STANDALONE_CALENDAR_EVENT_TYPES,
  ALLOWED_TIMETABLE_STATUSES,
  calendarEventIdSchema,
  timetableQuerySchema,
  listCalendarEventsSchema,
  createCalendarEventSchema,
  updateCalendarEventSchema,
};
