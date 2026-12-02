import { isNonEmptyString } from '../../validators/common.validation.js';

const ALLOWED_EDUCATION_LEVELS = ['undergraduate', 'graduate', 'doctoral', 'other'];

/**
 * Validation schemas for first-time onboarding endpoints (SRS §9, FR-PROF-02).
 */
export const academicProfileSchema = {
  body(body = {}) {
    const errors = {};
    const educationLevel = String(body.education_level ?? body.educationLevel ?? '').trim().toLowerCase();
    const institution = body.institution;
    const program = body.program;
    const semester = body.semester;
    const academicPeriod = body.academic_period ?? body.academicPeriod;

    if (!ALLOWED_EDUCATION_LEVELS.includes(educationLevel)) {
      errors.education_level = `Education level must be one of: ${ALLOWED_EDUCATION_LEVELS.join(', ')}.`;
    }
    if (!isNonEmptyString(institution, { min: 2, max: 120 })) {
      errors.institution = 'Institution name must be between 2 and 120 characters.';
    }
    if (!isNonEmptyString(program, { min: 2, max: 120 })) {
      errors.program = 'Program or major must be between 2 and 120 characters.';
    }
    if (!isNonEmptyString(semester, { min: 2, max: 60 })) {
      errors.semester = 'Semester selection is required.';
    }
    if (academicPeriod !== undefined && !isNonEmptyString(academicPeriod, { min: 3, max: 80 })) {
      errors.academic_period = 'Academic period must be between 3 and 80 characters.';
    }
    return errors;
  },
};

export const completeOnboardingSchema = {
  body(body = {}) {
    const errors = {};
    if (body.notification_preferences !== undefined && typeof body.notification_preferences !== 'object') {
      errors.notification_preferences = 'Notification preferences must be a valid object.';
    }
    return errors;
  },
};

export default {
  academicProfileSchema,
  completeOnboardingSchema,
};
