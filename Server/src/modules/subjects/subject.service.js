import { ERROR_CODES } from '../../constants/errorCodes.js';
import { withTransaction } from '../../database/connection.js';
import { ApiError } from '../../utils/ApiError.js';
import { SUBJECT_COLOR_HEX_MAP } from '../onboarding/onboarding.validation.js';
import { subjectRepository as defaultSubjectRepository } from './subject.repository.js';
import { createTopicService, topicService as defaultTopicService } from './topic.service.js';

function toIsoTimestamp(value) {
  if (!value) return null;
  if (value instanceof Date) return value.toISOString();
  const parsed = new Date(value);
  return Number.isNaN(parsed.getTime()) ? String(value) : parsed.toISOString();
}

function formatSubject(row) {
  if (!row) return null;
  const targetMinutes = Number(row.target_minutes ?? 300);
  const targetHours = Number((targetMinutes / 60).toFixed(1));
  const color = row.color || 'teal';
  const topicsTotal = Number(row.topics_total ?? 0);
  const topicsDone = Number(row.topics_done ?? 0);
  const progressPercent =
    topicsTotal > 0 ? Math.min(100, Math.max(0, Math.round((topicsDone / topicsTotal) * 100))) : 0;
  const isArchived = String(row.status || 'active').toLowerCase() === 'archived';

  return {
    id: row.id,
    name: row.name,
    code: row.code ?? null,
    difficulty: row.difficulty || 'standard',
    target_minutes: targetMinutes,
    targetHours,
    color,
    color_hex: SUBJECT_COLOR_HEX_MAP[color] || SUBJECT_COLOR_HEX_MAP.teal,
    description: row.description ?? '',
    status: isArchived ? 'archived' : 'active',
    archived: isArchived,
    archived_at: toIsoTimestamp(row.archived_at),
    topics_total: topicsTotal,
    topics_done: topicsDone,
    progress_percent: progressPercent,
    tasks_count: Number(row.tasks_count ?? 0),
    exams_count: Number(row.exams_count ?? 0),
    sessions_count: Number(row.sessions_count ?? 0),
    created_at: toIsoTimestamp(row.created_at),
    updated_at: toIsoTimestamp(row.updated_at),
  };
}

function formatTopic(row) {
  return {
    id: row.id,
    subject_id: row.subject_id,
    title: row.title,
    description: row.description ?? null,
    mastery_level: Number(row.mastery_level ?? 0),
    status: row.status || 'not_started',
    created_at: toIsoTimestamp(row.created_at),
    updated_at: toIsoTimestamp(row.updated_at),
  };
}

function buildWeeklyStudyHistory(sessions, targetHours, now) {
  const MS_PER_DAY = 24 * 60 * 60 * 1000;
  const currentUtc = new Date(
    Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate(), 0, 0, 0, 0)
  );
  // Start of current week (Monday 00:00 UTC)
  const dayOffset = (currentUtc.getUTCDay() + 6) % 7;
  const currentWeekStartMs = currentUtc.getTime() - dayOffset * MS_PER_DAY;
  const weekBuckets = [];

  for (let w = 3; w >= 0; w -= 1) {
    const startMs = currentWeekStartMs - w * 7 * MS_PER_DAY;
    const endMs = startMs + 7 * MS_PER_DAY;
    weekBuckets.push({
      key: `wk-${4 - w}`,
      label: w === 0 ? 'This Wk' : `Wk -${w}`,
      startMs,
      endMs,
      minutes: 0,
      isCurrent: w === 0,
    });
  }

  for (const sess of sessions) {
    if (String(sess.status || '').toLowerCase() !== 'completed') continue;
    const startsAtMs = new Date(sess.starts_at).getTime();
    if (Number.isNaN(startsAtMs)) continue;
    const durationMins = Number(sess.actual_minutes ?? sess.planned_minutes ?? 0);
    if (!Number.isFinite(durationMins) || durationMins <= 0) continue;

    for (const bucket of weekBuckets) {
      if (startsAtMs >= bucket.startMs && startsAtMs < bucket.endMs) {
        bucket.minutes += durationMins;
        break;
      }
    }
  }

  const weeks = weekBuckets.map((b) => ({
    key: b.key,
    label: b.label,
    hours: Number((b.minutes / 60).toFixed(1)),
    isCurrent: b.isCurrent,
  }));

  const totalHours = Number(
    weeks.reduce((sum, item) => sum + item.hours, 0).toFixed(1)
  );
  const loggedWeeklyHours = weeks.find((w) => w.isCurrent)?.hours ?? 0;

  return {
    loggedWeeklyHours,
    studyHistory: {
      rangeLabel: 'Last 4 weeks',
      totalHours,
      targetHours,
      weeks,
    },
  };
}

function buildDuplicateSubjectError(duplicate, incoming) {
  const sameName =
    incoming.name &&
    duplicate.name &&
    String(duplicate.name).trim().toLowerCase() === String(incoming.name).trim().toLowerCase();

  if (sameName) {
    return ApiError.conflict(
      `You already have a subject named "${duplicate.name}". Choose a distinct name or edit the existing subject.`,
      ERROR_CODES.DUPLICATE_SUBJECT,
      { name: `A subject named "${duplicate.name}" already exists.` }
    );
  }

  return ApiError.conflict(
    `Course code "${duplicate.code}" is already assigned to "${duplicate.name}".`,
    ERROR_CODES.DUPLICATE_SUBJECT,
    { code: `Course code "${duplicate.code}" is already in use.` }
  );
}

/**
 * Factory creating the Subjects domain service with injectable dependencies
 * for isolated automated testing while defaulting to live MySQL adapters.
 */
export function createSubjectService({
  repository = defaultSubjectRepository,
  topics = null,
  transactionRunner = withTransaction,
  getNow = () => new Date(),
} = {}) {
  const resolvedTopicService = topics || createTopicService({ repository, transactionRunner });

  async function enforceActiveSubjectQuota(userId, connection) {
    const [activeCount, quotaInfo] = await Promise.all([
      repository.countActiveByUser(userId, connection),
      repository.findSubjectQuotaForUser(userId, connection),
    ]);

    if (quotaInfo.limit !== null && activeCount >= quotaInfo.limit) {
      throw ApiError.forbidden(
        `You have reached the maximum of ${quotaInfo.limit} active subjects on your current plan. Archive an existing subject or upgrade to Premium.`,
        ERROR_CODES.QUOTA_EXCEEDED
      );
    }
  }

  return {
    repository,
    topics: resolvedTopicService,

    /**
     * GET /api/v1/subjects
     * Lists authenticated user's subjects with search, status/difficulty filters,
     * allowlisted sorting, pagination, linked counts, and authoritative quota metadata.
     */
    async listSubjects(userId, query = {}) {
      const page = Number(query.page ?? 1);
      const limit = Number(query.limit ?? 50);

      const [{ rows, total }, activeCount, quotaInfo] = await Promise.all([
        repository.findAllByUser(userId, query),
        repository.countActiveByUser(userId),
        repository.findSubjectQuotaForUser(userId),
      ]);

      const totalPages = Math.max(1, Math.ceil(total / limit));

      return {
        subjects: rows.map(formatSubject),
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
     * GET /api/v1/subjects/:id
     * Returns subject details plus linked topics, tasks, exams, sessions, and 4-week study history.
     * Shapes payload to satisfy both `subjectsService.getSubject()` and `subjectsService.getSubjectOverview()`.
     */
    async getSubjectOverview(userId, subjectId) {
      const numericId = Number(subjectId);
      const row = await repository.findByIdForUser(numericId, userId);
      if (!row) {
        throw ApiError.notFound(
          'The requested subject could not be found on your account.',
          ERROR_CODES.SUBJECT_NOT_FOUND
        );
      }

      const [topicsList, tasksList, examsList, sessionsList] = await Promise.all([
        repository.findTopicsBySubject(numericId, userId),
        repository.findTasksBySubject(numericId, userId),
        repository.findExamsBySubject(numericId, userId),
        repository.findStudySessionsBySubject(numericId, userId),
      ]);

      const formattedSubject = formatSubject(row);
      const { loggedWeeklyHours, studyHistory } = buildWeeklyStudyHistory(
        sessionsList,
        formattedSubject.targetHours,
        getNow()
      );

      return {
        ...formattedSubject,
        subject: formattedSubject,
        topics: topicsList.map(formatTopic),
        tasks: tasksList,
        exams: examsList,
        sessions: sessionsList,
        totalSessionsCount: formattedSubject.sessions_count || sessionsList.length,
        loggedWeeklyHours,
        studyHistory,
      };
    },

    /**
     * POST /api/v1/subjects
     * Atomically checks Free/Premium active-subject quota, prevents duplicate name/code
     * collisions for the user, and persists the new subject.
     */
    async createSubject(userId, payload) {
      const now = getNow();
      return transactionRunner(async (connection) => {
        if (payload.status === 'active') {
          await enforceActiveSubjectQuota(userId, connection);
        }

        const duplicate = await repository.findDuplicateByNameOrCode(
          userId,
          { name: payload.name, code: payload.code },
          connection
        );
        if (duplicate) {
          throw buildDuplicateSubjectError(duplicate, payload);
        }

        try {
          const created = await repository.createForUser(
            userId,
            {
              ...payload,
              archivedAt: payload.status === 'archived' ? now : null,
            },
            connection
          );
          return formatSubject(created);
        } catch (err) {
          if (err?.code === 'ER_DUP_ENTRY') {
            throw ApiError.conflict(
              'A subject with this name or course code already exists on your account.',
              ERROR_CODES.DUPLICATE_SUBJECT
            );
          }
          throw err;
        }
      });
    },

    /**
     * PATCH /api/v1/subjects/:id
     * Supports partial updates, archive/restore transitions (checking quota on restore),
     * and duplicate name/code protection inside a transaction.
     */
    async updateSubject(userId, subjectId, updates) {
      const numericId = Number(subjectId);
      const now = getNow();

      return transactionRunner(async (connection) => {
        const existing = await repository.findByIdForUser(numericId, userId, connection);
        if (!existing) {
          throw ApiError.notFound(
            'The requested subject could not be found on your account.',
            ERROR_CODES.SUBJECT_NOT_FOUND
          );
        }

        const isRestoring =
          String(existing.status).toLowerCase() === 'archived' && updates.status === 'active';
        if (isRestoring) {
          await enforceActiveSubjectQuota(userId, connection);
        }

        const checkName = updates.name !== undefined ? updates.name : null;
        const checkCode = updates.code !== undefined ? updates.code : null;
        if (checkName || checkCode) {
          const duplicate = await repository.findDuplicateByNameOrCode(
            userId,
            { name: checkName, code: checkCode, excludeId: numericId },
            connection
          );
          if (duplicate) {
            throw buildDuplicateSubjectError(duplicate, {
              name: checkName,
              code: checkCode,
            });
          }
        }

        const dbUpdates = { ...updates };
        if (updates.status === 'archived' && existing.status !== 'archived') {
          dbUpdates.archived_at = now;
        } else if (updates.status === 'active' && existing.status !== 'active') {
          dbUpdates.archived_at = null;
        }

        try {
          const updated = await repository.updateForUser(numericId, userId, dbUpdates, connection);
          return formatSubject(updated);
        } catch (err) {
          if (err?.code === 'ER_DUP_ENTRY') {
            throw ApiError.conflict(
              'A subject with this name or course code already exists on your account.',
              ERROR_CODES.DUPLICATE_SUBJECT
            );
          }
          throw err;
        }
      });
    },

    /**
     * DELETE /api/v1/subjects/:id
     * Enforces BR-07 safe linked-record deletion inside a transaction:
     * - Blocks permanent deletion with 409 SUBJECT_CONFLICT if exams are linked (ON DELETE RESTRICT),
     *   directing the student to archive the subject instead or remove linked exams first.
     * - Safely unlinks linked tasks and study sessions (`subject_id = NULL`) so student history
     *   is preserved before deleting the subject record.
     */
    async deleteSubject(userId, subjectId) {
      const numericId = Number(subjectId);

      await transactionRunner(async (connection) => {
        const existing = await repository.findByIdForUser(numericId, userId, connection);
        if (!existing) {
          throw ApiError.notFound(
            'The requested subject could not be found on your account.',
            ERROR_CODES.SUBJECT_NOT_FOUND
          );
        }

        const linked = await repository.countLinkedRecords(numericId, userId, connection);
        if (linked.examsCount > 0) {
          throw ApiError.conflict(
            `Cannot permanently delete "${existing.name}" because ${linked.examsCount} ${
              linked.examsCount === 1 ? 'exam is' : 'exams are'
            } linked to it. Archive this subject instead or delete the linked exams first.`,
            ERROR_CODES.SUBJECT_CONFLICT,
            {
              linkedExamsCount: linked.examsCount,
              linkedTasksCount: linked.tasksCount,
              linkedSessionsCount: linked.sessionsCount,
            }
          );
        }

        if (linked.tasksCount > 0 || linked.sessionsCount > 0) {
          await repository.unlinkTasksAndSessions(numericId, userId, connection);
        }

        const deleted = await repository.deleteForUser(numericId, userId, connection);
        if (!deleted) {
          throw ApiError.notFound(
            'The requested subject could not be found on your account.',
            ERROR_CODES.SUBJECT_NOT_FOUND
          );
        }
      });
    },
  };
}

export const subjectService = createSubjectService({
  repository: defaultSubjectRepository,
  topics: defaultTopicService,
});

export default subjectService;
