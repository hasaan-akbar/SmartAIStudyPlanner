import { isValidIanaTimezone } from '../../utils/dateUtils.js';
import { isNonEmptyString, isValidEmail } from '../../validators/common.validation.js';

const ALLOWED_SESSION_MINUTES = [25, 45, 60, 90, 120];
const ALLOWED_HORIZON_DAYS = [7, 14, 30];
const ALLOWED_PRIORITIES = ['exam-first', 'deadline-first', 'difficulty-first', 'balanced'];

/**
 * Validation schemas for user profile, preferences, and account privacy endpoints (FR-PROF-01..02, FR-ACCOUNT-01).
 */
export const updateProfileSchema = {
  body(body = {}) {
    const errors = {};
    const fullName = body.full_name ?? body.name;

    if (fullName !== undefined && !isNonEmptyString(fullName, { min: 2, max: 100 })) {
      errors.full_name = 'Full name must be between 2 and 100 characters.';
    }
    if (body.email !== undefined && !isValidEmail(body.email)) {
      errors.email = 'Please provide a valid email address.';
    }
    if (body.academic_program !== undefined && !isNonEmptyString(body.academic_program, { min: 1, max: 120 })) {
      errors.academic_program = 'Academic program must be between 1 and 120 characters.';
    }
    if (body.institution !== undefined && typeof body.institution === 'string' && body.institution.trim().length > 120) {
      errors.institution = 'Institution must not exceed 120 characters.';
    }
    if (body.timezone !== undefined && !isValidIanaTimezone(body.timezone)) {
      errors.timezone = 'Please provide a valid IANA timezone identifier.';
    }
    return errors;
  },
};

export const updatePreferencesSchema = {
  body(body = {}) {
    const errors = {};
    const dailyHours = body.daily_capacity_hours;
    const sessionMinutes = body.preferred_session_minutes;
    const horizonDays = body.default_horizon_days;

    if (dailyHours !== undefined) {
      const numeric = Number(dailyHours);
      if (!Number.isFinite(numeric) || numeric < 0.5 || numeric > 12) {
        errors.daily_capacity_hours = 'Daily capacity hours must be between 0.5 and 12.';
      }
    }
    if (sessionMinutes !== undefined && !ALLOWED_SESSION_MINUTES.includes(Number(sessionMinutes))) {
      errors.preferred_session_minutes = `Preferred session duration must be one of: ${ALLOWED_SESSION_MINUTES.join(', ')} minutes.`;
    }
    if (horizonDays !== undefined && !ALLOWED_HORIZON_DAYS.includes(Number(horizonDays))) {
      errors.default_horizon_days = `Default horizon must be one of: ${ALLOWED_HORIZON_DAYS.join(', ')} days.`;
    }
    if (body.timezone !== undefined && !isValidIanaTimezone(body.timezone)) {
      errors.timezone = 'Please provide a valid IANA timezone identifier.';
    }
    if (body.scheduling_priority !== undefined && !ALLOWED_PRIORITIES.includes(body.scheduling_priority)) {
      errors.scheduling_priority = `Scheduling priority must be one of: ${ALLOWED_PRIORITIES.join(', ')}.`;
    }
    return errors;
  },
};

export const deletionRequestSchema = {
  body(body = {}) {
    const errors = {};
    if (body.confirmation_phrase !== 'DELETE') {
      errors.confirmation_phrase = 'Confirmation phrase must match "DELETE" exactly.';
    }
    if (body.acknowledged_retention_policy !== true) {
      errors.acknowledged_retention_policy = 'You must acknowledge the data retention policy before requesting deletion.';
    }
    return errors;
  },
};

export default {
  updateProfileSchema,
  updatePreferencesSchema,
  deletionRequestSchema,
};
