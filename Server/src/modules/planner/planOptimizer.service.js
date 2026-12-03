import { ERROR_CODES } from '../../constants/errorCodes.js';
import { HTTP_STATUS } from '../../constants/httpStatus.js';
import { ApiError } from '../../utils/ApiError.js';
import { hasTimeOverlap, isPastDate, parseUtcDate } from '../../utils/dateUtils.js';

const PRIORITY_WEIGHTS = Object.freeze({
  high: 3,
  medium: 2,
  low: 1,
});

const DIFFICULTY_WEIGHTS = Object.freeze({
  hard: 3,
  medium: 2,
  easy: 1,
});

const IMPORTANCE_WEIGHTS = Object.freeze({
  critical: 4,
  high: 3,
  medium: 2,
  low: 1,
});

const DANGEROUS_CONTENT_PATTERNS = Object.freeze([
  /<\s*script\b/i,
  /javascript\s*:/i,
  /\b(DROP\s+TABLE|DELETE\s+FROM|TRUNCATE\s+TABLE|ALTER\s+TABLE|UNION\s+SELECT)\b/i,
  /\b(eval\s*\(|Function\s*\(|require\s*\(|process\.exit|child_process)\b/i,
]);

const DEFAULT_BREAK_MINUTES = 15;
const MIN_SESSION_MINUTES = 15;
const MAX_SESSION_MINUTES = 240;

function parseTimeToMinutes(timeStr) {
  if (typeof timeStr !== 'string') return Number.NaN;
  const match = /^([01]\d|2[0-3]):([0-5]\d)(?::([0-5]\d))?$/.exec(timeStr.trim());
  if (!match) return Number.NaN;
  return Number(match[1]) * 60 + Number(match[2]);
}

function toUtcDateKey(date) {
  const d = parseUtcDate(date);
  if (!d) return '';
  const pad = (n) => String(n).padStart(2, '0');
  return `${d.getUTCFullYear()}-${pad(d.getUTCMonth() + 1)}-${pad(d.getUTCDate())}`;
}

function parseDateOnlyUtc(dateStr) {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(dateStr || '').trim());
  if (!match) return null;
  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  const dt = new Date(Date.UTC(year, month - 1, day, 0, 0, 0, 0));
  if (
    dt.getUTCFullYear() !== year ||
    dt.getUTCMonth() !== month - 1 ||
    dt.getUTCDate() !== day
  ) {
    return null;
  }
  return dt;
}

function formatDateOnlyUtc(date) {
  return toUtcDateKey(date);
}

function hasDangerousText(value) {
  if (typeof value !== 'string') return false;
  return DANGEROUS_CONTENT_PATTERNS.some((pattern) => pattern.test(value));
}

function sanitizePlainString(value, maxLen = 200) {
  if (typeof value !== 'string') return '';
  return value.replace(/[\u0000-\u001F\u007F]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, maxLen);
}

/**
 * Subtracts a list of busy intervals `[{ startMs, endMs }]` from a base interval `[startMs, endMs)`.
 */
function subtractBusyIntervals(baseStartMs, baseEndMs, busyIntervals = []) {
  if (baseEndMs <= baseStartMs) return [];

  const relevant = busyIntervals
    .filter((b) => b.endMs > baseStartMs && b.startMs < baseEndMs)
    .sort((a, b) => a.startMs - b.startMs);

  let segments = [{ startMs: baseStartMs, endMs: baseEndMs }];

  for (const busy of relevant) {
    const next = [];
    for (const seg of segments) {
      if (busy.endMs <= seg.startMs || busy.startMs >= seg.endMs) {
        next.push(seg);
        continue;
      }
      if (busy.startMs > seg.startMs) {
        next.push({ startMs: seg.startMs, endMs: busy.startMs });
      }
      if (busy.endMs < seg.endMs) {
        next.push({ startMs: busy.endMs, endMs: seg.endMs });
      }
    }
    segments = next;
    if (segments.length === 0) break;
  }

  return segments.filter((s) => s.endMs > s.startMs);
}

/**
 * Builds bookable UTC slots across `[startDate, endDate]` honoring:
 * - Active weekly `availability_rules`
 * - `UNAVAILABLE` `availability_exceptions`
 * - Existing confirmed `study_sessions`
 * - Non-past scheduling constraint (`>= now`)
 * - Per-day effective capacity cap (`min(dailyCapacityMinutes, rule.max_study_minutes)`)
 * - Session duration & turnaround buffer (`breakMinutes`)
 */
export function buildAvailableStudySlots({
  startDate,
  endDate,
  availabilityRules = [],
  availabilityExceptions = [],
  existingConfirmedSessions = [],
  dailyCapacityMinutes = 180,
  preferredSessionMinutes = 60,
  breakMinutes = DEFAULT_BREAK_MINUTES,
  now = new Date(),
}) {
  const startUtc = parseDateOnlyUtc(startDate);
  const endUtc = parseDateOnlyUtc(endDate);
  if (!startUtc || !endUtc || endUtc < startUtc) {
    return {
      slots: [],
      daySummaries: [],
      totalAvailableMinutes: 0,
      blockedByExceptionsCount: 0,
    };
  }

  const nowMs = parseUtcDate(now)?.getTime() ?? Date.now();
  const activeRules = (Array.isArray(availabilityRules) ? availabilityRules : []).filter(
    (r) => r && r.is_active !== false && r.is_active !== 0
  );

  const rulesByWeekday = new Map();
  for (const rule of activeRules) {
    const weekday = Number(rule.weekday);
    if (!Number.isInteger(weekday) || weekday < 0 || weekday > 6) continue;
    const startMin = parseTimeToMinutes(String(rule.start_time || ''));
    const endMin = parseTimeToMinutes(String(rule.end_time || ''));
    if (Number.isNaN(startMin) || Number.isNaN(endMin) || endMin <= startMin) continue;

    if (!rulesByWeekday.has(weekday)) {
      rulesByWeekday.set(weekday, []);
    }
    rulesByWeekday.get(weekday).push({
      startMin,
      endMin,
      maxStudyMinutes:
        rule.max_study_minutes !== null && rule.max_study_minutes !== undefined
          ? Number(rule.max_study_minutes)
          : null,
    });
  }

  for (const list of rulesByWeekday.values()) {
    list.sort((a, b) => a.startMin - b.startMin);
  }

  const unavailableBusy = (Array.isArray(availabilityExceptions) ? availabilityExceptions : [])
    .filter((ex) => ex && String(ex.exception_type || 'UNAVAILABLE').toUpperCase() === 'UNAVAILABLE')
    .map((ex) => ({
      startMs: parseUtcDate(ex.starts_at)?.getTime() ?? Number.NaN,
      endMs: parseUtcDate(ex.ends_at)?.getTime() ?? Number.NaN,
    }))
    .filter((b) => !Number.isNaN(b.startMs) && !Number.isNaN(b.endMs) && b.endMs > b.startMs);

  const confirmedBusy = (Array.isArray(existingConfirmedSessions) ? existingConfirmedSessions : [])
    .filter((s) => s && s.status !== 'skipped')
    .map((s) => ({
      startMs: parseUtcDate(s.starts_at)?.getTime() ?? Number.NaN,
      endMs: parseUtcDate(s.ends_at)?.getTime() ?? Number.NaN,
    }))
    .filter((b) => !Number.isNaN(b.startMs) && !Number.isNaN(b.endMs) && b.endMs > b.startMs);

  const allBusy = [...unavailableBusy, ...confirmedBusy];
  const sessionLen = Math.max(MIN_SESSION_MINUTES, Math.min(MAX_SESSION_MINUTES, Number(preferredSessionMinutes) || 60));
  const safeBreak = Math.max(0, Math.min(60, Number(breakMinutes) || 0));
  const safeDailyCap = Math.max(MIN_SESSION_MINUTES, Number(dailyCapacityMinutes) || 180);

  const slots = [];
  const daySummaries = [];
  let totalAvailableMinutes = 0;
  let blockedByExceptionsCount = 0;

  for (
    let dayMs = startUtc.getTime();
    dayMs <= endUtc.getTime();
    dayMs += 24 * 60 * 60 * 1000
  ) {
    const dayDate = new Date(dayMs);
    const dateKey = formatDateOnlyUtc(dayDate);
    const weekday = dayDate.getUTCDay();
    const dayRules = rulesByWeekday.get(weekday) || [];

    if (dayRules.length === 0) {
      daySummaries.push({ dateKey, weekday, capacityMinutes: 0, slotCount: 0 });
      continue;
    }

    const explicitRuleCap = dayRules.find((r) => r.maxStudyMinutes !== null)?.maxStudyMinutes ?? null;
    const effectiveDayCap =
      explicitRuleCap !== null && explicitRuleCap > 0
        ? Math.min(safeDailyCap, explicitRuleCap)
        : safeDailyCap;

    let remainingDayCap = effectiveDayCap;
    let daySlotCount = 0;

    for (const rule of dayRules) {
      if (remainingDayCap < sessionLen) break;

      const winStartMs = dayMs + rule.startMin * 60_000;
      const winEndMs = dayMs + rule.endMin * 60_000;
      const clippedStartMs = Math.max(winStartMs, nowMs);
      if (clippedStartMs >= winEndMs) continue;

      const overlapsException = unavailableBusy.some(
        (b) => b.startMs < winEndMs && b.endMs > clippedStartMs
      );
      if (overlapsException) {
        blockedByExceptionsCount += 1;
      }

      const freeSegments = subtractBusyIntervals(clippedStartMs, winEndMs, allBusy);

      for (const seg of freeSegments) {
        // Align cursor cleanly to next whole minute if clipped by `now`
        let cursorMs = Math.ceil(seg.startMs / 60_000) * 60_000;

        while (cursorMs + sessionLen * 60_000 <= seg.endMs && remainingDayCap >= sessionLen) {
          const endSlotMs = cursorMs + sessionLen * 60_000;
          slots.push({
            dateKey,
            weekday,
            startMs: cursorMs,
            endMs: endSlotMs,
            starts_at: new Date(cursorMs).toISOString(),
            ends_at: new Date(endSlotMs).toISOString(),
            planned_minutes: sessionLen,
            assigned: false,
          });
          remainingDayCap -= sessionLen;
          totalAvailableMinutes += sessionLen;
          daySlotCount += 1;
          cursorMs = endSlotMs + safeBreak * 60_000;
        }
      }
    }

    daySummaries.push({
      dateKey,
      weekday,
      capacityMinutes: effectiveDayCap - remainingDayCap,
      slotCount: daySlotCount,
    });
  }

  return {
    slots,
    daySummaries,
    totalAvailableMinutes,
    blockedByExceptionsCount,
  };
}

/**
 * Scores a work item according to the selected priority strategy.
 */
function computeWorkItemPriorityScore(item, { strategy, nowMs }) {
  const urgencyHours = item.deadlineMs
    ? Math.max(1, (item.deadlineMs - nowMs) / (60 * 60 * 1000))
    : 24 * 60;
  const urgencyScore = item.isOverdue ? 500 : Math.min(400, 1000 / Math.sqrt(urgencyHours));
  const diffScore = (DIFFICULTY_WEIGHTS[item.difficulty] || 2) * 35;
  const prioScore = (PRIORITY_WEIGHTS[item.priority] || 2) * 40;
  const examBonus = item.kind === 'exam' ? (IMPORTANCE_WEIGHTS[item.importance] || 2) * 65 : 0;
  const examLinkedBonus = item.hasImminentExam ? 55 : 0;

  switch (strategy) {
    case 'exam-first':
      return examBonus * 2.0 + examLinkedBonus * 1.5 + urgencyScore * 1.2 + prioScore + diffScore * 0.6;
    case 'deadline-first':
      return urgencyScore * 2.5 + prioScore * 1.1 + examBonus * 0.8 + diffScore * 0.4;
    case 'difficulty-first':
      return diffScore * 2.5 + examBonus * 1.1 + urgencyScore * 0.9 + prioScore;
    case 'balanced':
    default:
      return urgencyScore * 1.1 + prioScore + diffScore + examBonus;
  }
}

/**
 * Deterministic scheduling engine, conflict detector, and untrusted AI output validator
 * (FR-PLAN-01..05, BR-03, BR-04, BR-05, BR-06, BR-11).
 */
export const planOptimizerService = {
  /**
   * Checks a proposed list of sessions for internal overlaps and past-date violations.
   * Retained for backward compatibility and lightweight conflict checks.
   * @param {Array<{ starts_at: string, ends_at: string }>} sessions
   * @param {Date} [now]
   */
  validateDeterministicRules(sessions = [], now = new Date()) {
    const conflicts = [];
    const pastDates = [];

    for (let i = 0; i < sessions.length; i += 1) {
      if (isPastDate(sessions[i]?.starts_at, now)) {
        pastDates.push(i);
      }
      for (let j = i + 1; j < sessions.length; j += 1) {
        if (
          hasTimeOverlap(
            sessions[i]?.starts_at,
            sessions[i]?.ends_at,
            sessions[j]?.starts_at,
            sessions[j]?.ends_at
          )
        ) {
          conflicts.push({ firstIndex: i, secondIndex: j });
        }
      }
    }

    return {
      valid: conflicts.length === 0 && pastDates.length === 0,
      conflicts,
      pastDates,
    };
  },

  /**
   * Full deterministic validation for AI-proposed or user-edited study sessions.
   * Verifies:
   * - Valid ISO start/end ordering and duration bounds (`15..240` min)
   * - Optional no-past-start check
   * - No pairwise overlap among sessions
   * - No overlap with `UNAVAILABLE` `availability_exceptions`
   * - No overlap with existing confirmed sessions from other plans
   * - Optional weekly `availability_rules` boundary adherence
   * - Strict subject/task ownership (`subjectIdSet`, `taskIdSet`)
   */
  validateCandidateSessions({
    sessions = [],
    subjectIdSet = new Set(),
    taskIdSet = new Set(),
    availabilityRules = [],
    availabilityExceptions = [],
    existingConfirmedSessions = [],
    planningStartDate = null,
    planningEndDate = null,
    disallowPast = false,
    enforceAvailabilityRules = false,
    dailyCapacityMinutes = null,
    now = new Date(),
  }) {
    const errors = [];
    const conflicts = [];
    const nowMs = parseUtcDate(now)?.getTime() ?? Date.now();
    const startBoundMs = planningStartDate ? parseDateOnlyUtc(planningStartDate)?.getTime() : null;
    const endBoundMs = planningEndDate
      ? parseDateOnlyUtc(planningEndDate)?.getTime() + 24 * 60 * 60 * 1000
      : null;

    const unavailableBusy = (Array.isArray(availabilityExceptions) ? availabilityExceptions : [])
      .filter((ex) => ex && String(ex.exception_type || 'UNAVAILABLE').toUpperCase() === 'UNAVAILABLE')
      .map((ex) => ({
        id: ex.id,
        notes: ex.notes || 'Unavailable period',
        startMs: parseUtcDate(ex.starts_at)?.getTime() ?? Number.NaN,
        endMs: parseUtcDate(ex.ends_at)?.getTime() ?? Number.NaN,
      }))
      .filter((b) => !Number.isNaN(b.startMs) && !Number.isNaN(b.endMs) && b.endMs > b.startMs);

    const confirmedBusy = (Array.isArray(existingConfirmedSessions) ? existingConfirmedSessions : [])
      .filter((s) => s && s.status !== 'skipped')
      .map((s) => ({
        id: s.id,
        title: s.title || 'Existing session',
        startMs: parseUtcDate(s.starts_at)?.getTime() ?? Number.NaN,
        endMs: parseUtcDate(s.ends_at)?.getTime() ?? Number.NaN,
      }))
      .filter((b) => !Number.isNaN(b.startMs) && !Number.isNaN(b.endMs) && b.endMs > b.startMs);

    const rulesByWeekday = new Map();
    for (const rule of Array.isArray(availabilityRules) ? availabilityRules : []) {
      if (!rule || rule.is_active === false || rule.is_active === 0) continue;
      const weekday = Number(rule.weekday);
      const startMin = parseTimeToMinutes(String(rule.start_time || ''));
      const endMin = parseTimeToMinutes(String(rule.end_time || ''));
      if (Number.isNaN(startMin) || Number.isNaN(endMin) || endMin <= startMin) continue;
      if (!rulesByWeekday.has(weekday)) rulesByWeekday.set(weekday, []);
      rulesByWeekday.get(weekday).push({ startMin, endMin });
    }

    const parsedList = [];
    const minutesPerDay = new Map();

    for (let i = 0; i < sessions.length; i += 1) {
      const s = sessions[i];
      if (!s || typeof s !== 'object') {
        errors.push(`Session at index ${i} must be an object.`);
        continue;
      }

      const startDate = parseUtcDate(s.starts_at);
      const endDate = parseUtcDate(s.ends_at);
      if (!startDate || !endDate) {
        errors.push(`Session at index ${i} has an invalid start or end timestamp.`);
        continue;
      }

      const startMs = startDate.getTime();
      const endMs = endDate.getTime();
      if (endMs <= startMs) {
        errors.push(`Session at index ${i} must end strictly after it starts.`);
        continue;
      }

      const durationMin = Math.round((endMs - startMs) / 60_000);
      if (durationMin < MIN_SESSION_MINUTES || durationMin > MAX_SESSION_MINUTES) {
        errors.push(
          `Session at index ${i} duration (${durationMin} min) must be between ${MIN_SESSION_MINUTES} and ${MAX_SESSION_MINUTES} minutes.`
        );
      }

      if (disallowPast && startMs < nowMs - 60_000) {
        errors.push(`Session at index ${i} cannot be scheduled in the past.`);
      }

      if (startBoundMs !== null && startMs < startBoundMs) {
        errors.push(`Session at index ${i} starts before the planning horizon start date.`);
      }
      if (endBoundMs !== null && endMs > endBoundMs) {
        errors.push(`Session at index ${i} ends after the planning horizon end date.`);
      }

      if (s.subject_id !== null && s.subject_id !== undefined && String(s.subject_id) !== '') {
        const sid = Number(s.subject_id);
        if (!Number.isInteger(sid) || (subjectIdSet.size > 0 && !subjectIdSet.has(sid))) {
          errors.push(`Session at index ${i} references an invalid or unowned subject_id (${s.subject_id}).`);
        }
      }

      if (s.task_id !== null && s.task_id !== undefined && String(s.task_id) !== '') {
        const tid = Number(s.task_id);
        if (!Number.isInteger(tid) || (taskIdSet.size > 0 && !taskIdSet.has(tid))) {
          errors.push(`Session at index ${i} references an invalid or unowned task_id (${s.task_id}).`);
        }
      }

      // Check UNAVAILABLE availability exceptions
      for (const ex of unavailableBusy) {
        if (startMs < ex.endMs && ex.startMs < endMs) {
          conflicts.push({
            type: 'availability_exception',
            index: i,
            exceptionId: ex.id,
            message: `Session "${s.title || 'Study Session'}" overlaps an unavailable exception (${ex.notes}).`,
          });
        }
      }

      // Check existing confirmed sessions
      for (const existing of confirmedBusy) {
        if (s.id !== undefined && String(s.id) === String(existing.id)) continue;
        if (startMs < existing.endMs && existing.startMs < endMs) {
          conflicts.push({
            type: 'existing_session',
            index: i,
            existingSessionId: existing.id,
            message: `Session "${s.title || 'Study Session'}" overlaps existing confirmed session "${existing.title}".`,
          });
        }
      }

      // Check recurring weekly availability rules when enforced (AI-proposed or generated schedules)
      if (enforceAvailabilityRules) {
        const weekday = startDate.getUTCDay();
        const startMin = startDate.getUTCHours() * 60 + startDate.getUTCMinutes();
        const endMin = endDate.getUTCHours() * 60 + endDate.getUTCMinutes();
        const sameDay = toUtcDateKey(startDate) === toUtcDateKey(endDate);
        const dayRules = rulesByWeekday.get(weekday) || [];
        const fitsRule =
          sameDay && dayRules.some((r) => startMin >= r.startMin && endMin <= r.endMin);

        if (!fitsRule) {
          errors.push(
            `Session at index ${i} (${s.starts_at} - ${s.ends_at}) falls outside configured weekly availability windows.`
          );
        }
      }

      const dayKey = toUtcDateKey(startDate);
      const nextDayMins = (minutesPerDay.get(dayKey) || 0) + durationMin;
      minutesPerDay.set(dayKey, nextDayMins);
      if (dailyCapacityMinutes !== null && nextDayMins > Number(dailyCapacityMinutes)) {
        errors.push(
          `Scheduled study time on ${dayKey} (${nextDayMins} min) exceeds daily capacity (${dailyCapacityMinutes} min).`
        );
      }

      parsedList.push({ index: i, title: s.title || 'Study Session', startMs, endMs });
    }

    // Check pairwise overlaps among candidate sessions
    for (let i = 0; i < parsedList.length; i += 1) {
      for (let j = i + 1; j < parsedList.length; j += 1) {
        if (
          parsedList[i].startMs < parsedList[j].endMs &&
          parsedList[j].startMs < parsedList[i].endMs
        ) {
          conflicts.push({
            type: 'internal_overlap',
            firstIndex: parsedList[i].index,
            secondIndex: parsedList[j].index,
            message: `Sessions "${parsedList[i].title}" and "${parsedList[j].title}" overlap.`,
          });
        }
      }
    }

    return {
      valid: errors.length === 0 && conflicts.length === 0,
      errors,
      conflicts,
    };
  },

  /**
   * Generates a complete, conflict-free deterministic study plan from real persisted user data.
   * Throws HTTP 422 `INFEASIBLE_SCHEDULE` if the horizon has zero available bookable capacity
   * or no eligible academic items exist.
   */
  generateDeterministicPlan({
    title = null,
    startDate,
    endDate,
    horizonDays = 14,
    timezone = 'UTC',
    priorityStrategy = 'exam-first',
    dailyCapacityMinutes = 180,
    preferredSessionMinutes = 60,
    breakMinutes = DEFAULT_BREAK_MINUTES,
    subjects = [],
    tasks = [],
    exams = [],
    availabilityRules = [],
    availabilityExceptions = [],
    existingConfirmedSessions = [],
    now = new Date(),
  }) {
    if (!Array.isArray(subjects) || subjects.length === 0) {
      throw new ApiError(
        HTTP_STATUS.UNPROCESSABLE_ENTITY,
        'At least one active subject must be selected before generating a study plan.',
        {
          code: ERROR_CODES.INFEASIBLE_SCHEDULE,
          details: { reason: 'NO_SUBJECTS_SELECTED' },
        }
      );
    }

    const nowMs = parseUtcDate(now)?.getTime() ?? Date.now();
    const slotAnalysis = buildAvailableStudySlots({
      startDate,
      endDate,
      availabilityRules,
      availabilityExceptions,
      existingConfirmedSessions,
      dailyCapacityMinutes,
      preferredSessionMinutes,
      breakMinutes,
      now,
    });

    if (slotAnalysis.slots.length === 0) {
      const reason =
        !Array.isArray(availabilityRules) || availabilityRules.length === 0
          ? 'No active weekly availability windows are configured. Add available study hours first.'
          : slotAnalysis.blockedByExceptionsCount > 0
            ? 'All available study windows within the selected horizon are blocked by unavailable exceptions or existing sessions.'
            : `No available study slots fit a ${preferredSessionMinutes}-minute session within your configured availability and ${Math.round(dailyCapacityMinutes)} min/day cap.`;

      throw new ApiError(HTTP_STATUS.UNPROCESSABLE_ENTITY, reason, {
        code: ERROR_CODES.INFEASIBLE_SCHEDULE,
        details: {
          available_minutes: 0,
          preferred_session_minutes: preferredSessionMinutes,
          daily_capacity_minutes: dailyCapacityMinutes,
          blocked_by_exceptions_count: slotAnalysis.blockedByExceptionsCount,
        },
      });
    }

    const subjectById = new Map(subjects.map((s) => [Number(s.id), s]));
    const endHorizonMs = parseDateOnlyUtc(endDate).getTime() + 24 * 60 * 60 * 1000;
    const horizonWeeks = Math.max(1, horizonDays / 7);

    // Track which subjects have imminent exams within horizon + 7d buffer
    const imminentExamSubjectIds = new Set();
    const examWatchHorizonMs = endHorizonMs + 7 * 24 * 60 * 60 * 1000;
    for (const exam of exams) {
      const examMs = parseUtcDate(exam.starts_at)?.getTime();
      if (examMs && examMs >= nowMs && examMs <= examWatchHorizonMs) {
        imminentExamSubjectIds.add(Number(exam.subject_id));
      }
    }

    const warnings = [];
    const workItems = [];
    const scheduledMinutesBySubject = new Map();

    // 1. Add real incomplete tasks
    for (const task of tasks) {
      if (task.status === 'completed') continue;
      const subject = task.subject_id ? subjectById.get(Number(task.subject_id)) : null;
      const dueMs = task.due_at ? parseUtcDate(task.due_at)?.getTime() ?? null : null;
      const isOverdue = Boolean(dueMs && dueMs < nowMs);
      const estimatedMinutes = Math.max(
        preferredSessionMinutes,
        Math.ceil(Number(task.estimated_minutes || preferredSessionMinutes) / preferredSessionMinutes) *
          preferredSessionMinutes
      );

      if (isOverdue) {
        warnings.push(
          `Task "${task.title}" is already past its due date (${toUtcDateKey(dueMs)}); prioritized into the earliest open study slot.`
        );
      }

      workItems.push({
        key: `task-${task.id}`,
        kind: 'task',
        task_id: Number(task.id),
        subject_id: subject ? Number(subject.id) : null,
        subject_code: subject?.code || '',
        subject_name: subject?.name || 'General Study',
        subject_color: subject?.color || '',
        difficulty: subject?.difficulty || 'medium',
        priority: task.priority || 'medium',
        importance: 'medium',
        title: String(task.title || 'Task Study Block'),
        deadlineMs: isOverdue ? nowMs : dueMs,
        dueLabel: dueMs ? toUtcDateKey(dueMs) : '',
        isOverdue,
        hasImminentExam: subject ? imminentExamSubjectIds.has(Number(subject.id)) : false,
        requiredMinutes: estimatedMinutes,
        remainingMinutes: estimatedMinutes,
        isExamAnchor: false,
      });
    }

    // 2. Add real upcoming exams as revision work items anchored before exam start
    for (const exam of exams) {
      const examMs = parseUtcDate(exam.starts_at)?.getTime();
      if (!examMs || examMs < nowMs || examMs > examWatchHorizonMs) continue;
      const subject = subjectById.get(Number(exam.subject_id));
      if (!subject) continue;

      const impWeight = IMPORTANCE_WEIGHTS[String(exam.importance || 'medium').toLowerCase()] || 2;
      const blocksNeeded = Math.max(1, Math.min(4, impWeight));
      const requiredMinutes = blocksNeeded * preferredSessionMinutes;

      workItems.push({
        key: `exam-${exam.id}`,
        kind: 'exam',
        exam_id: Number(exam.id),
        task_id: null,
        subject_id: Number(subject.id),
        subject_code: subject.code || '',
        subject_name: subject.name || '',
        subject_color: subject.color || '',
        difficulty: subject.difficulty || 'medium',
        priority: impWeight >= 3 ? 'high' : 'medium',
        importance: String(exam.importance || 'medium').toLowerCase(),
        title: `${exam.title} — Exam Revision`,
        deadlineMs: examMs,
        dueLabel: toUtcDateKey(examMs),
        isOverdue: false,
        hasImminentExam: true,
        requiredMinutes,
        remainingMinutes: requiredMinutes,
        isExamAnchor: true,
      });
    }

    // 3. Add subject weekly-target review blocks for any remaining target hours
    for (const subject of subjects) {
      const sid = Number(subject.id);
      const targetForHorizon = Math.round(Number(subject.target_minutes || 120) * horizonWeeks);
      const existingDemandForSubject = workItems
        .filter((w) => w.subject_id === sid)
        .reduce((sum, w) => sum + w.requiredMinutes, 0);
      const gapMinutes = targetForHorizon - existingDemandForSubject;

      if (gapMinutes >= preferredSessionMinutes) {
        const blocks = Math.min(
          12,
          Math.floor(gapMinutes / preferredSessionMinutes)
        );
        if (blocks > 0) {
          workItems.push({
            key: `subject-${sid}`,
            kind: 'subject_review',
            task_id: null,
            subject_id: sid,
            subject_code: subject.code || '',
            subject_name: subject.name || '',
            subject_color: subject.color || '',
            difficulty: subject.difficulty || 'medium',
            priority: subject.difficulty === 'hard' ? 'high' : 'medium',
            importance: 'medium',
            title: `${subject.name} — Core Practice & Review`,
            deadlineMs: endHorizonMs,
            dueLabel: endDate,
            isOverdue: false,
            hasImminentExam: imminentExamSubjectIds.has(sid),
            requiredMinutes: blocks * preferredSessionMinutes,
            remainingMinutes: blocks * preferredSessionMinutes,
            isExamAnchor: false,
          });
        }
      }
    }

    // Score & order work items deterministically
    for (const item of workItems) {
      item.score = computeWorkItemPriorityScore(item, { strategy: priorityStrategy, nowMs });
    }
    workItems.sort((a, b) => {
      if (b.score !== a.score) return b.score - a.score;
      const da = a.deadlineMs ?? Number.MAX_SAFE_INTEGER;
      const db = b.deadlineMs ?? Number.MAX_SAFE_INTEGER;
      if (da !== db) return da - db;
      return a.key.localeCompare(b.key);
    });

    const sessions = [];
    const unscheduledItems = [];
    const slots = slotAnalysis.slots;

    // Track per-day subject usage so balanced/general spacing avoids monotonous consecutive blocks
    const daySubjectCounts = new Map();

    // Allocate slots to each work item in priority order (round-robin pass for balanced strategy)
    const allocateSingleBlock = (item) => {
      const candidateIndices = [];
      for (let idx = 0; idx < slots.length; idx += 1) {
        const slot = slots[idx];
        if (slot.assigned) continue;
        // Hard deadline preference: slot must finish before deadline (except overdue tasks)
        if (item.deadlineMs && !item.isOverdue && slot.endMs > item.deadlineMs) {
          continue;
        }
        candidateIndices.push(idx);
      }

      if (candidateIndices.length === 0) {
        return false;
      }

      // Choose earliest slot, lightly preferring a day where this subject doesn't already dominate
      let bestIdx = candidateIndices[0];
      if (priorityStrategy === 'balanced' && item.subject_id) {
        let bestPenalty = Number.POSITIVE_INFINITY;
        for (const idx of candidateIndices.slice(0, 12)) {
          const slot = slots[idx];
          const daySubjKey = `${slot.dateKey}:${item.subject_id}`;
          const count = daySubjectCounts.get(daySubjKey) || 0;
          const penalty = count * 10 + idx * 0.25;
          if (penalty < bestPenalty) {
            bestPenalty = penalty;
            bestIdx = idx;
          }
        }
      }

      const chosen = slots[bestIdx];
      chosen.assigned = true;

      if (item.subject_id) {
        const daySubjKey = `${chosen.dateKey}:${item.subject_id}`;
        daySubjectCounts.set(daySubjKey, (daySubjectCounts.get(daySubjKey) || 0) + 1);
        scheduledMinutesBySubject.set(
          item.subject_id,
          (scheduledMinutesBySubject.get(item.subject_id) || 0) + chosen.planned_minutes
        );
      }

      const partNum =
        Math.floor((item.requiredMinutes - item.remainingMinutes) / preferredSessionMinutes) + 1;
      const totalParts = Math.ceil(item.requiredMinutes / preferredSessionMinutes);
      const sessionTitle =
        totalParts > 1 ? `${item.title} (Part ${partNum}/${totalParts})` : item.title;

      const priorityTag =
        item.kind === 'exam'
          ? 'Exam Prep'
          : item.isOverdue
            ? 'Overdue Recovery'
            : item.priority === 'high'
              ? 'High Priority'
              : item.kind === 'task'
                ? 'Task Deadline'
                : 'Target Review';

      const rationale =
        item.kind === 'exam'
          ? `Scheduled prior to ${item.dueLabel} exam under ${priorityStrategy} priority.`
          : item.kind === 'task' && item.dueLabel
            ? `Allocated before ${item.dueLabel} task deadline within available study capacity.`
            : `Allocated to maintain weekly target momentum for ${item.subject_name}.`;

      sessions.push({
        subject_id: item.subject_id,
        subject_code: item.subject_code,
        subject_name: item.subject_name,
        subject_color: item.subject_color,
        task_id: item.task_id,
        title: sessionTitle.slice(0, 160),
        starts_at: chosen.starts_at,
        ends_at: chosen.ends_at,
        planned_minutes: chosen.planned_minutes,
        status: 'draft',
        is_exam_anchor: item.isExamAnchor,
        priority_tag: priorityTag,
        rationale,
      });

      item.remainingMinutes = Math.max(0, item.remainingMinutes - chosen.planned_minutes);
      return true;
    };

    if (priorityStrategy === 'balanced') {
      let progress = true;
      while (progress) {
        progress = false;
        for (const item of workItems) {
          if (item.remainingMinutes <= 0) continue;
          if (allocateSingleBlock(item)) {
            progress = true;
          }
        }
      }
    } else {
      for (const item of workItems) {
        while (item.remainingMinutes > 0) {
          const allocated = allocateSingleBlock(item);
          if (!allocated) break;
        }
      }
    }

    // Collect unscheduled work honestly (never fabricating extra slots!)
    for (const item of workItems) {
      if (item.remainingMinutes <= 0) continue;

      const deadlineTight =
        Boolean(item.deadlineMs && !item.isOverdue) &&
        slots.some((s) => !s.assigned && s.endMs > item.deadlineMs);

      const reason = deadlineTight
        ? `Insufficient available capacity before deadline (${item.dueLabel}); ${item.remainingMinutes} min could not be scheduled on time.`
        : `Remaining ${item.remainingMinutes} min exceeded total available capacity (${slotAnalysis.totalAvailableMinutes} min) across ${startDate} to ${endDate}.`;

      unscheduledItems.push({
        id: item.key,
        task_id: item.task_id,
        subject_id: item.subject_id,
        title: item.title,
        subject_code: item.subject_code,
        subject_name: item.subject_name,
        subject_label: item.subject_code || item.subject_name,
        due_label: item.dueLabel,
        estimated_minutes: item.remainingMinutes,
        reason,
      });

      if (item.kind === 'task' || item.kind === 'exam') {
        warnings.push(
          `Tight deadline conflict: "${item.title}" has ${item.remainingMinutes} min unscheduled (${reason})`
        );
      }
    }

    // Sort generated sessions chronologically
    sessions.sort((a, b) => new Date(a.starts_at).getTime() - new Date(b.starts_at).getTime());

    const totalPlannedMinutes = sessions.reduce((sum, s) => sum + s.planned_minutes, 0);
    const activeDaysScheduled = new Set(sessions.map((s) => toUtcDateKey(s.starts_at))).size;

    const rationaleHighlights = [
      {
        label: 'Priority strategy',
        detail: `Sessions were ordered using the '${priorityStrategy}' strategy across ${subjects.length} selected subject(s).`,
      },
      {
        label: 'Availability & rest buffers',
        detail: `Scheduled ${sessions.length} session(s) (${(totalPlannedMinutes / 60).toFixed(1)} hrs) strictly within configured weekly availability with ${breakMinutes}-minute turnaround breaks.`,
      },
    ];
    if (imminentExamSubjectIds.size > 0) {
      rationaleHighlights.push({
        label: 'Exam readiness protection',
        detail: `Prioritized revision blocks ahead of ${imminentExamSubjectIds.size} subject(s) with upcoming exam dates.`,
      });
    }

    const assumptions = [
      `Daily study cap limited to ${(dailyCapacityMinutes / 60).toFixed(1)} hrs/day with ${preferredSessionMinutes}-minute focused blocks.`,
      `Planning window covers ${startDate} through ${endDate} (${horizonDays} days, timezone: ${timezone}).`,
      `Excluded ${availabilityExceptions.length} unavailable exception(s) and ${existingConfirmedSessions.length} existing confirmed session(s).`,
    ];

    // Build grounded deterministic recommendations derived strictly from real user items
    const recommendations = [];
    if (unscheduledItems.length > 0) {
      const topUnscheduled = unscheduledItems.slice(0, 3);
      const totalDeferredMins = unscheduledItems.reduce((sum, u) => sum + u.estimated_minutes, 0);
      recommendations.push({
        category_label: 'Capacity Optimization',
        title: 'Rebalance Unscheduled Workload Before Deadlines',
        summary: `${unscheduledItems.length} item(s) totaling ${(totalDeferredMins / 60).toFixed(1)} hrs could not fit inside your current daily cap and availability window.`,
        reasoning: [
          `Total demand exceeded the ${(slotAnalysis.totalAvailableMinutes / 60).toFixed(1)} hrs of open capacity between ${startDate} and ${endDate}.`,
          'Expanding daily study capacity by 30–60 minutes or opening an additional availability block resolves deadline pressure.',
        ],
        considerations: [
          `Current daily cap is ${(dailyCapacityMinutes / 60).toFixed(1)} hrs/day across ${activeDaysScheduled} scheduled day(s).`,
          'All existing confirmed sessions and unavailable exceptions remain strictly protected.',
        ],
        warnings: warnings.slice(0, 3),
        proposed_changes: [
          `Consider increasing daily study capacity to ${Math.min(12, Number(((dailyCapacityMinutes + 60) / 60).toFixed(1)))} hrs/day or extending the planning horizon.`,
          ...topUnscheduled.map((u) => `Schedule remaining ${u.estimated_minutes} min for "${u.title}".`),
        ],
        related_items: topUnscheduled.map((u, idx) => ({
          id: `rel-unsched-${idx + 1}`,
          entity_id: u.task_id ?? u.subject_id,
          kind: u.task_id ? 'task' : 'subject',
          subject_label: u.subject_label,
          title: u.title,
          impact_label: `${u.estimated_minutes} min unscheduled`,
          emphasis: 'warning',
        })),
        editable_fields: [
          {
            key: 'daily_capacity_boost_minutes',
            label: 'Daily capacity adjustment',
            options: [
              { value: '30', label: '+30 min / day' },
              { value: '60', label: '+60 min / day' },
              { value: '0', label: 'Keep current cap' },
            ],
            default_value: '30',
          },
        ],
      });
    } else if (imminentExamSubjectIds.size > 0) {
      const firstExam = exams.find((e) => imminentExamSubjectIds.has(Number(e.subject_id)));
      const examSubj = firstExam ? subjectById.get(Number(firstExam.subject_id)) : null;
      if (firstExam && examSubj) {
        recommendations.push({
          category_label: 'Exam Readiness',
          title: `Front-Load Active Recall for ${examSubj.code || examSubj.name}`,
          summary: `Your upcoming "${firstExam.title}" exam is anchored in this plan. Adding spaced practice checks 48 hours before exam day strengthens retention.`,
          reasoning: [
            `"${firstExam.title}" falls on ${toUtcDateKey(firstExam.starts_at)} within the active planning horizon.`,
            'Spaced practice sessions outperform last-minute cramming while keeping your daily cap sustainable.',
          ],
          considerations: [
            `All ${sessions.length} planned sessions already respect your ${(dailyCapacityMinutes / 60).toFixed(1)} hrs/day cap.`,
          ],
          warnings: [],
          proposed_changes: [
            `Keep the final revision block for "${firstExam.title}" focused on timed practice problems.`,
          ],
          related_items: [
            {
              id: `rel-exam-${firstExam.id}`,
              entity_id: Number(firstExam.id),
              kind: 'exam',
              subject_label: examSubj.code || examSubj.name,
              title: firstExam.title,
              impact_label: `Exam on ${toUtcDateKey(firstExam.starts_at)}`,
              emphasis: 'primary',
            },
          ],
          editable_fields: [
            {
              key: 'revision_focus',
              label: 'Revision focus style',
              options: [
                { value: 'practice_questions', label: 'Timed practice questions' },
                { value: 'active_recall', label: 'Flashcards & active recall' },
                { value: 'concept_review', label: 'Concept summary review' },
              ],
              default_value: 'practice_questions',
            },
          ],
        });
      }
    }

    const planTitle =
      sanitizePlainString(title || '', 160) ||
      `Study Plan (${startDate} to ${endDate})`;

    return {
      title: planTitle,
      generation_source: 'deterministic',
      planning_start_date: startDate,
      planning_end_date: endDate,
      sessions,
      unscheduled_items: unscheduledItems,
      warnings,
      assumptions,
      rationale_highlights: rationaleHighlights,
      recommendations,
      total_planned_minutes: totalPlannedMinutes,
      available_capacity_minutes: slotAnalysis.totalAvailableMinutes,
    };
  },

  /**
   * Parses and strictly validates untrusted AI JSON output against schema, security patterns,
   * entity ownership, and deterministic scheduling rules (BR-11).
   *
   * NEVER trusts AI-supplied IDs, SQL/code strings, or schedule times without full verification.
   */
  validateUntrustedAIPlanOutput({
    rawOutput,
    baselinePlan,
    userContext,
    options = {},
  }) {
    const errors = [];

    if (typeof rawOutput !== 'string' || !rawOutput.trim()) {
      return { valid: false, errors: ['AI provider returned an empty response.'], enrichedPlan: null };
    }

    if (hasDangerousText(rawOutput)) {
      return {
        valid: false,
        errors: ['AI output contained disallowed script, code, or SQL-like content and was rejected.'],
        enrichedPlan: null,
      };
    }

    // Strip optional ```json ... ``` wrapper safely before JSON.parse
    let cleaned = rawOutput.trim();
    const fencedMatch = /^```(?:json)?\s*([\s\S]*?)\s*```$/i.exec(cleaned);
    if (fencedMatch) {
      cleaned = fencedMatch[1].trim();
    }

    let parsed;
    try {
      parsed = JSON.parse(cleaned);
    } catch {
      return { valid: false, errors: ['AI output is not valid JSON.'], enrichedPlan: null };
    }

    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
      return { valid: false, errors: ['AI output root must be a JSON object.'], enrichedPlan: null };
    }

    const subjectIdSet = new Set((userContext.subjects || []).map((s) => Number(s.id)));
    const taskIdSet = new Set((userContext.tasks || []).map((t) => Number(t.id)));
    const examIdSet = new Set((userContext.exams || []).map((e) => Number(e.id)));
    const subjectById = new Map((userContext.subjects || []).map((s) => [Number(s.id), s]));

    // Validate optional AI-proposed sessions strictly
    let validatedSessions = baselinePlan.sessions;
    if (parsed.sessions !== undefined) {
      if (!Array.isArray(parsed.sessions) || parsed.sessions.length === 0) {
        errors.push('AI output "sessions" must be a non-empty array when provided.');
      } else if (parsed.sessions.length > 200) {
        errors.push('AI output "sessions" exceeds maximum allowed session count.');
      } else {
        const normalizedCandidateSessions = [];
        for (let i = 0; i < parsed.sessions.length; i += 1) {
          const s = parsed.sessions[i];
          if (!s || typeof s !== 'object' || Array.isArray(s)) {
            errors.push(`AI session[${i}] must be an object.`);
            continue;
          }
          const title = sanitizePlainString(String(s.title || ''), 160);
          if (!title) {
            errors.push(`AI session[${i}] is missing a valid title.`);
            continue;
          }

          const subjectId =
            s.subject_id !== null && s.subject_id !== undefined ? Number(s.subject_id) : null;
          if (subjectId === null || !subjectIdSet.has(subjectId)) {
            errors.push(`AI session[${i}] references an unknown or unowned subject_id (${s.subject_id}).`);
            continue;
          }

          const taskId = s.task_id !== null && s.task_id !== undefined ? Number(s.task_id) : null;
          if (taskId !== null && !taskIdSet.has(taskId)) {
            errors.push(`AI session[${i}] references an unknown or unowned task_id (${s.task_id}).`);
            continue;
          }

          const startDate = parseUtcDate(s.starts_at);
          const endDate = parseUtcDate(s.ends_at);
          if (!startDate || !endDate || endDate <= startDate) {
            errors.push(`AI session[${i}] has invalid starts_at/ends_at timestamps.`);
            continue;
          }

          const plannedMinutes = Math.round((endDate.getTime() - startDate.getTime()) / 60_000);
          const subj = subjectById.get(subjectId);

          normalizedCandidateSessions.push({
            subject_id: subjectId,
            subject_code: subj?.code || '',
            subject_name: subj?.name || '',
            subject_color: subj?.color || '',
            task_id: taskId,
            title,
            starts_at: startDate.toISOString(),
            ends_at: endDate.toISOString(),
            planned_minutes: plannedMinutes,
            status: 'draft',
            is_exam_anchor: Boolean(s.is_exam_anchor),
            priority_tag: sanitizePlainString(String(s.priority_tag || 'AI Optimized'), 48),
            rationale: sanitizePlainString(String(s.rationale || ''), 280),
          });
        }

        if (errors.length === 0) {
          const deterministicCheck = this.validateCandidateSessions({
            sessions: normalizedCandidateSessions,
            subjectIdSet,
            taskIdSet,
            availabilityRules: userContext.availabilityRules,
            availabilityExceptions: userContext.availabilityExceptions,
            existingConfirmedSessions: userContext.existingConfirmedSessions,
            planningStartDate: baselinePlan.planning_start_date,
            planningEndDate: baselinePlan.planning_end_date,
            disallowPast: true,
            enforceAvailabilityRules: true,
            dailyCapacityMinutes: options.dailyCapacityMinutes ?? null,
            now: options.now ?? new Date(),
          });

          if (!deterministicCheck.valid) {
            errors.push(
              ...deterministicCheck.errors,
              ...deterministicCheck.conflicts.map((c) => c.message)
            );
          } else {
            validatedSessions = normalizedCandidateSessions.sort(
              (a, b) => new Date(a.starts_at).getTime() - new Date(b.starts_at).getTime()
            );
          }
        }
      }
    }

    if (errors.length > 0) {
      return { valid: false, errors, enrichedPlan: null };
    }

    // Merge validated advisory metadata (never dropping deterministic warnings)
    const aiTitle =
      typeof parsed.title === 'string' && sanitizePlainString(parsed.title, 160)
        ? sanitizePlainString(parsed.title, 160)
        : baselinePlan.title;

    const aiHighlights = Array.isArray(parsed.rationale_highlights)
      ? parsed.rationale_highlights
          .slice(0, 6)
          .map((h) => ({
            label: sanitizePlainString(String(h?.label || 'AI Insight'), 60),
            detail: sanitizePlainString(String(h?.detail || h || ''), 280),
          }))
          .filter((h) => h.detail)
      : [];

    const aiAssumptions = Array.isArray(parsed.assumptions)
      ? parsed.assumptions
          .slice(0, 6)
          .map((a) => sanitizePlainString(String(a || ''), 240))
          .filter(Boolean)
      : [];

    const aiWarnings = Array.isArray(parsed.warnings)
      ? parsed.warnings
          .slice(0, 6)
          .map((w) => sanitizePlainString(String(w || ''), 280))
          .filter(Boolean)
      : [];

    const validatedRecommendations = [];
    if (Array.isArray(parsed.recommendations)) {
      for (const rec of parsed.recommendations.slice(0, 3)) {
        if (!rec || typeof rec !== 'object') continue;
        const recTitle = sanitizePlainString(String(rec.title || ''), 160);
        const recSummary = sanitizePlainString(String(rec.summary || ''), 500);
        if (!recTitle || !recSummary) continue;

        const relatedItems = Array.isArray(rec.related_items)
          ? rec.related_items
              .slice(0, 5)
              .map((rel, idx) => {
                const kind = String(rel?.kind || 'subject').toLowerCase();
                const entityId =
                  rel?.entity_id !== null && rel?.entity_id !== undefined
                    ? Number(rel.entity_id)
                    : null;
                if (
                  entityId === null ||
                  (kind === 'subject' && !subjectIdSet.has(entityId)) ||
                  (kind === 'task' && !taskIdSet.has(entityId)) ||
                  (kind === 'exam' && !examIdSet.has(entityId)) ||
                  !['subject', 'task', 'exam'].includes(kind)
                ) {
                  return null;
                }
                return {
                  id: `ai-rel-${idx + 1}`,
                  entity_id: entityId,
                  kind,
                  subject_label: sanitizePlainString(String(rel.subject_label || ''), 60),
                  title: sanitizePlainString(String(rel.title || ''), 120) || 'Linked item',
                  impact_label: sanitizePlainString(String(rel.impact_label || ''), 100),
                  emphasis: ['primary', 'warning', 'success'].includes(String(rel.emphasis || '').toLowerCase())
                    ? String(rel.emphasis).toLowerCase()
                    : 'primary',
                };
              })
              .filter(Boolean)
          : [];

        validatedRecommendations.push({
          category_label: sanitizePlainString(String(rec.category_label || 'Schedule Optimization'), 64),
          title: recTitle,
          summary: recSummary,
          reasoning: Array.isArray(rec.reasoning)
            ? rec.reasoning.slice(0, 5).map((r) => sanitizePlainString(String(r), 260)).filter(Boolean)
            : [],
          considerations: Array.isArray(rec.considerations)
            ? rec.considerations.slice(0, 5).map((c) => sanitizePlainString(String(c), 260)).filter(Boolean)
            : [],
          warnings: Array.isArray(rec.warnings)
            ? rec.warnings.slice(0, 5).map((w) => sanitizePlainString(String(w), 260)).filter(Boolean)
            : [],
          proposed_changes: Array.isArray(rec.proposed_changes)
            ? rec.proposed_changes.slice(0, 5).map((p) => sanitizePlainString(String(p), 260)).filter(Boolean)
            : [],
          related_items: relatedItems,
          editable_fields: [],
        });
      }
    }

    const totalPlannedMinutes = validatedSessions.reduce((sum, s) => sum + s.planned_minutes, 0);

    return {
      valid: true,
      errors: [],
      enrichedPlan: {
        ...baselinePlan,
        title: aiTitle,
        generation_source: 'ai',
        sessions: validatedSessions,
        total_planned_minutes: totalPlannedMinutes,
        rationale_highlights:
          aiHighlights.length > 0 ? aiHighlights : baselinePlan.rationale_highlights,
        assumptions:
          aiAssumptions.length > 0
            ? Array.from(new Set([...baselinePlan.assumptions, ...aiAssumptions]))
            : baselinePlan.assumptions,
        warnings: Array.from(new Set([...baselinePlan.warnings, ...aiWarnings])),
        recommendations:
          validatedRecommendations.length > 0
            ? validatedRecommendations
            : baselinePlan.recommendations,
      },
    };
  },

  async optimizeSchedule(_userId, candidatePlan) {
    return candidatePlan;
  },
};

export default planOptimizerService;
