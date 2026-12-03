import {
  idParamSchema,
  isNonEmptyString,
  isPositiveId,
  validatePaginationQuery,
} from '../../validators/common.validation.js';

export const ALLOWED_TASK_PRIORITIES = new Set(['low', 'medium', 'high']);
export const ALLOWED_TASK_STATUSES = new Set(['pending', 'in_progress', 'completed']);
export const ALLOWED_DUE_FILTERS = new Set(['all', 'overdue', 'today', 'week', 'upcoming']);
export const ALLOWED_TASK_SORT_FIELDS = Object.freeze([
  'due_at',
  'priority',
  'status',
  'estimated_minutes',
  'title',
  'created_at',
  'updated_at',
]);

const FRONTEND_SORT_SHORTHAND = Object.freeze({
  'due-asc': { sortBy: 'due_at', sortOrder: 'asc' },
  'due-desc': { sortBy: 'due_at', sortOrder: 'desc' },
  'priority-desc': { sortBy: 'priority', sortOrder: 'desc' },
  'priority-asc': { sortBy: 'priority', sortOrder: 'asc' },
  'duration-asc': { sortBy: 'estimated_minutes', sortOrder: 'asc' },
  'duration-desc': { sortBy: 'estimated_minutes', sortOrder: 'desc' },
});

export const MIN_TASK_TITLE_LENGTH = 2;
export const MAX_TASK_TITLE_LENGTH = 160;
export const MAX_TASK_DESCRIPTION_LENGTH = 500;
export const MIN_ESTIMATED_MINUTES = 15;
export const MAX_ESTIMATED_MINUTES = 480;
export const MAX_SUBTASKS_COUNT = 25;
export const MAX_SUBTASK_TITLE_LENGTH = 140;

const DATE_ONLY_PATTERN = /^(\d{4})-(\d{2})-(\d{2})$/;

function isPlainObject(value) {
  return Boolean(value) && typeof value === 'object' && !Array.isArray(value);
}

/**
 * Parses and validates an ISO-8601 date/time string, rejecting invalid calendar rollovers
 * like `2026-02-30`.
 * @param {unknown} raw
 * @returns {Date | null}
 */
export function parseStrictIsoDate(raw) {
  if (typeof raw !== 'string') return null;
  const trimmed = raw.trim();
  if (!trimmed) return null;

  const dateOnlyMatch = DATE_ONLY_PATTERN.exec(trimmed);
  if (dateOnlyMatch) {
    const year = Number(dateOnlyMatch[1]);
    const month = Number(dateOnlyMatch[2]);
    const day = Number(dateOnlyMatch[3]);
    const d = new Date(Date.UTC(year, month - 1, day, 23, 59, 0, 0));
    if (
      d.getUTCFullYear() !== year ||
      d.getUTCMonth() !== month - 1 ||
      d.getUTCDate() !== day
    ) {
      return null;
    }
    return d;
  }

  // Validate YYYY-MM-DD prefix if present so impossible calendar dates like 2026-02-31T10:00:00Z fail
  const prefixMatch = /^(\d{4})-(\d{2})-(\d{2})[T\s]/.exec(trimmed);
  if (prefixMatch) {
    const year = Number(prefixMatch[1]);
    const month = Number(prefixMatch[2]);
    const day = Number(prefixMatch[3]);
    const check = new Date(Date.UTC(year, month - 1, day));
    if (
      check.getUTCFullYear() !== year ||
      check.getUTCMonth() !== month - 1 ||
      check.getUTCDate() !== day
    ) {
      return null;
    }
  }

  const parsed = new Date(trimmed);
  if (Number.isNaN(parsed.getTime())) return null;
  const year = parsed.getUTCFullYear();
  if (year < 2000 || year > 2100) return null;
  return parsed;
}

function validateSubtasksArray(rawSubtasks, errors) {
  if (!Array.isArray(rawSubtasks)) {
    errors.subtasks = 'subtasks must be an array of subtask objects.';
    return undefined;
  }
  if (rawSubtasks.length > MAX_SUBTASKS_COUNT) {
    errors.subtasks = `A task may include at most ${MAX_SUBTASKS_COUNT} subtasks.`;
    return undefined;
  }

  const normalized = [];
  rawSubtasks.forEach((item, index) => {
    if (!isPlainObject(item)) {
      errors[`subtasks[${index}]`] = 'Each subtask must be a JSON object.';
      return;
    }
    const title = String(item.title ?? item.text ?? '').trim();
    if (!title || title.length > MAX_SUBTASK_TITLE_LENGTH) {
      errors[`subtasks[${index}].title`] =
        `Subtask title must be between 1 and ${MAX_SUBTASK_TITLE_LENGTH} characters.`;
      return;
    }
    const rawCompleted = item.is_completed ?? item.isCompleted ?? item.done ?? false;
    if (typeof rawCompleted !== 'boolean') {
      errors[`subtasks[${index}].is_completed`] = 'Subtask completion flag must be a boolean.';
      return;
    }
    const rawOrder = item.sort_order ?? item.sortOrder ?? index;
    const sortOrder = Number.isInteger(Number(rawOrder)) && Number(rawOrder) >= 0 ? Number(rawOrder) : index;

    normalized.push({
      title,
      is_completed: rawCompleted,
      sort_order: sortOrder,
    });
  });

  return normalized;
}

export const taskIdSchema = idParamSchema('id');

export const subtaskIdParamsSchema = {
  params(params = {}) {
    const errors = {};
    if (!isPositiveId(params.id)) {
      errors.id = 'id must be a valid positive numeric identifier.';
    }
    if (!isPositiveId(params.subtaskId)) {
      errors.subtaskId = 'subtaskId must be a valid positive numeric identifier.';
    }
    return {
      errors,
      value: {
        id: Number(params.id),
        subtaskId: Number(params.subtaskId),
      },
    };
  },
};

export const listTasksQuerySchema = {
  query(query = {}) {
    const rawSortBy = query.sortBy ? String(query.sortBy).trim() : null;
    const shorthand = rawSortBy ? FRONTEND_SORT_SHORTHAND[rawSortBy] : null;

    const paginationCheck = validatePaginationQuery(
      {
        ...query,
        limit: query.limit ?? query.pageSize ?? query.page_size ?? 50,
        sortBy: shorthand ? shorthand.sortBy : rawSortBy ?? undefined,
        sortOrder: query.sortOrder ?? shorthand?.sortOrder ?? 'asc',
      },
      {
        allowedSortFields: ALLOWED_TASK_SORT_FIELDS,
        maxLimit: 100,
      }
    );

    const errors = { ...paginationCheck.errors };

    const rawStatus =
      query.status === undefined || query.status === ''
        ? 'all'
        : String(query.status).trim().toLowerCase();
    if (rawStatus !== 'all' && !ALLOWED_TASK_STATUSES.has(rawStatus)) {
      errors.status = 'Status filter must be one of: all, pending, in_progress, completed.';
    }

    const rawPriority =
      query.priority === undefined || query.priority === ''
        ? 'all'
        : String(query.priority).trim().toLowerCase();
    if (rawPriority !== 'all' && !ALLOWED_TASK_PRIORITIES.has(rawPriority)) {
      errors.priority = 'Priority filter must be one of: all, low, medium, high.';
    }

    const rawSubjectId = query.subjectId ?? query.subject_id;
    let subjectId = null;
    let unassignedOnly = false;
    if (rawSubjectId !== undefined && String(rawSubjectId).trim() !== '' && rawSubjectId !== 'all') {
      const cleaned = String(rawSubjectId).trim().toLowerCase();
      if (cleaned === 'unassigned' || cleaned === 'none' || cleaned === 'null') {
        unassignedOnly = true;
      } else if (!isPositiveId(rawSubjectId)) {
        errors.subjectId = 'subjectId must be a valid positive numeric identifier or "unassigned".';
      } else {
        subjectId = Number(rawSubjectId);
      }
    }

    const rawDueFilter = query.due ?? query.dueFilter ?? 'all';
    const dueFilter = String(rawDueFilter || 'all').trim().toLowerCase();
    if (!ALLOWED_DUE_FILTERS.has(dueFilter)) {
      errors.due = 'Due filter must be one of: all, overdue, today, week, upcoming.';
    }

    const rawDueFrom = query.dueFrom ?? query.due_from;
    const rawDueTo = query.dueTo ?? query.due_to;
    let dueFrom = null;
    let dueTo = null;

    if (rawDueFrom !== undefined && String(rawDueFrom).trim() !== '') {
      dueFrom = parseStrictIsoDate(String(rawDueFrom));
      if (!dueFrom) {
        errors.dueFrom = 'dueFrom must be a valid ISO-8601 date or timestamp.';
      }
    }
    if (rawDueTo !== undefined && String(rawDueTo).trim() !== '') {
      dueTo = parseStrictIsoDate(String(rawDueTo));
      if (!dueTo) {
        errors.dueTo = 'dueTo must be a valid ISO-8601 date or timestamp.';
      }
    }
    if (dueFrom && dueTo && dueFrom.getTime() > dueTo.getTime()) {
      errors.dueTo = 'dueTo must be on or after dueFrom.';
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
        sortBy: paginationCheck.normalized.sortBy || 'due_at',
        sortOrder: paginationCheck.normalized.sortOrder || 'asc',
        status: rawStatus,
        priority: rawPriority,
        subjectId,
        unassignedOnly,
        dueFilter,
        dueFrom,
        dueTo,
        search: search || null,
      },
    };
  },
};

export const createTaskSchema = {
  body(body = {}) {
    if (!isPlainObject(body)) {
      return { errors: { body: 'Request body must be a valid JSON object.' } };
    }

    const errors = {};

    const title = String(body.title ?? '').trim();
    if (!isNonEmptyString(title, { min: MIN_TASK_TITLE_LENGTH, max: MAX_TASK_TITLE_LENGTH })) {
      errors.title = `Task title must be between ${MIN_TASK_TITLE_LENGTH} and ${MAX_TASK_TITLE_LENGTH} characters.`;
    }

    let description = null;
    if (body.description !== undefined && body.description !== null) {
      if (typeof body.description !== 'string') {
        errors.description = 'Task description must be a string.';
      } else if (body.description.trim().length > MAX_TASK_DESCRIPTION_LENGTH) {
        errors.description = `Task description must not exceed ${MAX_TASK_DESCRIPTION_LENGTH} characters.`;
      } else {
        description = body.description.trim() || null;
      }
    }

    let subjectId = null;
    const rawSubjectId = body.subject_id !== undefined ? body.subject_id : body.subjectId;
    if (rawSubjectId !== undefined && rawSubjectId !== null && String(rawSubjectId).trim() !== '') {
      if (!isPositiveId(rawSubjectId)) {
        errors.subject_id = 'subject_id must be a valid positive numeric identifier.';
      } else {
        subjectId = Number(rawSubjectId);
      }
    }

    let dueAt = null;
    const rawDueAt = body.due_at !== undefined ? body.due_at : body.dueAt;
    if (rawDueAt !== undefined && rawDueAt !== null && String(rawDueAt).trim() !== '') {
      const parsed = parseStrictIsoDate(String(rawDueAt));
      if (!parsed) {
        errors.due_at = 'Due date must be a valid ISO-8601 date or timestamp.';
      } else {
        dueAt = parsed;
      }
    }

    let priority = 'medium';
    if (body.priority !== undefined && body.priority !== null && String(body.priority).trim() !== '') {
      const normalizedPriority = String(body.priority).trim().toLowerCase();
      if (!ALLOWED_TASK_PRIORITIES.has(normalizedPriority)) {
        errors.priority = 'Priority must be one of: low, medium, high.';
      } else {
        priority = normalizedPriority;
      }
    }

    let estimatedMinutes = 60;
    const rawMinutes =
      body.estimated_minutes !== undefined ? body.estimated_minutes : body.estimatedMinutes;
    if (rawMinutes !== undefined && rawMinutes !== null && rawMinutes !== '') {
      const numeric = Number(rawMinutes);
      if (
        !Number.isFinite(numeric) ||
        !Number.isInteger(numeric) ||
        numeric < MIN_ESTIMATED_MINUTES ||
        numeric > MAX_ESTIMATED_MINUTES
      ) {
        errors.estimated_minutes = `Estimated duration must be a whole number between ${MIN_ESTIMATED_MINUTES} and ${MAX_ESTIMATED_MINUTES} minutes.`;
      } else {
        estimatedMinutes = numeric;
      }
    }

    let status = 'pending';
    if (body.status !== undefined && body.status !== null && String(body.status).trim() !== '') {
      const normalizedStatus = String(body.status).trim().toLowerCase();
      if (!ALLOWED_TASK_STATUSES.has(normalizedStatus)) {
        errors.status = 'Status must be one of: pending, in_progress, completed.';
      } else {
        status = normalizedStatus;
      }
    }

    let subtasks;
    if (body.subtasks !== undefined) {
      subtasks = validateSubtasksArray(body.subtasks, errors);
    }

    return {
      errors,
      value: {
        title,
        description,
        subject_id: subjectId,
        due_at: dueAt,
        priority,
        estimated_minutes: estimatedMinutes,
        status,
        ...(subtasks !== undefined ? { subtasks } : {}),
      },
    };
  },
};

export const updateTaskSchema = {
  params: taskIdSchema.params,
  body(body = {}) {
    if (!isPlainObject(body)) {
      return { errors: { body: 'Request body must be a valid JSON object.' } };
    }

    const errors = {};
    const updates = {};

    if (body.title !== undefined) {
      const title = String(body.title ?? '').trim();
      if (!isNonEmptyString(title, { min: MIN_TASK_TITLE_LENGTH, max: MAX_TASK_TITLE_LENGTH })) {
        errors.title = `Task title must be between ${MIN_TASK_TITLE_LENGTH} and ${MAX_TASK_TITLE_LENGTH} characters.`;
      } else {
        updates.title = title;
      }
    }

    if (body.description !== undefined) {
      if (body.description === null) {
        updates.description = null;
      } else if (typeof body.description !== 'string') {
        errors.description = 'Task description must be a string.';
      } else if (body.description.trim().length > MAX_TASK_DESCRIPTION_LENGTH) {
        errors.description = `Task description must not exceed ${MAX_TASK_DESCRIPTION_LENGTH} characters.`;
      } else {
        updates.description = body.description.trim() || null;
      }
    }

    const hasSubjectId = body.subject_id !== undefined || body.subjectId !== undefined;
    if (hasSubjectId) {
      const rawSubjectId = body.subject_id !== undefined ? body.subject_id : body.subjectId;
      if (rawSubjectId === null || String(rawSubjectId).trim() === '') {
        updates.subject_id = null;
      } else if (!isPositiveId(rawSubjectId)) {
        errors.subject_id = 'subject_id must be a valid positive numeric identifier.';
      } else {
        updates.subject_id = Number(rawSubjectId);
      }
    }

    const hasDueAt = body.due_at !== undefined || body.dueAt !== undefined;
    if (hasDueAt) {
      const rawDueAt = body.due_at !== undefined ? body.due_at : body.dueAt;
      if (rawDueAt === null || String(rawDueAt).trim() === '') {
        updates.due_at = null;
      } else {
        const parsed = parseStrictIsoDate(String(rawDueAt));
        if (!parsed) {
          errors.due_at = 'Due date must be a valid ISO-8601 date or timestamp.';
        } else {
          updates.due_at = parsed;
        }
      }
    }

    if (body.priority !== undefined) {
      const normalizedPriority = String(body.priority ?? '').trim().toLowerCase();
      if (!ALLOWED_TASK_PRIORITIES.has(normalizedPriority)) {
        errors.priority = 'Priority must be one of: low, medium, high.';
      } else {
        updates.priority = normalizedPriority;
      }
    }

    const hasMinutes =
      body.estimated_minutes !== undefined || body.estimatedMinutes !== undefined;
    if (hasMinutes) {
      const rawMinutes =
        body.estimated_minutes !== undefined ? body.estimated_minutes : body.estimatedMinutes;
      const numeric = Number(rawMinutes);
      if (
        !Number.isFinite(numeric) ||
        !Number.isInteger(numeric) ||
        numeric < MIN_ESTIMATED_MINUTES ||
        numeric > MAX_ESTIMATED_MINUTES
      ) {
        errors.estimated_minutes = `Estimated duration must be a whole number between ${MIN_ESTIMATED_MINUTES} and ${MAX_ESTIMATED_MINUTES} minutes.`;
      } else {
        updates.estimated_minutes = numeric;
      }
    }

    if (body.status !== undefined) {
      const normalizedStatus = String(body.status ?? '').trim().toLowerCase();
      if (!ALLOWED_TASK_STATUSES.has(normalizedStatus)) {
        errors.status = 'Status must be one of: pending, in_progress, completed.';
      } else {
        updates.status = normalizedStatus;
      }
    }

    if (body.subtasks !== undefined) {
      const normalizedSubtasks = validateSubtasksArray(body.subtasks, errors);
      if (normalizedSubtasks !== undefined) {
        updates.subtasks = normalizedSubtasks;
      }
    }

    if (Object.keys(errors).length === 0 && Object.keys(updates).length === 0) {
      errors.body = 'Provide at least one editable task field to update.';
    }

    return {
      errors,
      value: updates,
    };
  },
};

export const updateTaskStatusSchema = {
  params: taskIdSchema.params,
  body(body = {}) {
    if (!isPlainObject(body)) {
      return { errors: { body: 'Request body must be a valid JSON object.' } };
    }
    const errors = {};
    const status = String(body.status ?? '').trim().toLowerCase();
    if (!ALLOWED_TASK_STATUSES.has(status)) {
      errors.status = 'Status must be one of: pending, in_progress, completed.';
    }
    return {
      errors,
      value: { status },
    };
  },
};

export const toggleSubtaskSchema = {
  params: subtaskIdParamsSchema.params,
  body(body = {}) {
    if (!isPlainObject(body)) {
      return { errors: { body: 'Request body must be a valid JSON object.' } };
    }
    const errors = {};
    const rawCompleted =
      body.is_completed !== undefined ? body.is_completed : body.isCompleted;
    if (typeof rawCompleted !== 'boolean') {
      errors.is_completed = 'is_completed must be a boolean value.';
    }
    return {
      errors,
      value: { is_completed: Boolean(rawCompleted) },
    };
  },
};

export default {
  ALLOWED_TASK_PRIORITIES,
  ALLOWED_TASK_STATUSES,
  ALLOWED_DUE_FILTERS,
  ALLOWED_TASK_SORT_FIELDS,
  parseStrictIsoDate,
  taskIdSchema,
  subtaskIdParamsSchema,
  listTasksQuerySchema,
  createTaskSchema,
  updateTaskSchema,
  updateTaskStatusSchema,
  toggleSubtaskSchema,
};
