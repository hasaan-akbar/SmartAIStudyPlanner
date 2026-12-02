import assert from 'node:assert/strict';
import test from 'node:test';
import {
  cloneWeeklyAvailability,
  DEFAULT_WEEKLY_AVAILABILITY,
  hydrateScheduleFromAvailabilityPayload,
  parseTimeToMinutes,
  serializeScheduleToAvailabilityPayload,
  validateAvailabilityDay,
  validateWeeklySchedule,
} from '../../features/availability/validations/availabilityValidation.js';
import { normalizeApiError } from '../../services/api/errorNormalizer.js';

test('parseTimeToMinutes validates HH:MM strictly', () => {
  assert.equal(parseTimeToMinutes('09:30'), 570);
  assert.equal(parseTimeToMinutes('23:59'), 1439);
  assert.ok(Number.isNaN(parseTimeToMinutes('24:00')));
  assert.ok(Number.isNaN(parseTimeToMinutes('')));
});

test('validateAvailabilityDay detects invalid ranges, overlaps, and allows adjacent windows', () => {
  const validMulti = validateAvailabilityDay({
    key: 'mon',
    label: 'Monday',
    available: true,
    capacity: 3.5,
    windows: [
      { start: '09:00', end: '11:00' },
      { start: '11:00', end: '13:00' },
    ],
  });
  assert.equal(validMulti.errors.length, 0);
  assert.equal(validMulti.totalWindowHours, 4);

  const overlapping = validateAvailabilityDay({
    key: 'tue',
    label: 'Tuesday',
    available: true,
    capacity: 3.0,
    windows: [
      { start: '09:00', end: '12:00' },
      { start: '11:30', end: '14:00' },
    ],
  });
  assert.equal(overlapping.errors.length, 1);
  assert.equal(overlapping.invalidIndices[0], true);
  assert.equal(overlapping.invalidIndices[1], true);

  const reversed = validateAvailabilityDay({
    key: 'wed',
    label: 'Wednesday',
    available: true,
    capacity: 2.0,
    windows: [{ start: '15:00', end: '14:00' }],
  });
  assert.equal(reversed.errors.length, 1);
  assert.equal(reversed.invalidIndices[0], true);

  const emptyActive = validateAvailabilityDay({
    key: 'thu',
    label: 'Thursday',
    available: true,
    capacity: 2.0,
    windows: [],
  });
  assert.equal(emptyActive.errors.length, 1);
});

test('validateWeeklySchedule calculates totals and rejects all-unavailable schedules', () => {
  const defaultValidation = validateWeeklySchedule(DEFAULT_WEEKLY_AVAILABILITY);
  assert.equal(defaultValidation.isValid, true);
  assert.equal(defaultValidation.activeDays, 6);
  assert.equal(defaultValidation.totalWeeklyCapacityHours, 20);

  const allOff = cloneWeeklyAvailability(DEFAULT_WEEKLY_AVAILABILITY).map((d) => ({
    ...d,
    available: false,
    capacity: 0,
    windows: [],
  }));
  const offValidation = validateWeeklySchedule(allOff);
  assert.equal(offValidation.isValid, false);
  assert.equal(offValidation.activeDays, 0);
  assert.ok(offValidation.formError.includes('at least one day'));
});

test('availability payload serializes to SRS availability_rules and hydrates cleanly round-trip', () => {
  const payload = serializeScheduleToAvailabilityPayload(DEFAULT_WEEKLY_AVAILABILITY);
  assert.equal(payload.rules.length, 8);
  assert.equal(payload.daily_capacities.length, 7);
  assert.deepEqual(payload.rules[0], {
    weekday: 1,
    start_time: '09:00:00',
    end_time: '11:30:00',
    is_active: true,
  });

  const hydrated = hydrateScheduleFromAvailabilityPayload(payload);
  assert.equal(hydrated.length, 7);
  assert.equal(hydrated[0].windows.length, 2);
  assert.equal(hydrated[0].capacity, 3.5);
  assert.equal(hydrated[6].available, false);
});

test('normalizeApiError maps availability 401, 422, 404, and network errors accurately', () => {
  assert.equal(
    normalizeApiError({ response: { status: 401, data: {} } }, 'availability').code,
    'UNAUTHORIZED'
  );
  assert.equal(
    normalizeApiError({ response: { status: 422, data: {} } }, 'availability').title,
    'Invalid availability intervals'
  );
  assert.equal(
    normalizeApiError({ response: { status: 404, data: {} } }, 'availability').code,
    'ENDPOINT_NOT_AVAILABLE'
  );
  assert.equal(
    normalizeApiError({ message: 'Network Error' }, 'availability').code,
    'NETWORK_ERROR'
  );
});
