import { normalizeApiError } from '../../../services/api/errorNormalizer.js';
import httpClient from '../../../services/api/httpClient.js';
import { emitDashboardInvalidate } from '../../dashboard/services/dashboardService.js';
import { emitCalendarInvalidate } from '../../exams/services/examsService.js';
import { resolveSubjectHexColor } from '../../subjects/validations/subjectValidation.js';
import { emitTasksInvalidate } from '../../tasks/services/tasksService.js';

export const SESSIONS_INVALIDATE_EVENT = 'sasp:sessions-invalidate';
export const ANALYTICS_INVALIDATE_EVENT = 'sasp:analytics-invalidate';

const FOCUS_RECOVERY_STORAGE_KEY = 'sasp_active_focus_session_v1';

export function emitSessionsInvalidate() {
  if (typeof window !== 'undefined') {
    window.dispatchEvent(new CustomEvent(SESSIONS_INVALIDATE_EVENT));
  }
}

export function emitAnalyticsInvalidate() {
  if (typeof window !== 'undefined') {
    window.dispatchEvent(new CustomEvent(ANALYTICS_INVALIDATE_EVENT));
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
 * Persists active/paused focus timer epoch timestamps & notes locally so accidental reloads
 * or interrupted browser sessions recover accurately without losing logged study time.
 */
export const focusSessionStorage = {
  read() {
    try {
      const raw = window.localStorage.getItem(FOCUS_RECOVERY_STORAGE_KEY);
      if (!raw) return null;
      const parsed = JSON.parse(raw);
      return parsed && typeof parsed === 'object' ? parsed : null;
    } catch {
      return null;
    }
  },

  save(snapshot) {
    try {
      window.localStorage.setItem(FOCUS_RECOVERY_STORAGE_KEY, JSON.stringify(snapshot));
    } catch {
      // Ignore storage access restrictions
    }
  },

  clear() {
    try {
      window.localStorage.removeItem(FOCUS_RECOVERY_STORAGE_KEY);
    } catch {
      // Ignore storage access restrictions
    }
  },
};

/**
 * Normalizes a backend MySQL study_sessions record (SRS §11) into a canonical UI model.
 */
export function normalizeStudySession(raw) {
  if (!raw || typeof raw !== 'object') return null;

  const id = raw.id ?? raw.session_id ?? raw.sessionId;
  if (id === undefined || id === null || String(id).trim() === '') return null;

  const startsAt = raw.starts_at ?? raw.startsAt ?? null;
  const endsAt = raw.ends_at ?? raw.endsAt ?? null;

  let plannedMinutes =
    Number(raw.planned_minutes ?? raw.plannedMinutes ?? raw.durationMinutes ?? 0) || 0;
  if (plannedMinutes <= 0 && startsAt && endsAt) {
    const startMs = new Date(startsAt).getTime();
    const endMs = new Date(endsAt).getTime();
    if (!Number.isNaN(startMs) && !Number.isNaN(endMs) && endMs > startMs) {
      plannedMinutes = Math.round((endMs - startMs) / 60000);
    }
  }
  if (plannedMinutes <= 0) plannedMinutes = 60;

  let resolvedEndsAt = endsAt;
  if (!resolvedEndsAt && startsAt) {
    const startMs = new Date(startsAt).getTime();
    if (!Number.isNaN(startMs)) {
      resolvedEndsAt = new Date(startMs + plannedMinutes * 60000).toISOString();
    }
  }

  const subjectObj = raw.subject && typeof raw.subject === 'object' ? raw.subject : null;
  const rawSubjectId = raw.subject_id ?? raw.subjectId ?? subjectObj?.id ?? null;
  const subjectCode = String(
    raw.subjectCode ?? raw.subject_code ?? subjectObj?.code ?? ''
  ).trim();
  const subjectName = String(
    raw.subjectName ?? raw.subject_name ?? subjectObj?.name ?? ''
  ).trim();
  const subjectColorKey = String(
    raw.subjectColor ?? raw.subject_color ?? subjectObj?.color ?? 'teal'
  ).trim();

  const rawStatus = String(raw.status ?? 'scheduled').trim().toLowerCase();

  return {
    id: String(id),
    planId: raw.plan_id ?? raw.planId ?? null,
    subjectId:
      rawSubjectId !== undefined && rawSubjectId !== null && String(rawSubjectId).trim() !== ''
        ? String(rawSubjectId)
        : null,
    taskId:
      raw.task_id !== undefined && raw.task_id !== null && String(raw.task_id).trim() !== ''
        ? String(raw.task_id)
        : raw.taskId !== undefined && raw.taskId !== null && String(raw.taskId).trim() !== ''
          ? String(raw.taskId)
          : null,
    subjectCode,
    subjectName,
    subjectLabel:
      subjectCode && subjectName
        ? `${subjectCode} · ${subjectName}`
        : subjectCode || subjectName || 'Study Session',
    subjectColorKey,
    subjectColorHex: resolveSubjectHexColor(subjectColorKey),
    title: String(raw.title ?? raw.topic ?? 'Study Session').trim(),
    startsAt,
    endsAt: resolvedEndsAt,
    plannedMinutes,
    actualMinutes: Number(raw.actual_minutes ?? raw.actualMinutes ?? 0) || 0,
    status: rawStatus,
    location: String(raw.location ?? '').trim(),
    notes: String(raw.notes ?? '').trim(),
  };
}

export function normalizeSessionsResponse(rawPayload) {
  const root =
    rawPayload && typeof rawPayload === 'object' && !Array.isArray(rawPayload)
      ? rawPayload.data && typeof rawPayload.data === 'object'
        ? rawPayload.data
        : rawPayload
      : rawPayload;

  let list = [];
  if (Array.isArray(root)) list = root;
  else if (root && typeof root === 'object') {
    if (Array.isArray(root.sessions)) list = root.sessions;
    else if (Array.isArray(root.studySessions)) list = root.studySessions;
    else if (Array.isArray(root.study_sessions)) list = root.study_sessions;
    else if (Array.isArray(root.items)) list = root.items;
  }

  return list.map(normalizeStudySession).filter(Boolean);
}

function notifySessionCompletionDependents() {
  emitSessionsInvalidate();
  emitCalendarInvalidate();
  emitDashboardInvalidate();
  emitAnalyticsInvalidate();
  emitTasksInvalidate();
}

/**
 * Centralized Study Sessions API client (SRS §12.2):
 * - GET   /api/v1/sessions
 * - GET   /api/v1/sessions/:id
 * - POST  /api/v1/sessions (create ad-hoc focus session)
 * - PATCH /api/v1/sessions/:id (reschedule / start / pause / skip / notes)
 * - POST  /api/v1/sessions/:id/complete (record actual duration, notes & sync analytics)
 */
export const sessionsService = {
  async listSessions({ from, to, subjectId, signal } = {}) {
    const params = {};
    if (from) params.from = from;
    if (to) params.to = to;
    if (subjectId) params.subjectId = subjectId;

    try {
      const response = await httpClient.get('/sessions', { params, signal });
      return normalizeSessionsResponse(response.data);
    } catch (error) {
      if (isCanceledError(error)) {
        const canceled = new Error('Sessions request canceled');
        canceled.isCanceled = true;
        throw canceled;
      }
      throw normalizeApiError(error, 'sessions');
    }
  },

  async fetchSessionById(sessionId, { signal } = {}) {
    try {
      const response = await httpClient.get(`/sessions/${encodeURIComponent(sessionId)}`, {
        signal,
      });
      const raw = response.data?.data ?? response.data?.session ?? response.data;
      return normalizeStudySession(raw);
    } catch (error) {
      if (isCanceledError(error)) {
        const canceled = new Error('Session fetch canceled');
        canceled.isCanceled = true;
        throw canceled;
      }
      throw normalizeApiError(error, 'sessions');
    }
  },

  async createFocusSession(payload, { idempotencyKey } = {}) {
    try {
      const headers = idempotencyKey ? { 'X-Idempotency-Key': idempotencyKey } : undefined;
      const response = await httpClient.post('/sessions', payload, { headers });
      const raw = response.data?.data ?? response.data?.session ?? response.data;
      const normalized = normalizeStudySession(raw);
      notifySessionCompletionDependents();
      return normalized;
    } catch (error) {
      throw normalizeApiError(error, 'sessions');
    }
  },

  async updateSession(sessionId, patch) {
    try {
      const response = await httpClient.patch(`/sessions/${encodeURIComponent(sessionId)}`, patch);
      const raw = response.data?.data ?? response.data?.session ?? response.data;
      const normalized = normalizeStudySession(raw);
      emitSessionsInvalidate();
      emitCalendarInvalidate();
      emitDashboardInvalidate();
      return normalized;
    } catch (error) {
      throw normalizeApiError(error, 'sessions');
    }
  },

  async rescheduleSession(sessionId, { startsAt, endsAt, plannedMinutes }) {
    return this.updateSession(sessionId, {
      starts_at: startsAt,
      startsAt,
      ends_at: endsAt,
      endsAt,
      planned_minutes: plannedMinutes,
      plannedMinutes,
    });
  },

  async skipSession(sessionId, { notes, actualMinutes } = {}) {
    try {
      const response = await httpClient.patch(`/sessions/${encodeURIComponent(sessionId)}`, {
        status: 'skipped',
        ...(notes !== undefined ? { notes } : {}),
        ...(actualMinutes !== undefined ? { actual_minutes: actualMinutes, actualMinutes } : {}),
      });
      const raw = response.data?.data ?? response.data?.session ?? response.data;
      const normalized = normalizeStudySession(raw);
      notifySessionCompletionDependents();
      return normalized;
    } catch (error) {
      throw normalizeApiError(error, 'sessions');
    }
  },

  async completeSession(
    sessionId,
    { actualMinutes, actualSeconds, notes, endsAt, idempotencyKey } = {}
  ) {
    try {
      const headers = idempotencyKey ? { 'X-Idempotency-Key': idempotencyKey } : undefined;
      const response = await httpClient.post(
        `/sessions/${encodeURIComponent(sessionId)}/complete`,
        {
          ...(actualMinutes !== undefined ? { actual_minutes: actualMinutes, actualMinutes } : {}),
          ...(actualSeconds !== undefined ? { actual_seconds: actualSeconds } : {}),
          ...(notes !== undefined ? { notes } : {}),
          ...(endsAt ? { ends_at: endsAt, endsAt } : {}),
        },
        { headers }
      );
      const raw = response.data?.data ?? response.data?.session ?? response.data;
      const normalized = normalizeStudySession(raw);
      notifySessionCompletionDependents();
      return normalized;
    } catch (error) {
      throw normalizeApiError(error, 'sessions');
    }
  },
};
