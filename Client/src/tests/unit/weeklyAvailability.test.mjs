import assert from 'node:assert/strict';
import test from 'node:test';
import {
  DEFAULT_WEEKLY_AVAILABILITY,
  formatTimeDisplay,
  hydrateScheduleFromAvailabilityPayload,
  isValidCalendarDate,
  normalizeUnavailableExceptions,
  serializeScheduleToAvailabilityPayload,
  serializeUnavailableExceptions,
  validateUnavailableException,
} from '../../features/availability/validations/availabilityValidation.js';

test('isValidCalendarDate rejects malformed and rollover dates while accepting real dates', () => {
  assert.equal(isValidCalendarDate('2026-11-28'), true);
  assert.equal(isValidCalendarDate('2028-02-29'), true);
  assert.equal(isValidCalendarDate('2026-02-29'), false);
  assert.equal(isValidCalendarDate('2026-02-30'), false);
  assert.equal(isValidCalendarDate('invalid'), false);
});

test('formatTimeDisplay formats 24h and 12h study times cleanly', () => {
  assert.equal(formatTimeDisplay('00:05', '24h'), '00:05');
  assert.equal(formatTimeDisplay('00:05', '12h'), '12:05 AM');
  assert.equal(formatTimeDisplay('09:30', '12h'), '9:30 AM');
  assert.equal(formatTimeDisplay('12:00', '12h'), '12:00 PM');
  assert.equal(formatTimeDisplay('18:45', '12h'), '6:45 PM');
});

test('validateUnavailableException rejects invalid ranges, bad dates, and overlapping blocks on the same date', () => {
  const existing = [
    { id: 'ex-1', date: '2026-12-03', start: '14:00', end: '17:00', reason: 'Lab Shift' },
  ];

  const badDate = validateUnavailableException(
    { date: '2026-02-30', start: '09:00', end: '11:00', reason: 'Doctor' },
    existing
  );
  assert.equal(badDate.isValid, false);
  assert.ok(badDate.errors.date);

  const badRange = validateUnavailableException(
    { date: '2026-12-04', start: '16:00', end: '15:00', reason: 'Meeting' },
    existing
  );
  assert.equal(badRange.isValid, false);
  assert.ok(badRange.errors.time);

  const overlap = validateUnavailableException(
    { date: '2026-12-03', start: '16:00', end: '18:00', reason: 'Appointment' },
    existing
  );
  assert.equal(overlap.isValid, false);
  assert.match(overlap.errors.time, /Overlaps with "Lab Shift"/);

  // Adjacent interval on the same date is allowed
  const adjacent = validateUnavailableException(
    { date: '2026-12-03', start: '17:00', end: '19:00', reason: 'Evening Club' },
    existing
  );
  assert.equal(adjacent.isValid, true);
});

test('normalizeUnavailableExceptions and serializeUnavailableExceptions round-trip cleanly', () => {
  const normalized = normalizeUnavailableExceptions({
    data: {
      availability_exceptions: [
        {
          exception_id: 42,
          exception_date: '2026-12-10',
          start_time: '13:00:00',
          end_time: '15:30:00',
          reason: 'Clinic Visit',
        },
        {
          id: 'bad',
          date: '2026-02-30',
          start: '09:00',
          end: '10:00',
        },
      ],
    },
  });

  assert.equal(normalized.length, 1);
  assert.equal(normalized[0].id, '42');
  assert.equal(normalized[0].start, '13:00');
  assert.equal(normalized[0].end, '15:30');

  const serialized = serializeUnavailableExceptions(normalized);
  assert.equal(serialized.length, 1);
  assert.equal(serialized[0].start_time, '13:00:00');
  assert.equal(serialized[0].end_time, '15:30:00');
  assert.equal(serialized[0].exception_date, '2026-12-10');
});

test('editing one day preserves existing preferences across all other days on serialize/hydrate round-trip', () => {
  const edited = DEFAULT_WEEKLY_AVAILABILITY.map((day) =>
    day.key === 'sun'
      ? { ...day, available: true, capacity: 2.5, windows: [{ start: '11:00', end: '13:30' }] }
      : day
  );

  const payload = serializeScheduleToAvailabilityPayload(edited);
  const hydrated = hydrateScheduleFromAvailabilityPayload(payload);

  const mon = hydrated.find((d) => d.key === 'mon');
  const sun = hydrated.find((d) => d.key === 'sun');

  assert.equal(mon.available, true);
  assert.equal(mon.capacity, 3.5);
  assert.deepEqual(mon.windows, [
    { start: '09:00', end: '11:30' },
    { start: '18:30', end: '20:30' },
  ]);
  assert.equal(sun.available, true);
  assert.equal(sun.capacity, 2.5);
  assert.deepEqual(sun.windows, [{ start: '11:00', end: '13:30' }]);
});
