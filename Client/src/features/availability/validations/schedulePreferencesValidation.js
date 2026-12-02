/**
 * Schedule Preferences Validation, Normalization & Serialization (Screen 26)
 * Keeps planner scheduling defaults strictly separate from recurring weekly availability rules
 * while aligning with SRS §11 (`student_profiles` / user preferences) & §12.2 (`GET/PATCH /users/me/preferences`).
 */

export const SESSION_DURATION_OPTIONS = [
  { value: 45, label: '45 minutes (Short sprint)' },
  { value: 60, label: '60 minutes (Standard block)' },
  { value: 90, label: '90 minutes (Deep focus block)' },
  { value: 120, label: '120 minutes (Extended lab/exam prep)' },
];

export const PLANNING_HORIZON_OPTIONS = [
  { value: 7, label: '7 days (1 week)' },
  { value: 14, label: '14 days (2 weeks)' },
  { value: 30, label: '30 days (1 month)' },
];

export const SCHEDULING_PRIORITY_OPTIONS = [
  {
    value: 'exam-first',
    label: 'Exam-First',
    description:
      'Front-loads preparation for exams within 14 days, then overdue and upcoming tasks.',
  },
  {
    value: 'deadline-first',
    label: 'Deadline-First',
    description: 'Orders all tasks strictly by earliest due date and overdue status.',
  },
  {
    value: 'difficulty-first',
    label: 'Difficulty-First',
    description: 'Places Hard subjects into your peak-energy morning availability blocks.',
  },
  {
    value: 'balanced',
    label: 'Balanced',
    description: 'Distributes weekly target hours evenly across all active subjects.',
  },
];

const PRESET_TIMEZONES = [
  { value: 'America/Los_Angeles', label: 'America/Los_Angeles (PST · UTC-08:00)' },
  { value: 'America/Denver', label: 'America/Denver (MST · UTC-07:00)' },
  { value: 'America/Chicago', label: 'America/Chicago (CST · UTC-06:00)' },
  { value: 'America/New_York', label: 'America/New_York (EST · UTC-05:00)' },
  { value: 'Europe/London', label: 'Europe/London (GMT · UTC+00:00)' },
  { value: 'Europe/Berlin', label: 'Europe/Berlin (CET · UTC+01:00)' },
  { value: 'Asia/Karachi', label: 'Asia/Karachi (PKT · UTC+05:00)' },
  { value: 'Asia/Kolkata', label: 'Asia/Kolkata (IST · UTC+05:30)' },
  { value: 'Asia/Singapore', label: 'Asia/Singapore (SGT · UTC+08:00)' },
  { value: 'Asia/Tokyo', label: 'Asia/Tokyo (JST · UTC+09:00)' },
  { value: 'Australia/Sydney', label: 'Australia/Sydney (AEST · UTC+10:00)' },
  { value: 'UTC', label: 'UTC (Coordinated Universal Time)' },
];

export function detectLocalTimezone() {
  try {
    return Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC';
  } catch {
    return 'UTC';
  }
}

export function buildTimezoneOptions(selectedTimezone) {
  const localTz = detectLocalTimezone();
  const list = [...PRESET_TIMEZONES];
  const extras = [localTz, selectedTimezone].filter(Boolean);

  for (const tz of extras) {
    if (!list.some((item) => item.value === tz)) {
      list.unshift({ value: tz, label: `${tz} (Local)` });
    }
  }
  return list;
}

export const DEFAULT_SCHEDULE_PREFERENCES = {
  dailyCapacityHours: 4.5,
  preferredDurationMinutes: 90,
  defaultHorizonDays: 14,
  timezone: detectLocalTimezone(),
  priorityStrategy: 'exam-first',
};

const ALLOWED_DURATIONS = new Set(SESSION_DURATION_OPTIONS.map((o) => o.value));
const ALLOWED_HORIZONS = new Set(PLANNING_HORIZON_OPTIONS.map((o) => o.value));
const ALLOWED_PRIORITIES = new Set(SCHEDULING_PRIORITY_OPTIONS.map((o) => o.value));

export function isValidTimezone(tz) {
  const value = String(tz ?? '').trim();
  if (!value) return false;
  try {
    Intl.DateTimeFormat('en-US', { timeZone: value });
    return true;
  } catch {
    return false;
  }
}

/**
 * Validates Schedule Preferences including cross-field consistency checks:
 * - Daily capacity within [0.5, 12] hours in 0.5h increments
 * - Preferred session duration within supported options AND <= daily capacity
 * - Planning horizon within supported options
 * - Valid IANA timezone & priority strategy
 */
export function validateSchedulePreferences(prefs) {
  const errors = {};
  const cap = Number(prefs?.dailyCapacityHours);
  const duration = Number(prefs?.preferredDurationMinutes);
  const horizon = Number(prefs?.defaultHorizonDays);
  const timezone = String(prefs?.timezone ?? '').trim();
  const priority = String(prefs?.priorityStrategy ?? '').trim();

  if (Number.isNaN(cap) || cap < 0.5 || cap > 12) {
    errors.dailyCapacityHours = 'Enter a daily capacity between 0.5 and 12 hours.';
  } else if (Math.abs(cap * 2 - Math.round(cap * 2)) > 0.001) {
    errors.dailyCapacityHours = 'Daily capacity must be in 0.5-hour increments (e.g., 3.5 or 4.0).';
  }

  if (!ALLOWED_DURATIONS.has(duration)) {
    errors.preferredDurationMinutes = 'Select a supported study block duration (45–120 minutes).';
  } else if (!errors.dailyCapacityHours && duration > cap * 60) {
    errors.preferredDurationMinutes = `Preferred session length (${(duration / 60).toFixed(
      duration % 60 === 0 ? 0 : 1
    )}h) cannot exceed your daily study capacity (${cap}h).`;
  }

  if (!ALLOWED_HORIZONS.has(horizon)) {
    errors.defaultHorizonDays = 'Select a supported planning horizon (7, 14, or 30 days).';
  }

  if (!isValidTimezone(timezone)) {
    errors.timezone = 'Select a valid IANA timezone.';
  }

  if (!ALLOWED_PRIORITIES.has(priority)) {
    errors.priorityStrategy = 'Select a valid scheduling priority strategy.';
  }

  return {
    isValid: Object.keys(errors).length === 0,
    errors,
  };
}

/**
 * Evaluates non-blocking advisories when scheduling preferences conflict with current weekly availability.
 */
export function evaluateAvailabilityConflicts(prefs, availabilitySummary) {
  if (!availabilitySummary || !availabilitySummary.loaded) return [];

  const advisories = [];
  if (availabilitySummary.activeDays === 0) {
    advisories.push(
      'You currently have 0 active study days configured in Weekly Availability. Enable at least one day so the AI planner can generate sessions.'
    );
    return advisories;
  }

  const cap = Number(prefs?.dailyCapacityHours);
  if (
    !Number.isNaN(cap) &&
    availabilitySummary.maxDayWindowHours > 0 &&
    cap > availabilitySummary.maxDayWindowHours
  ) {
    advisories.push(
      `Your daily capacity cap (${cap}h) is higher than your longest single-day availability window (${availabilitySummary.maxDayWindowHours.toFixed(
        1
      )}h). The planner will still stay strictly within your declared availability windows (SRS BR-03).`
    );
  }

  const durHours = Number(prefs?.preferredDurationMinutes) / 60;
  if (
    !Number.isNaN(durHours) &&
    availabilitySummary.longestSingleBlockHours > 0 &&
    durHours > availabilitySummary.longestSingleBlockHours
  ) {
    advisories.push(
      `Your preferred block length (${prefs.preferredDurationMinutes} min) is longer than your longest continuous availability window (${Math.round(
        availabilitySummary.longestSingleBlockHours * 60
      )} min), so blocks will be automatically shortened to fit.`
    );
  }

  return advisories;
}

export function normalizeSchedulePreferences(rawPayload) {
  const root =
    rawPayload && typeof rawPayload === 'object'
      ? rawPayload.preferences && typeof rawPayload.preferences === 'object'
        ? rawPayload.preferences
        : rawPayload.schedule_preferences && typeof rawPayload.schedule_preferences === 'object'
          ? rawPayload.schedule_preferences
          : rawPayload
      : null;

  if (!root || typeof root !== 'object') return null;

  const rawCapMinutes =
    root.daily_study_goal_minutes ??
    root.dailyStudyGoalMinutes ??
    root.daily_capacity_minutes ??
    root.dailyCapacityMinutes;
  const rawCapHours = root.daily_capacity_hours ?? root.dailyCapacityHours;

  let dailyCapacityHours = DEFAULT_SCHEDULE_PREFERENCES.dailyCapacityHours;
  if (rawCapHours !== undefined && rawCapHours !== null && !Number.isNaN(Number(rawCapHours))) {
    dailyCapacityHours = Number(rawCapHours);
  } else if (
    rawCapMinutes !== undefined &&
    rawCapMinutes !== null &&
    !Number.isNaN(Number(rawCapMinutes)) &&
    Number(rawCapMinutes) > 0
  ) {
    dailyCapacityHours = Number((Number(rawCapMinutes) / 60).toFixed(1));
  }

  const rawDuration = Number(
    root.preferred_session_minutes ??
      root.preferredSessionMinutes ??
      root.preferred_duration_minutes ??
      root.preferredDurationMinutes
  );
  const preferredDurationMinutes = ALLOWED_DURATIONS.has(rawDuration)
    ? rawDuration
    : DEFAULT_SCHEDULE_PREFERENCES.preferredDurationMinutes;

  const rawHorizon = Number(
    root.default_horizon_days ??
      root.defaultHorizonDays ??
      root.planning_horizon_days ??
      root.planningHorizonDays
  );
  const defaultHorizonDays = ALLOWED_HORIZONS.has(rawHorizon)
    ? rawHorizon
    : DEFAULT_SCHEDULE_PREFERENCES.defaultHorizonDays;

  const rawTz = String(root.timezone ?? '').trim();
  const timezone = isValidTimezone(rawTz) ? rawTz : DEFAULT_SCHEDULE_PREFERENCES.timezone;

  const rawPriority = String(
    root.scheduling_priority ?? root.schedulingPriority ?? root.priority_strategy ?? root.priorityStrategy ?? ''
  )
    .trim()
    .toLowerCase();
  const priorityStrategy = ALLOWED_PRIORITIES.has(rawPriority)
    ? rawPriority
    : DEFAULT_SCHEDULE_PREFERENCES.priorityStrategy;

  const rawWeeklyGoal = root.weekly_study_goal_hours ?? root.weeklyStudyGoalHours ?? root.weeklyGoalHours;
  const parsedWeeklyGoal =
    rawWeeklyGoal !== undefined && rawWeeklyGoal !== null && !Number.isNaN(Number(rawWeeklyGoal))
      ? Number(rawWeeklyGoal)
      : undefined;

  const rawBreakMins = root.break_duration_minutes ?? root.breakDurationMinutes;
  const parsedBreakMins =
    rawBreakMins !== undefined && rawBreakMins !== null && !Number.isNaN(Number(rawBreakMins))
      ? Number(rawBreakMins)
      : undefined;

  const rawBreakReminders = root.break_reminders_enabled ?? root.breakRemindersEnabled;
  const parsedBreakReminders =
    rawBreakReminders !== undefined && rawBreakReminders !== null
      ? Boolean(rawBreakReminders)
      : undefined;

  const rawSubjectPrefs = root.subject_study_preferences ?? root.subjectStudyPreferences;
  const parsedSubjectPrefs =
    rawSubjectPrefs && typeof rawSubjectPrefs === 'object' && !Array.isArray(rawSubjectPrefs)
      ? rawSubjectPrefs
      : undefined;

  return {
    dailyCapacityHours,
    preferredDurationMinutes: rawDuration === 25 ? 25 : preferredDurationMinutes,
    defaultHorizonDays,
    timezone,
    priorityStrategy,
    ...(parsedWeeklyGoal !== undefined ? { weeklyGoalHours: parsedWeeklyGoal } : {}),
    ...(parsedBreakMins !== undefined ? { breakDurationMinutes: parsedBreakMins } : {}),
    ...(parsedBreakReminders !== undefined ? { breakRemindersEnabled: parsedBreakReminders } : {}),
    ...(parsedSubjectPrefs !== undefined ? { subjectPreferences: parsedSubjectPrefs } : {}),
  };
}

export function serializeSchedulePreferences(prefs) {
  const dailyCapacityHours = Number(prefs.dailyCapacityHours);
  const dailyStudyGoalMinutes = Math.round(dailyCapacityHours * 60);

  const payload = {
    daily_capacity_hours: dailyCapacityHours,
    daily_study_goal_minutes: dailyStudyGoalMinutes,
    preferred_session_minutes: Number(prefs.preferredDurationMinutes),
    default_horizon_days: Number(prefs.defaultHorizonDays),
    timezone: String(prefs.timezone).trim(),
    scheduling_priority: String(prefs.priorityStrategy).trim(),
  };

  if (prefs.weeklyGoalHours !== undefined && prefs.weeklyGoalHours !== null) {
    const weekly = Number(prefs.weeklyGoalHours);
    if (Number.isFinite(weekly)) {
      payload.weekly_study_goal_hours = weekly;
    }
  }

  if (prefs.breakDurationMinutes !== undefined && prefs.breakDurationMinutes !== null) {
    const brk = Number(prefs.breakDurationMinutes);
    if (Number.isFinite(brk)) {
      payload.break_duration_minutes = brk;
    }
  }

  if (prefs.breakRemindersEnabled !== undefined) {
    payload.break_reminders_enabled = Boolean(prefs.breakRemindersEnabled);
  }

  if (prefs.subjectPreferences && typeof prefs.subjectPreferences === 'object') {
    payload.subject_study_preferences = prefs.subjectPreferences;
  }

  return payload;
}
