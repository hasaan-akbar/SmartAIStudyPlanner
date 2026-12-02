import assert from 'node:assert/strict';
import test from 'node:test';
import {
  filterDashboardTasks,
  getTimeBasedGreeting,
  getUserInitials,
  isDashboardEmpty,
  normalizeDashboardSummary,
} from '../../features/dashboard/services/dashboardService.js';
import { normalizeApiError } from '../../services/api/errorNormalizer.js';

test('getTimeBasedGreeting and getUserInitials format personalized workspace values cleanly', () => {
  assert.equal(getTimeBasedGreeting(new Date('2026-11-26T09:00:00')), 'Good morning');
  assert.equal(getTimeBasedGreeting(new Date('2026-11-26T14:30:00')), 'Good afternoon');
  assert.equal(getTimeBasedGreeting(new Date('2026-11-26T20:00:00')), 'Good evening');

  assert.equal(getUserInitials('Elena Sato'), 'ES');
  assert.equal(getUserInitials('Ali'), 'AL');
  assert.equal(getUserInitials(''), 'ST');
});

test('normalizeDashboardSummary handles empty, partial, and populated backend payloads safely', () => {
  const empty = normalizeDashboardSummary({});
  assert.equal(isDashboardEmpty(empty), true);
  assert.equal(empty.tasksSummary.activeCount, 0);
  assert.equal(empty.dailyGoal, null);

  const partial = normalizeDashboardSummary({
    student_name: 'Hasaan Ahmad',
    tasks: [
      { id: 1, title: 'Lab 1', status: 'overdue', isOverdue: true },
      { id: 2, title: 'Quiz prep', status: 'pending' },
      { id: 3, title: 'Reading', status: 'completed' },
    ],
  });
  assert.equal(isDashboardEmpty(partial), false);
  assert.equal(partial.studentName, 'Hasaan Ahmad');
  assert.equal(partial.tasksSummary.overdueCount, 1);
  assert.equal(partial.tasksSummary.pendingCount, 1);
  assert.equal(partial.tasksSummary.completedCount, 1);
  assert.equal(partial.tasksSummary.activeCount, 2);
  assert.equal(partial.dailyGoal, null);
});

test('filterDashboardTasks filters overdue, pending, completed, and all tasks accurately', () => {
  const sampleTasks = [
    { id: 1, status: 'overdue', isOverdue: true },
    { id: 2, status: 'pending', isOverdue: false },
    { id: 3, status: 'completed', isOverdue: false },
  ];

  assert.equal(filterDashboardTasks(sampleTasks, 'all').length, 3);
  assert.equal(filterDashboardTasks(sampleTasks, 'overdue').length, 1);
  assert.equal(filterDashboardTasks(sampleTasks, 'pending').length, 1);
  assert.equal(filterDashboardTasks(sampleTasks, 'completed').length, 1);
});

test('normalizeApiError maps dashboard 401, 403, 404, and network errors accurately', () => {
  assert.equal(
    normalizeApiError({ response: { status: 401, data: {} } }, 'dashboard').code,
    'UNAUTHORIZED'
  );
  assert.equal(
    normalizeApiError({ response: { status: 403, data: {} } }, 'dashboard').code,
    'FORBIDDEN'
  );
  assert.equal(
    normalizeApiError({ response: { status: 404, data: {} } }, 'dashboard').code,
    'ENDPOINT_NOT_AVAILABLE'
  );
  assert.equal(
    normalizeApiError({ message: 'Network Error' }, 'dashboard').code,
    'NETWORK_ERROR'
  );
});
