import { isValidEmail } from '../../validators/common.validation.js';
import {
  ALLOWED_BREAK_DURATIONS,
  ALLOWED_HORIZONS,
  ALLOWED_PRIORITIES,
  ALLOWED_SESSION_DURATIONS,
  VALID_EDUCATION_LEVELS,
  isValidTimezone,
} from '../onboarding/onboarding.validation.js';

export const ALLOWED_AVATAR_MIME_TYPES = Object.freeze(['image/png', 'image/jpeg', 'image/webp']);
export const MAX_AVATAR_SIZE_BYTES = 2 * 1024 * 1024; // 2 MB

/**
 * Privileged account fields that ordinary profile/preference endpoints MUST NEVER modify.
 */
export const PRIVILEGED_PROFILE_FIELDS = new Set([
  'id',
  'user_id',
  'userId',
  'role',
  'roles',
  'permissions',
  'account_status',
  'accountStatus',
  'email_verified',
  'emailVerified',
  'email_verified_at',
  'emailVerifiedAt',
  'password',
  'password_hash',
  'passwordHash',
  'plan_tier',
  'planTier',
  'subscription_plan',
  'subscriptionPlan',
  'subscription_status',
  'subscriptionStatus',
  'is_admin',
  'isAdmin',
]);

export const SUPPORTED_INTEGRATION_PROVIDERS = new Set(['icalendar']);
export const ALLOWED_EXPORT_FORMATS = new Set(['json', 'csv']);

function isPlainObject(value) {
  return Boolean(value) && typeof value === 'object' && !Array.isArray(value);
}

/**
 * Validates PNG, JPEG, or WebP magic bytes for binary avatar uploads.
 * @param {Buffer} buffer
 * @param {string} mimeType
 * @returns {boolean}
 */
export function hasValidImageMagicBytes(buffer, mimeType) {
  if (!Buffer.isBuffer(buffer) || buffer.length < 12) return false;
  const type = String(mimeType || '').toLowerCase();

  if (type === 'image/png') {
    return (
      buffer[0] === 0x89 &&
      buffer[1] === 0x50 &&
      buffer[2] === 0x4e &&
      buffer[3] === 0x47 &&
      buffer[4] === 0x0d &&
      buffer[5] === 0x0a &&
      buffer[6] === 0x1a &&
      buffer[7] === 0x0a
    );
  }
  if (type === 'image/jpeg') {
    return buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff;
  }
  if (type === 'image/webp') {
    return (
      buffer.subarray(0, 4).toString('ascii') === 'RIFF' &&
      buffer.subarray(8, 12).toString('ascii') === 'WEBP'
    );
  }
  return false;
}

export function isSafeAvatarUrl(rawUrl) {
  if (typeof rawUrl !== 'string') return false;
  const trimmed = rawUrl.trim();
  if (!trimmed || trimmed.length > 512) return false;
  if (trimmed.includes('..') || trimmed.includes('\\')) return false;
  if (trimmed.startsWith('/uploads/avatars/')) {
    return /^\/uploads\/avatars\/[a-zA-Z0-9._-]+$/.test(trimmed);
  }
  try {
    const parsed = new URL(trimmed);
    return parsed.protocol === 'https:';
  } catch {
    return false;
  }
}

/**
 * Partial-update validation schema for `PUT /api/v1/users/me/profile` and `PATCH /api/v1/users/me`.
 * Preserves existing values when optional fields are omitted and flags any privileged-field
 * tampering attempts so the service rejects them with 403 FORBIDDEN.
 */
export const updateProfileSchema = {
  body(input = {}) {
    if (!isPlainObject(input)) {
      return { errors: { body: 'Request body must be a valid JSON object.' } };
    }

    const attemptedPrivilegedFields = Object.keys(input).filter((key) =>
      PRIVILEGED_PROFILE_FIELDS.has(key)
    );
    if (attemptedPrivilegedFields.length > 0) {
      return {
        errors: {},
        value: {
          attemptedPrivilegedFields,
        },
      };
    }

    const errors = {};
    const normalized = {};

    const rawName = input.full_name ?? input.fullName ?? input.name;
    if (rawName !== undefined) {
      const name = String(rawName ?? '').trim();
      if (!name || name.length < 2) {
        errors.full_name = 'Full name must be at least 2 characters.';
      } else if (name.length > 100) {
        errors.full_name = 'Full name must be 100 characters or fewer.';
      } else {
        normalized.name = name;
      }
    }

    if (input.email !== undefined) {
      const email = String(input.email ?? '').trim().toLowerCase();
      if (!isValidEmail(email) || email.length > 254) {
        errors.email = 'Please provide a valid email address.';
      } else {
        normalized.email = email;
      }
    }

    const rawProgram = input.academic_program ?? input.academicProgram ?? input.program;
    if (rawProgram !== undefined) {
      const program = String(rawProgram ?? '').trim();
      if (!program || program.length < 2) {
        errors.academic_program = 'Academic program must be at least 2 characters.';
      } else if (program.length > 120) {
        errors.academic_program = 'Academic program must be 120 characters or fewer.';
      } else {
        normalized.program = program;
      }
    }

    const rawInstitution = input.institution ?? input.institution_name ?? input.institutionName;
    if (rawInstitution !== undefined) {
      if (rawInstitution === null) {
        normalized.institution = null;
      } else {
        const institution = String(rawInstitution).trim();
        if (institution.length > 120) {
          errors.institution = 'Institution name must be 120 characters or fewer.';
        } else {
          normalized.institution = institution || null;
        }
      }
    }

    const rawEducationLevel = input.education_level ?? input.educationLevel;
    if (rawEducationLevel !== undefined && rawEducationLevel !== null && rawEducationLevel !== '') {
      const level = String(rawEducationLevel).trim().toLowerCase();
      if (!VALID_EDUCATION_LEVELS.has(level)) {
        errors.education_level =
          'Education level must be undergraduate, graduate, doctoral, or other.';
      } else {
        normalized.education_level = level;
      }
    }

    const rawSemester = input.semester ?? input.current_semester ?? input.currentSemester;
    if (rawSemester !== undefined && rawSemester !== null && rawSemester !== '') {
      const semester = String(rawSemester).trim();
      if (semester.length > 60) {
        errors.semester = 'Semester must be 60 characters or fewer.';
      } else {
        normalized.semester = semester;
      }
    }

    const rawPeriod = input.academic_period ?? input.academicPeriod;
    if (rawPeriod !== undefined && rawPeriod !== null && rawPeriod !== '') {
      const period = String(rawPeriod).trim();
      if (period.length < 3 || period.length > 80) {
        errors.academic_period = 'Academic period must be between 3 and 80 characters.';
      } else {
        normalized.academic_period = period;
      }
    }

    if (input.timezone !== undefined) {
      const tz = String(input.timezone ?? '').trim();
      if (!isValidTimezone(tz)) {
        errors.timezone = 'Please provide a valid IANA timezone identifier.';
      } else {
        normalized.timezone = tz;
      }
    }

    if (Object.keys(errors).length === 0 && Object.keys(normalized).length === 0) {
      errors.body = 'Provide at least one editable profile field to update.';
    }

    return {
      errors,
      value: {
        attemptedPrivilegedFields: [],
        fields: normalized,
      },
    };
  },
};

/**
 * Partial-update validation schema for `PATCH /api/v1/users/me/preferences`.
 * Reuses canonical study-goal allowlists from `onboarding.validation.js` without duplication.
 */
export const updatePreferencesSchema = {
  body(input = {}) {
    if (!isPlainObject(input)) {
      return { errors: { body: 'Request body must be a valid JSON object.' } };
    }

    const attemptedPrivilegedFields = Object.keys(input).filter((key) =>
      PRIVILEGED_PROFILE_FIELDS.has(key)
    );
    if (attemptedPrivilegedFields.length > 0) {
      return {
        errors: {},
        value: {
          attemptedPrivilegedFields,
        },
      };
    }

    const errors = {};
    const fields = {};

    const rawCapMinutes =
      input.daily_study_goal_minutes ??
      input.dailyStudyGoalMinutes ??
      input.daily_capacity_minutes ??
      input.dailyCapacityMinutes;
    const rawCapHours = input.daily_capacity_hours ?? input.dailyCapacityHours;

    if (rawCapMinutes !== undefined && rawCapMinutes !== null && rawCapMinutes !== '') {
      const mins = Number(rawCapMinutes);
      if (!Number.isFinite(mins) || !Number.isInteger(mins) || mins < 30 || mins > 720) {
        errors.daily_study_goal_minutes =
          'Daily study goal must be between 30 and 720 minutes (0.5 to 12 hours).';
      } else if (mins % 30 !== 0) {
        errors.daily_study_goal_minutes =
          'Daily study goal must be in 30-minute (0.5-hour) increments.';
      } else {
        fields.daily_study_goal_minutes = mins;
      }
    } else if (rawCapHours !== undefined && rawCapHours !== null && rawCapHours !== '') {
      const hrs = Number(rawCapHours);
      if (!Number.isFinite(hrs) || hrs < 0.5 || hrs > 12) {
        errors.daily_capacity_hours = 'Daily capacity hours must be between 0.5 and 12.';
      } else if (Math.abs(hrs * 2 - Math.round(hrs * 2)) > 0.001) {
        errors.daily_capacity_hours = 'Daily capacity must be in 0.5-hour increments.';
      } else {
        fields.daily_study_goal_minutes = Math.round(hrs * 60);
      }
    }

    const rawWeeklyHours =
      input.weekly_study_goal_hours ?? input.weeklyStudyGoalHours ?? input.weeklyGoalHours;
    if (rawWeeklyHours !== undefined && rawWeeklyHours !== null && rawWeeklyHours !== '') {
      const weekly = Number(rawWeeklyHours);
      if (!Number.isFinite(weekly) || weekly < 1 || weekly > 84) {
        errors.weekly_study_goal_hours = 'Weekly study goal must be between 1 and 84 hours.';
      } else {
        fields.weekly_study_goal_hours = Math.round(weekly);
      }
    }

    const rawSessionMinutes =
      input.preferred_session_minutes ??
      input.preferredSessionMinutes ??
      input.preferred_duration_minutes ??
      input.preferredDurationMinutes;
    if (rawSessionMinutes !== undefined && rawSessionMinutes !== null && rawSessionMinutes !== '') {
      const mins = Number(rawSessionMinutes);
      if (!ALLOWED_SESSION_DURATIONS.has(mins)) {
        errors.preferred_session_minutes =
          'Preferred session duration must be one of 25, 45, 60, 90, or 120 minutes.';
      } else {
        fields.preferred_session_minutes = mins;
      }
    }

    if (
      fields.daily_study_goal_minutes !== undefined &&
      fields.preferred_session_minutes !== undefined &&
      fields.preferred_session_minutes > fields.daily_study_goal_minutes
    ) {
      errors.preferred_session_minutes =
        'Preferred session length cannot exceed your daily study capacity.';
    }

    const rawBreakMinutes = input.break_duration_minutes ?? input.breakDurationMinutes;
    if (rawBreakMinutes !== undefined && rawBreakMinutes !== null && rawBreakMinutes !== '') {
      const brk = Number(rawBreakMinutes);
      if (!ALLOWED_BREAK_DURATIONS.has(brk)) {
        errors.break_duration_minutes = 'Break duration must be 5, 10, 15, or 20 minutes.';
      } else {
        fields.break_duration_minutes = brk;
      }
    }

    const rawBreakReminders = input.break_reminders_enabled ?? input.breakRemindersEnabled;
    if (rawBreakReminders !== undefined && rawBreakReminders !== null) {
      if (typeof rawBreakReminders !== 'boolean') {
        errors.break_reminders_enabled = 'break_reminders_enabled must be a boolean value.';
      } else {
        fields.break_reminders_enabled = rawBreakReminders;
      }
    }

    const rawHorizon =
      input.default_horizon_days ??
      input.defaultHorizonDays ??
      input.planning_horizon_days ??
      input.planningHorizonDays;
    if (rawHorizon !== undefined && rawHorizon !== null && rawHorizon !== '') {
      const horizon = Number(rawHorizon);
      if (!ALLOWED_HORIZONS.has(horizon)) {
        errors.default_horizon_days = 'Planning horizon must be 7, 14, or 30 days.';
      } else {
        fields.default_horizon_days = horizon;
      }
    }

    const rawPriority =
      input.scheduling_priority ??
      input.schedulingPriority ??
      input.priority_strategy ??
      input.priorityStrategy;
    if (rawPriority !== undefined && rawPriority !== null && rawPriority !== '') {
      const priority = String(rawPriority).trim().toLowerCase();
      if (!ALLOWED_PRIORITIES.has(priority)) {
        errors.scheduling_priority =
          'Scheduling priority must be exam-first, deadline-first, difficulty-first, or balanced.';
      } else {
        fields.scheduling_priority = priority;
      }
    }

    if (input.timezone !== undefined) {
      const tz = String(input.timezone ?? '').trim();
      if (!isValidTimezone(tz)) {
        errors.timezone = 'Please provide a valid IANA timezone identifier.';
      } else {
        fields.timezone = tz;
      }
    }

    const rawSubjectPrefs = input.subject_study_preferences ?? input.subjectStudyPreferences;
    if (rawSubjectPrefs !== undefined) {
      if (!isPlainObject(rawSubjectPrefs)) {
        errors.subject_study_preferences = 'subject_study_preferences must be a key/value object.';
      } else {
        const entries = Object.entries(rawSubjectPrefs);
        if (entries.length > 100) {
          errors.subject_study_preferences = 'subject_study_preferences exceeds 100 entries.';
        } else {
          const cleanMap = {};
          for (const [key, val] of entries) {
            if (!key || key.length > 64) {
              errors.subject_study_preferences = 'Invalid subject preference key.';
              break;
            }
            if (typeof val !== 'boolean') {
              errors.subject_study_preferences =
                'Each subject preference value must be a boolean.';
              break;
            }
            cleanMap[key] = val;
          }
          if (!errors.subject_study_preferences) {
            fields.subject_study_preferences = cleanMap;
          }
        }
      }
    }

    if (Object.keys(errors).length === 0 && Object.keys(fields).length === 0) {
      errors.body = 'Provide at least one preference field to update.';
    }

    return {
      errors,
      value: {
        attemptedPrivilegedFields: [],
        fields,
      },
    };
  },
};

export const integrationProviderParamSchema = {
  params(params = {}) {
    const errors = {};
    const provider = String(params.provider ?? '').trim().toLowerCase();
    if (!/^[a-z0-9_-]{2,40}$/.test(provider)) {
      errors.provider = 'Integration provider identifier is invalid.';
    }
    return {
      errors,
      value: { provider },
    };
  },
};

export const dataExportRequestSchema = {
  body(input = {}) {
    if (input !== undefined && input !== null && !isPlainObject(input)) {
      return { errors: { body: 'Request body must be a valid JSON object.' } };
    }
    const rawFormat = input?.format === undefined ? 'json' : String(input.format).trim().toLowerCase();
    const errors = {};
    if (!ALLOWED_EXPORT_FORMATS.has(rawFormat)) {
      errors.format = 'Export format must be either "json" or "csv".';
    }
    return {
      errors,
      value: { format: rawFormat },
    };
  },
};

export const privacyConsentsSchema = {
  body(input = {}) {
    if (!isPlainObject(input)) {
      return { errors: { body: 'Request body must be a valid JSON object.' } };
    }
    const errors = {};
    const aiPersonalization = input.ai_personalization ?? input.aiPersonalization;
    const productTelemetry = input.product_telemetry ?? input.productTelemetry;

    if (typeof aiPersonalization !== 'boolean') {
      errors.ai_personalization = 'ai_personalization must be a boolean value.';
    }
    if (typeof productTelemetry !== 'boolean') {
      errors.product_telemetry = 'product_telemetry must be a boolean value.';
    }

    return {
      errors,
      value: {
        ai_personalization: Boolean(aiPersonalization),
        product_telemetry: Boolean(productTelemetry),
      },
    };
  },
};

export const deletionRequestSchema = {
  body(input = {}) {
    if (!isPlainObject(input)) {
      return { errors: { body: 'Request body must be a valid JSON object.' } };
    }

    const errors = {};
    const phrase = String(input.confirmation_phrase ?? input.confirmationPhrase ?? '').trim();
    const acknowledged =
      input.acknowledged_retention_policy ?? input.acknowledgedRetentionPolicy;
    const currentPassword = input.current_password ?? input.currentPassword;
    const rawReason = input.reason;

    if (phrase !== 'DELETE') {
      errors.confirmation_phrase = 'Confirmation phrase must match "DELETE" exactly.';
    }
    if (acknowledged !== true) {
      errors.acknowledged_retention_policy =
        'You must acknowledge the data retention policy before requesting deletion.';
    }
    if (typeof currentPassword !== 'string' || currentPassword.trim().length === 0) {
      errors.current_password =
        'Enter your current password to verify your identity before requesting account deletion.';
    }

    let reason = null;
    if (rawReason !== undefined && rawReason !== null) {
      const trimmed = String(rawReason).trim();
      if (trimmed.length > 300) {
        errors.reason = 'Deletion reason must be 300 characters or fewer.';
      } else {
        reason = trimmed || null;
      }
    }

    return {
      errors,
      value: {
        confirmation_phrase: phrase,
        acknowledged_retention_policy: acknowledged === true,
        current_password: typeof currentPassword === 'string' ? currentPassword : '',
        reason,
      },
    };
  },
};

export default {
  ALLOWED_AVATAR_MIME_TYPES,
  MAX_AVATAR_SIZE_BYTES,
  PRIVILEGED_PROFILE_FIELDS,
  SUPPORTED_INTEGRATION_PROVIDERS,
  ALLOWED_EXPORT_FORMATS,
  hasValidImageMagicBytes,
  isSafeAvatarUrl,
  updateProfileSchema,
  updatePreferencesSchema,
  integrationProviderParamSchema,
  dataExportRequestSchema,
  privacyConsentsSchema,
  deletionRequestSchema,
};
