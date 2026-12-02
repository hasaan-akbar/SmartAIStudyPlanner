import { idParamSchema, isValidIsoDate } from '../../validators/common.validation.js';

const ALLOWED_SESSION_STATUSES = ['scheduled', 'in_progress', 'paused', 'completed', 'skipped'];

/**
 * Validation schemas for study sessions & focus timer endpoints (FR-SESSION-01..02, BR-04).
 */
export const sessionIdSchema = idParamSchema('id');

export const createSessionSchema = {
  body(body = {}) {
    const errors = {};
    const startsAt = body.starts_at ?? body.startsAt;
    const endsAt = body.ends_at ?? body.endsAt;

    if (startsAt !== undefined && !isValidIsoDate(startsAt)) {
      errors.starts_at = 'starts_at must be a valid ISO-8601 timestamp.';
    }
    if (!isValidIsoDate(endsAt)) {
      errors.ends_at = 'ends_at must be a valid ISO-8601 timestamp.';
    }
    if (body.status !== undefined && !ALLOWED_SESSION_STATUSES.includes(String(body.status).toLowerCase())) {
      errors.status = `Session status must be one of: ${ALLOWED_SESSION_STATUSES.join(', ')}.`;
    }
    return errors;
  },
};

export const updateSessionSchema = {
  params: sessionIdSchema.params,
  body(body = {}) {
    const errors = {};
    const startsAt = body.starts_at ?? body.startsAt;
    const endsAt = body.ends_at ?? body.endsAt;

    if (startsAt !== undefined && !isValidIsoDate(startsAt)) {
      errors.starts_at = 'starts_at must be a valid ISO-8601 timestamp.';
    }
    if (endsAt !== undefined && !isValidIsoDate(endsAt)) {
      errors.ends_at = 'ends_at must be a valid ISO-8601 timestamp.';
    }
    if (body.status !== undefined && !ALLOWED_SESSION_STATUSES.includes(String(body.status).toLowerCase())) {
      errors.status = `Session status must be one of: ${ALLOWED_SESSION_STATUSES.join(', ')}.`;
    }
    return errors;
  },
};

export const completeSessionSchema = {
  params: sessionIdSchema.params,
  body(body = {}) {
    const errors = {};
    const actualMinutes = body.actual_minutes ?? body.actualMinutes;
    if (actualMinutes !== undefined) {
      const numeric = Number(actualMinutes);
      if (!Number.isFinite(numeric) || numeric < 0 || numeric > 1440) {
        errors.actual_minutes = 'actual_minutes must be between 0 and 1440.';
      }
    }
    if (body.notes !== undefined && typeof body.notes === 'string' && body.notes.length > 1000) {
      errors.notes = 'Session reflection notes must not exceed 1000 characters.';
    }
    return errors;
  },
};

export default {
  sessionIdSchema,
  createSessionSchema,
  updateSessionSchema,
  completeSessionSchema,
};
