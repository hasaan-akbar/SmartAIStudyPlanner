import {
  idParamSchema,
  isNonEmptyString,
  isPositiveId,
  isValidIsoDate,
} from '../../validators/common.validation.js';

/**
 * Validation schemas for examination endpoints (FR-EXAM-01).
 */
export const examIdSchema = idParamSchema('id');

export const createExamSchema = {
  body(body = {}) {
    const errors = {};
    if (!isNonEmptyString(body.title, { min: 2, max: 160 })) {
      errors.title = 'Examination title must be between 2 and 160 characters.';
    }
    const subjectId = body.subject_id ?? body.subjectId;
    if (!isPositiveId(subjectId)) {
      errors.subject_id = 'A valid subject_id is required for an examination.';
    }
    const startsAt = body.starts_at ?? body.startsAt;
    if (!isValidIsoDate(startsAt)) {
      errors.starts_at = 'A valid ISO-8601 exam date/time is required.';
    }
    if (body.location !== undefined && typeof body.location === 'string' && body.location.length > 120) {
      errors.location = 'Location must not exceed 120 characters.';
    }
    if (body.notes !== undefined && typeof body.notes === 'string' && body.notes.length > 500) {
      errors.notes = 'Notes must not exceed 500 characters.';
    }
    const syllabusTopics = body.syllabus_topics ?? body.syllabusTopics;
    if (syllabusTopics !== undefined && (!Array.isArray(syllabusTopics) || syllabusTopics.length > 25)) {
      errors.syllabus_topics = 'Syllabus topics may contain at most 25 entries.';
    }
    return errors;
  },
};

export const updateExamSchema = {
  params: examIdSchema.params,
  body(body = {}) {
    const errors = {};
    if (body.title !== undefined && !isNonEmptyString(body.title, { min: 2, max: 160 })) {
      errors.title = 'Examination title must be between 2 and 160 characters.';
    }
    const startsAt = body.starts_at ?? body.startsAt;
    if (startsAt !== undefined && !isValidIsoDate(startsAt)) {
      errors.starts_at = 'Exam date/time must be a valid ISO-8601 timestamp.';
    }
    return errors;
  },
};

export default {
  examIdSchema,
  createExamSchema,
  updateExamSchema,
};
