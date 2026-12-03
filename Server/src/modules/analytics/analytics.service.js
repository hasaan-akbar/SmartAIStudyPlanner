import { ApiError } from '../../utils/ApiError.js';
import { isValidIanaTimezone, parseUtcDate } from '../../utils/dateUtils.js';
import { analyticsRepository } from './analytics.repository.js';

export const MIN_COMPLETED_SESSIONS_FOR_TRENDS = 2;

const RANGE_PRESET_DAYS = Object.freeze({
  '7d': 7,
  '30d': 30,
  sem: 90,
});

const MS_PER_DAY = 24 * 60 * 60 * 1000;

function round1(value) {
  return Math.round((Number(value) || 0) * 10) / 10;
}

/**
 * Authoritative actual study minutes for a single completed session.
 * Derived strictly from persisted duration/timestamps; never fabricates numbers.
 */
export function resolveAuthoritativeActualMinutes(session) {
  if (!session || session.status !== 'completed') return 0;

  const explicitActual = Number(session.actual_minutes);
  if (Number.isFinite(explicitActual) && explicitActual > 0) {
    return Math.round(explicitActual);
  }

  const accumulatedSeconds = Number(session.accumulated_seconds);
  if (Number.isFinite(accumulatedSeconds) && accumulatedSeconds > 0) {
    return Math.max(1, Math.round(accumulatedSeconds / 60));
  }

  const actualStart = parseUtcDate(session.actual_started_at);
  const actualEnd = parseUtcDate(session.actual_ended_at);
  if (actualStart && actualEnd && actualEnd.getTime() > actualStart.getTime()) {
    return Math.max(1, Math.round((actualEnd.getTime() - actualStart.getTime()) / 60_000));
  }

  const start = parseUtcDate(session.starts_at);
  const end = parseUtcDate(session.ends_at);
  if (start && end && end.getTime() > start.getTime()) {
    return Math.max(1, Math.round((end.getTime() - start.getTime()) / 60_000));
  }

  return 0;
}

/**
 * Authoritative planned minutes for a session from planned_minutes or recorded start/end timestamps.
 */
export function resolveAuthoritativePlannedMinutes(session) {
  if (!session) return 0;
  const planned = Number(session.planned_minutes);
  if (Number.isFinite(planned) && planned > 0) {
    return Math.round(planned);
  }
  const start = parseUtcDate(session.starts_at);
  const end = parseUtcDate(session.ends_at);
  if (start && end && end.getTime() > start.getTime()) {
    return Math.max(1, Math.round((end.getTime() - start.getTime()) / 60_000));
  }
  return 0;
}

function formatShortDate(date, timeZone) {
  return new Intl.DateTimeFormat('en-US', {
    timeZone,
    month: 'short',
    day: 'numeric',
  }).format(date);
}

function formatYear(date, timeZone) {
  return new Intl.DateTimeFormat('en-US', {
    timeZone,
    year: 'numeric',
  }).format(date);
}

function resolveLocalHour(dateValue, timeZone) {
  const dt = parseUtcDate(dateValue);
  if (!dt) return null;
  const formatted = new Intl.DateTimeFormat('en-US', {
    timeZone,
    hour: '2-digit',
    hourCycle: 'h23',
  }).format(dt);
  const hour = Number.parseInt(formatted, 10);
  return Number.isFinite(hour) ? hour % 24 : null;
}

function resolveRangeWindow({ range = '30d', from = null, to = null, now = new Date(), timeZone = 'UTC' }) {
  const safeRange = RANGE_PRESET_DAYS[range] ? range : from && to ? 'custom' : '30d';

  let fromDate;
  let toDate;

  if (from && to) {
    fromDate = parseUtcDate(from);
    toDate = parseUtcDate(to);
  } else {
    const presetDays = RANGE_PRESET_DAYS[safeRange] || 30;
    toDate = new Date(
      Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate(), 23, 59, 59, 999)
    );
    fromDate = new Date(
      Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate(), 0, 0, 0, 0) -
        (presetDays - 1) * MS_PER_DAY
    );
  }

  const days = Math.max(1, Math.round((toDate.getTime() - fromDate.getTime()) / MS_PER_DAY));
  const label = `${formatShortDate(fromDate, timeZone)} – ${formatShortDate(toDate, timeZone)}, ${formatYear(toDate, timeZone)}`;

  return {
    rangeKey: safeRange,
    fromDate,
    toDate,
    days,
    label,
  };
}

/**
 * Builds chronological 7-day trend buckets strictly from recorded sessions and completed tasks.
 */
function buildWeeklyTrend({ sessions, completedTaskRows, fromDate, toDate, days, timeZone }) {
  const numBuckets = Math.max(1, Math.ceil(days / 7));
  const fromMs = fromDate.getTime();
  const toMs = toDate.getTime();

  const buckets = Array.from({ length: numBuckets }, (_, index) => {
    const bStartMs = fromMs + index * 7 * MS_PER_DAY;
    const rawEndMs = bStartMs + 7 * MS_PER_DAY - 1;
    const bEndMs = Math.min(rawEndMs, toMs);
    const bStart = new Date(bStartMs);
    const bEnd = new Date(bEndMs);

    return {
      key: `wk-${index}`,
      label: `${formatShortDate(bStart, timeZone)}–${formatShortDate(bEnd, timeZone)}`,
      startDate: bStart.toISOString(),
      endDate: bEnd.toISOString(),
      startMs: bStartMs,
      endMs: bEndMs,
      plannedMinutes: 0,
      actualMinutes: 0,
      completedSessions: 0,
      totalSessions: 0,
      completedTasks: 0,
    };
  });

  for (const session of sessions) {
    const startDate = parseUtcDate(session.starts_at);
    if (!startDate) continue;
    const ms = startDate.getTime();
    if (ms < fromMs || ms > toMs) continue;

    const bucketIndex = Math.min(
      buckets.length - 1,
      Math.max(0, Math.floor((ms - fromMs) / (7 * MS_PER_DAY)))
    );
    const bucket = buckets[bucketIndex];
    bucket.totalSessions += 1;
    bucket.plannedMinutes += resolveAuthoritativePlannedMinutes(session);
    if (session.status === 'completed') {
      bucket.completedSessions += 1;
      bucket.actualMinutes += resolveAuthoritativeActualMinutes(session);
    }
  }

  for (const row of completedTaskRows) {
    const refDate = parseUtcDate(row.completed_ref_at);
    if (!refDate) continue;
    const ms = refDate.getTime();
    if (ms < fromMs || ms > toMs) continue;

    const bucketIndex = Math.min(
      buckets.length - 1,
      Math.max(0, Math.floor((ms - fromMs) / (7 * MS_PER_DAY)))
    );
    buckets[bucketIndex].completedTasks += 1;
  }

  return buckets.map((b) => ({
    key: b.key,
    label: b.label,
    start_date: b.startDate,
    end_date: b.endDate,
    planned_minutes: b.plannedMinutes,
    actual_minutes: b.actualMinutes,
    planned_hours: round1(b.plannedMinutes / 60),
    actual_hours: round1(b.actualMinutes / 60),
    completed_sessions: b.completedSessions,
    total_sessions: b.totalSessions,
    completed_tasks: b.completedTasks,
  }));
}

/**
 * Derives strictly factual productivity insights grounded only in recorded sessions.
 * Returns [] when no patterns meet factual thresholds (never invents advice or numbers).
 */
function deriveGroundedInsights(sessions, rangeLabel, timeZone) {
  const insights = [];
  if (!Array.isArray(sessions) || sessions.length === 0) {
    return insights;
  }

  const morning = [];
  const evening = [];
  const skipped = [];
  const completed = [];

  for (const session of sessions) {
    const hour = resolveLocalHour(session.starts_at, timeZone);
    if (hour !== null && hour < 12) morning.push(session);
    if (hour !== null && hour >= 18) evening.push(session);
    if (session.status === 'skipped') skipped.push(session);
    if (session.status === 'completed') completed.push(session);
  }

  if (morning.length >= 2) {
    const morningDone = morning.filter((s) => s.status === 'completed').length;
    const rate = Math.round((morningDone / morning.length) * 100);
    const eveDone = evening.filter((s) => s.status === 'completed').length;
    const comparePart =
      evening.length > 0
        ? `, compared to ${eveDone} of ${evening.length} sessions started after 18:00.`
        : '.';
    insights.push({
      id: 'morning-completion',
      title: `Morning completion rate: ${rate}%`,
      detail: `${morningDone} of ${morning.length} sessions started before 12:00 were completed${comparePart}`,
    });
  }

  if (skipped.length > 0) {
    insights.push({
      id: 'skipped-summary',
      title: `${skipped.length} skipped ${skipped.length === 1 ? 'session' : 'sessions'} recorded`,
      detail: `Review your recurring availability windows${
        rangeLabel ? ` for ${rangeLabel}` : ''
      } if these blocks consistently conflict with other commitments.`,
    });
  }

  if (completed.length >= 2) {
    const totalActual = completed.reduce(
      (sum, s) => sum + resolveAuthoritativeActualMinutes(s),
      0
    );
    const totalPlanned = completed.reduce(
      (sum, s) => sum + resolveAuthoritativePlannedMinutes(s),
      0
    );
    const avgActual = Math.round(totalActual / completed.length);
    const avgPlanned = Math.round(totalPlanned / completed.length);
    const ratio = totalPlanned > 0 ? Math.round((totalActual / totalPlanned) * 100) : 0;

    insights.push({
      id: 'avg-session-length',
      title: `Average session length: ${avgActual} min`,
      detail:
        totalPlanned > 0
          ? `Actual elapsed duration averaged ${ratio}% of your ${avgPlanned} min planned blocks across ${completed.length} completed sessions.`
          : `Average recorded duration across ${completed.length} completed sessions.`,
    });
  }

  return insights;
}

/**
 * Combines grouped subject, session, and task aggregates into subject-wise progress rows.
 */
function buildSubjectDistribution({ subjects, sessionGroups, taskGroups, totalActualMinutes }) {
  const subjectById = new Map(subjects.map((s) => [Number(s.id), s]));
  const sessionBySubjectId = new Map(
    sessionGroups.map((row) => [row.subject_id === null ? 'general' : Number(row.subject_id), row])
  );
  const taskBySubjectId = new Map(
    taskGroups.map((row) => [row.subject_id === null ? 'general' : Number(row.subject_id), row])
  );

  const keys = new Set([...sessionBySubjectId.keys(), ...taskBySubjectId.keys()]);
  const rows = [];

  for (const key of keys) {
    const sess = sessionBySubjectId.get(key) || {
      total_sessions: 0,
      completed_sessions: 0,
      planned_minutes: 0,
      actual_minutes: 0,
    };
    const task = taskBySubjectId.get(key) || {
      total_tasks: 0,
      completed_tasks: 0,
      pending_tasks: 0,
      in_progress_tasks: 0,
    };

    if (sess.total_sessions === 0 && task.total_tasks === 0) {
      continue;
    }

    const isGeneral = key === 'general';
    const meta = isGeneral ? null : subjectById.get(Number(key)) || null;
    if (!isGeneral && !meta) {
      // Defensive guard: skip orphaned keys not owned by the authenticated user.
      continue;
    }

    const code = meta?.code ? String(meta.code).trim() : null;
    const name = meta ? String(meta.name).trim() : 'General Study';
    const label = code ? `${code} · ${name}` : name;
    const shortLabel = code || name;
    const actualMinutes = Number(sess.actual_minutes || 0);
    const plannedMinutes = Number(sess.planned_minutes || 0);
    const sharePercent =
      totalActualMinutes > 0 ? Math.round((actualMinutes / totalActualMinutes) * 100) : 0;
    const taskCompletionRate =
      task.total_tasks > 0 ? Math.round((task.completed_tasks / task.total_tasks) * 100) : 0;

    rows.push({
      subject_id: isGeneral ? null : Number(meta.id),
      code,
      name,
      label,
      short_label: shortLabel,
      color: meta?.color || 'teal',
      target_minutes: meta ? Number(meta.target_minutes || 0) : 0,
      planned_minutes: plannedMinutes,
      planned_hours: round1(plannedMinutes / 60),
      actual_minutes: actualMinutes,
      actual_hours: round1(actualMinutes / 60),
      completed_sessions: Number(sess.completed_sessions || 0),
      total_sessions: Number(sess.total_sessions || 0),
      completed_tasks: Number(task.completed_tasks || 0),
      pending_tasks: Number(task.pending_tasks || 0),
      in_progress_tasks: Number(task.in_progress_tasks || 0),
      total_tasks: Number(task.total_tasks || 0),
      task_completion_rate: taskCompletionRate,
      share_percent: sharePercent,
    });
  }

  return rows.sort(
    (a, b) =>
      b.actual_minutes - a.actual_minutes ||
      b.planned_minutes - a.planned_minutes ||
      b.total_tasks - a.total_tasks ||
      a.name.localeCompare(b.name)
  );
}

/**
 * Factory for the Progress Analytics service (injectable repository & clock for isolated tests).
 */
export function createAnalyticsService({
  repository = analyticsRepository,
  nowProvider = () => new Date(),
} = {}) {
  return {
    repository,

    async getDashboardSummary(_userId) {
      throw ApiError.notImplemented(
        'Dashboard summary (GET /api/v1/dashboard/summary) is awaiting implementation.'
      );
    },

    async getProgressAnalytics(userId, query = {}) {
      const now = nowProvider();

      if (query.subjectId !== null && query.subjectId !== undefined) {
        const ownedSubject = await repository.findOwnedSubjectById(userId, query.subjectId);
        if (!ownedSubject) {
          throw ApiError.notFound('Requested subject was not found.');
        }
      }

      const rawUserTimezone = query.timezone || (await repository.findUserTimezone(userId));
      const timeZone = isValidIanaTimezone(rawUserTimezone) ? rawUserTimezone : 'UTC';

      const window = resolveRangeWindow({
        range: query.range,
        from: query.from,
        to: query.to,
        now,
        timeZone,
      });

      const filterArgs = {
        fromUtc: window.fromDate,
        toUtc: window.toDate,
        subjectId: query.subjectId ?? null,
        nowUtc: now,
      };

      const [
        sessionSummary,
        taskSummary,
        subjectAggregates,
        sessionsForTrends,
        completedTaskRows,
        examAndPlanSummary,
      ] = await Promise.all([
        repository.getSessionSummaryInRange(userId, filterArgs),
        repository.getTaskSummaryInRange(userId, filterArgs),
        repository.getSubjectAggregatesInRange(userId, filterArgs),
        repository.getSessionsForTrendAndInsights(userId, filterArgs),
        repository.getCompletedTaskTimestampsInRange(userId, filterArgs),
        repository.getExamAndPlanSummary(userId, filterArgs),
      ]);

      const totalMinutes = Number(sessionSummary.actual_minutes || 0);
      const totalHours = round1(totalMinutes / 60);
      const plannedMinutes = Number(sessionSummary.planned_minutes || 0);
      const plannedHours = round1(plannedMinutes / 60);
      const weeksCount = Math.max(1, window.days / 7);
      const avgWeeklyHours = totalMinutes > 0 ? round1(totalHours / weeksCount) : 0;

      const completedSessions = Number(sessionSummary.completed_sessions || 0);
      const skippedSessions = Number(sessionSummary.skipped_sessions || 0);
      const sessionOutcomeDenominator = completedSessions + skippedSessions;
      const sessionCompletionRate =
        sessionOutcomeDenominator > 0
          ? Math.round((completedSessions / sessionOutcomeDenominator) * 100)
          : 0;

      const totalTasks = Number(taskSummary.total_tasks || 0);
      const completedTasks = Number(taskSummary.completed_tasks || 0);
      const taskCompletionRate =
        totalTasks > 0 ? Math.round((completedTasks / totalTasks) * 100) : 0;

      const allOwnedSubjects = Array.isArray(subjectAggregates.subjects)
        ? subjectAggregates.subjects
        : [];
      const activeSubjects = allOwnedSubjects.filter((s) => s.status === 'active').length;

      const subjectDistribution = buildSubjectDistribution({
        subjects: allOwnedSubjects,
        sessionGroups: subjectAggregates.sessionGroups || [],
        taskGroups: subjectAggregates.taskGroups || [],
        totalActualMinutes: totalMinutes,
      });

      const hasSufficientHistory = completedSessions >= MIN_COMPLETED_SESSIONS_FOR_TRENDS;

      const weeklyTrend = hasSufficientHistory
        ? buildWeeklyTrend({
            sessions: sessionsForTrends,
            completedTaskRows,
            fromDate: window.fromDate,
            toDate: window.toDate,
            days: window.days,
            timeZone,
          })
        : [];

      const weeklyHistory = [...weeklyTrend].reverse();
      const insights = deriveGroundedInsights(sessionsForTrends, window.label, timeZone);

      return {
        range_key: window.rangeKey,
        range_label: window.label,
        from: window.fromDate.toISOString(),
        to: window.toDate.toISOString(),
        days: window.days,
        timezone: timeZone,
        subject_id: query.subjectId ?? null,
        has_sufficient_history: hasSufficientHistory,
        trend_meta: hasSufficientHistory
          ? {
              available: true,
              min_completed_sessions: MIN_COMPLETED_SESSIONS_FOR_TRENDS,
              completed_sessions: completedSessions,
              bucket_count: weeklyTrend.length,
            }
          : {
              available: false,
              min_completed_sessions: MIN_COMPLETED_SESSIONS_FOR_TRENDS,
              completed_sessions: completedSessions,
              reason: `At least ${MIN_COMPLETED_SESSIONS_FOR_TRENDS} completed study sessions are required to display historical trends.`,
            },
        summary: {
          total_minutes: totalMinutes,
          total_hours: totalHours,
          planned_minutes: plannedMinutes,
          planned_hours: plannedHours,
          avg_weekly_hours: avgWeeklyHours,
          total_sessions: Number(sessionSummary.total_sessions || 0),
          completed_sessions: completedSessions,
          skipped_sessions: skippedSessions,
          in_progress_sessions: Number(sessionSummary.in_progress_sessions || 0),
          scheduled_sessions: Number(sessionSummary.scheduled_sessions || 0),
          session_completion_rate: sessionCompletionRate,
          total_tasks: totalTasks,
          completed_tasks: completedTasks,
          pending_tasks: Number(taskSummary.pending_tasks || 0),
          in_progress_tasks: Number(taskSummary.in_progress_tasks || 0),
          overdue_tasks: Number(taskSummary.overdue_tasks || 0),
          task_completion_rate: taskCompletionRate,
          total_subjects: allOwnedSubjects.length,
          active_subjects: activeSubjects,
          total_exams: Number(examAndPlanSummary.total_exams || 0),
          upcoming_exams: Number(examAndPlanSummary.upcoming_exams || 0),
          completed_exams: Number(examAndPlanSummary.completed_exams || 0),
          total_plans: Number(examAndPlanSummary.total_plans || 0),
          active_plans: Number(examAndPlanSummary.active_plans || 0),
        },
        subject_distribution: subjectDistribution,
        weekly_trend: weeklyTrend,
        weekly_history: weeklyHistory,
        insights,
      };
    },
  };
}

export const analyticsService = createAnalyticsService();

export default analyticsService;
