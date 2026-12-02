import assert from 'node:assert/strict';
import test from 'node:test';
import {
  MAX_RECENT_SEARCHES,
  MAX_SEARCH_QUERY_LENGTH,
  filterSearchGroups,
  normalizeCategory,
  normalizeSearchQuery,
  normalizeSearchResults,
  resolveSearchResultRoute,
  saveRecentSearch,
} from '../../features/dashboard/services/searchService.js';
import { normalizeApiError } from '../../services/api/errorNormalizer.js';

test('normalizeSearchQuery trims, collapses whitespace, and caps length', () => {
  assert.equal(normalizeSearchQuery('   CS   301  '), 'CS 301');
  assert.equal(normalizeSearchQuery(''), '');
  const oversized = 'a'.repeat(MAX_SEARCH_QUERY_LENGTH + 40);
  assert.equal(normalizeSearchQuery(oversized).length, MAX_SEARCH_QUERY_LENGTH);
});

test('normalizeCategory validates supported categories and defaults safely', () => {
  assert.equal(normalizeCategory('subjects'), 'subjects');
  assert.equal(normalizeCategory('TASKS'), 'tasks');
  assert.equal(normalizeCategory('exams'), 'exams');
  assert.equal(normalizeCategory('sessions'), 'sessions');
  assert.equal(normalizeCategory('admin_users'), 'all');
  assert.equal(normalizeCategory(''), 'all');
});

test('resolveSearchResultRoute maps authorized student resources and blocks restricted types', () => {
  assert.equal(resolveSearchResultRoute({ type: 'subject', id: 'cs-301' }), '/subjects/cs-301');
  assert.equal(resolveSearchResultRoute({ type: 'task', id: 42 }), '/tasks/42');
  assert.equal(resolveSearchResultRoute({ type: 'exam', id: 'mid-2' }), '/exams/mid-2');
  assert.equal(
    resolveSearchResultRoute({ type: 'session', id: 'sess-9' }),
    '/sessions/sess-9/focus'
  );
  assert.equal(resolveSearchResultRoute({ type: 'session' }), '/planner');

  // Security boundary: unauthorized or unknown resource types must return null
  assert.equal(resolveSearchResultRoute({ type: 'admin_user', id: '1' }), null);
  assert.equal(resolveSearchResultRoute({ type: 'audit_log', id: '99' }), null);
  assert.equal(
    resolveSearchResultRoute({ type: 'subject', id: '1', isAdminOnly: true }),
    null
  );
  assert.equal(
    resolveSearchResultRoute({ type: 'task', id: '2', scope: 'admin' }),
    null
  );
});

test('normalizeSearchResults groups payloads, maps statuses, and strips restricted records', () => {
  const normalized = normalizeSearchResults({
    subjects: [
      { id: 's1', code: 'CS 301', name: 'Algorithms', status: 'active', difficulty: 'hard', weeklyTargetHours: 6 },
      { id: 's-admin', code: 'SYS', name: 'Hidden Admin Subject', scope: 'admin' },
    ],
    tasks: [
      { id: 't1', title: 'Problem Set 4', subjectCode: 'CS 301', status: 'in_progress', priority: 'high' },
      { id: 't2', title: 'ER Diagram Revision', subjectCode: 'CS 340', status: 'overdue', priority: 'high' },
    ],
    exams: [
      { id: 'e1', title: 'CS 301 Midterm 2', daysRemaining: 6, location: 'Hall B' },
    ],
    study_sessions: [
      { id: 'ss1', title: 'Graph Traversal Prep', subjectCode: 'CS 301', durationMinutes: 90, status: 'up_next' },
    ],
  });

  assert.equal(normalized.totalCount, 5);
  assert.equal(normalized.counts.subjects, 1);
  assert.equal(normalized.counts.tasks, 2);
  assert.equal(normalized.counts.exams, 1);
  assert.equal(normalized.counts.sessions, 1);

  assert.equal(normalized.groups.subjects[0].route, '/subjects/s1');
  assert.equal(normalized.groups.subjects[0].title, 'CS 301 · Algorithms');
  assert.equal(normalized.groups.tasks[0].badgeLabel, 'In Progress');
  assert.equal(normalized.groups.tasks[1].badgeLabel, 'Overdue');
  assert.equal(normalized.groups.tasks[1].icon, 'assignment_late');
  assert.equal(normalized.groups.exams[0].badgeLabel, 'In 6 days');
  assert.equal(normalized.groups.exams[0].badgeTone, 'amber');
  assert.equal(normalized.groups.sessions[0].badgeLabel, 'Up Next');
  assert.equal(normalized.groups.sessions[0].route, '/sessions/ss1/focus');
});

test('normalizeSearchResults supports flat items arrays and ignores unknown resource types', () => {
  const normalized = normalizeSearchResults({
    items: [
      { id: '1', type: 'subject', name: 'Linear Algebra' },
      { id: '2', type: 'admin_audit', name: 'Sensitive Log' },
      { id: '3', resourceType: 'exam', title: 'Final Exam', daysRemaining: 0 },
    ],
  });

  assert.equal(normalized.totalCount, 2);
  assert.equal(normalized.counts.subjects, 1);
  assert.equal(normalized.counts.exams, 1);
  assert.equal(normalized.groups.exams[0].badgeLabel, 'Today');
  assert.equal(normalized.groups.exams[0].badgeTone, 'error');
});

test('filterSearchGroups computes visible groups and flat keyboard indices accurately', () => {
  const normalized = normalizeSearchResults({
    subjects: [{ id: 's1', name: 'Algorithms' }],
    tasks: [
      { id: 't1', title: 'PS 4' },
      { id: 't2', title: 'Lab 2' },
    ],
    exams: [],
    sessions: [{ id: 'ss1', title: 'Review Block' }],
  });

  const allFiltered = filterSearchGroups(normalized, 'all');
  assert.equal(allFiltered.visibleCount, 4);
  assert.deepEqual(
    allFiltered.visibleGroups.map((g) => [g.key, g.startIndex]),
    [
      ['subjects', 0],
      ['tasks', 1],
      ['sessions', 3],
    ]
  );

  const tasksOnly = filterSearchGroups(normalized, 'tasks');
  assert.equal(tasksOnly.visibleCount, 2);
  assert.equal(tasksOnly.visibleGroups.length, 1);
  assert.equal(tasksOnly.visibleGroups[0].key, 'tasks');
  assert.equal(tasksOnly.visibleGroups[0].startIndex, 0);
});

test('saveRecentSearch deduplicates case-insensitively and enforces max list size', () => {
  let list = [];
  list = saveRecentSearch('CS 301', list);
  list = saveRecentSearch('Midterm', list);
  list = saveRecentSearch('cs 301', list);
  assert.deepEqual(list, ['cs 301', 'Midterm']);

  for (let i = 0; i < MAX_RECENT_SEARCHES + 3; i += 1) {
    list = saveRecentSearch(`Term ${i}`, list);
  }
  assert.equal(list.length, MAX_RECENT_SEARCHES);
});

test('normalizeApiError maps search context statuses and network outages accurately', () => {
  const notFound = normalizeApiError({ response: { status: 404, data: {} } }, 'search');
  assert.equal(notFound.code, 'ENDPOINT_NOT_AVAILABLE');
  assert.match(notFound.message, /\/api\/v1\/search/);

  const unauthorized = normalizeApiError({ response: { status: 401, data: {} } }, 'search');
  assert.equal(unauthorized.code, 'UNAUTHORIZED');

  const forbidden = normalizeApiError({ response: { status: 403, data: {} } }, 'search');
  assert.equal(forbidden.code, 'FORBIDDEN');

  const rateLimited = normalizeApiError({ response: { status: 429, data: {} } }, 'search');
  assert.equal(rateLimited.code, 'RATE_LIMITED');

  const networkError = normalizeApiError({ message: 'Network Error' }, 'search');
  assert.equal(networkError.code, 'NETWORK_ERROR');
  assert.equal(networkError.title, 'Search service unavailable');
});
