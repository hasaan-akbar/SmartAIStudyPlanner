import { normalizeApiError } from '../../../services/api/errorNormalizer.js';
import httpClient from '../../../services/api/httpClient.js';
import { resolveSubjectHexColor } from '../../subjects/validations/subjectValidation.js';
import {
  computeDaysRemaining,
  normalizeExamImportance,
  normalizeSyllabusTopics,
  serializeExamPayload,
} from '../validations/examValidation.js';

export const EXAMS_INVALIDATE_EVENT = 'sasp:exams-invalidate';
export const CALENDAR_INVALIDATE_EVENT = 'sasp:calendar-invalidate';

export function emitExamsInvalidate() {
  if (typeof window !== 'undefined') {
    window.dispatchEvent(new CustomEvent(EXAMS_INVALIDATE_EVENT));
  }
}

export function emitCalendarInvalidate() {
  if (typeof window !== 'undefined') {
    window.dispatchEvent(new CustomEvent(CALENDAR_INVALIDATE_EVENT));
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
 * Normalizes a backend MySQL exam record (SRS §11 `exams` table) into a canonical UI model.
 */
export function normalizeExam(raw, now = new Date()) {
  if (!raw || typeof raw !== 'object') return null;

  const id = raw.id ?? raw.exam_id ?? raw.examId;
  if (id === undefined || id === null || String(id).trim() === '') return null;

  const startsAt = raw.starts_at ?? raw.startsAt ?? raw.examDate ?? null;
  const computedDays = computeDaysRemaining(startsAt, now);
  const daysRemaining =
    computedDays !== null
      ? computedDays
      : typeof raw.daysRemaining === 'number'
        ? raw.daysRemaining
        : typeof raw.days_remaining === 'number'
          ? raw.days_remaining
          : null;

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

  const prepTotal =
    raw.prepTotal ?? raw.prep_total ?? raw.topicsTotal ?? raw.topics_total ?? null;
  const prepDone =
    raw.prepDone ?? raw.prep_done ?? raw.topicsDone ?? raw.topics_done ?? null;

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
    title: String(raw.title ?? raw.name ?? 'Untitled Examination').trim(),
    startsAt,
    dateLabel: raw.dateLabel ?? raw.date_label ?? null,
    location: String(raw.location ?? '').trim(),
    importance: normalizeExamImportance(raw.importance),
    notes: String(raw.notes ?? raw.syllabus ?? '').trim(),
    syllabusTopics: normalizeSyllabusTopics(raw.syllabus_topics ?? raw.syllabusTopics ?? raw.topics ?? []),
    daysRemaining,
    isPast: daysRemaining !== null && daysRemaining < 0,
    isImminent: daysRemaining !== null && daysRemaining >= 0 && daysRemaining <= 7,
    prepDone: typeof prepDone === 'number' ? prepDone : null,
    prepTotal: typeof prepTotal === 'number' ? prepTotal : null,
    updatedAt: raw.updated_at ?? raw.updatedAt ?? null,
  };
}

export function normalizeExamsResponse(rawPayload, now = new Date()) {
  const root =
    rawPayload && typeof rawPayload === 'object' && !Array.isArray(rawPayload)
      ? rawPayload.data && typeof rawPayload.data === 'object'
        ? rawPayload.data
        : rawPayload
      : rawPayload;

  let list = [];
  if (Array.isArray(root)) list = root;
  else if (root && typeof root === 'object') {
    if (Array.isArray(root.exams)) list = root.exams;
    else if (Array.isArray(root.items)) list = root.items;
    else if (Array.isArray(root.results)) list = root.results;
  }

  return list.map((item) => normalizeExam(item, now)).filter(Boolean);
}

/**
 * Centralized Exams API client (SRS §12.2):
 * - GET    /api/v1/exams
 * - GET    /api/v1/exams/:id
 * - POST   /api/v1/exams
 * - PATCH  /api/v1/exams/:id
 * - DELETE /api/v1/exams/:id
 */
export const examsService = {
  async listExams({ subjectId, signal } = {}) {
    const params = {};
    if (subjectId) params.subjectId = subjectId;

    try {
      const response = await httpClient.get('/exams', { params, signal });
      return normalizeExamsResponse(response.data);
    } catch (error) {
      if (isCanceledError(error)) {
        const canceled = new Error('Exams request canceled');
        canceled.isCanceled = true;
        throw canceled;
      }
      throw normalizeApiError(error, 'exams');
    }
  },

  async getExam(examId, { signal } = {}) {
    try {
      const response = await httpClient.get(`/exams/${encodeURIComponent(examId)}`, { signal });
      const raw = response.data?.data ?? response.data?.exam ?? response.data;
      return normalizeExam(raw);
    } catch (error) {
      if (isCanceledError(error)) {
        const canceled = new Error('Exam request canceled');
        canceled.isCanceled = true;
        throw canceled;
      }
      throw normalizeApiError(error, 'exams');
    }
  },

  async createExam(formValues) {
    try {
      const payload = serializeExamPayload(formValues);
      const response = await httpClient.post('/exams', payload);
      const raw = response.data?.data ?? response.data?.exam ?? response.data;
      return normalizeExam(raw);
    } catch (error) {
      throw normalizeApiError(error, 'exams');
    }
  },

  async updateExam(examId, formValues) {
    try {
      const payload = serializeExamPayload(formValues);
      const response = await httpClient.patch(`/exams/${encodeURIComponent(examId)}`, payload);
      const raw = response.data?.data ?? response.data?.exam ?? response.data;
      return normalizeExam(raw);
    } catch (error) {
      throw normalizeApiError(error, 'exams');
    }
  },

  async deleteExam(examId) {
    try {
      await httpClient.delete(`/exams/${encodeURIComponent(examId)}`);
      return { id: String(examId) };
    } catch (error) {
      throw normalizeApiError(error, 'exams');
    }
  },
};
