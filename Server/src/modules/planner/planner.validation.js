import { isValidIanaTimezone } from '../../utils/dateUtils.js';
import { idParamSchema, isValidIsoDate } from '../../validators/common.validation.js';

const ALLOWED_SESSION_MINUTES = [25, 45, 60, 90, 120];
const ALLOWED_STRATEGIES = ['exam-first', 'deadline-first', 'difficulty-first', 'balanced'];

/**
 * Validation schemas for study plan generation, review, confirmation, and regeneration (FR-PLAN-01..05).
 */
export const planIdSchema = idParamSchema('id');

export const generatePlanSchema = {
  body(body = {}) {
    const errors = {};
    if (body.horizon_days !== undefined) {
      const days = Number(body.horizon_days);
      if (!Number.isInteger(days) || days < 1 || days > 90) {
        errors.horizon_days = 'Planning horizon must be between 1 and 90 days.';
      }
    }
    if (body.start_date !== undefined && !isValidIsoDate(body.start_date)) {
      errors.start_date = 'Start date must be a valid date string.';
    }
    if (body.end_date !== undefined && !isValidIsoDate(body.end_date)) {
      errors.end_date = 'End date must be a valid date string.';
    }
    if (
      body.preferred_session_minutes !== undefined &&
      !ALLOWED_SESSION_MINUTES.includes(Number(body.preferred_session_minutes))
    ) {
      errors.preferred_session_minutes = `Preferred session duration must be one of: ${ALLOWED_SESSION_MINUTES.join(', ')} minutes.`;
    }
    if (body.priority_strategy !== undefined && !ALLOWED_STRATEGIES.includes(body.priority_strategy)) {
      errors.priority_strategy = `Priority strategy must be one of: ${ALLOWED_STRATEGIES.join(', ')}.`;
    }
    if (body.timezone !== undefined && !isValidIanaTimezone(body.timezone)) {
      errors.timezone = 'Please provide a valid IANA timezone identifier.';
    }
    return errors;
  },
};

export const updatePlanSchema = {
  params: planIdSchema.params,
  body(body = {}) {
    const errors = {};
    if (body.sessions !== undefined && !Array.isArray(body.sessions)) {
      errors.sessions = 'Sessions must be provided as an array.';
    }
    if (body.status !== undefined && !['draft', 'active', 'archived'].includes(String(body.status).toLowerCase())) {
      errors.status = "Plan status must be 'draft', 'active', or 'archived'.";
    }
    return errors;
  },
};

export const regeneratePlanSchema = {
  params: planIdSchema.params,
  body(body = {}) {
    const errors = {};
    if (
      body.preserve_completed_sessions !== undefined &&
      typeof body.preserve_completed_sessions !== 'boolean'
    ) {
      errors.preserve_completed_sessions = 'preserve_completed_sessions must be a boolean.';
    }
    return errors;
  },
};

export default {
  planIdSchema,
  generatePlanSchema,
  updatePlanSchema,
  regeneratePlanSchema,
};
