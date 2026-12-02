import { normalizeApiError } from '../../../services/api/errorNormalizer.js';
import httpClient from '../../../services/api/httpClient.js';
import { normalizeTasksResponse } from '../../tasks/services/tasksService.js';
import {
  normalizeSubject,
  normalizeSubjectsResponse,
  serializeSubjectPayload,
} from '../validations/subjectValidation.js';

export const SUBJECTS_INVALIDATE_EVENT = 'sasp:subjects-invalidate';

export function emitSubjectsInvalidate() {
  if (typeof window !== 'undefined') {
    window.dispatchEvent(new CustomEvent(SUBJECTS_INVALIDATE_EVENT));
  }
}

function isCanceledError(error) {
  return (
    error?.code === 'ERR_CANCELED' ||
    error?.name === 'CanceledError' ||
    error?.name === 'AbortError'
  );
}

export function formatDurationMinutes(minutes) {
  const total = Math.max(0, Math.round(Number(minutes) || 0));
  const hrs = Math.floor(total / 60);
  const mins = total % 60;
  if (hrs === 0) return `${mins}m`;
  if (mins === 0) return `${hrs}h`;
  return `${hrs}h ${mins}m`;
}

function normalizeTopic(raw, index) {
  if (!raw || typeof raw !== 'object') return null;
  const rawStatus = String(raw.status ?? 'not_started').trim().toLowerCase();
  const status =
    rawStatus === 'completed' || rawStatus === 'done'
      ? 'completed'
      : rawStatus === 'in_progress' || rawStatus === 'in-progress' || rawStatus === 'active'
        ? 'in_progress'
        : 'not_started';

  return {
    id: String(raw.id ?? raw.topic_id ?? `topic-${index}`),
    title: String(raw.title ?? raw.name ?? 'Untitled Topic').trim(),
    status,
    masteryLevel: raw.mastery_level ?? raw.masteryLevel ?? null,
  };
}

function normalizeExam(raw, index) {
  if (!raw || typeof raw !== 'object') return null;
  const startsAt = raw.starts_at ?? raw.startsAt ?? raw.examDate ?? null;
  let daysRemaining =
    typeof raw.daysRemaining === 'number'
      ? raw.daysRemaining
      : typeof raw.days_remaining === 'number'
        ? raw.days_remaining
        : null;

  if (daysRemaining === null && startsAt) {
    const parsed = new Date(startsAt);
    if (!Number.isNaN(parsed.getTime())) {
      const diffMs = parsed.getTime() - Date.now();
      daysRemaining = Math.ceil(diffMs / (1000 * 60 * 60 * 24));
    }
  }

  return {
    id: String(raw.id ?? raw.exam_id ?? `exam-${index}`),
    title: String(raw.title ?? raw.name ?? 'Scheduled Examination').trim(),
    startsAt,
    dateLabel: raw.dateLabel ?? raw.date_label ?? null,
    timeWindow: raw.timeWindow ?? raw.time_window ?? null,
    location: String(raw.location ?? '').trim(),
    importance: String(raw.importance ?? '').trim(),
    daysRemaining,
  };
}

function normalizeStudySession(raw, index) {
  if (!raw || typeof raw !== 'object') return null;
  const durationMinutes =
    Number(
      raw.actual_minutes ??
        raw.actualMinutes ??
        raw.planned_minutes ??
        raw.plannedMinutes ??
        raw.durationMinutes ??
        0
    ) || 0;

  return {
    id: String(raw.id ?? raw.session_id ?? `session-${index}`),
    title: String(raw.title ?? raw.topic ?? raw.notes ?? 'Study Session').trim(),
    startsAt: raw.starts_at ?? raw.startsAt ?? null,
    scheduleLabel: raw.scheduleLabel ?? raw.schedule_label ?? null,
    durationMinutes,
    durationLabel: raw.durationLabel || formatDurationMinutes(durationMinutes),
    status: String(raw.status ?? 'completed').trim().toLowerCase(),
  };
}

function normalizeStudyHistory(rawHistory, targetHours) {
  const source = rawHistory && typeof rawHistory === 'object' ? rawHistory : {};
  const rawWeeks = Array.isArray(source.weeks)
    ? source.weeks
    : Array.isArray(rawHistory)
      ? rawHistory
      : [];

  const weeks = rawWeeks
    .filter((entry) => entry && typeof entry === 'object')
    .map((entry, idx) => ({
      key: String(entry.key ?? entry.label ?? `wk-${idx}`),
      label: String(entry.label ?? `Wk ${idx + 1}`),
      hours: Number(
        typeof entry.hours === 'number'
          ? entry.hours
          : typeof entry.minutes === 'number'
            ? (entry.minutes / 60).toFixed(1)
            : 0
      ),
      isCurrent: Boolean(entry.isCurrent ?? entry.is_current),
    }));

  const computedTotal = Number(
    weeks.reduce((sum, w) => sum + (Number.isFinite(w.hours) ? w.hours : 0), 0).toFixed(1)
  );

  return {
    rangeLabel: String(source.rangeLabel ?? source.range_label ?? '').trim(),
    totalHours:
      typeof source.totalHours === 'number' ? Number(source.totalHours.toFixed(1)) : computedTotal,
    targetHours:
      typeof source.targetHours === 'number' ? Number(source.targetHours.toFixed(1)) : targetHours,
    weeks,
  };
}

/**
 * Normalizes a full Subject Overview response (`GET /api/v1/subjects/:id`) into
 * canonical subject, tasks, exams, topics, study sessions, and study history models.
 */
export function normalizeSubjectOverviewPayload(rawPayload) {
  const root =
    rawPayload && typeof rawPayload === 'object'
      ? rawPayload.data && typeof rawPayload.data === 'object'
        ? rawPayload.data
        : rawPayload
      : null;

  if (!root || typeof root !== 'object') return null;

  const subjectSource = root.subject && typeof root.subject === 'object' ? root.subject : root;
  const subject = normalizeSubject(subjectSource);
  if (!subject) return null;

  const tasks = normalizeTasksResponse(root.tasks ?? subjectSource.tasks ?? []);
  const rawExams = Array.isArray(root.exams)
    ? root.exams
    : Array.isArray(subjectSource.exams)
      ? subjectSource.exams
      : [];
  const rawTopics = Array.isArray(root.topics)
    ? root.topics
    : Array.isArray(subjectSource.topics)
      ? subjectSource.topics
      : [];
  const rawSessions = Array.isArray(root.sessions ?? root.studySessions ?? root.study_sessions)
    ? root.sessions ?? root.studySessions ?? root.study_sessions
    : Array.isArray(subjectSource.sessions ?? subjectSource.studySessions)
      ? subjectSource.sessions ?? subjectSource.studySessions
      : [];

  const exams = rawExams.map(normalizeExam).filter(Boolean);
  const topics = rawTopics.map(normalizeTopic).filter(Boolean);
  const sessions = rawSessions.map(normalizeStudySession).filter(Boolean);
  const studyHistory = normalizeStudyHistory(
    root.studyHistory ?? root.study_history ?? subjectSource.studyHistory ?? subjectSource.study_history,
    subject.targetHours
  );

  const loggedWeeklyHours =
    typeof (root.loggedWeeklyHours ?? root.logged_weekly_hours ?? subjectSource.loggedWeeklyHours) ===
    'number'
      ? Number(
          (
            root.loggedWeeklyHours ??
            root.logged_weekly_hours ??
            subjectSource.loggedWeeklyHours
          ).toFixed(1)
        )
      : studyHistory.weeks.find((w) => w.isCurrent)?.hours ?? 0;

  const weeklyProgressPercent =
    subject.targetHours > 0
      ? Math.min(100, Math.round((loggedWeeklyHours / subject.targetHours) * 100))
      : 0;

  const totalSessionsCount =
    Number(
      root.totalSessionsCount ??
        root.total_sessions_count ??
        subject.linkedSessionsCount ??
        sessions.length
    ) || sessions.length;

  return {
    subject,
    tasks,
    exams,
    topics,
    sessions,
    totalSessionsCount,
    studyHistory,
    weeklyProgress: {
      loggedHours: loggedWeeklyHours,
      targetHours: subject.targetHours,
      percent: weeklyProgressPercent,
    },
  };
}

/**
 * Centralized Subjects API integration boundary (SRS §12.2):
 * - GET    /api/v1/subjects
 * - GET    /api/v1/subjects/:id
 * - POST   /api/v1/subjects
 * - PATCH  /api/v1/subjects/:id
 * - DELETE /api/v1/subjects/:id
 *
 * Backend enforces authenticated user_id scoping (BR-01) and Free/Premium quotas (BR-09).
 */
export const subjectsService = {
  async listSubjects({ signal } = {}) {
    try {
      const response = await httpClient.get('/subjects', { signal });
      return normalizeSubjectsResponse(response.data);
    } catch (error) {
      if (isCanceledError(error)) {
        const canceled = new Error('Subjects request canceled');
        canceled.isCanceled = true;
        throw canceled;
      }
      throw normalizeApiError(error, 'subjects');
    }
  },

  async getSubject(subjectId, { signal } = {}) {
    try {
      const response = await httpClient.get(`/subjects/${encodeURIComponent(subjectId)}`, {
        signal,
      });
      const payload = response.data?.data ?? response.data?.subject ?? response.data;
      return normalizeSubject(payload);
    } catch (error) {
      if (isCanceledError(error)) {
        const canceled = new Error('Subject request canceled');
        canceled.isCanceled = true;
        throw canceled;
      }
      throw normalizeApiError(error, 'subjects');
    }
  },

  async getSubjectOverview(subjectId, { signal } = {}) {
    try {
      const response = await httpClient.get(`/subjects/${encodeURIComponent(subjectId)}`, {
        signal,
      });
      return normalizeSubjectOverviewPayload(response.data);
    } catch (error) {
      if (isCanceledError(error)) {
        const canceled = new Error('Subject overview request canceled');
        canceled.isCanceled = true;
        throw canceled;
      }
      throw normalizeApiError(error, 'subjects');
    }
  },

  async createSubject(formValues) {
    try {
      const payload = serializeSubjectPayload(formValues);
      const response = await httpClient.post('/subjects', payload);
      const raw = response.data?.data ?? response.data?.subject ?? response.data;
      return normalizeSubject(raw);
    } catch (error) {
      throw normalizeApiError(error, 'subjects');
    }
  },

  async updateSubject(subjectId, formValues) {
    try {
      const payload = serializeSubjectPayload(formValues);
      const response = await httpClient.patch(
        `/subjects/${encodeURIComponent(subjectId)}`,
        payload
      );
      const raw = response.data?.data ?? response.data?.subject ?? response.data;
      return normalizeSubject(raw);
    } catch (error) {
      throw normalizeApiError(error, 'subjects');
    }
  },

  async toggleArchiveSubject(subjectId, nextArchived) {
    try {
      const response = await httpClient.patch(`/subjects/${encodeURIComponent(subjectId)}`, {
        status: nextArchived ? 'archived' : 'active',
        archived: Boolean(nextArchived),
      });
      const raw = response.data?.data ?? response.data?.subject ?? response.data;
      return normalizeSubject(raw);
    } catch (error) {
      throw normalizeApiError(error, 'subjects');
    }
  },

  async deleteSubject(subjectId) {
    try {
      await httpClient.delete(`/subjects/${encodeURIComponent(subjectId)}`);
      return { id: String(subjectId) };
    } catch (error) {
      throw normalizeApiError(error, 'subjects');
    }
  },
};
