import {
  isValidCalendarDate,
  validateWeeklySchedule,
} from '../../availability/validations/availabilityValidation.js';

/**
 * Pure Study Planner Configuration validation, date math, constraint analysis,
 * and SRS §12.2 (`POST /api/v1/plans/generate`) payload serialization utilities.
 */

export const HORIZON_PRESET_OPTIONS = [
  { value: '7', label: '7 days' },
  { value: '14', label: '14 days' },
  { value: 'custom', label: 'Custom' },
];

export const PLANNER_SESSION_DURATION_OPTIONS = [
  { value: 25, label: '25 min (Pomodoro)' },
  { value: 45, label: '45 min (Standard)' },
  { value: 60, label: '60 min (Deep work)' },
  { value: 90, label: '90 min (Extended)' },
  { value: 120, label: '120 min (Extended lab/exam prep)' },
];

export const PLANNER_PRIORITY_OPTIONS = [
  {
    value: 'exam-first',
    label: 'Exam & Deadline-first',
    optionLabel: 'Exam & Deadline-first (front-load upcoming exams)',
  },
  {
    value: 'deadline-first',
    label: 'Deadline-first',
    optionLabel: 'Deadline-first (strictly by earliest due date)',
  },
  {
    value: 'balanced',
    label: 'Balanced workload',
    optionLabel: 'Balanced workload across subjects',
  },
  {
    value: 'difficulty-first',
    label: 'Difficulty-weighted',
    optionLabel: 'Difficulty-weighted allocation',
  },
];

const ALLOWED_DURATIONS = new Set(PLANNER_SESSION_DURATION_OPTIONS.map((d) => d.value));
const ALLOWED_PRIORITIES = new Set(PLANNER_PRIORITY_OPTIONS.map((p) => p.value));

export function toIsoDateString(date = new Date()) {
  const d = date instanceof Date ? date : new Date(date);
  if (Number.isNaN(d.getTime())) return '';
  const pad = (n) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

export function computeEndDateFromHorizon(startDateStr, horizonDays) {
  if (!isValidCalendarDate(startDateStr)) return startDateStr;
  const [y, m, d] = startDateStr.split('-').map(Number);
  const end = new Date(y, m - 1, d);
  end.setDate(end.getDate() + Math.max(1, Number(horizonDays || 14)) - 1);
  return toIsoDateString(end);
}

export function calculateHorizonDays(startDateStr, endDateStr) {
  if (!isValidCalendarDate(startDateStr) || !isValidCalendarDate(endDateStr)) {
    return Number.NaN;
  }
  const [sy, sm, sd] = startDateStr.split('-').map(Number);
  const [ey, em, ed] = endDateStr.split('-').map(Number);
  const startUtc = Date.UTC(sy, sm - 1, sd);
  const endUtc = Date.UTC(ey, em - 1, ed);
  return Math.round((endUtc - startUtc) / 86400000) + 1;
}

export function formatShortDate(dateStr) {
  if (!isValidCalendarDate(dateStr)) return dateStr || '';
  const [y, m, d] = dateStr.split('-').map(Number);
  return new Intl.DateTimeFormat('en-US', { month: 'short', day: 'numeric' }).format(
    new Date(y, m - 1, d)
  );
}

export function summarizePlannerAvailability(schedule, exceptions = []) {
  if (!Array.isArray(schedule) || schedule.length === 0) {
    return {
      loaded: false,
      activeDays: 0,
      activeDayLabels: [],
      weeklyHours: 0,
      exceptionCount: 0,
      summaryText: 'No recurring weekly availability configured yet.',
    };
  }

  const validation = validateWeeklySchedule(schedule);
  const activeDayLabels = schedule.filter((d) => d.available).map((d) => d.short);
  const rangeHint =
    activeDayLabels.length > 1
      ? ` (${activeDayLabels[0]}–${activeDayLabels[activeDayLabels.length - 1]})`
      : activeDayLabels.length === 1
        ? ` (${activeDayLabels[0]})`
        : '';

  return {
    loaded: true,
    activeDays: validation.activeDays,
    activeDayLabels,
    weeklyHours: validation.totalWeeklyCapacityHours,
    exceptionCount: Array.isArray(exceptions) ? exceptions.length : 0,
    summaryText:
      validation.activeDays > 0
        ? `${validation.activeDays} active ${validation.activeDays === 1 ? 'day' : 'days'}${rangeHint} · ${validation.totalWeeklyCapacityHours.toFixed(1)} hrs/wk`
        : '0 active days configured',
  };
}

export function getPriorityLabel(priorityValue) {
  return (
    PLANNER_PRIORITY_OPTIONS.find((p) => p.value === priorityValue)?.label ||
    'Exam & Deadline-first'
  );
}

/**
 * Validates Study Planner configuration & evaluates blocking errors vs. capacity warnings.
 */
export function validatePlannerConfiguration({
  startDate,
  endDate,
  selectedSubjectIds = [],
  subjects = [],
  dailyCapacityHours,
  sessionDurationMinutes,
  priorityMode,
  availabilitySummary,
}) {
  const days = calculateHorizonDays(startDate, endDate);
  const selectedSet = new Set((Array.isArray(selectedSubjectIds) ? selectedSubjectIds : []).map(String));
  const selectedSubjects = (Array.isArray(subjects) ? subjects : []).filter((s) =>
    selectedSet.has(String(s.id))
  );
  const requiredWeeklyHours = selectedSubjects.reduce(
    (sum, subj) => sum + (Number(subj.weeklyTargetHours ?? (subj.targetMinutes || 0) / 60) || 0),
    0
  );

  const cap = Number(dailyCapacityHours);
  const duration = Number(sessionDurationMinutes);

  // Hard blocking validation checks
  if (!isValidCalendarDate(startDate) || !isValidCalendarDate(endDate) || Number.isNaN(days) || days < 1) {
    return {
      status: 'blocked',
      canGenerate: false,
      days,
      requiredWeeklyHours,
      issue: {
        severity: 'error',
        title: 'Invalid date range',
        description: 'End date must be a valid calendar date on or after the start date.',
      },
    };
  }

  if (days > 90) {
    return {
      status: 'blocked',
      canGenerate: false,
      days,
      requiredWeeklyHours,
      issue: {
        severity: 'error',
        title: 'Horizon exceeds maximum window',
        description: 'Choose a planning horizon between 1 and 90 days.',
      },
    };
  }

  if (!Array.isArray(subjects) || subjects.length === 0) {
    return {
      status: 'blocked',
      canGenerate: false,
      days,
      requiredWeeklyHours,
      issue: {
        severity: 'error',
        title: 'Insufficient academic data',
        description:
          'Add at least one active subject in My Subjects before generating an AI study plan draft.',
      },
    };
  }

  if (selectedSubjects.length === 0) {
    return {
      status: 'blocked',
      canGenerate: false,
      days,
      requiredWeeklyHours,
      issue: {
        severity: 'error',
        title: 'Missing subjects',
        description: 'Select at least one subject to include in your study plan.',
      },
    };
  }

  if (Number.isNaN(cap) || cap < 0.5 || cap > 12) {
    return {
      status: 'blocked',
      canGenerate: false,
      days,
      requiredWeeklyHours,
      issue: {
        severity: 'error',
        title: 'Invalid daily study capacity',
        description: 'Enter a daily study capacity between 0.5 and 12.0 hours.',
      },
    };
  }

  if (!ALLOWED_DURATIONS.has(duration)) {
    return {
      status: 'blocked',
      canGenerate: false,
      days,
      requiredWeeklyHours,
      issue: {
        severity: 'error',
        title: 'Unsupported session duration',
        description: 'Select a valid study session duration between 25 and 120 minutes.',
      },
    };
  }

  if (duration > cap * 60) {
    return {
      status: 'blocked',
      canGenerate: false,
      days,
      requiredWeeklyHours,
      issue: {
        severity: 'error',
        title: 'Session length exceeds daily cap',
        description: `Preferred session duration (${duration} min) exceeds your ${cap.toFixed(
          1
        )} hrs/day study capacity.`,
      },
    };
  }

  if (!ALLOWED_PRIORITIES.has(priorityMode)) {
    return {
      status: 'blocked',
      canGenerate: false,
      days,
      requiredWeeklyHours,
      issue: {
        severity: 'error',
        title: 'Invalid priority strategy',
        description: 'Select a supported planning priority preference.',
      },
    };
  }

  if (availabilitySummary?.loaded && availabilitySummary.activeDays === 0) {
    return {
      status: 'blocked',
      canGenerate: false,
      days,
      requiredWeeklyHours,
      issue: {
        severity: 'error',
        title: 'No study availability configured',
        description:
          'Enable at least one available day in Weekly Availability before generating a study plan.',
      },
    };
  }

  // Soft feasibility check (SRS BR-03 & Stitch capacity constraint check)
  const effectiveActiveDays =
    availabilitySummary?.loaded && availabilitySummary.activeDays > 0
      ? availabilitySummary.activeDays
      : 6;
  const effectiveWeeklyCapacity =
    availabilitySummary?.loaded && availabilitySummary.weeklyHours > 0
      ? Math.min(availabilitySummary.weeklyHours, cap * effectiveActiveDays)
      : cap * effectiveActiveDays;

  if (requiredWeeklyHours > 0 && effectiveWeeklyCapacity + 0.01 < requiredWeeklyHours) {
    return {
      status: 'warning',
      canGenerate: true,
      days,
      requiredWeeklyHours,
      effectiveWeeklyCapacity,
      issue: {
        severity: 'warning',
        title: 'Infeasible capacity constraint',
        description: `Selected courses target ${requiredWeeklyHours.toFixed(
          1
        )} hrs/wk, while ${cap.toFixed(
          1
        )} hrs/day across ${effectiveActiveDays} active days provides ${effectiveWeeklyCapacity.toFixed(
          1
        )} hrs/wk. The planner may leave lower-priority hours unscheduled.`,
      },
    };
  }

  return {
    status: 'ready',
    canGenerate: true,
    days,
    requiredWeeklyHours,
    effectiveWeeklyCapacity,
    issue: null,
  };
}

/**
 * Serializes planner configuration inputs for POST /api/v1/plans/generate (SRS §12.2).
 */
export function serializePlanGenerationPayload({
  horizonPreset,
  startDate,
  endDate,
  selectedSubjectIds,
  selectedTaskIds,
  selectedExamIds,
  dailyCapacityHours,
  sessionDurationMinutes,
  priorityMode,
  timezone,
}) {
  const days = calculateHorizonDays(startDate, endDate);
  return {
    horizon_preset: horizonPreset,
    horizon_days: Number.isNaN(days) ? 14 : days,
    start_date: startDate,
    end_date: endDate,
    subject_ids: (selectedSubjectIds || []).map(String),
    task_ids: (selectedTaskIds || []).map(String),
    exam_ids: (selectedExamIds || []).map(String),
    daily_capacity_hours: Number(dailyCapacityHours),
    daily_capacity_minutes: Math.round(Number(dailyCapacityHours) * 60),
    preferred_session_minutes: Number(sessionDurationMinutes),
    priority_strategy: priorityMode,
    timezone: timezone || 'UTC',
  };
}

function normalizeProposedSession(raw, idx = 0) {
  if (!raw || typeof raw !== 'object') return null;
  const id = raw.id ?? raw.session_id ?? raw.sessionId ?? `draft-sess-${idx}`;
  const plannedMinutes =
    Number(raw.planned_minutes ?? raw.plannedMinutes ?? raw.duration_minutes ?? raw.durationMinutes ?? 0) ||
    0;
  const startsAt = raw.starts_at ?? raw.startsAt ?? null;
  const endsAt = raw.ends_at ?? raw.endsAt ?? null;
  const subjectCode = String(raw.subject_code ?? raw.subjectCode ?? raw.subject?.code ?? '').trim();
  const subjectName = String(raw.subject_name ?? raw.subjectName ?? raw.subject?.name ?? '').trim();
  const subjectLabel = subjectCode || subjectName || '';
  const title = String(raw.title ?? raw.topic ?? 'Study Session').trim();

  return {
    id: String(id),
    title,
    subjectLabel,
    displayTitle: subjectLabel ? `${subjectLabel} · ${title}` : title,
    startsAt,
    endsAt,
    plannedMinutes,
  };
}

function normalizeUnscheduledItem(raw, idx = 0) {
  if (!raw || typeof raw !== 'object') return null;
  const id = raw.id ?? raw.task_id ?? raw.taskId ?? `unsched-${idx}`;
  const title = String(raw.title ?? raw.name ?? 'Unscheduled task').trim();
  const subjectLabel = String(raw.subject_code ?? raw.subjectCode ?? raw.subject_name ?? '').trim();
  const estimatedMinutes = Number(raw.estimated_minutes ?? raw.estimatedMinutes ?? 0) || 0;
  const reason = String(
    raw.reason ?? raw.message ?? 'Insufficient remaining availability within your daily study cap.'
  ).trim();

  return {
    id: String(id),
    title,
    subjectLabel,
    estimatedMinutes,
    reason,
  };
}

export function formatPlannedHoursLabel(totalMinutes) {
  const mins = Number(totalMinutes) || 0;
  if (mins <= 0) return '0.0 hours';
  const hrs = mins / 60;
  return `${hrs.toFixed(1)} ${hrs === 1 ? 'hour' : 'hours'}`;
}

export function formatDurationShort(minutes) {
  const mins = Math.max(0, Math.round(Number(minutes) || 0));
  const hrs = Math.floor(mins / 60);
  const rem = mins % 60;
  if (hrs > 0 && rem > 0) return `${hrs}h ${rem}m`;
  if (hrs > 0) return `${hrs}h`;
  return `${rem}m`;
}

export function formatSessionScheduleLine(startsAt, endsAt) {
  if (!startsAt) return 'Scheduled time pending';
  const start = new Date(startsAt);
  if (Number.isNaN(start.getTime())) return 'Scheduled time pending';
  const dayFmt = new Intl.DateTimeFormat('en-US', {
    weekday: 'short',
    month: 'short',
    day: 'numeric',
  });
  const timeFmt = new Intl.DateTimeFormat('en-US', {
    hour: 'numeric',
    minute: '2-digit',
  });
  const end = endsAt ? new Date(endsAt) : null;
  const endPart = end && !Number.isNaN(end.getTime()) ? ` – ${timeFmt.format(end)}` : '';
  return `${dayFmt.format(start)} · ${timeFmt.format(start)}${endPart}`;
}

export function createGenerationIdempotencyKey() {
  const rand = Math.random().toString(36).slice(2, 10);
  return `plan-gen-${Date.now()}-${rand}`;
}

/**
 * Maps real backend generation status/stage to the 3 visual checklist steps.
 * Never advances steps artificially without backend stage feedback.
 */
export function deriveGenerationSteps({ lifecycleState, backendStage }) {
  const stage = String(backendStage ?? '').trim().toLowerCase();

  let activeIndex = 0;
  if (lifecycleState === 'succeeded') {
    activeIndex = 3;
  } else if (stage === 'finalizing' || stage === 'preparing_sessions' || stage === 'sessions') {
    activeIndex = 2;
  } else if (stage === 'scheduling' || stage === 'checking_deadlines' || stage === 'processing') {
    activeIndex = 1;
  } else if (lifecycleState === 'processing' && stage) {
    activeIndex = 1;
  } else {
    activeIndex = 0;
  }

  const definitions = [
    { key: 'availability', label: 'Reviewing weekly availability & daily study capacity' },
    { key: 'deadlines', label: 'Checking task deadlines and upcoming exam dates' },
    { key: 'sessions', label: 'Preparing suggested study sessions for your review' },
  ];

  return definitions.map((step, idx) => ({
    ...step,
    state: idx < activeIndex ? 'done' : idx === activeIndex ? 'active' : 'waiting',
  }));
}

export function normalizeGeneratedPlanResponse(rawPayload) {
  const root =
    rawPayload && typeof rawPayload === 'object'
      ? rawPayload.plan && typeof rawPayload.plan === 'object'
        ? rawPayload.plan
        : rawPayload.data && typeof rawPayload.data === 'object'
          ? rawPayload.data
          : rawPayload
      : null;

  if (!root || typeof root !== 'object') return null;

  const id = root.id ?? root.plan_id ?? root.planId ?? null;
  const jobId = root.job_id ?? root.jobId ?? root.generation_id ?? root.generationId ?? null;
  const requestId = root.request_id ?? root.requestId ?? rawPayload?.requestId ?? null;
  const rawStatus = String(root.status ?? 'draft').trim().toLowerCase();

  const rawSessions = Array.isArray(root.sessions)
    ? root.sessions
    : Array.isArray(root.proposed_sessions)
      ? root.proposed_sessions
      : [];
  const sessions = rawSessions.map(normalizeProposedSession).filter(Boolean);

  const rawUnscheduled = Array.isArray(root.unscheduled_items)
    ? root.unscheduled_items
    : Array.isArray(root.unscheduledItems)
      ? root.unscheduledItems
      : Array.isArray(root.unscheduled_tasks)
        ? root.unscheduled_tasks
        : [];
  const unscheduledItems = rawUnscheduled.map(normalizeUnscheduledItem).filter(Boolean);

  const totalPlannedMinutes =
    Number(root.total_planned_minutes ?? root.totalPlannedMinutes ?? 0) ||
    sessions.reduce((sum, s) => sum + (s.plannedMinutes || 0), 0);

  const rawProgress = root.progress_percent ?? root.progressPercent ?? root.progress;
  const progressPercent =
    rawProgress !== undefined && rawProgress !== null && !Number.isNaN(Number(rawProgress))
      ? Math.max(0, Math.min(100, Math.round(Number(rawProgress))))
      : null;

  const warnings = (Array.isArray(root.warnings) ? root.warnings : [])
    .map((w) => (typeof w === 'string' ? w.trim() : String(w?.message ?? w?.text ?? '').trim()))
    .filter(Boolean);

  const isAsyncInProgress =
    rawStatus === 'pending' || rawStatus === 'queued' || rawStatus === 'processing';

  return {
    id: id !== null && id !== undefined ? String(id) : null,
    jobId: jobId !== null && jobId !== undefined ? String(jobId) : null,
    requestId: requestId !== null && requestId !== undefined ? String(requestId) : null,
    title: String(root.title ?? 'Generated Study Plan Draft').trim(),
    status: rawStatus,
    isAsyncInProgress,
    stage: String(root.stage ?? root.current_stage ?? root.currentStage ?? '').trim(),
    stageMessage: String(root.stage_message ?? root.stageMessage ?? '').trim(),
    progressPercent,
    generationSource: String(root.generation_source ?? root.generationSource ?? 'ai')
      .trim()
      .toLowerCase(),
    versionNo: Number(root.version_no ?? root.versionNo ?? 1) || 1,
    sessions,
    sessionCount:
      sessions.length > 0
        ? sessions.length
        : Number(root.session_count ?? root.sessionCount ?? 0) || 0,
    totalPlannedMinutes,
    unscheduledItems,
    unscheduledCount:
      unscheduledItems.length > 0
        ? unscheduledItems.length
        : Number(root.unscheduled_count ?? root.unscheduledCount ?? 0) || 0,
    warnings,
  };
}
