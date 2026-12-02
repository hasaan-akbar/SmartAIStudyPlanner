import assert from 'node:assert/strict';
import test from 'node:test';
import {
  ANALYTICS_RANGE_OPTIONS,
  computeAnalyticsDateRange,
  computeAnalyticsFromRecords,
  hasSufficientAnalyticsHistory,
  normalizeAnalyticsResponse,
} from '../../features/analytics/validations/analyticsUtils.js';
import { normalizeApiError } from '../../services/api/errorNormalizer.js';

test('computeAnalyticsDateRange produces accurate 7d, 30d, and semester windows', () => {
  const fixedNow = new Date('2026-11-26T15:30:00.000Z');

  assert.equal(ANALYTICS_RANGE_OPTIONS.length, 3);

  const r7 = computeAnalyticsDateRange('7d', fixedNow);
  assert.equal(r7.key, '7d');
  assert.equal(r7.days, 7);
  assert.ok(r7.label.includes('2026'));

  const r30 = computeAnalyticsDateRange('30d', fixedNow);
  assert.equal(r30.key, '30d');
  assert.equal(r30.days, 30);
  assert.ok(r30.startDate.getTime() < r7.startDate.getTime());

  const rSem = computeAnalyticsDateRange('sem', fixedNow);
  assert.equal(rSem.key, 'sem');
  assert.equal(rSem.days, 90);
  assert.ok(rSem.startDate.getTime() < r30.startDate.getTime());
});

test('computeAnalyticsFromRecords accurately computes hours, completion rate, subject distribution, and insights', () => {
  const fixedNow = new Date('2026-11-26T18:00:00.000Z');
  const rangeBounds = computeAnalyticsDateRange('30d', fixedNow);

  const subjects = [
    { id: '1', code: 'CS 301', name: 'Algorithms', color: 'teal' },
    { id: '2', code: 'CS 340', name: 'Database Systems', color: 'amber' },
  ];

  const sessions = [
    {
      id: 's1',
      subjectId: '1',
      startsAt: '2026-11-20T09:00:00.000Z',
      plannedMinutes: 90,
      actualMinutes: 90,
      status: 'completed',
    },
    {
      id: 's2',
      subjectId: '1',
      startsAt: '2026-11-22T10:00:00.000Z',
      plannedMinutes: 60,
      actualMinutes: 60,
      status: 'completed',
    },
    {
      id: 's3',
      subjectId: '2',
      startsAt: '2026-11-24T19:00:00.000Z',
      plannedMinutes: 60,
      actualMinutes: 30,
      status: 'completed',
    },
    {
      id: 's4',
      subjectId: '2',
      startsAt: '2026-11-25T19:30:00.000Z',
      plannedMinutes: 60,
      actualMinutes: 0,
      status: 'skipped',
    },
    // Outside 30d window — must be ignored
    {
      id: 's-old',
      subjectId: '1',
      startsAt: '2026-09-01T09:00:00.000Z',
      plannedMinutes: 120,
      actualMinutes: 120,
      status: 'completed',
    },
  ];

  const tasks = [
    { id: 't1', status: 'completed', isCompleted: true, completedAt: '2026-11-21T12:00:00.000Z' },
    { id: 't2', status: 'in_progress', isCompleted: false, dueAt: '2026-11-26T12:00:00.000Z' },
    {
      id: 't3',
      status: 'pending',
      isCompleted: false,
      isOverdue: true,
      dueAt: '2026-11-18T12:00:00.000Z',
    },
  ];

  const result = computeAnalyticsFromRecords({ sessions, tasks, subjects, rangeBounds });

  // 90 + 60 + 30 = 180 min = 3.0 hrs
  assert.equal(result.summary.totalHours, 3);
  assert.equal(result.summary.completedSessions, 3);
  assert.equal(result.summary.skippedSessions, 1);
  assert.equal(result.summary.sessionCompletionRate, 75);
  assert.equal(result.summary.completedTasks, 1);
  assert.equal(result.summary.totalTasks, 3);
  assert.equal(result.summary.inProgressTasks, 1);
  assert.equal(result.summary.overdueTasks, 1);

  assert.equal(result.subjectDistribution.length, 2);
  assert.equal(result.subjectDistribution[0].shortLabel, 'CS 301');
  assert.equal(result.subjectDistribution[0].actualHours, 2.5);
  assert.equal(result.subjectDistribution[0].plannedHours, 2.5);
  assert.equal(result.subjectDistribution[0].sharePercent, 83);
  assert.equal(result.subjectDistribution[1].shortLabel, 'CS 340');
  assert.equal(result.subjectDistribution[1].actualHours, 0.5);
  assert.equal(result.subjectDistribution[1].plannedHours, 2);
  assert.equal(result.subjectDistribution[1].sharePercent, 17);

  assert.ok(result.weeklyTrend.length >= 4);
  assert.equal(result.weeklyHistory.length, result.weeklyTrend.length);
  assert.ok(result.insights.length >= 2);
  assert.equal(hasSufficientAnalyticsHistory(result), true);
});

test('normalizeAnalyticsResponse handles pre-aggregated API envelope and insufficient history threshold', () => {
  const fixedNow = new Date('2026-11-26T18:00:00.000Z');
  const rangeBounds = computeAnalyticsDateRange('7d', fixedNow);

  const normalized = normalizeAnalyticsResponse(
    {
      data: {
        range_label: 'Nov 20 – Nov 26, 2026',
        summary: {
          total_hours: 19,
          avg_weekly_hours: 19,
          completed_sessions: 14,
          skipped_sessions: 1,
          completed_tasks: 6,
          total_tasks: 9,
          in_progress_tasks: 2,
          overdue_tasks: 1,
        },
        weekly_trend: [
          {
            key: 'wk-47',
            label: 'Nov 20–Nov 26',
            planned_hours: 20,
            actual_hours: 19,
            completed_sessions: 14,
            total_sessions: 15,
            completed_tasks: 6,
          },
        ],
        subject_distribution: [
          {
            subject_id: '10',
            code: 'CS 301',
            name: 'Algorithms',
            color: 'teal',
            planned_hours: 12,
            actual_hours: 11.5,
          },
        ],
        insights: [
          {
            id: 'ins-1',
            title: 'Morning completion rate: 92%',
            detail: '11 of 12 morning sessions completed.',
          },
        ],
      },
    },
    rangeBounds
  );

  assert.equal(normalized.rangeLabel, 'Nov 20 – Nov 26, 2026');
  assert.equal(normalized.summary.totalHours, 19);
  assert.equal(normalized.summary.sessionCompletionRate, 93);
  assert.equal(normalized.subjectDistribution[0].label, 'CS 301 · Algorithms');
  assert.equal(normalized.subjectDistribution[0].sharePercent, 61);
  assert.equal(normalized.insights.length, 1);
  assert.equal(hasSufficientAnalyticsHistory(normalized), true);

  // < 2 completed sessions triggers insufficient history empty state
  const lowHistory = normalizeAnalyticsResponse(
    {
      data: {
        summary: {
          total_hours: 1,
          completed_sessions: 1,
          skipped_sessions: 0,
        },
      },
    },
    rangeBounds
  );
  assert.equal(hasSufficientAnalyticsHistory(lowHistory), false);
  assert.equal(hasSufficientAnalyticsHistory(null), false);
});

test('normalizeApiError maps analytics errors clearly without inventing data', () => {
  const unauth = normalizeApiError(
    { response: { status: 401, data: { error: { code: 'UNAUTHORIZED' } } } },
    'analytics'
  );
  assert.equal(unauth.status, 401);
  assert.equal(unauth.title, 'Session expired');

  const notFound = normalizeApiError(
    { response: { status: 404, data: {} } },
    'analytics'
  );
  assert.equal(notFound.status, 404);
  assert.equal(notFound.code, 'ENDPOINT_NOT_AVAILABLE');

  const offline = normalizeApiError({ message: 'Network Error' }, 'analytics');
  assert.equal(offline.title, 'Analytics service unavailable');
});
