import {
  idParamSchema,
  isNonEmptyString,
  isPositiveId,
  isValidIsoDate,
  validatePaginationQuery,
} from '../../validators/common.validation.js';

export const ALLOWED_SESSION_STATUSES = Object.freeze([
  'scheduled',
  'in_progress',
  'paused',
  'completed',
  'skipped',
]);

const IDEMPOTENCY_KEY_REGEX = /^[a-zA-Z0-9._:-]{4,128}$/;

/**
 * Server-authoritative timer/ownership fields clients MUST NEVER spoof directly.
 */
const FORBIDDEN_CLIENT_FIELDS = Object.freeze([
  'user_id',
  'userId',
  'accumulated_seconds',
  'accumulatedSeconds',
  'actual_started_at',
  'actualStartedAt',
  'actual_ended_at',
  'actualEndedAt',
  'segment_started_at',
  'segmentStartedAt',
]);

function checkForbiddenFields(body, errors) {
  if (!body || typeof body !== 'object') return;
  for (const field of FORBIDDEN_CLIENT_FIELDS) {
    if (Object.prototype.hasOwnProperty.call(body, field) && body[field] !== undefined) {
      errors[field] = `Field '${field}' is server-authoritative and cannot be set by clients.`;
    }
  }
}

function extractIdempotencyKey(body, req, errors) {
  const raw =
    (typeof req?.get === 'function'
      ? req.get('X-Idempotency-Key') || req.get('Idempotency-Key')
      : null) ||
    body?.idempotency_key ||
    body?.idempotencyKey ||
    null;

  if (raw === null || raw === undefined || String(raw).trim() === '') {
    return null;
  }
  const trimmed = String(raw).trim();
  if (!IDEMPOTENCY_KEY_REGEX.test(trimmed)) {
    errors.idempotency_key =
      'Idempotency key must be 4–128 characters using letters, numbers, dots, colons, dashes, or underscores.';
    return null;
  }
  return trimmed;
}

function parseOptionalPositiveId(raw, fieldName, errors) {
  if (raw === undefined) return undefined;
  if (raw === null || String(raw).trim() === '') return null;
  if (!isPositiveId(raw)) {
    errors[fieldName] = `${fieldName} must be a valid positive numeric identifier.`;
    return undefined;
  }
  return Number(raw);
}

/**
 * Validation schemas for study sessions & focus timer endpoints (FR-SESSION-01..02, BR-04).
 */
export const sessionIdSchema = idParamSchema('id');

export const listSessionsSchema = {
  query(query = {}) {
    const { errors, normalized } = validatePaginationQuery(query, { maxLimit: 200 });

    const from = query.from ? String(query.from).trim() : null;
    const to = query.to ? String(query.to).trim() : null;
    if (from && !isValidIsoDate(from)) {
      errors.from = 'from must be a valid ISO-8601 date or timestamp.';
    }
    if (to && !isValidIsoDate(to)) {
      errors.to = 'to must be a valid ISO-8601 date or timestamp.';
    }

    const subjectId = parseOptionalPositiveId(query.subject_id ?? query.subjectId, 'subject_id', errors);
    const taskId = parseOptionalPositiveId(query.task_id ?? query.taskId, 'task_id', errors);
    const planId = parseOptionalPositiveId(query.plan_id ?? query.planId, 'plan_id', errors);

    const status = query.status ? String(query.status).trim().toLowerCase() : 'all';
    if (!['all', ...ALLOWED_SESSION_STATUSES].includes(status)) {
      errors.status = `status must be one of: all, ${ALLOWED_SESSION_STATUSES.join(', ')}.`;
    }

    return {
      errors,
      value: {
        from,
        to,
        subjectId: subjectId ?? null,
        taskId: taskId ?? null,
        planId: planId ?? null,
        status: status === 'all' ? null : status,
        page: normalized.page,
        limit: normalized.limit,
      },
    };
  },
};

export const startFocusSessionSchema = {
  body(body = {}, req = null) {
    const errors = {};
    if (!body || typeof body !== 'object' || Array.isArray(body)) {
      return { errors: { body: 'Request body must be a JSON object.' } };
    }
    checkForbiddenFields(body, errors);

    let title = 'Focus Study Session';
    if (body.title !== undefined && body.title !== null && String(body.title).trim() !== '') {
      if (!isNonEmptyString(body.title, { min: 1, max: 160 })) {
        errors.title = 'Session title must be between 1 and 160 characters.';
      } else {
        title = String(body.title).trim();
      }
    }

    const rawPlanned = body.planned_minutes ?? body.plannedMinutes;
    let plannedMinutes = 45;
    if (rawPlanned !== undefined && rawPlanned !== null) {
      const numeric = Number(rawPlanned);
      if (!Number.isInteger(numeric) || numeric < 5 || numeric > 240) {
        errors.planned_minutes = 'planned_minutes must be an integer between 5 and 240.';
      } else {
        plannedMinutes = numeric;
      }
    }

    const subjectId = parseOptionalPositiveId(body.subject_id ?? body.subjectId, 'subject_id', errors);
    const taskId = parseOptionalPositiveId(body.task_id ?? body.taskId, 'task_id', errors);
    const planId = parseOptionalPositiveId(body.plan_id ?? body.planId, 'plan_id', errors);

    let notes = null;
    if (body.notes !== undefined && body.notes !== null) {
      if (typeof body.notes !== 'string' || body.notes.length > 1000) {
        errors.notes = 'Session notes must be a string up to 1000 characters.';
      } else {
        notes = body.notes.trim() || null;
      }
    }

    const idempotencyKey = extractIdempotencyKey(body, req, errors);

    return {
      errors,
      value: {
        title,
        planned_minutes: plannedMinutes,
        subject_id: subjectId ?? null,
        task_id: taskId ?? null,
        plan_id: planId ?? null,
        notes,
        idempotency_key: idempotencyKey,
      },
    };
  },
};

export const createSessionSchema = {
  body(body = {}, req = null) {
    const errors = {};
    if (!body || typeof body !== 'object' || Array.isArray(body)) {
      return { errors: { body: 'Request body must be a JSON object.' } };
    }
    checkForbiddenFields(body, errors);

    const status = body.status !== undefined ? String(body.status).trim().toLowerCase() : 'scheduled';
    if (!ALLOWED_SESSION_STATUSES.includes(status)) {
      errors.status = `Session status must be one of: ${ALLOWED_SESSION_STATUSES.join(', ')}.`;
    } else if (status === 'paused' || status === 'skipped') {
      errors.status = "New sessions cannot be created directly in 'paused' or 'skipped' status.";
    }

    let title = 'Focus Study Session';
    if (body.title !== undefined && body.title !== null && String(body.title).trim() !== '') {
      if (!isNonEmptyString(body.title, { min: 1, max: 160 })) {
        errors.title = 'Session title must be between 1 and 160 characters.';
      } else {
        title = String(body.title).trim();
      }
    }

    const startsAt = body.starts_at ?? body.startsAt;
    const endsAt = body.ends_at ?? body.endsAt;

    if (startsAt !== undefined && startsAt !== null && !isValidIsoDate(startsAt)) {
      errors.starts_at = 'starts_at must be a valid ISO-8601 timestamp.';
    }
    if (endsAt !== undefined && endsAt !== null && !isValidIsoDate(endsAt)) {
      errors.ends_at = 'ends_at must be a valid ISO-8601 timestamp.';
    }

    if (status === 'scheduled' && (!startsAt || !endsAt)) {
      if (!startsAt) errors.starts_at = 'starts_at is required for scheduled sessions.';
      if (!endsAt) errors.ends_at = 'ends_at is required for scheduled sessions.';
    }
    if (status === 'completed' && !endsAt) {
      errors.ends_at = 'ends_at is required when logging a completed focus session.';
    }

    if (startsAt && endsAt && isValidIsoDate(startsAt) && isValidIsoDate(endsAt)) {
      if (new Date(endsAt).getTime() <= new Date(startsAt).getTime()) {
        errors.ends_at = 'ends_at must be strictly after starts_at.';
      }
    }

    const rawPlanned = body.planned_minutes ?? body.plannedMinutes;
    let plannedMinutes;
    if (rawPlanned !== undefined && rawPlanned !== null) {
      const numeric = Number(rawPlanned);
      if (!Number.isFinite(numeric) || numeric < 1 || numeric > 1440) {
        errors.planned_minutes = 'planned_minutes must be between 1 and 1440.';
      } else {
        plannedMinutes = Math.round(numeric);
      }
    }

    const rawActualMins = body.actual_minutes ?? body.actualMinutes;
    let actualMinutes;
    if (rawActualMins !== undefined && rawActualMins !== null) {
      const numeric = Number(rawActualMins);
      if (!Number.isFinite(numeric) || numeric < 0 || numeric > 1440) {
        errors.actual_minutes = 'actual_minutes must be between 0 and 1440.';
      } else {
        actualMinutes = Math.round(numeric);
      }
    }

    const rawActualSecs = body.actual_seconds ?? body.actualSeconds;
    let actualSeconds;
    if (rawActualSecs !== undefined && rawActualSecs !== null) {
      const numeric = Number(rawActualSecs);
      if (!Number.isFinite(numeric) || numeric < 0 || numeric > 86400) {
        errors.actual_seconds = 'actual_seconds must be between 0 and 86400.';
      } else {
        actualSeconds = Math.floor(numeric);
      }
    }

    const subjectId = parseOptionalPositiveId(body.subject_id ?? body.subjectId, 'subject_id', errors);
    const taskId = parseOptionalPositiveId(body.task_id ?? body.taskId, 'task_id', errors);
    const planId = parseOptionalPositiveId(body.plan_id ?? body.planId, 'plan_id', errors);

    let notes = null;
    if (body.notes !== undefined && body.notes !== null) {
      if (typeof body.notes !== 'string' || body.notes.length > 1000) {
        errors.notes = 'Session notes must be a string up to 1000 characters.';
      } else {
        notes = body.notes.trim() || null;
      }
    }

    const idempotencyKey = extractIdempotencyKey(body, req, errors);

    return {
      errors,
      value: {
        title,
        status,
        starts_at: startsAt && isValidIsoDate(startsAt) ? new Date(startsAt).toISOString() : null,
        ends_at: endsAt && isValidIsoDate(endsAt) ? new Date(endsAt).toISOString() : null,
        planned_minutes: plannedMinutes,
        actual_minutes: actualMinutes,
        actual_seconds: actualSeconds,
        subject_id: subjectId ?? null,
        task_id: taskId ?? null,
        plan_id: planId ?? null,
        notes,
        idempotency_key: idempotencyKey,
      },
    };
  },
};

export const updateSessionSchema = {
  params: sessionIdSchema.params,
  body(body = {}, req = null) {
    const errors = {};
    if (!body || typeof body !== 'object' || Array.isArray(body)) {
      return { errors: { body: 'Request body must be a JSON object.' } };
    }
    checkForbiddenFields(body, errors);

    let title;
    if (body.title !== undefined) {
      if (!isNonEmptyString(body.title, { min: 1, max: 160 })) {
        errors.title = 'Session title must be between 1 and 160 characters.';
      } else {
        title = String(body.title).trim();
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
      if (new Date(endsAt).getTime() <= new Date(startsAt).getTime()) {
        errors.ends_at = 'ends_at must be strictly after starts_at.';
      }
    }

    let status;
    if (body.status !== undefined) {
      const normalized = String(body.status).trim().toLowerCase();
      if (!ALLOWED_SESSION_STATUSES.includes(normalized)) {
        errors.status = `Session status must be one of: ${ALLOWED_SESSION_STATUSES.join(', ')}.`;
      } else {
        status = normalized;
      }
    }

    const rawPlanned = body.planned_minutes ?? body.plannedMinutes;
    let plannedMinutes;
    if (rawPlanned !== undefined) {
      const numeric = Number(rawPlanned);
      if (!Number.isFinite(numeric) || numeric < 1 || numeric > 1440) {
        errors.planned_minutes = 'planned_minutes must be between 1 and 1440.';
      } else {
        plannedMinutes = Math.round(numeric);
      }
    }

    const rawActualMins = body.actual_minutes ?? body.actualMinutes;
    let actualMinutes;
    if (rawActualMins !== undefined && rawActualMins !== null) {
      const numeric = Number(rawActualMins);
      if (!Number.isFinite(numeric) || numeric < 0 || numeric > 1440) {
        errors.actual_minutes = 'actual_minutes must be between 0 and 1440.';
      } else {
        actualMinutes = Math.round(numeric);
      }
    }

    const rawActualSecs = body.actual_seconds ?? body.actualSeconds;
    let actualSeconds;
    if (rawActualSecs !== undefined && rawActualSecs !== null) {
      const numeric = Number(rawActualSecs);
      if (!Number.isFinite(numeric) || numeric < 0 || numeric > 86400) {
        errors.actual_seconds = 'actual_seconds must be between 0 and 86400.';
      } else {
        actualSeconds = Math.floor(numeric);
      }
    }

    let notes;
    if (body.notes !== undefined) {
      if (body.notes === null) {
        notes = null;
      } else if (typeof body.notes !== 'string' || body.notes.length > 1000) {
        errors.notes = 'Session notes must be a string up to 1000 characters.';
      } else {
        notes = body.notes.trim() || null;
      }
    }

    const subjectId = parseOptionalPositiveId(body.subject_id ?? body.subjectId, 'subject_id', errors);
    const taskId = parseOptionalPositiveId(body.task_id ?? body.taskId, 'task_id', errors);
    const idempotencyKey = extractIdempotencyKey(body, req, errors);

    return {
      errors,
      value: {
        title,
        starts_at: startsAt !== undefined && isValidIsoDate(startsAt) ? new Date(startsAt).toISOString() : undefined,
        ends_at: endsAt !== undefined && isValidIsoDate(endsAt) ? new Date(endsAt).toISOString() : undefined,
        planned_minutes: plannedMinutes,
        actual_minutes: actualMinutes,
        actual_seconds: actualSeconds,
        status,
        notes,
        subject_id: subjectId,
        task_id: taskId,
        idempotency_key: idempotencyKey,
      },
    };
  },
};

export const completeSessionSchema = {
  params: sessionIdSchema.params,
  body(body = {}, req = null) {
    const errors = {};
    if (!body || typeof body !== 'object' || Array.isArray(body)) {
      return { errors: { body: 'Request body must be a JSON object.' } };
    }
    checkForbiddenFields(body, errors);

    const rawActualMins = body.actual_minutes ?? body.actualMinutes;
    let actualMinutes;
    if (rawActualMins !== undefined && rawActualMins !== null) {
      const numeric = Number(rawActualMins);
      if (!Number.isFinite(numeric) || numeric < 0 || numeric > 1440) {
        errors.actual_minutes = 'actual_minutes must be between 0 and 1440.';
      } else {
        actualMinutes = Math.round(numeric);
      }
    }

    const rawActualSecs = body.actual_seconds ?? body.actualSeconds;
    let actualSeconds;
    if (rawActualSecs !== undefined && rawActualSecs !== null) {
      const numeric = Number(rawActualSecs);
      if (!Number.isFinite(numeric) || numeric < 0 || numeric > 86400) {
        errors.actual_seconds = 'actual_seconds must be between 0 and 86400.';
      } else {
        actualSeconds = Math.floor(numeric);
      }
    }

    const endsAt = body.ends_at ?? body.endsAt;
    if (endsAt !== undefined && endsAt !== null && !isValidIsoDate(endsAt)) {
      errors.ends_at = 'ends_at must be a valid ISO-8601 timestamp.';
    }

    let notes;
    if (body.notes !== undefined) {
      if (body.notes === null) {
        notes = null;
      } else if (typeof body.notes !== 'string' || body.notes.length > 1000) {
        errors.notes = 'Session reflection notes must not exceed 1000 characters.';
      } else {
        notes = body.notes.trim() || null;
      }
    }

    const idempotencyKey = extractIdempotencyKey(body, req, errors);

    return {
      errors,
      value: {
        actual_minutes: actualMinutes,
        actual_seconds: actualSeconds,
        ends_at: endsAt && isValidIsoDate(endsAt) ? new Date(endsAt).toISOString() : null,
        notes,
        idempotency_key: idempotencyKey,
      },
    };
  },
};

export const sessionActionSchema = {
  params: sessionIdSchema.params,
  body(body = {}, req = null) {
    const errors = {};
    if (body && (typeof body !== 'object' || Array.isArray(body))) {
      return { errors: { body: 'Request body must be a JSON object.' } };
    }
    checkForbiddenFields(body, errors);

    let notes;
    if (body?.notes !== undefined) {
      if (body.notes === null) {
        notes = null;
      } else if (typeof body.notes !== 'string' || body.notes.length > 1000) {
        errors.notes = 'Session notes must not exceed 1000 characters.';
      } else {
        notes = body.notes.trim() || null;
      }
    }

    let reason = null;
    if (body?.reason !== undefined && body.reason !== null) {
      if (typeof body.reason !== 'string' || body.reason.length > 240) {
        errors.reason = 'Reason must be a string up to 240 characters.';
      } else {
        reason = body.reason.trim() || null;
      }
    }

    if (body?.cancel !== undefined && typeof body.cancel !== 'boolean') {
      errors.cancel = 'cancel must be a boolean.';
    }

    const idempotencyKey = extractIdempotencyKey(body || {}, req, errors);

    return {
      errors,
      value: {
        notes,
        reason,
        cancel: Boolean(body?.cancel),
        idempotency_key: idempotencyKey,
      },
    };
  },
};

export default {
  ALLOWED_SESSION_STATUSES,
  sessionIdSchema,
  listSessionsSchema,
  startFocusSessionSchema,
  createSessionSchema,
  updateSessionSchema,
  completeSessionSchema,
  sessionActionSchema,
};
