import { ERROR_CODES } from '../../constants/errorCodes.js';
import { withTransaction } from '../../database/connection.js';
import { ApiError } from '../../utils/ApiError.js';
import { examRepository as defaultExamRepository } from './exam.repository.js';
import { deriveExamTypeCode } from './exam.validation.js';

const MS_PER_DAY = 24 * 60 * 60 * 1000;

function toIsoTimestamp(value) {
  if (!value) return null;
  if (value instanceof Date) return value.toISOString();
  const parsed = new Date(value);
  return Number.isNaN(parsed.getTime()) ? String(value) : parsed.toISOString();
}

function toUtcCalendarDate(value) {
  const parsed = value instanceof Date ? value : new Date(value);
  if (Number.isNaN(parsed.getTime())) return null;
  const year = parsed.getUTCFullYear();
  const month = String(parsed.getUTCMonth() + 1).padStart(2, '0');
  const day = String(parsed.getUTCDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

function safeParseTopics(value) {
  if (Array.isArray(value)) return value;
  if (typeof value === 'string') {
    try {
      const parsed = JSON.parse(value);
      return Array.isArray(parsed) ? parsed : [];
    } catch {
      return [];
    }
  }
  return [];
}

/**
 * Computes consistent UTC calendar-day countdown (`days_remaining`) so past vs. upcoming
 * examination classification stays deterministic across server and client timezones.
 */
function computeUtcDaysRemaining(startsAtIso, now) {
  if (!startsAtIso) return null;
  const parsed = new Date(startsAtIso);
  if (Number.isNaN(parsed.getTime())) return null;

  const startTodayUtc = Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate());
  const startExamUtc = Date.UTC(
    parsed.getUTCFullYear(),
    parsed.getUTCMonth(),
    parsed.getUTCDate()
  );
  return Math.round((startExamUtc - startTodayUtc) / MS_PER_DAY);
}

function formatExam(row, now = new Date()) {
  if (!row) return null;

  const startsAtIso = toIsoTimestamp(row.starts_at);
  const daysRemaining = computeUtcDaysRemaining(startsAtIso, now);
  const isPast = daysRemaining !== null && daysRemaining < 0;
  const isImminent = daysRemaining !== null && daysRemaining >= 0 && daysRemaining <= 7;
  const importance = row.importance || 'Midterm · High';
  const syllabusTopics = safeParseTopics(row.syllabus_topics_json ?? row.syllabus_topics);
  const prepTotal =
    row.prep_total !== undefined && row.prep_total !== null && Number(row.prep_total) > 0
      ? Number(row.prep_total)
      : null;
  const prepDone =
    prepTotal !== null && row.prep_done !== undefined && row.prep_done !== null
      ? Number(row.prep_done)
      : null;

  const subjectArchived = String(row.subject_status || '').toLowerCase() === 'archived';

  return {
    id: row.id,
    subject_id: row.subject_id,
    subject_name: row.subject_name ?? null,
    subject_code: row.subject_code ?? null,
    subject_color: row.subject_color ?? null,
    subject_status: row.subject_status ?? null,
    subject_archived: subjectArchived,
    subject_label: row.subject_code || row.subject_name || 'General',
    subject: row.subject_name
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
    starts_at: startsAtIso,
    importance,
    exam_type: deriveExamTypeCode(importance),
    location: row.location ?? '',
    notes: row.notes ?? '',
    syllabus_topics: syllabusTopics,
    days_remaining: daysRemaining,
    is_past: isPast,
    is_imminent: isImminent,
    status: isPast ? 'past' : 'upcoming',
    prep_done: prepDone,
    prep_total: prepTotal,
    created_at: toIsoTimestamp(row.created_at),
    updated_at: toIsoTimestamp(row.updated_at),
  };
}

/**
 * Factory creating the Examinations & Deadlines domain service with injectable dependencies
 * for isolated automated testing while defaulting to live MySQL adapters.
 */
export function createExamService({
  repository = defaultExamRepository,
  transactionRunner = withTransaction,
  getNow = () => new Date(),
} = {}) {
  async function validateSubjectOwnership(
    userId,
    subjectId,
    { allowArchivedIfSameAs = null } = {},
    connection = null
  ) {
    const subject = await repository.findOwnedSubject(Number(subjectId), userId, connection);
    if (!subject) {
      throw ApiError.notFound(
        'The selected subject could not be found on your account.',
        ERROR_CODES.SUBJECT_NOT_FOUND
      );
    }

    const isArchived = String(subject.status || '').toLowerCase() === 'archived';
    const keepingSameArchived =
      allowArchivedIfSameAs !== null && Number(allowArchivedIfSameAs) === Number(subject.id);

    if (isArchived && !keepingSameArchived) {
      throw ApiError.conflict(
        `Cannot schedule an examination under archived subject "${subject.name}". Restore the subject first or select an active subject.`,
        ERROR_CODES.SUBJECT_CONFLICT,
        { subject_id: 'Cannot assign an examination to an archived subject.' }
      );
    }

    return subject;
  }

  return {
    repository,

    /**
     * GET /api/v1/exams
     * Paginated, filtered, and sorted examination listing with consistent past/upcoming
     * countdown derivation and overview counts.
     */
    async listExams(userId, filters = {}) {
      const now = getNow();
      const page = Number(filters.page ?? 1);
      const limit = Number(filters.limit ?? 50);

      const [{ rows, total }, summary] = await Promise.all([
        repository.findAllForUser(userId, { ...filters, now }),
        repository.findOverviewCounts(userId, now),
      ]);

      const totalPages = Math.max(1, Math.ceil(total / limit));

      return {
        exams: rows.map((row) => formatExam(row, now)),
        summary,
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
     * GET /api/v1/exams/:id
     */
    async getExamById(userId, examId) {
      const now = getNow();
      const row = await repository.findByIdForUser(Number(examId), userId);
      if (!row) {
        throw ApiError.notFound(
          'The requested examination could not be found on your account.',
          ERROR_CODES.EXAM_NOT_FOUND
        );
      }
      return formatExam(row, now);
    },

    /**
     * POST /api/v1/exams
     * Atomically validates owned active subject, checks duplicate `(subject, title, date)`,
     * and persists the examination record.
     */
    async createExam(userId, payload) {
      const now = getNow();
      return transactionRunner(async (connection) => {
        await validateSubjectOwnership(userId, payload.subject_id, {}, connection);

        const calendarDate = toUtcCalendarDate(payload.starts_at);
        const duplicate = await repository.findDuplicateExam(
          userId,
          {
            subjectId: payload.subject_id,
            title: payload.title,
            calendarDate,
          },
          connection
        );
        if (duplicate) {
          throw ApiError.conflict(
            `An examination titled "${duplicate.title}" is already scheduled on ${calendarDate} for this subject.`,
            ERROR_CODES.DUPLICATE_EXAM,
            { title: `Duplicate examination on ${calendarDate} for this subject.` }
          );
        }

        const created = await repository.createForUser(userId, payload, connection);
        return formatExam(created, now);
      });
    },

    /**
     * PATCH /api/v1/exams/:id
     * Supports partial updates with subject ownership check and duplicate prevention.
     */
    async updateExam(userId, examId, updates) {
      const now = getNow();
      const numericId = Number(examId);

      return transactionRunner(async (connection) => {
        const existing = await repository.findByIdForUser(numericId, userId, connection);
        if (!existing) {
          throw ApiError.notFound(
            'The requested examination could not be found on your account.',
            ERROR_CODES.EXAM_NOT_FOUND
          );
        }

        if (updates.subject_id !== undefined) {
          await validateSubjectOwnership(
            userId,
            updates.subject_id,
            { allowArchivedIfSameAs: existing.subject_id },
            connection
          );
        }

        const mergedSubjectId =
          updates.subject_id !== undefined ? updates.subject_id : existing.subject_id;
        const mergedTitle = updates.title !== undefined ? updates.title : existing.title;
        const mergedStartsAt =
          updates.starts_at !== undefined ? updates.starts_at : existing.starts_at;
        const calendarDate = toUtcCalendarDate(mergedStartsAt);

        const duplicate = await repository.findDuplicateExam(
          userId,
          {
            subjectId: mergedSubjectId,
            title: mergedTitle,
            calendarDate,
            excludeId: numericId,
          },
          connection
        );
        if (duplicate) {
          throw ApiError.conflict(
            `An examination titled "${duplicate.title}" is already scheduled on ${calendarDate} for this subject.`,
            ERROR_CODES.DUPLICATE_EXAM,
            { title: `Duplicate examination on ${calendarDate} for this subject.` }
          );
        }

        const updated = await repository.updateForUser(numericId, userId, updates, connection);
        return formatExam(updated, now);
      });
    },

    /**
     * DELETE /api/v1/exams/:id
     */
    async deleteExam(userId, examId) {
      const numericId = Number(examId);

      await transactionRunner(async (connection) => {
        const deleted = await repository.deleteForUser(numericId, userId, connection);
        if (!deleted) {
          throw ApiError.notFound(
            'The requested examination could not be found on your account.',
            ERROR_CODES.EXAM_NOT_FOUND
          );
        }
      });
    },
  };
}

export const examService = createExamService();

export default examService;
