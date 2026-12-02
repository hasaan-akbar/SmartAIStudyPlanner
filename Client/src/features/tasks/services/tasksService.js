import { normalizeApiError } from '../../../services/api/errorNormalizer.js';
import httpClient from '../../../services/api/httpClient.js';
import { resolveSubjectHexColor } from '../../subjects/validations/subjectValidation.js';
import {
  formatTaskDuration,
  isDueDateInPast,
  normalizeSubtasks,
  normalizeTaskPriority,
  normalizeTaskStatus,
  serializeTaskPayload,
} from '../validations/taskValidation.js';

export const TASKS_INVALIDATE_EVENT = 'sasp:tasks-invalidate';
export const PLANNER_INVALIDATE_EVENT = 'sasp:planner-invalidate';

export function emitTasksInvalidate() {
  if (typeof window !== 'undefined') {
    window.dispatchEvent(new CustomEvent(TASKS_INVALIDATE_EVENT));
  }
}

export function emitPlannerInvalidate() {
  if (typeof window !== 'undefined') {
    window.dispatchEvent(new CustomEvent(PLANNER_INVALIDATE_EVENT));
  }
}

function isCanceledError(error) {
  return (
    error?.code === 'ERR_CANCELED' ||
    error?.name === 'CanceledError' ||
    error?.name === 'AbortError'
  );
}

/**
 * Normalizes a backend MySQL task record (SRS §11 `tasks` table) into a canonical UI model.
 * Preserves user status without silently mutating it when a task is overdue (SRS FR-TASK-04).
 */
export function normalizeTask(raw, options = {}) {
  if (!raw || typeof raw !== 'object') return null;

  const id = raw.id ?? raw.task_id ?? raw.taskId;
  if (id === undefined || id === null || String(id).trim() === '') return null;

  const referenceNow =
    options instanceof Date
      ? options
      : options?.now instanceof Date
        ? options.now
        : new Date();

  const rawStatusString = String(raw.status ?? 'pending').trim().toLowerCase();
  const status = normalizeTaskStatus(rawStatusString);
  const isCompleted = status === 'completed';

  const dueAt = raw.due_at ?? raw.dueAt ?? raw.dueDate ?? null;
  const isOverdue =
    !isCompleted &&
    (rawStatusString === 'overdue' ||
      Boolean(raw.isOverdue ?? raw.is_overdue) ||
      isDueDateInPast(dueAt, referenceNow));

  const subjectObj = raw.subject && typeof raw.subject === 'object' ? raw.subject : null;
  const rawSubjectId = raw.subject_id ?? raw.subjectId ?? subjectObj?.id ?? null;
  const subjectCode = String(
    raw.subjectCode ?? raw.subject_code ?? subjectObj?.code ?? ''
  ).trim();
  const subjectName = String(
    raw.subjectName ?? raw.subject_name ?? subjectObj?.name ?? ''
  ).trim();
  const subjectColorHex = resolveSubjectHexColor(
    raw.subjectColor ?? raw.subject_color ?? subjectObj?.color ?? subjectObj?.color_hex ?? 'teal'
  );

  return {
    id: String(id),
    subjectId:
      rawSubjectId !== undefined && rawSubjectId !== null && String(rawSubjectId).trim() !== ''
        ? String(rawSubjectId)
        : null,
    subjectCode,
    subjectName,
    subjectLabel: subjectCode || subjectName || 'General',
    subjectColorHex,
    title: String(raw.title ?? raw.name ?? 'Untitled Task').trim(),
    description: String(raw.description ?? '').trim(),
    dueAt,
    dueLabel: raw.dueLabel ?? raw.due_label ?? null,
    completedAt: raw.completed_at ?? raw.completedAt ?? null,
    completedLabel: raw.completedLabel ?? raw.completed_label ?? null,
    priority: normalizeTaskPriority(raw.priority),
    estimatedMinutes: Number(raw.estimated_minutes ?? raw.estimatedMinutes ?? raw.mins ?? 0) || 0,
    status,
    isCompleted,
    isOverdue,
    subtasks: normalizeSubtasks(raw.subtasks ?? raw.task_subtasks ?? []),
    sessions: normalizeTaskSessions(raw.sessions ?? raw.studySessions ?? raw.study_sessions ?? []),
    updatedAt: raw.updated_at ?? raw.updatedAt ?? null,
  };
}

function normalizeTaskSessions(rawSessions) {
  if (!Array.isArray(rawSessions)) return [];
  return rawSessions
    .filter((s) => s && typeof s === 'object')
    .map((s, idx) => {
      const durationMinutes =
        Number(
          s.planned_minutes ??
            s.plannedMinutes ??
            s.actual_minutes ??
            s.actualMinutes ??
            s.durationMinutes ??
            0
        ) || 0;
      const rawStatus = String(s.status ?? 'scheduled').trim().toLowerCase();
      return {
        id: String(s.id ?? s.session_id ?? `session-${idx}`),
        title: String(s.title ?? s.topic ?? s.notes ?? 'Scheduled Study Session').trim(),
        startsAt: s.starts_at ?? s.startsAt ?? null,
        endsAt: s.ends_at ?? s.endsAt ?? null,
        scheduleLabel: s.scheduleLabel ?? s.schedule_label ?? null,
        durationMinutes,
        durationLabel: s.durationLabel || formatTaskDuration(durationMinutes),
        status: rawStatus,
        isUpNext: rawStatus === 'up_next' || rawStatus === 'up-next' || rawStatus === 'in_progress',
      };
    });
}

export function normalizeTasksResponse(rawPayload) {
  const root =
    rawPayload && typeof rawPayload === 'object' && !Array.isArray(rawPayload)
      ? rawPayload.data && typeof rawPayload.data === 'object'
        ? rawPayload.data
        : rawPayload
      : rawPayload;

  let list = [];
  if (Array.isArray(root)) list = root;
  else if (root && typeof root === 'object') {
    if (Array.isArray(root.tasks)) list = root.tasks;
    else if (Array.isArray(root.items)) list = root.items;
    else if (Array.isArray(root.results)) list = root.results;
  }

  return list.map((item) => normalizeTask(item)).filter(Boolean);
}

/**
 * Centralized Tasks API client (SRS §12.2):
 * - GET    /api/v1/tasks (optionally filtered by subjectId, status, priority, page, limit)
 * - POST   /api/v1/tasks
 * - PATCH  /api/v1/tasks/:id
 * - PATCH  /api/v1/tasks/:id/status
 * - DELETE /api/v1/tasks/:id
 */
export const tasksService = {
  async listTasks({ subjectId, status, priority, page, limit, signal } = {}) {
    const params = {};
    if (subjectId) params.subjectId = subjectId;
    if (status) params.status = status;
    if (priority) params.priority = priority;
    if (page) params.page = page;
    if (limit) params.limit = limit;

    try {
      const response = await httpClient.get('/tasks', { params, signal });
      return normalizeTasksResponse(response.data);
    } catch (error) {
      if (isCanceledError(error)) {
        const canceled = new Error('Tasks request canceled');
        canceled.isCanceled = true;
        throw canceled;
      }
      throw normalizeApiError(error, 'tasks');
    }
  },

  async getTask(taskId, { signal } = {}) {
    try {
      const response = await httpClient.get(`/tasks/${encodeURIComponent(taskId)}`, { signal });
      const raw = response.data?.data ?? response.data?.task ?? response.data;
      return normalizeTask(raw);
    } catch (error) {
      if (isCanceledError(error)) {
        const canceled = new Error('Task request canceled');
        canceled.isCanceled = true;
        throw canceled;
      }
      throw normalizeApiError(error, 'tasks');
    }
  },

  async createTask(formValues) {
    try {
      const payload = serializeTaskPayload(formValues);
      const response = await httpClient.post('/tasks', payload);
      const raw = response.data?.data ?? response.data?.task ?? response.data;
      return normalizeTask(raw);
    } catch (error) {
      throw normalizeApiError(error, 'tasks');
    }
  },

  async updateTask(taskId, formValues) {
    try {
      const payload = serializeTaskPayload(formValues);
      const response = await httpClient.patch(`/tasks/${encodeURIComponent(taskId)}`, payload);
      const raw = response.data?.data ?? response.data?.task ?? response.data;
      return normalizeTask(raw);
    } catch (error) {
      throw normalizeApiError(error, 'tasks');
    }
  },

  async updateTaskStatus(taskId, nextStatus) {
    try {
      const response = await httpClient.patch(
        `/tasks/${encodeURIComponent(taskId)}/status`,
        { status: normalizeTaskStatus(nextStatus) }
      );
      const raw = response.data?.data ?? response.data?.task ?? response.data;
      return normalizeTask(raw);
    } catch (error) {
      throw normalizeApiError(error, 'tasks');
    }
  },

  async deleteTask(taskId) {
    try {
      await httpClient.delete(`/tasks/${encodeURIComponent(taskId)}`);
      return { id: String(taskId) };
    } catch (error) {
      throw normalizeApiError(error, 'tasks');
    }
  },
};
