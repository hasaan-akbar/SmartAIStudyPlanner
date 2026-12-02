import { idParamSchema, isNonEmptyString } from '../../validators/common.validation.js';

const ALLOWED_DIFFICULTIES = ['standard', 'challenging', 'intensive', 'easy', 'medium', 'hard'];
const ALLOWED_STATUSES = ['active', 'archived'];

/**
 * Validation schemas for subjects & topics endpoints (FR-SUBJ-01..03).
 */
export const subjectIdSchema = idParamSchema('id');

export const createSubjectSchema = {
  body(body = {}) {
    const errors = {};
    if (!isNonEmptyString(body.name, { min: 2, max: 120 })) {
      errors.name = 'Subject name must be between 2 and 120 characters.';
    }
    if (body.code !== undefined && typeof body.code === 'string' && body.code.trim().length > 32) {
      errors.code = 'Subject code must not exceed 32 characters.';
    }
    if (body.difficulty !== undefined) {
      const normalized = String(body.difficulty).trim().toLowerCase();
      if (!ALLOWED_DIFFICULTIES.includes(normalized)) {
        errors.difficulty = 'Difficulty must be Standard, Challenging, or Intensive.';
      }
    }
    const targetHours = body.targetHours ?? (body.target_minutes ? Number(body.target_minutes) / 60 : undefined);
    if (targetHours !== undefined) {
      const numeric = Number(targetHours);
      if (!Number.isFinite(numeric) || numeric < 1 || numeric > 30) {
        errors.targetHours = 'Weekly target hours must be between 1 and 30.';
      }
    }
    if (body.description !== undefined && typeof body.description === 'string' && body.description.trim().length > 240) {
      errors.description = 'Description must not exceed 240 characters.';
    }
    if (body.status !== undefined && !ALLOWED_STATUSES.includes(String(body.status).toLowerCase())) {
      errors.status = "Status must be 'active' or 'archived'.";
    }
    return errors;
  },
};

export const updateSubjectSchema = {
  params: subjectIdSchema.params,
  body(body = {}) {
    const errors = {};
    if (body.name !== undefined && !isNonEmptyString(body.name, { min: 2, max: 120 })) {
      errors.name = 'Subject name must be between 2 and 120 characters.';
    }
    if (body.code !== undefined && typeof body.code === 'string' && body.code.trim().length > 32) {
      errors.code = 'Subject code must not exceed 32 characters.';
    }
    if (body.description !== undefined && typeof body.description === 'string' && body.description.trim().length > 240) {
      errors.description = 'Description must not exceed 240 characters.';
    }
    if (body.status !== undefined && !ALLOWED_STATUSES.includes(String(body.status).toLowerCase())) {
      errors.status = "Status must be 'active' or 'archived'.";
    }
    return errors;
  },
};

export const createTopicSchema = {
  params: subjectIdSchema.params,
  body(body = {}) {
    const errors = {};
    if (!isNonEmptyString(body.title, { min: 2, max: 160 })) {
      errors.title = 'Topic title must be between 2 and 160 characters.';
    }
    return errors;
  },
};

export default {
  subjectIdSchema,
  createSubjectSchema,
  updateSubjectSchema,
  createTopicSchema,
};
