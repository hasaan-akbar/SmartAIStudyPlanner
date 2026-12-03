import { ERROR_CODES } from '../../constants/errorCodes.js';
import { withTransaction } from '../../database/connection.js';
import { ApiError } from '../../utils/ApiError.js';
import {
  createSubtaskService,
  formatSubtask,
  subtaskService as defaultSubtaskService,
} from './subtask.service.js';
import { taskRepository as defaultTaskRepository } from './task.repository.js';

function toIsoTimestamp(value) {
  if (!value) return null;
  if (value instanceof Date) return value.toISOString();
  const parsed = new Date(value);
  return Number.isNaN(parsed.getTime()) ? String(value) : parsed.toISOString();
}

/**
 * Formats a MySQL task record with dynamic overdue derivation (FR-TASK-04),
 * consistent completion/subtask progress values, and safe handling of deleted/archived subjects.
 */
function formatTask(row, { subtasks = [], sessions = [], now = new Date() } = {}) {
  if (!row) return null;

  const status = String(row.status || 'pending').toLowerCase();
  const isCompleted = status === 'completed';
  const dueAtIso = toIsoTimestamp(row.due_at);
  const isOverdue = Boolean(
    !isCompleted && dueAtIso && new Date(dueAtIso).getTime() < now.getTime()
  );

  const formattedSubtasks = Array.isArray(subtasks) ? subtasks.map(formatSubtask) : [];
  const subtasksTotal = formattedSubtasks.length;
  const subtasksCompleted = formattedSubtasks.filter((st) => st.is_completed).length;

  let progressPercent = 0;
  if (isCompleted) {
    progressPercent = 100;
  } else if (subtasksTotal > 0) {
    progressPercent = Math.round((subtasksCompleted / subtasksTotal) * 100);
  } else if (status === 'in_progress') {
    progressPercent = 50;
  }

  const subjectArchived = String(row.subject_status || '').toLowerCase() === 'archived';
  const hasSubjectRecord = Boolean(row.subject_id && row.subject_name);

  return {
    id: row.id,
    subject_id: row.subject_id ?? null,
    subject_name: row.subject_name ?? null,
    subject_code: row.subject_code ?? null,
    subject_color: row.subject_color ?? null,
    subject_status: row.subject_status ?? null,
    subject_archived: subjectArchived,
    subject_label: row.subject_code || row.subject_name || 'General',
    subject: hasSubjectRecord
      ? {
          id: row.subject_id,
          name: row.subject_name,
          code: row.subject_code ?? null,
          color: row.subject_color || 'teal',
          status: row.subject_status || 'active',
          archived: subjectArchived,
        }
      : null,
    title: row.title,
    description: row.description ?? '',
    due_at: dueAtIso,
    priority: row.priority || 'medium',
    estimated_minutes: Number(row.estimated_minutes ?? 60),
    status,
    is_completed: isCompleted,
    is_overdue: isOverdue,
    completed_at: toIsoTimestamp(row.completed_at),
    subtasks: formattedSubtasks,
    subtasks_total: subtasksTotal,
    subtasks_completed: subtasksCompleted,
    progress_percent: progressPercent,
    sessions: Array.isArray(sessions) ? sessions : [],
    created_at: toIsoTimestamp(row.created_at),
    updated_at: toIsoTimestamp(row.updated_at),
  };
}

/**
 * Factory creating the Tasks domain service with injectable dependencies
 * for isolated automated testing while defaulting to live MySQL adapters.
 */
export function createTaskService({
  repository = defaultTaskRepository,
  subtasks = null,
  transactionRunner = withTransaction,
  getNow = () => new Date(),
} = {}) {
  const resolvedSubtaskService =
    subtasks || createSubtaskService({ repository, transactionRunner });

  async function enforceActiveTaskQuota(userId, connection) {
    const [activeCount, quotaInfo] = await Promise.all([
      repository.countActiveTasksForUser(userId, connection),
      repository.findTaskQuotaForUser(userId, connection),
    ]);

    if (quotaInfo.limit !== null && activeCount >= quotaInfo.limit) {
      throw ApiError.forbidden(
        `You have reached the maximum of ${quotaInfo.limit} active tasks on your current plan. Complete existing tasks or upgrade to Premium.`,
        ERROR_CODES.QUOTA_EXCEEDED
      );
    }
  }

  async function validateSubjectAssignment(
    userId,
    subjectId,
    { allowArchivedIfSameAs = null } = {},
    connection = null
  ) {
    if (subjectId === null || subjectId === undefined) return null;

    const subject = await repository.findOwnedSubject(Number(subjectId), userId, connection);
    if (!subject) {
      throw ApiError.notFound(
        'The selected subject could not be found on your account.',
        ERROR_CODES.SUBJECT_NOT_FOUND
      );
    }

    const isArchived = String(subject.status || '').toLowerCase() === 'archived';
    const keepingExistingArchived =
      allowArchivedIfSameAs !== null && Number(allowArchivedIfSameAs) === Number(subject.id);

    if (isArchived && !keepingExistingArchived) {
      throw ApiError.conflict(
        `Cannot assign a task to archived subject "${subject.name}". Restore the subject first or select an active subject.`,
        ERROR_CODES.SUBJECT_CONFLICT,
        { subject_id: 'Cannot assign tasks to an archived subject.' }
      );
    }

    return subject;
  }

  return {
    repository,
    subtasks: resolvedSubtaskService,

    /**
     * GET /api/v1/tasks
     * Paginated, filtered, and sorted listing with dynamically derived overdue state,
     * subtasks, summary counts, and authoritative quota metadata.
     */
    async listTasks(userId, filters = {}) {
      const now = getNow();
      const page = Number(filters.page ?? 1);
      const limit = Number(filters.limit ?? 50);

      const [{ rows, total }, summary, activeCount, quotaInfo] = await Promise.all([
        repository.findAllForUser(userId, { ...filters, now }),
        repository.findSummaryForUser(userId, now),
        repository.countActiveTasksForUser(userId),
        repository.findTaskQuotaForUser(userId),
      ]);

      const taskIds = rows.map((r) => r.id);
      const allSubtasks = await repository.findSubtasksByTaskIds(taskIds);
      const subtasksByTaskId = new Map();
      for (const st of allSubtasks) {
        if (!subtasksByTaskId.has(st.task_id)) {
          subtasksByTaskId.set(st.task_id, []);
        }
        subtasksByTaskId.get(st.task_id).push(st);
      }

      const formattedTasks = rows.map((row) =>
        formatTask(row, {
          subtasks: subtasksByTaskId.get(row.id) || [],
          now,
        })
      );

      const totalPages = Math.max(1, Math.ceil(total / limit));

      return {
        tasks: formattedTasks,
        summary,
        quota: {
          used: activeCount,
          limit: quotaInfo.limit,
          remaining: quotaInfo.limit === null ? null : Math.max(0, quotaInfo.limit - activeCount),
          planCode: quotaInfo.planCode,
        },
        pagination: {
          page,
          limit,
          total,
          totalPages,
          hasNextPage: page < totalPages,
          hasPrevPage: page > 1,
        },
      };
    },

    /**
     * GET /api/v1/tasks/:id
     * Retrieves an owned task with subject metadata (even if archived/deleted),
     * ordered subtasks, linked study sessions, and derived overdue/progress fields.
     */
    async getTaskById(userId, taskId) {
      const now = getNow();
      const numericId = Number(taskId);

      const row = await repository.findByIdForUser(numericId, userId);
      if (!row) {
        throw ApiError.notFound(
          'The requested task could not be found on your account.',
          ERROR_CODES.TASK_NOT_FOUND
        );
      }

      const [subtaskRows, sessionRows] = await Promise.all([
        repository.findSubtasksByTask(numericId),
        repository.findStudySessionsByTask(numericId, userId),
      ]);

      return formatTask(row, {
        subtasks: subtaskRows,
        sessions: sessionRows,
        now,
      });
    },

    /**
     * POST /api/v1/tasks
     * Atomically verifies quota, validates owned active subject, inserts the task,
     * and persists any initial subtasks inside a single transaction.
     */
    async createTask(userId, payload) {
      const now = getNow();
      return transactionRunner(async (connection) => {
        if (payload.status !== 'completed') {
          await enforceActiveTaskQuota(userId, connection);
        }

        await validateSubjectAssignment(userId, payload.subject_id, {}, connection);

        const created = await repository.createForUser(
          userId,
          {
            subject_id: payload.subject_id ?? null,
            title: payload.title,
            description: payload.description ?? null,
            due_at: payload.due_at ?? null,
            priority: payload.priority,
            estimated_minutes: payload.estimated_minutes,
            status: payload.status,
            completed_at: payload.status === 'completed' ? now : null,
          },
          connection
        );

        let subtaskRows = [];
        if (Array.isArray(payload.subtasks) && payload.subtasks.length > 0) {
          subtaskRows = await repository.syncSubtasks(created.id, payload.subtasks, connection);
        }

        return formatTask(created, { subtasks: subtaskRows, now });
      });
    },

    /**
     * PATCH /api/v1/tasks/:id
     * Supports partial updates, validates subject ownership/archived status, enforces
     * consistent `completed_at` transitions, and syncs subtasks atomically in a transaction.
     */
    async updateTask(userId, taskId, updates) {
      const now = getNow();
      const numericId = Number(taskId);

      return transactionRunner(async (connection) => {
        const existing = await repository.findByIdForUser(numericId, userId, connection);
        if (!existing) {
          throw ApiError.notFound(
            'The requested task could not be found on your account.',
            ERROR_CODES.TASK_NOT_FOUND
          );
        }

        const isReopening =
          String(existing.status).toLowerCase() === 'completed' &&
          updates.status !== undefined &&
          updates.status !== 'completed';
        if (isReopening) {
          await enforceActiveTaskQuota(userId, connection);
        }

        if (updates.subject_id !== undefined) {
          await validateSubjectAssignment(
            userId,
            updates.subject_id,
            { allowArchivedIfSameAs: existing.subject_id },
            connection
          );
        }

        const dbUpdates = { ...updates };
        delete dbUpdates.subtasks;

        if (updates.status !== undefined) {
          if (updates.status === 'completed') {
            dbUpdates.completed_at = existing.completed_at ? new Date(existing.completed_at) : now;
          } else {
            dbUpdates.completed_at = null;
          }
        }

        const updatedRow = await repository.updateForUser(numericId, userId, dbUpdates, connection);

        const subtaskRows =
          updates.subtasks !== undefined
            ? await repository.syncSubtasks(numericId, updates.subtasks, connection)
            : await repository.findSubtasksByTask(numericId, connection);

        const sessionRows = await repository.findStudySessionsByTask(numericId, userId, connection);

        return formatTask(updatedRow, {
          subtasks: subtaskRows,
          sessions: sessionRows,
          now,
        });
      });
    },

    /**
     * PATCH /api/v1/tasks/:id/status
     * Atomically transitions task status (`pending` | `in_progress` | `completed`),
     * manages `completed_at`, and checks active-task quota when reopening a completed task.
     */
    async updateTaskStatus(userId, taskId, nextStatus) {
      const now = getNow();
      const numericId = Number(taskId);

      return transactionRunner(async (connection) => {
        const existing = await repository.findByIdForUser(numericId, userId, connection);
        if (!existing) {
          throw ApiError.notFound(
            'The requested task could not be found on your account.',
            ERROR_CODES.TASK_NOT_FOUND
          );
        }

        const isReopening =
          String(existing.status).toLowerCase() === 'completed' && nextStatus !== 'completed';
        if (isReopening) {
          await enforceActiveTaskQuota(userId, connection);
        }

        const completedAt =
          nextStatus === 'completed'
            ? existing.completed_at
              ? new Date(existing.completed_at)
              : now
            : null;

        const updatedRow = await repository.updateStatusForUser(
          numericId,
          userId,
          { status: nextStatus, completedAt },
          connection
        );

        const [subtaskRows, sessionRows] = await Promise.all([
          repository.findSubtasksByTask(numericId, connection),
          repository.findStudySessionsByTask(numericId, userId, connection),
        ]);

        return formatTask(updatedRow, {
          subtasks: subtaskRows,
          sessions: sessionRows,
          now,
        });
      });
    },

    /**
     * DELETE /api/v1/tasks/:id
     * Atomically unlinks any referencing `study_sessions` (preserving session history)
     * and deletes the owned task (cascading `task_subtasks`).
     */
    async deleteTask(userId, taskId) {
      const numericId = Number(taskId);

      await transactionRunner(async (connection) => {
        const existing = await repository.findByIdForUser(numericId, userId, connection);
        if (!existing) {
          throw ApiError.notFound(
            'The requested task could not be found on your account.',
            ERROR_CODES.TASK_NOT_FOUND
          );
        }

        await repository.unlinkSessionsForTask(numericId, userId, connection);
        const deleted = await repository.deleteForUser(numericId, userId, connection);
        if (!deleted) {
          throw ApiError.notFound(
            'The requested task could not be found on your account.',
            ERROR_CODES.TASK_NOT_FOUND
          );
        }
      });
    },
  };
}

export const taskService = createTaskService({
  repository: defaultTaskRepository,
  subtasks: defaultSubtaskService,
});

export default taskService;
