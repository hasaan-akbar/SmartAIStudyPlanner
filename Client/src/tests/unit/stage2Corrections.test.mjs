import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { getAuthorizedRedirectPath } from '../../features/auth/services/authService.js';
import { sanitizeReturnPath } from '../../features/auth/services/sessionGuard.js';
import {
  normalizeSchedulePreferences,
  serializeSchedulePreferences,
} from '../../features/availability/validations/schedulePreferencesValidation.js';
import {
  clampDailyTargetHours,
  clampWeeklyTargetHours,
  computeStudyGoalSummary,
  normalizeStudyGoalsFromPreferences,
} from '../../features/onboarding/validations/onboardingStepsUtils.js';
import {
  buildInitialAcademicPreferences,
  formatAcademicPeriodRange,
  parseAcademicPeriodDates,
  validateAcademicPreferencesForm,
} from '../../features/profile/validations/academicPreferencesUtils.js';
import {
  normalizeTask,
  normalizeTasksResponse,
} from '../../features/tasks/services/tasksService.js';

test('HIGH-01: academicPreferencesUtils parses period ranges and validates form constraints', () => {
  const parsed = parseAcademicPeriodDates('2026-09-02 to 2026-12-18');
  assert.equal(parsed.periodStart, '2026-09-02');
  assert.equal(parsed.periodEnd, '2026-12-18');
  assert.equal(
    formatAcademicPeriodRange('2026-09-02', '2026-12-18'),
    '2026-09-02 to 2026-12-18'
  );

  const valid = validateAcademicPreferencesForm({
    institutionName: 'University of Washington',
    degreeProgram: 'B.S. Computer Science',
    periodStart: '2026-09-02',
    periodEnd: '2026-12-18',
    weeklyGoalHours: 20,
    dailyCapacityHours: 4.5,
    preferredDurationMinutes: 90,
  });
  assert.equal(valid.isValid, true);

  const invalid = validateAcademicPreferencesForm({
    institutionName: '',
    degreeProgram: '',
    periodStart: '2026-12-18',
    periodEnd: '2026-09-02',
    weeklyGoalHours: 90,
    dailyCapacityHours: 1,
    preferredDurationMinutes: 120,
  });
  assert.equal(invalid.isValid, false);
  assert.ok(invalid.errors.institutionName);
  assert.ok(invalid.errors.degreeProgram);
  assert.ok(invalid.errors.period);
  assert.ok(invalid.errors.weeklyGoalHours);
  assert.ok(invalid.errors.preferredDurationMinutes);

  const hydrated = buildInitialAcademicPreferences({
    academicProfile: {
      institutionName: 'MIT',
      degreeProgram: 'CS',
      currentSemester: 'Fall 2026',
      academicPeriod: '2026-09-01 – 2026-12-15',
    },
    schedulePreferences: {
      weeklyGoalHours: 24,
      dailyCapacityHours: 4,
      preferredDurationMinutes: 60,
      defaultHorizonDays: 30,
      priorityStrategy: 'balanced',
    },
  });
  assert.equal(hydrated.periodStart, '2026-09-01');
  assert.equal(hydrated.periodEnd, '2026-12-15');
  assert.equal(hydrated.weeklyGoalHours, 24);
  assert.equal(hydrated.defaultHorizonDays, 30);
});

test('HIGH-02: onboardingStepsUtils clamps targets, maps preferences, and calculates live summary', () => {
  assert.equal(clampDailyTargetHours(0.1), 0.5);
  assert.equal(clampDailyTargetHours(15), 10);
  assert.equal(clampWeeklyTargetHours(1), 2);
  assert.equal(clampWeeklyTargetHours(99), 50);

  const goals = normalizeStudyGoalsFromPreferences({
    dailyCapacityHours: 3.0,
    weeklyGoalHours: 18,
    preferredDurationMinutes: 45,
    breakDurationMinutes: 10,
    breakRemindersEnabled: true,
    priorityStrategy: 'balanced',
  });

  const summary = computeStudyGoalSummary(goals);
  assert.equal(summary.dailyFormatted, '3.0 hrs');
  assert.equal(summary.weeklyFormatted, '18 hrs');
  assert.equal(summary.cadenceFormatted, '45m / 10m');
  assert.equal(summary.estimatedWeeklySessions, 24);
  assert.equal(summary.totalCycleMinutes, 55);
  assert.equal(summary.focusPercent, 82);
  assert.equal(summary.breakPercent, 18);
  assert.equal(summary.exceedsSevenDays, false);
  assert.equal(summary.daysNeeded, 6);

  const overloaded = computeStudyGoalSummary({
    ...goals,
    dailyTargetHours: 2,
    weeklyTargetHours: 20,
  });
  assert.equal(overloaded.exceedsSevenDays, true);
  assert.match(overloaded.paceNote, /exceeds 7 days/i);
});

test('schedulePreferencesValidation preserves optional weekly goal, break, and subject preference fields', () => {
  const normalized = normalizeSchedulePreferences({
    daily_capacity_hours: 4,
    weekly_study_goal_hours: 22,
    preferred_session_minutes: 25,
    break_duration_minutes: 5,
    break_reminders_enabled: false,
    default_horizon_days: 14,
    timezone: 'UTC',
    scheduling_priority: 'balanced',
    subject_study_preferences: { s1: true, s2: false },
  });

  assert.equal(normalized.weeklyGoalHours, 22);
  assert.equal(normalized.preferredDurationMinutes, 25);
  assert.equal(normalized.breakDurationMinutes, 5);
  assert.equal(normalized.breakRemindersEnabled, false);
  assert.deepEqual(normalized.subjectPreferences, { s1: true, s2: false });

  const serialized = serializeSchedulePreferences(normalized);
  assert.equal(serialized.weekly_study_goal_hours, 22);
  assert.equal(serialized.break_duration_minutes, 5);
  assert.equal(serialized.break_reminders_enabled, false);
  assert.deepEqual(serialized.subject_study_preferences, { s1: true, s2: false });
});

test('HIGH-03: billingService uses GET /billing/plans per SRS §12.2 and does not collide with plannerService GET /plans', () => {
  const billingSrc = readFileSync(
    new URL('../../features/billing/services/billingService.js', import.meta.url),
    'utf8'
  );
  const plannerSrc = readFileSync(
    new URL('../../features/planner/services/plannerService.js', import.meta.url),
    'utf8'
  );

  assert.match(billingSrc, /httpClient\.get\('\/billing\/plans'/);
  assert.doesNotMatch(billingSrc, /httpClient\.get\('\/plans'/);
  assert.match(plannerSrc, /httpClient\.get\('\/plans'/);
});

test('MED-01: normalizeTask supports deterministic reference clock and safe list mapping', () => {
  const fixedNow = new Date('2026-11-28T12:00:00.000Z');
  const futureTask = normalizeTask(
    {
      id: 't-future',
      title: 'Upcoming Assignment',
      due_at: '2026-11-30T23:59:00.000Z',
      status: 'pending',
    },
    { now: fixedNow }
  );
  assert.equal(futureTask.isOverdue, false);

  const overdueTask = normalizeTask(
    {
      id: 't-past',
      title: 'Past Assignment',
      due_at: '2026-11-25T23:59:00.000Z',
      status: 'pending',
    },
    { now: fixedNow }
  );
  assert.equal(overdueTask.isOverdue, true);

  // Verify normalizeTasksResponse maps cleanly without passing map index as options
  const mapped = normalizeTasksResponse([
    { id: '1', title: 'Task A', status: 'completed', due_at: '2020-01-01T00:00:00.000Z' },
    { id: '2', title: 'Task B', status: 'pending', due_at: '2099-01-01T00:00:00.000Z' },
  ]);
  assert.equal(mapped.length, 2);
  assert.equal(mapped[0].isOverdue, false);
  assert.equal(mapped[1].isOverdue, false);
});

test('CRIT-01: ProtectedRoute return path sanitization prevents redirect loops and preserves destinations', () => {
  assert.equal(sanitizeReturnPath('/settings/academic'), '/settings/academic');
  assert.equal(sanitizeReturnPath('/onboarding/subjects?revisit=true'), '/onboarding/subjects?revisit=true');
  assert.equal(sanitizeReturnPath('/login'), null);
  assert.equal(sanitizeReturnPath('/session-expired'), null);
  assert.equal(sanitizeReturnPath('/unauthorized'), null);
  assert.equal(sanitizeReturnPath('https://evil.example/phish'), null);

  const student = { role: 'STUDENT', onboardingCompleted: true };
  assert.equal(getAuthorizedRedirectPath(student, '/settings/academic'), '/settings/academic');
  assert.equal(getAuthorizedRedirectPath(student, '/exams/42/edit'), '/exams/42/edit');
  assert.equal(getAuthorizedRedirectPath(student, '/admin/users'), '/dashboard');

  const newStudent = { role: 'STUDENT', onboardingCompleted: false };
  assert.equal(getAuthorizedRedirectPath(newStudent, '/dashboard'), '/onboarding');

  const admin = { role: 'ADMIN', onboardingCompleted: true };
  assert.equal(getAuthorizedRedirectPath(admin, '/admin/plans'), '/admin/plans');
  assert.equal(getAuthorizedRedirectPath(admin, '/dashboard'), '/admin');
});
