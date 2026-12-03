import {
  idParamSchema,
  isNonEmptyString,
  isPositiveId,
  validatePaginationQuery,
} from '../../validators/common.validation.js';
import { SUBJECT_COLOR_HEX_MAP } from '../onboarding/onboarding.validation.js';

export const SUBJECT_DIFFICULTY_ALIASES = Object.freeze({
  standard: 'standard',
  easy: 'standard',
  low: 'standard',
  challenging: 'challenging',
  medium: 'challenging',
  moderate: 'challenging',
  intensive: 'intensive',
  hard: 'intensive',
  high: 'intensive',
});

export const HEX_TO_COLOR_KEY = Object.freeze(
  Object.entries(SUBJECT_COLOR_HEX_MAP).reduce((acc, [key, hex]) => {
    acc[hex.toLowerCase()] = key;
    return acc;
  }, {})
);

export const ALLOWED_SUBJECT_STATUSES = new Set(['active', 'archived']);
export const ALLOWED_STATUS_FILTERS = new Set(['active', 'archived', 'all']);
export const ALLOWED_SUBJECT_SORT_FIELDS = Object.freeze([
  'name',
  'code',
  'difficulty',
  'target_minutes',
  'created_at',
  'updated_at',
]);

export const TOPIC_STATUS_ALIASES = Object.freeze({
  not_started: 'not_started',
  'not-started': 'not_started',
  pending: 'not_started',
  in_progress: 'in_progress',
  'in-progress': 'in_progress',
  active: 'in_progress',
  mastered: 'mastered',
  completed: 'mastered',
  done: 'mastered',
});

function isPlainObject(value) {
  return Boolean(value) && typeof value === 'object' && !Array.isArray(value);
}

function resolveColorKey(raw) {
  const val = String(raw ?? '').trim().toLowerCase();
  if (SUBJECT_COLOR_HEX_MAP[val]) return val;
  if (HEX_TO_COLOR_KEY[val]) return HEX_TO_COLOR_KEY[val];
  return null;
}

export const subjectIdSchema = idParamSchema('id');

export const topicIdParamsSchema = {
  params(params = {}) {
    const errors = {};
    if (!isPositiveId(params.id)) {
      errors.id = 'id must be a valid positive numeric identifier.';
    }
    if (!isPositiveId(params.topicId)) {
      errors.topicId = 'topicId must be a valid positive numeric identifier.';
    }
    return {
      errors,
      value: {
        id: Number(params.id),
        topicId: Number(params.topicId),
      },
    };
  },
};

export const listSubjectsQuerySchema = {
  query(query = {}) {
    const paginationCheck = validatePaginationQuery(
      {
        ...query,
        limit: query.limit ?? query.pageSize ?? query.page_size ?? 50,
      },
      {
        allowedSortFields: ALLOWED_SUBJECT_SORT_FIELDS,
        maxLimit: 100,
      }
    );

    const errors = { ...paginationCheck.errors };

    const rawStatus =
      query.status === undefined || query.status === ''
        ? 'all'
        : String(query.status).trim().toLowerCase();
    if (!ALLOWED_STATUS_FILTERS.has(rawStatus)) {
      errors.status = "Status filter must be 'active', 'archived', or 'all'.";
    }

    let difficulty = null;
    if (query.difficulty !== undefined && String(query.difficulty).trim() !== '') {
      const normalized = SUBJECT_DIFFICULTY_ALIASES[String(query.difficulty).trim().toLowerCase()];
      if (!normalized) {
        errors.difficulty = "Difficulty filter must be 'standard', 'challenging', or 'intensive'.";
      } else {
        difficulty = normalized;
      }
    }

    const rawSearch = query.search ?? query.q ?? '';
    const search = String(rawSearch).trim();
    if (search.length > 100) {
      errors.search = 'Search query must be 100 characters or fewer.';
    }

    return {
      errors,
      value: {
        page: paginationCheck.normalized.page,
        limit: paginationCheck.normalized.limit,
        sortBy: paginationCheck.normalized.sortBy || 'created_at',
        sortOrder: paginationCheck.normalized.sortOrder || 'desc',
        status: rawStatus,
        difficulty,
        search: search || null,
      },
    };
  },
};

export const createSubjectSchema = {
  body(body = {}) {
    if (!isPlainObject(body)) {
      return { errors: { body: 'Request body must be a valid JSON object.' } };
    }

    const errors = {};

    const name = String(body.name ?? '').trim();
    if (!isNonEmptyString(name, { min: 2, max: 120 })) {
      errors.name = 'Subject name must be between 2 and 120 characters.';
    }

    let code = null;
    if (body.code !== undefined && body.code !== null && String(body.code).trim() !== '') {
      const trimmedCode = String(body.code).trim();
      if (trimmedCode.length > 32) {
        errors.code = 'Subject code must not exceed 32 characters.';
      } else {
        code = trimmedCode;
      }
    }

    let difficulty = 'standard';
    if (body.difficulty !== undefined && body.difficulty !== null && String(body.difficulty).trim() !== '') {
      const normalized = SUBJECT_DIFFICULTY_ALIASES[String(body.difficulty).trim().toLowerCase()];
      if (!normalized) {
        errors.difficulty = 'Difficulty must be Standard, Challenging, or Intensive.';
      } else {
        difficulty = normalized;
      }
    }

    let targetMinutes = 300; // 5.0 hrs/wk default aligned with SubjectForm
    const rawTargetMinutes = body.target_minutes ?? body.targetMinutes;
    const rawTargetHours =
      body.targetHours ?? body.target_hours ?? body.weeklyTargetHours ?? body.weekly_target_hours;

    if (rawTargetMinutes !== undefined && rawTargetMinutes !== null && rawTargetMinutes !== '') {
      const mins = Number(rawTargetMinutes);
      if (!Number.isFinite(mins) || !Number.isInteger(mins) || mins < 60 || mins > 1800) {
        errors.target_minutes = 'Weekly target minutes must be a whole number between 60 and 1800.';
      } else {
        targetMinutes = mins;
      }
    } else if (rawTargetHours !== undefined && rawTargetHours !== null && rawTargetHours !== '') {
      const hrs = Number(rawTargetHours);
      if (!Number.isFinite(hrs) || hrs < 1 || hrs > 30) {
        errors.targetHours = 'Weekly target hours must be between 1 and 30.';
      } else {
        targetMinutes = Math.round(hrs * 60);
      }
    }

    let color = 'teal';
    const rawColor = body.color ?? body.color_hex ?? body.colorHex;
    if (rawColor !== undefined && rawColor !== null && String(rawColor).trim() !== '') {
      const resolved = resolveColorKey(rawColor);
      if (!resolved) {
        errors.color = 'Color must be one of teal, navy, amber, green, indigo, or crimson.';
      } else {
        color = resolved;
      }
    }

    let description = null;
    const rawDesc = body.description ?? body.notes;
    if (rawDesc !== undefined && rawDesc !== null) {
      if (typeof rawDesc !== 'string') {
        errors.description = 'Description must be a string.';
      } else {
        const trimmedDesc = rawDesc.trim();
        if (trimmedDesc.length > 240) {
          errors.description = 'Description must not exceed 240 characters.';
        } else {
          description = trimmedDesc || null;
        }
      }
    }

    let status = 'active';
    if (body.status !== undefined && body.status !== null && String(body.status).trim() !== '') {
      const normalizedStatus = String(body.status).trim().toLowerCase();
      if (!ALLOWED_SUBJECT_STATUSES.has(normalizedStatus)) {
        errors.status = "Status must be 'active' or 'archived'.";
      } else {
        status = normalizedStatus;
      }
    } else if (typeof body.archived === 'boolean') {
      status = body.archived ? 'archived' : 'active';
    }

    return {
      errors,
      value: {
        name,
        code,
        difficulty,
        target_minutes: targetMinutes,
        color,
        description,
        status,
      },
    };
  },
};

export const updateSubjectSchema = {
  params: subjectIdSchema.params,
  body(body = {}) {
    if (!isPlainObject(body)) {
      return { errors: { body: 'Request body must be a valid JSON object.' } };
    }

    const errors = {};
    const updates = {};

    if (body.name !== undefined) {
      const name = String(body.name ?? '').trim();
      if (!isNonEmptyString(name, { min: 2, max: 120 })) {
        errors.name = 'Subject name must be between 2 and 120 characters.';
      } else {
        updates.name = name;
      }
    }

    if (body.code !== undefined) {
      if (body.code === null || String(body.code).trim() === '') {
        updates.code = null;
      } else {
        const trimmedCode = String(body.code).trim();
        if (trimmedCode.length > 32) {
          errors.code = 'Subject code must not exceed 32 characters.';
        } else {
          updates.code = trimmedCode;
        }
      }
    }

    if (body.difficulty !== undefined) {
      const normalized = SUBJECT_DIFFICULTY_ALIASES[String(body.difficulty ?? '').trim().toLowerCase()];
      if (!normalized) {
        errors.difficulty = 'Difficulty must be Standard, Challenging, or Intensive.';
      } else {
        updates.difficulty = normalized;
      }
    }

    const rawTargetMinutes = body.target_minutes ?? body.targetMinutes;
    const rawTargetHours =
      body.targetHours ?? body.target_hours ?? body.weeklyTargetHours ?? body.weekly_target_hours;

    if (rawTargetMinutes !== undefined && rawTargetMinutes !== null && rawTargetMinutes !== '') {
      const mins = Number(rawTargetMinutes);
      if (!Number.isFinite(mins) || !Number.isInteger(mins) || mins < 60 || mins > 1800) {
        errors.target_minutes = 'Weekly target minutes must be a whole number between 60 and 1800.';
      } else {
        updates.target_minutes = mins;
      }
    } else if (rawTargetHours !== undefined && rawTargetHours !== null && rawTargetHours !== '') {
      const hrs = Number(rawTargetHours);
      if (!Number.isFinite(hrs) || hrs < 1 || hrs > 30) {
        errors.targetHours = 'Weekly target hours must be between 1 and 30.';
      } else {
        updates.target_minutes = Math.round(hrs * 60);
      }
    }

    const rawColor = body.color ?? body.color_hex ?? body.colorHex;
    if (rawColor !== undefined) {
      const resolved = resolveColorKey(rawColor);
      if (!resolved) {
        errors.color = 'Color must be one of teal, navy, amber, green, indigo, or crimson.';
      } else {
        updates.color = resolved;
      }
    }

    const rawDesc = body.description !== undefined ? body.description : body.notes;
    if (rawDesc !== undefined) {
      if (rawDesc === null) {
        updates.description = null;
      } else if (typeof rawDesc !== 'string') {
        errors.description = 'Description must be a string.';
      } else {
        const trimmedDesc = rawDesc.trim();
        if (trimmedDesc.length > 240) {
          errors.description = 'Description must not exceed 240 characters.';
        } else {
          updates.description = trimmedDesc || null;
        }
      }
    }

    if (body.status !== undefined) {
      const normalizedStatus = String(body.status ?? '').trim().toLowerCase();
      if (!ALLOWED_SUBJECT_STATUSES.has(normalizedStatus)) {
        errors.status = "Status must be 'active' or 'archived'.";
      } else {
        updates.status = normalizedStatus;
      }
    } else if (body.archived !== undefined) {
      if (typeof body.archived !== 'boolean') {
        errors.archived = 'archived must be a boolean value.';
      } else {
        updates.status = body.archived ? 'archived' : 'active';
      }
    }

    if (Object.keys(errors).length === 0 && Object.keys(updates).length === 0) {
      errors.body = 'Provide at least one editable subject field to update.';
    }

    return {
      errors,
      value: updates,
    };
  },
};

export const createTopicSchema = {
  params: subjectIdSchema.params,
  body(body = {}) {
    if (!isPlainObject(body)) {
      return { errors: { body: 'Request body must be a valid JSON object.' } };
    }

    const errors = {};
    const title = String(body.title ?? body.name ?? '').trim();
    if (!isNonEmptyString(title, { min: 2, max: 160 })) {
      errors.title = 'Topic title must be between 2 and 160 characters.';
    }

    let description = null;
    if (body.description !== undefined && body.description !== null) {
      if (typeof body.description !== 'string') {
        errors.description = 'Description must be a string.';
      } else if (body.description.trim().length > 500) {
        errors.description = 'Topic description must be 500 characters or fewer.';
      } else {
        description = body.description.trim() || null;
      }
    }

    let masteryLevel = 0;
    const rawMastery = body.mastery_level ?? body.masteryLevel;
    if (rawMastery !== undefined && rawMastery !== null && rawMastery !== '') {
      const parsed = Number(rawMastery);
      if (!Number.isInteger(parsed) || parsed < 0 || parsed > 100) {
        errors.mastery_level = 'Mastery level must be an integer between 0 and 100.';
      } else {
        masteryLevel = parsed;
      }
    }

    let status = 'not_started';
    if (body.status !== undefined && body.status !== null && String(body.status).trim() !== '') {
      const normalized = TOPIC_STATUS_ALIASES[String(body.status).trim().toLowerCase()];
      if (!normalized) {
        errors.status = "Topic status must be 'not_started', 'in_progress', or 'mastered'.";
      } else {
        status = normalized;
      }
    }

    return {
      errors,
      value: {
        title,
        description,
        mastery_level: masteryLevel,
        status,
      },
    };
  },
};

export const updateTopicSchema = {
  params: topicIdParamsSchema.params,
  body(body = {}) {
    if (!isPlainObject(body)) {
      return { errors: { body: 'Request body must be a valid JSON object.' } };
    }

    const errors = {};
    const updates = {};

    if (body.title !== undefined || body.name !== undefined) {
      const title = String(body.title ?? body.name ?? '').trim();
      if (!isNonEmptyString(title, { min: 2, max: 160 })) {
        errors.title = 'Topic title must be between 2 and 160 characters.';
      } else {
        updates.title = title;
      }
    }

    if (body.description !== undefined) {
      if (body.description === null) {
        updates.description = null;
      } else if (typeof body.description !== 'string') {
        errors.description = 'Description must be a string.';
      } else if (body.description.trim().length > 500) {
        errors.description = 'Topic description must be 500 characters or fewer.';
      } else {
        updates.description = body.description.trim() || null;
      }
    }

    const rawMastery = body.mastery_level ?? body.masteryLevel;
    if (rawMastery !== undefined) {
      const parsed = Number(rawMastery);
      if (!Number.isInteger(parsed) || parsed < 0 || parsed > 100) {
        errors.mastery_level = 'Mastery level must be an integer between 0 and 100.';
      } else {
        updates.mastery_level = parsed;
      }
    }

    if (body.status !== undefined) {
      const normalized = TOPIC_STATUS_ALIASES[String(body.status ?? '').trim().toLowerCase()];
      if (!normalized) {
        errors.status = "Topic status must be 'not_started', 'in_progress', or 'mastered'.";
      } else {
        updates.status = normalized;
      }
    }

    if (Object.keys(errors).length === 0 && Object.keys(updates).length === 0) {
      errors.body = 'Provide at least one editable topic field to update.';
    }

    return {
      errors,
      value: updates,
    };
  },
};

export default {
  SUBJECT_DIFFICULTY_ALIASES,
  ALLOWED_SUBJECT_STATUSES,
  ALLOWED_STATUS_FILTERS,
  ALLOWED_SUBJECT_SORT_FIELDS,
  subjectIdSchema,
  topicIdParamsSchema,
  listSubjectsQuerySchema,
  createSubjectSchema,
  updateSubjectSchema,
  createTopicSchema,
  updateTopicSchema,
};
