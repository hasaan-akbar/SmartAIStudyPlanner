import {
  idParamSchema,
  isNonEmptyString,
  isPositiveId,
  isValidIsoDate,
  validatePaginationQuery,
} from '../../validators/common.validation.js';

const ALLOWED_PRIORITIES = ['low', 'medium', 'high'];
const ALLOWED_STATUSES = ['pending', 'in_progress', 'completed'];
const ALLOWED_SORT_FIELDS = ['due_at', 'priority', 'status', 'created_at', 'updated_at'];

/**
 * Validation schemas for tasks and subtasks endpoints (FR-TASK-01..04).
 */
export const taskIdSchema = idParamSchema('id');

export const listTasksQuerySchema = {
  query(query = {}) {
    const { errors, normalized } = validatePaginationQuery(query, {
      allowedSortFields: ALLOWED_SORT_FIELDS,
    });
    if (query.status !== undefined && !ALLOWED_STATUSES.includes(String(query.status).toLowerCase())) {
      errors.status = `Status filter must be one of: ${ALLOWED_STATUSES.join(', ')}.`;
    }
    if (query.priority !== undefined && !ALLOWED_PRIORITIES.includes(String(query.priority).toLowerCase())) {
      errors.priority = `Priority filter must be one of: ${ALLOWED_PRIORITIES.join(', ')}.`;
    }
    if (query.subjectId !== undefined && !isPositiveId(query.subjectId)) {
      errors.subjectId = 'subjectId must be a valid positive numeric identifier.';
    }
    return { errors, value: { ...query, ...normalized } };
  },
};

export const createTaskSchema = {
  body(body = {}) {
    const errors = {};
    if (!isNonEmptyString(body.title, { min: 2, max: 160 })) {
      errors.title = 'Task title must be between 2 and 160 characters.';
    }
    if (body.description !== undefined && typeof body.description === 'string' && body.description.length > 500) {
      errors.description = 'Task description must not exceed 500 characters.';
    }
    const dueAt = body.due_at ?? body.dueAt;
    if (dueAt !== undefined && dueAt !== null && !isValidIsoDate(dueAt)) {
      errors.due_at = 'Due date must be a valid ISO-8601 timestamp.';
    }
    if (body.priority !== undefined && !ALLOWED_PRIORITIES.includes(String(body.priority).toLowerCase())) {
      errors.priority = `Priority must be one of: ${ALLOWED_PRIORITIES.join(', ')}.`;
    }
    const estimatedMinutes = body.estimated_minutes ?? body.estimatedMinutes;
    if (estimatedMinutes !== undefined) {
      const numeric = Number(estimatedMinutes);
      if (!Number.isFinite(numeric) || numeric < 15 || numeric > 480) {
        errors.estimated_minutes = 'Estimated duration must be between 15 and 480 minutes.';
      }
    }
    if (body.status !== undefined && !ALLOWED_STATUSES.includes(String(body.status).toLowerCase())) {
      errors.status = `Status must be one of: ${ALLOWED_STATUSES.join(', ')}.`;
    }
    if (body.subtasks !== undefined) {
      if (!Array.isArray(body.subtasks) || body.subtasks.length > 25) {
        errors.subtasks = 'A task may include at most 25 subtasks.';
      }
    }
    return errors;
  },
};

export const updateTaskSchema = {
  params: taskIdSchema.params,
  body(body = {}) {
    const errors = {};
    if (body.title !== undefined && !isNonEmptyString(body.title, { min: 2, max: 160 })) {
      errors.title = 'Task title must be between 2 and 160 characters.';
    }
    if (body.priority !== undefined && !ALLOWED_PRIORITIES.includes(String(body.priority).toLowerCase())) {
      errors.priority = `Priority must be one of: ${ALLOWED_PRIORITIES.join(', ')}.`;
    }
    if (body.status !== undefined && !ALLOWED_STATUSES.includes(String(body.status).toLowerCase())) {
      errors.status = `Status must be one of: ${ALLOWED_STATUSES.join(', ')}.`;
    }
    return errors;
  },
};

export const updateTaskStatusSchema = {
  params: taskIdSchema.params,
  body(body = {}) {
    const errors = {};
    if (!ALLOWED_STATUSES.includes(String(body.status || '').toLowerCase())) {
      errors.status = `Status must be one of: ${ALLOWED_STATUSES.join(', ')}.`;
    }
    return errors;
  },
};

export default {
  taskIdSchema,
  listTasksQuerySchema,
  createTaskSchema,
  updateTaskSchema,
  updateTaskStatusSchema,
};
