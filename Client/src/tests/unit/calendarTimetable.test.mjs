import assert from 'node:assert/strict';
import test from 'node:test';
import {
  annotateScheduleConflicts,
  buildWeekDays,
  computeTimeBlockPosition,
  filterCalendarEvents,
  formatWeekRangeLabel,
  getWeekStartMonday,
  projectCalendarEvents,
  toLocalDateKey,
} from '../../features/calendar/services/calendarProjection.js';
import {
  normalizeSessionsResponse,
  normalizeStudySession,
} from '../../features/sessions/services/sessionsService.js';
import { normalizeApiError } from '../../services/api/errorNormalizer.js';

test('buildWeekDays builds a Monday-first 7-day span and marks today accurately', () => {
  // 2026-10-29 is a Thursday
  const anchor = new Date(2026, 9, 29, 14, 0, 0);
  const monday = getWeekStartMonday(anchor);
  assert.equal(toLocalDateKey(monday), '2026-10-26');

  const week = buildWeekDays(anchor, anchor);
  assert.equal(week.length, 7);
  assert.equal(week[0].key, '2026-10-26');
  assert.equal(week[0].shortLabel, 'MON');
  assert.equal(week[3].key, '2026-10-29');
  assert.equal(week[3].isToday, true);
  assert.equal(week[6].key, '2026-11-01');
  assert.equal(week[6].shortLabel, 'SUN');
  assert.match(formatWeekRangeLabel(week), /Oct 26 – Nov 1, 2026/);
});

test('projectCalendarEvents projects sessions, exams, and tasks using canonical subject metadata', () => {
  const subjects = [
    { id: '10', code: 'CS301', name: 'Algorithms', color: 'teal', colorHex: '#0D9488' },
    { id: '20', code: 'MATH204', name: 'Linear Algebra', color: 'amber', colorHex: '#D97706' },
  ];

  const sessions = [
    normalizeStudySession({
      id: 101,
      subject_id: 10,
      title: 'Graph Traversal Practice',
      starts_at: new Date(2026, 9, 29, 10, 0, 0).toISOString(),
      planned_minutes: 90,
      status: 'scheduled',
      location: 'Library Desk 4',
    }),
  ];

  const exams = [
    {
      id: '201',
      subjectId: '20',
      subjectLabel: 'MATH204',
      title: 'Midterm Examination',
      startsAt: new Date(2026, 9, 29, 14, 0, 0).toISOString(),
      importance: 'High',
      location: 'Hall B',
      isPast: false,
    },
  ];

  const tasks = [
    {
      id: '301',
      subjectId: '10',
      subjectLabel: 'CS301',
      title: 'Submit Problem Set 4',
      dueAt: new Date(2026, 9, 29, 23, 59, 0).toISOString(),
      estimatedMinutes: 60,
      status: 'pending',
      isCompleted: false,
      isOverdue: false,
    },
  ];

  const projected = projectCalendarEvents({ sessions, exams, tasks, subjects });
  assert.equal(projected.length, 3);

  const sessionEv = projected.find((e) => e.kind === 'session');
  assert.equal(sessionEv.route, '/sessions/101/focus');
  assert.equal(sessionEv.subjectLabel, 'CS301 · Algorithms');
  assert.equal(sessionEv.durationMinutes, 90);
  assert.equal(sessionEv.isAllDay, false);

  const examEv = projected.find((e) => e.kind === 'exam');
  assert.equal(examEv.route, '/exams/201/edit');
  assert.equal(examEv.typeLabel, 'Examination');

  const taskEv = projected.find((e) => e.kind === 'task');
  assert.equal(taskEv.route, '/tasks/301');
  assert.equal(taskEv.isAllDay, true);
});

test('annotateScheduleConflicts detects overlapping timed events and ignores completed or all-day items', () => {
  const dayStart = (h, m = 0) => new Date(2026, 9, 29, h, m, 0).toISOString();

  const events = projectCalendarEvents({
    sessions: [
      normalizeStudySession({
        id: 1,
        title: 'Dynamic Programming',
        starts_at: dayStart(10, 0),
        planned_minutes: 90,
        status: 'scheduled',
      }),
      normalizeStudySession({
        id: 2,
        title: 'Probability Review',
        starts_at: dayStart(11, 0),
        planned_minutes: 60,
        status: 'scheduled',
      }),
      normalizeStudySession({
        id: 3,
        title: 'Already Completed Block',
        starts_at: dayStart(10, 30),
        planned_minutes: 60,
        status: 'completed',
      }),
    ],
    tasks: [
      {
        id: '9',
        title: 'Lab Report',
        dueAt: dayStart(10, 30),
        status: 'pending',
        isCompleted: false,
        isOverdue: false,
      },
    ],
  });

  const { events: annotated, conflicts } = annotateScheduleConflicts(events);
  assert.equal(conflicts.length, 1);
  assert.equal(conflicts[0].overlapMinutes, 30);

  const ev1 = annotated.find((e) => e.sourceId === '1');
  const ev2 = annotated.find((e) => e.sourceId === '2');
  const completedEv = annotated.find((e) => e.sourceId === '3');

  assert.deepEqual(ev1.conflictWithIds, ['session-2']);
  assert.deepEqual(ev2.conflictWithIds, ['session-1']);
  assert.equal(ev1.laneCount, 2);
  assert.equal(ev2.laneCount, 2);
  assert.notEqual(ev1.laneIndex, ev2.laneIndex);
  assert.equal(completedEv.conflictWithIds.length, 0);
});

test('computeTimeBlockPosition and filterCalendarEvents calculate grid layout and filter accurately', () => {
  // 09:30 to 11:00 on 08:00 start with 64px/hour => top = 96px, height = 96px
  const pos = computeTimeBlockPosition(9 * 60 + 30, 11 * 60);
  assert.equal(pos.topPx, 96);
  assert.equal(pos.heightPx, 96);

  // Short 15-min block clamps height to readable minimum (44px)
  const shortPos = computeTimeBlockPosition(8 * 60, 8 * 60 + 15);
  assert.equal(shortPos.topPx, 0);
  assert.equal(shortPos.heightPx, 44);

  const sample = [
    { id: 'a', kind: 'session', subjectId: '1' },
    { id: 'b', kind: 'exam', subjectId: '1' },
    { id: 'c', kind: 'task', subjectId: '2' },
  ];
  assert.equal(filterCalendarEvents(sample, { kindFilter: 'exam' }).length, 1);
  assert.equal(filterCalendarEvents(sample, { subjectFilter: '1' }).length, 2);
  assert.equal(
    filterCalendarEvents(sample, { kindFilter: 'session', subjectFilter: '1' }).length,
    1
  );
});

test('normalizeSessionsResponse and sessions errorNormalizer handle API payloads and 409 conflicts', () => {
  const list = normalizeSessionsResponse({
    data: {
      study_sessions: [
        {
          session_id: 's-1',
          title: 'Trees & Heaps',
          starts_at: '2026-10-29T09:00:00.000Z',
          planned_minutes: 45,
          status: 'scheduled',
        },
        null,
      ],
    },
  });
  assert.equal(list.length, 1);
  assert.equal(list[0].id, 's-1');
  assert.equal(list[0].plannedMinutes, 45);

  const conflictErr = normalizeApiError(
    {
      response: {
        status: 409,
        data: { error: { code: 'SESSION_CONFLICT', message: 'Overlaps another session.' } },
      },
    },
    'sessions'
  );
  assert.equal(conflictErr.status, 409);
  assert.equal(conflictErr.code, 'SESSION_CONFLICT');
  assert.equal(conflictErr.title, 'Scheduling conflict detected');

  const networkErr = normalizeApiError({ request: {} }, 'sessions');
  assert.equal(networkErr.title, 'Study sessions service unavailable');
});
