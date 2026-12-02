import assert from 'node:assert/strict';
import test from 'node:test';
import {
  filterNotifications,
  filterOwnedNotifications,
  formatNotificationTimestamp,
  getCategoryPresentation,
  normalizeNotificationsResponse,
  resolveNotificationActions,
  sanitizeInternalRoute,
} from '../../features/notifications/validations/notificationsUtils.js';
import { normalizeApiError } from '../../services/api/errorNormalizer.js';

test('normalizeNotificationsResponse normalizes read/unread states, sorts newest first, and computes counts', () => {
  const result = normalizeNotificationsResponse({
    data: {
      notifications: [
        {
          id: 'n1',
          user_id: 'u-100',
          category: 'subscription',
          title: 'Student Pro monthly renewal upcoming',
          message: 'Renews on Dec 1.',
          is_read: true,
          created_at: '2026-11-25T18:15:00.000Z',
        },
        {
          id: 'n2',
          user_id: 'u-100',
          type: 'session_reminder',
          entity_type: 'session',
          entity_id: 'sess-9',
          title: 'Study session starting in 24 minutes',
          body: 'CS 301 Graph Traversal Prep',
          is_read: false,
          created_at: '2026-11-26T13:36:00.000Z',
        },
        {
          id: 'n3',
          user_id: 'u-100',
          type: 'task_deadline',
          entity_type: 'task',
          entity_id: 'task-42',
          title: 'Task due tomorrow',
          message: 'Due Fri at 23:59.',
          read_at: null,
          created_at: '2026-11-26T11:30:00.000Z',
        },
      ],
    },
  });

  assert.equal(result.totalCount, 3);
  assert.equal(result.unreadCount, 2);
  // Sorted newest first
  assert.equal(result.items[0].id, 'n2');
  assert.equal(result.items[0].category, 'reminder');
  assert.equal(result.items[1].id, 'n3');
  assert.equal(result.items[1].category, 'deadline');
  assert.equal(result.items[2].id, 'n1');
  assert.equal(result.items[2].isRead, true);
});

test('filterOwnedNotifications strictly filters out records owned by another user', () => {
  const items = [
    { id: '1', userId: 'u-1', title: 'Owned' },
    { id: '2', userId: 'u-2', title: 'Foreign' },
    { id: '3', userId: null, title: 'Implicitly scoped by JWT' },
  ];

  const owned = filterOwnedNotifications(items, 'u-1');
  assert.deepEqual(
    owned.map((i) => i.id),
    ['1', '3']
  );
});

test('filterNotifications supports combined read-status and category filtering', () => {
  const items = [
    { id: '1', isRead: false, category: 'reminder' },
    { id: '2', isRead: false, category: 'deadline' },
    { id: '3', isRead: true, category: 'deadline' },
    { id: '4', isRead: true, category: 'account' },
  ];

  assert.equal(filterNotifications(items, { readFilter: 'all', categoryFilter: 'all' }).length, 4);
  assert.equal(
    filterNotifications(items, { readFilter: 'unread', categoryFilter: 'all' }).length,
    2
  );
  assert.deepEqual(
    filterNotifications(items, { readFilter: 'unread', categoryFilter: 'deadline' }).map(
      (i) => i.id
    ),
    ['2']
  );
  assert.deepEqual(
    filterNotifications(items, { readFilter: 'all', categoryFilter: 'account' }).map((i) => i.id),
    ['4']
  );
});

test('resolveNotificationActions maps entities to internal routes and rejects unsafe URLs', () => {
  assert.equal(sanitizeInternalRoute('/tasks/42'), '/tasks/42');
  assert.equal(sanitizeInternalRoute('https://evil.example/phish'), null);
  assert.equal(sanitizeInternalRoute('javascript:alert(1)'), null);
  assert.equal(sanitizeInternalRoute('//evil.example'), null);

  const sessionActions = resolveNotificationActions({
    category: 'reminder',
    entityType: 'session',
    entityId: 'sess-9',
  });
  assert.equal(sessionActions.length, 2);
  assert.equal(sessionActions[0].to, '/sessions/sess-9/focus');
  assert.equal(sessionActions[1].to, '/calendar');

  const taskActions = resolveNotificationActions({
    category: 'deadline',
    entityType: 'task',
    entityId: 'task-42',
  });
  assert.equal(taskActions[0].to, '/tasks/task-42');

  const examPresentation = getCategoryPresentation('deadline', 'exam');
  assert.equal(examPresentation.icon, 'school');
  assert.equal(examPresentation.label, 'Deadline');
});

test('formatNotificationTimestamp formats relative same-day, yesterday, and older timestamps', () => {
  const now = new Date(2026, 10, 26, 14, 0, 0);
  const twentyFourMinsAgo = new Date(2026, 10, 26, 13, 36, 0).toISOString();
  const yesterday = new Date(2026, 10, 25, 18, 15, 0).toISOString();
  const older = new Date(2026, 10, 23, 9, 0, 0).toISOString();

  assert.match(formatNotificationTimestamp(twentyFourMinsAgo, now), /^24m ago · Today,/);
  assert.match(formatNotificationTimestamp(yesterday, now), /^Yesterday,/);
  assert.match(formatNotificationTimestamp(older, now), /^Nov 23,/);
});

test('normalizeApiError maps notifications 401, 403, 404, and network states accurately', () => {
  const unauth = normalizeApiError(
    { response: { status: 401, data: { code: 'UNAUTHORIZED' } } },
    'notifications'
  );
  assert.equal(unauth.status, 401);
  assert.equal(unauth.title, 'Session expired');

  const forbidden = normalizeApiError(
    { response: { status: 403, data: { code: 'FORBIDDEN' } } },
    'notifications'
  );
  assert.equal(forbidden.status, 403);
  assert.equal(forbidden.title, 'Notification access restricted');

  const missingEndpoint = normalizeApiError(
    { response: { status: 404, data: {} } },
    'notifications'
  );
  assert.equal(missingEndpoint.code, 'ENDPOINT_NOT_AVAILABLE');

  const offline = normalizeApiError({ message: 'Network Error' }, 'notifications');
  assert.equal(offline.title, 'Notifications service unavailable');
});
