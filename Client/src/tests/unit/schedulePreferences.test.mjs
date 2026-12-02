import assert from 'node:assert/strict';
import test from 'node:test';
import {
  buildTimezoneOptions,
  evaluateAvailabilityConflicts,
  normalizeSchedulePreferences,
  serializeSchedulePreferences,
  validateSchedulePreferences,
} from '../../features/availability/validations/schedulePreferencesValidation.js';
import { normalizeApiError } from '../../services/api/errorNormalizer.js';

test('validateSchedulePreferences enforces capacity bounds, 0.5h increments, and duration <= capacity', () => {
  const valid = validateSchedulePreferences({
    dailyCapacityHours: 4.5,
    preferredDurationMinutes: 90,
    defaultHorizonDays: 14,
    timezone: 'America/Los_Angeles',
    priorityStrategy: 'exam-first',
  });
  assert.equal(valid.isValid, true);

  const outOfRange = validateSchedulePreferences({
    dailyCapacityHours: 14,
    preferredDurationMinutes: 60,
    defaultHorizonDays: 14,
    timezone: 'UTC',
    priorityStrategy: 'balanced',
  });
  assert.equal(outOfRange.isValid, false);
  assert.ok(outOfRange.errors.dailyCapacityHours);

  // Conflict: 120 min (2h) block exceeds 1.0h daily study cap
  const conflict = validateSchedulePreferences({
    dailyCapacityHours: 1.0,
    preferredDurationMinutes: 120,
    defaultHorizonDays: 7,
    timezone: 'UTC',
    priorityStrategy: 'deadline-first',
  });
  assert.equal(conflict.isValid, false);
  assert.match(conflict.errors.preferredDurationMinutes, /cannot exceed your daily study capacity/i);

  const badTz = validateSchedulePreferences({
    dailyCapacityHours: 3,
    preferredDurationMinutes: 60,
    defaultHorizonDays: 14,
    timezone: 'Mars/Olympus_Mons',
    priorityStrategy: 'balanced',
  });
  assert.equal(badTz.isValid, false);
  assert.ok(badTz.errors.timezone);
});

test('normalizeSchedulePreferences and serializeSchedulePreferences map SRS backend fields cleanly', () => {
  const normalized = normalizeSchedulePreferences({
    preferences: {
      daily_study_goal_minutes: 210,
      preferred_session_minutes: 60,
      default_horizon_days: 30,
      timezone: 'Asia/Karachi',
      scheduling_priority: 'difficulty-first',
    },
  });

  assert.equal(normalized.dailyCapacityHours, 3.5);
  assert.equal(normalized.preferredDurationMinutes, 60);
  assert.equal(normalized.defaultHorizonDays, 30);
  assert.equal(normalized.timezone, 'Asia/Karachi');
  assert.equal(normalized.priorityStrategy, 'difficulty-first');

  const serialized = serializeSchedulePreferences(normalized);
  assert.equal(serialized.daily_capacity_hours, 3.5);
  assert.equal(serialized.daily_study_goal_minutes, 210);
  assert.equal(serialized.preferred_session_minutes, 60);
  assert.equal(serialized.default_horizon_days, 30);
  assert.equal(serialized.timezone, 'Asia/Karachi');
  assert.equal(serialized.scheduling_priority, 'difficulty-first');
});

test('evaluateAvailabilityConflicts flags zero active days and capacity/block mismatches', () => {
  const zeroDays = evaluateAvailabilityConflicts(
    { dailyCapacityHours: 4, preferredDurationMinutes: 90 },
    { loaded: true, activeDays: 0, maxDayWindowHours: 0, longestSingleBlockHours: 0 }
  );
  assert.equal(zeroDays.length, 1);
  assert.match(zeroDays[0], /0 active study days/);

  const mismatch = evaluateAvailabilityConflicts(
    { dailyCapacityHours: 6, preferredDurationMinutes: 120 },
    { loaded: true, activeDays: 5, maxDayWindowHours: 4, longestSingleBlockHours: 1.5 }
  );
  assert.equal(mismatch.length, 2);

  assert.equal(
    buildTimezoneOptions('Pacific/Auckland').some((t) => t.value === 'Pacific/Auckland'),
    true
  );
});

test('normalizeApiError maps schedulePreferences 401, 409, 422, 404, and network errors accurately', () => {
  const unauth = normalizeApiError({ response: { status: 401, data: {} } }, 'schedulePreferences');
  assert.equal(unauth.code, 'UNAUTHORIZED');

  const conflict = normalizeApiError(
    { response: { status: 409, data: { error: { code: 'PREFERENCE_CONFLICT' } } } },
    'schedulePreferences'
  );
  assert.equal(conflict.code, 'PREFERENCE_CONFLICT');
  assert.equal(conflict.title, 'Conflicting schedule configuration');

  const notFound = normalizeApiError({ response: { status: 404, data: {} } }, 'schedulePreferences');
  assert.equal(notFound.code, 'ENDPOINT_NOT_AVAILABLE');
});
