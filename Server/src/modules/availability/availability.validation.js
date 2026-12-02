import { isValidIanaTimezone } from '../../utils/dateUtils.js';
import { idParamSchema, isValidIsoDate, TIME_24H_REGEX } from '../../validators/common.validation.js';

/**
 * Validation schemas for recurring weekly availability & exception periods (FR-AVAIL-01, BR-05).
 */
export const exceptionIdSchema = idParamSchema('id');

export const updateAvailabilityRulesSchema = {
  body(body = {}) {
    const errors = {};
    if (!Array.isArray(body.rules)) {
      errors.rules = 'Availability rules must be provided as an array.';
    } else {
      for (let i = 0; i < body.rules.length; i += 1) {
        const rule = body.rules[i];
        const weekday = Number(rule?.weekday);
        if (!Number.isInteger(weekday) || weekday < 0 || weekday > 6) {
          errors[`rules[${i}].weekday`] = 'Weekday must be an integer between 0 (Sunday) and 6 (Saturday).';
          break;
        }
        if (rule.start_time && !TIME_24H_REGEX.test(String(rule.start_time))) {
          errors[`rules[${i}].start_time`] = 'Start time must use HH:MM or HH:MM:SS 24-hour format.';
          break;
        }
        if (rule.end_time && !TIME_24H_REGEX.test(String(rule.end_time))) {
          errors[`rules[${i}].end_time`] = 'End time must use HH:MM or HH:MM:SS 24-hour format.';
          break;
        }
      }
    }

    if (body.timezone !== undefined && !isValidIanaTimezone(body.timezone)) {
      errors.timezone = 'Please provide a valid IANA timezone identifier.';
    }

    return errors;
  },
};

export const createExceptionSchema = {
  body(body = {}) {
    const errors = {};
    const startsAt = body.starts_at ?? body.startsAt;
    const endsAt = body.ends_at ?? body.endsAt;

    if (!isValidIsoDate(startsAt)) {
      errors.starts_at = 'A valid ISO-8601 start timestamp is required.';
    }
    if (!isValidIsoDate(endsAt)) {
      errors.ends_at = 'A valid ISO-8601 end timestamp is required.';
    }
    if (body.notes !== undefined && typeof body.notes === 'string' && body.notes.length > 120) {
      errors.notes = 'Exception reason/notes must not exceed 120 characters.';
    }
    return errors;
  },
};

export default {
  exceptionIdSchema,
  updateAvailabilityRulesSchema,
  createExceptionSchema,
};
