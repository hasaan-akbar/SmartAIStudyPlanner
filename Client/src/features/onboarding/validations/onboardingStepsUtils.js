/**
 * Validation, clamping, and live preview calculations for Onboarding Steps 2 & 3:
 * - Subjects Setup (`/onboarding/subjects`)
 * - Study Goals (`/onboarding/goals`)
 */

export const ONBOARDING_SESSION_DURATION_OPTIONS = [
  { value: 25, label: '25 min', subtitle: 'Pomodoro' },
  { value: 45, label: '45 min', subtitle: 'Standard' },
  { value: 60, label: '60 min', subtitle: 'Deep work' },
  { value: 90, label: '90 min', subtitle: 'Extended' },
];

export const ONBOARDING_BREAK_DURATION_OPTIONS = [
  { value: 5, label: '5 min short' },
  { value: 10, label: '10 min balanced' },
  { value: 15, label: '15 min longer' },
];

export const ONBOARDING_PRIORITY_OPTIONS = [
  {
    value: 'balanced',
    label: 'Balanced workload',
    description: 'Distribute study blocks evenly across all active subjects each week.',
  },
  {
    value: 'deadline-first',
    label: 'Deadline-first',
    description: 'Front-load upcoming exams, midterms, and assignment due dates.',
  },
  {
    value: 'difficulty-first',
    label: 'Difficulty-weighted',
    description: 'Reserve extra weekly hours and prime focus slots for challenging courses.',
  },
];

export const DEFAULT_STUDY_GOALS = {
  dailyTargetHours: 3.0,
  weeklyTargetHours: 18,
  sessionDurationMinutes: 45,
  breakDurationMinutes: 10,
  breakRemindersEnabled: true,
  priorityStrategy: 'balanced',
};

export function clampDailyTargetHours(raw) {
  const parsed = Number.parseFloat(String(raw ?? ''));
  if (!Number.isFinite(parsed)) return DEFAULT_STUDY_GOALS.dailyTargetHours;
  const clamped = Math.max(0.5, Math.min(10, parsed));
  return Math.round(clamped * 2) / 2;
}

export function clampWeeklyTargetHours(raw) {
  const parsed = Number.parseInt(String(raw ?? ''), 10);
  if (!Number.isFinite(parsed)) return DEFAULT_STUDY_GOALS.weeklyTargetHours;
  return Math.max(2, Math.min(50, parsed));
}

export function normalizeOnboardingPriority(raw) {
  const normalized = String(raw ?? '').trim().toLowerCase();
  if (normalized === 'deadline-first' || normalized === 'exam-first') return 'deadline-first';
  if (normalized === 'difficulty-first' || normalized === 'difficulty-weighted') {
    return 'difficulty-first';
  }
  return 'balanced';
}

export function normalizeStudyGoalsFromPreferences(prefs) {
  if (!prefs || typeof prefs !== 'object') {
    return { ...DEFAULT_STUDY_GOALS };
  }

  const dailyTargetHours = clampDailyTargetHours(
    prefs.dailyCapacityHours ?? DEFAULT_STUDY_GOALS.dailyTargetHours
  );
  const weeklyTargetHours = clampWeeklyTargetHours(
    prefs.weeklyGoalHours ?? Math.round(dailyTargetHours * 6)
  );
  const rawDuration = Number(prefs.preferredDurationMinutes);
  const sessionDurationMinutes = ONBOARDING_SESSION_DURATION_OPTIONS.some(
    (opt) => opt.value === rawDuration
  )
    ? rawDuration
    : DEFAULT_STUDY_GOALS.sessionDurationMinutes;

  const rawBreak = Number(prefs.breakDurationMinutes);
  const breakDurationMinutes = ONBOARDING_BREAK_DURATION_OPTIONS.some(
    (opt) => opt.value === rawBreak
  )
    ? rawBreak
    : DEFAULT_STUDY_GOALS.breakDurationMinutes;

  return {
    dailyTargetHours,
    weeklyTargetHours,
    sessionDurationMinutes,
    breakDurationMinutes,
    breakRemindersEnabled:
      prefs.breakRemindersEnabled !== undefined
        ? Boolean(prefs.breakRemindersEnabled)
        : DEFAULT_STUDY_GOALS.breakRemindersEnabled,
    priorityStrategy: normalizeOnboardingPriority(prefs.priorityStrategy),
  };
}

/**
 * Computes live summary metrics matching Stitch `onboarding_study_goals/code.html`.
 */
export function computeStudyGoalSummary(goals) {
  const daily = clampDailyTargetHours(goals?.dailyTargetHours);
  const weekly = clampWeeklyTargetHours(goals?.weeklyTargetHours);
  const sessionMins = Number(goals?.sessionDurationMinutes) || 45;
  const breakMins = Number(goals?.breakDurationMinutes) || 10;

  const estimatedWeeklySessions = Math.max(1, Math.round((weekly * 60) / sessionMins));
  const totalCycleMinutes = sessionMins + breakMins;
  const focusPercent = Math.round((sessionMins / totalCycleMinutes) * 100);
  const breakPercent = 100 - focusPercent;

  const priorityOption =
    ONBOARDING_PRIORITY_OPTIONS.find((opt) => opt.value === goals?.priorityStrategy) ||
    ONBOARDING_PRIORITY_OPTIONS[0];

  const exceedsSevenDays = weekly > daily * 7;
  const daysNeeded = Math.min(7, Math.ceil(weekly / daily));
  const paceNote = exceedsSevenDays
    ? `Your weekly target (${weekly} hrs) exceeds 7 days at ${daily.toFixed(
        1
      )} hrs/day. Consider raising your daily target or lowering weekly hours.`
    : `At ${daily.toFixed(1)} hrs per day, your ${weekly} hr weekly goal fits across ${daysNeeded} study ${
        daysNeeded === 1 ? 'day.' : 'days.'
      }`;

  return {
    dailyFormatted: `${daily.toFixed(1)} hrs`,
    weeklyFormatted: `${weekly} hrs`,
    cadenceFormatted: `${sessionMins}m / ${breakMins}m`,
    estimatedWeeklySessions,
    totalCycleMinutes,
    focusPercent,
    breakPercent,
    priorityLabel: priorityOption.label,
    exceedsSevenDays,
    daysNeeded,
    paceNote,
  };
}
