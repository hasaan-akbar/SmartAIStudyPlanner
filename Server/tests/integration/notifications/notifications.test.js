import assert from 'node:assert/strict';
import express from 'express';
import { after, before, beforeEach, describe, it } from 'node:test';
import { errorHandler } from '../../../src/middleware/errorHandler.js';
import { requestLogger } from '../../../src/middleware/requestLogger.js';
import { createNotificationController } from '../../../src/modules/notifications/notification.controller.js';
import { createNotificationRouter } from '../../../src/modules/notifications/notification.routes.js';
import { createNotificationService } from '../../../src/modules/notifications/notification.service.js';
import { signAccessToken } from '../../../src/utils/tokenUtils.js';

const FIXED_NOW = new Date('2026-04-20T12:00:00.000Z');

/**
 * In-memory repository mirroring MySQL `notifications`, `user_profiles`, `users`,
 * and upcoming reminder candidate queries with strict `user_id` ownership and
 * `(user_id, dedupe_key)` uniqueness enforcement.
 */
function createInMemoryNotificationRepository(store) {
  let nextId = 1;

  return {
    async listForUser(
      userId,
      { page = 1, limit = 50, read = 'all', category = 'all', includeArchived = false } = {}
    ) {
      const owned = store.notifications.filter((n) => Number(n.user_id) === Number(userId));
      const unreadCount = owned.filter((n) => !n.archived_at && !n.read_at).length;

      const filtered = owned
        .filter((n) => {
          if (!includeArchived && n.archived_at) return false;
          if (read === 'unread' && n.read_at) return false;
          if (read === 'read' && !n.read_at) return false;
          if (category && category !== 'all') {
            if (category === 'account') {
              if (!['account', 'system'].includes(n.type)) return false;
            } else if (n.type !== category) {
              return false;
            }
          }
          return true;
        })
        .sort(
          (a, b) =>
            new Date(b.created_at).getTime() - new Date(a.created_at).getTime() ||
            Number(b.id) - Number(a.id)
        );

      const safeLimit = Math.min(100, Math.max(1, Number(limit) || 50));
      const safePage = Math.max(1, Number(page) || 1);
      const start = (safePage - 1) * safeLimit;

      return {
        rows: filtered.slice(start, start + safeLimit),
        total: filtered.length,
        unreadCount,
        page: safePage,
        limit: safeLimit,
      };
    },

    async findByIdForUser(notificationId, userId) {
      return (
        store.notifications.find(
          (n) => Number(n.id) === Number(notificationId) && Number(n.user_id) === Number(userId)
        ) || null
      );
    },

    async findByDedupeKeyForUser(userId, dedupeKey) {
      if (!dedupeKey) return null;
      return (
        store.notifications.find(
          (n) => Number(n.user_id) === Number(userId) && n.dedupe_key === dedupeKey
        ) || null
      );
    },

    async createForUser(userId, data) {
      if (data.dedupe_key) {
        const dup = await this.findByDedupeKeyForUser(userId, data.dedupe_key);
        if (dup) {
          return { created: false, duplicate: true, row: dup };
        }
      }

      const row = {
        id: nextId++,
        user_id: Number(userId),
        type: data.type || 'reminder',
        entity_type: data.entity_type || null,
        entity_id: data.entity_id !== undefined && data.entity_id !== null ? Number(data.entity_id) : null,
        dedupe_key: data.dedupe_key || null,
        title: data.title,
        body: data.body,
        action_url: data.action_url || null,
        action_label: data.action_label || null,
        read_at: null,
        archived_at: null,
        created_at: new Date(FIXED_NOW.getTime() + nextId * 1000).toISOString(),
      };
      store.notifications.push(row);
      return { created: true, duplicate: false, row };
    },

    async setReadStateForUser(notificationId, userId, isRead, nowUtc = new Date()) {
      const target = store.notifications.find(
        (n) =>
          Number(n.id) === Number(notificationId) &&
          Number(n.user_id) === Number(userId) &&
          !n.archived_at
      );
      if (!target) return null;
      target.read_at = isRead ? nowUtc.toISOString() : null;
      return target;
    },

    async markAllReadForUser(userId, nowUtc = new Date()) {
      let count = 0;
      for (const n of store.notifications) {
        if (Number(n.user_id) === Number(userId) && !n.archived_at && !n.read_at) {
          n.read_at = nowUtc.toISOString();
          count += 1;
        }
      }
      return count;
    },

    async archiveForUser(notificationId, userId, nowUtc = new Date()) {
      const target = store.notifications.find(
        (n) => Number(n.id) === Number(notificationId) && Number(n.user_id) === Number(userId)
      );
      if (!target) return null;
      if (!target.archived_at) target.archived_at = nowUtc.toISOString();
      return target;
    },

    async deletePermanentlyForUser(notificationId, userId) {
      const idx = store.notifications.findIndex(
        (n) => Number(n.id) === Number(notificationId) && Number(n.user_id) === Number(userId)
      );
      if (idx === -1) return false;
      store.notifications.splice(idx, 1);
      return true;
    },

    async findUserNotificationContext(userId) {
      const user = store.users.find((u) => Number(u.id) === Number(userId));
      if (!user) return null;
      const profile = store.profiles.find((p) => Number(p.user_id) === Number(userId));
      return {
        user_id: user.id,
        email: user.email,
        full_name: user.full_name,
        email_verified_at: user.email_verified_at,
        timezone: user.timezone || 'UTC',
        notification_preferences_json: profile?.notification_preferences_json ?? null,
        preferences_updated_at: profile?.updated_at ?? null,
      };
    },

    async saveUserNotificationPreferences(userId, preferencesObject) {
      let profile = store.profiles.find((p) => Number(p.user_id) === Number(userId));
      if (!profile) {
        profile = { user_id: Number(userId), notification_preferences_json: null, updated_at: null };
        store.profiles.push(profile);
      }
      profile.notification_preferences_json = JSON.stringify(preferencesObject);
      profile.updated_at = FIXED_NOW.toISOString();
      return this.findUserNotificationContext(userId);
    },

    async findUpcomingReminderCandidates(
      userId,
      { nowUtc, examWindowEndUtc, taskWindowEndUtc, sessionWindowEndUtc }
    ) {
      const nowMs = nowUtc.getTime();
      return {
        exams: store.exams.filter(
          (e) =>
            Number(e.user_id) === Number(userId) &&
            new Date(e.starts_at).getTime() >= nowMs &&
            new Date(e.starts_at).getTime() <= examWindowEndUtc.getTime()
        ),
        tasks: store.tasks.filter(
          (t) =>
            Number(t.user_id) === Number(userId) &&
            t.status !== 'completed' &&
            t.due_at &&
            new Date(t.due_at).getTime() >= nowMs &&
            new Date(t.due_at).getTime() <= taskWindowEndUtc.getTime()
        ),
        sessions: store.sessions.filter(
          (s) =>
            Number(s.user_id) === Number(userId) &&
            s.status === 'scheduled' &&
            new Date(s.starts_at).getTime() >= nowMs &&
            new Date(s.starts_at).getTime() <= sessionWindowEndUtc.getTime()
        ),
      };
    },
  };
}

describe('Module 13 — Notifications Centre & Notification Settings Backend', () => {
  const testSecret = 'notifications-module13-test-jwt-secret-12345';
  let prevJwtSecret;
  let server;
  let baseUrl;
  let store;
  let service;
  let emailState;
  let user1Token;
  let user2Token;
  let unverifiedUserToken;

  before(async () => {
    prevJwtSecret = process.env.JWT_SECRET;
    process.env.JWT_SECRET = testSecret;

    store = {
      users: [],
      profiles: [],
      notifications: [],
      exams: [],
      tasks: [],
      sessions: [],
    };

    emailState = {
      configured: true,
      shouldFail: false,
      sent: [],
    };

    const mockEmailProvider = {
      isConfigured: () => emailState.configured,
      async sendEmail(payload) {
        if (emailState.shouldFail) {
          const err = new Error('SMTP connection refused');
          err.code = 'ECONNREFUSED';
          throw err;
        }
        if (!emailState.configured) {
          return { delivered: false, mode: 'unconfigured' };
        }
        emailState.sent.push(payload);
        return { delivered: true, mode: 'transport' };
      },
    };

    const repository = createInMemoryNotificationRepository(store);
    service = createNotificationService({
      repository,
      emailProvider: mockEmailProvider,
      nowProvider: () => new Date(FIXED_NOW.getTime()),
    });
    const controller = createNotificationController(service);
    const router = createNotificationRouter(controller);

    const app = express();
    app.use(express.json());
    app.use(requestLogger);
    app.use('/api/v1/notifications', router);
    app.use(errorHandler);

    await new Promise((resolve) => {
      server = app.listen(0, '127.0.0.1', () => {
        const { port } = server.address();
        baseUrl = `http://127.0.0.1:${port}`;
        resolve();
      });
    });

    user1Token = signAccessToken({ sub: 101, role: 'student' }, testSecret, '15m');
    user2Token = signAccessToken({ sub: 202, role: 'student' }, testSecret, '15m');
    unverifiedUserToken = signAccessToken({ sub: 303, role: 'student' }, testSecret, '15m');
  });

  after(async () => {
    if (server) {
      await new Promise((resolve) => server.close(resolve));
    }
    if (prevJwtSecret === undefined) delete process.env.JWT_SECRET;
    else process.env.JWT_SECRET = prevJwtSecret;
  });

  beforeEach(() => {
    store.users = [
      {
        id: 101,
        email: 'learner1@example.com',
        full_name: 'Learner One',
        email_verified_at: '2026-01-10T00:00:00.000Z',
        timezone: 'UTC',
      },
      {
        id: 202,
        email: 'learner2@example.com',
        full_name: 'Learner Two',
        email_verified_at: '2026-01-11T00:00:00.000Z',
        timezone: 'UTC',
      },
      {
        id: 303,
        email: 'unverified@example.com',
        full_name: 'Unverified Learner',
        email_verified_at: null,
        timezone: 'UTC',
      },
    ];
    store.profiles = [];
    store.notifications = [];
    store.exams = [];
    store.tasks = [];
    store.sessions = [];
    emailState.configured = true;
    emailState.shouldFail = false;
    emailState.sent = [];
  });

  async function api(path, { method = 'GET', token = user1Token, body = undefined } = {}) {
    const headers = {};
    if (token) headers.Authorization = `Bearer ${token}`;
    if (body !== undefined) headers['Content-Type'] = 'application/json';
    const res = await fetch(`${baseUrl}${path}`, {
      method,
      headers,
      body: body !== undefined ? JSON.stringify(body) : undefined,
    });
    const json = await res.json();
    return { status: res.status, body: json };
  }

  describe('Authentication & Validation', () => {
    it('rejects unauthenticated requests across all notification routes with 401', async () => {
      for (const [method, path] of [
        ['GET', '/api/v1/notifications'],
        ['GET', '/api/v1/notifications/preferences'],
        ['PUT', '/api/v1/notifications/preferences'],
        ['POST', '/api/v1/notifications/read-all'],
        ['PATCH', '/api/v1/notifications/1/read'],
        ['DELETE', '/api/v1/notifications/1'],
      ]) {
        const res = await api(path, { method, token: null });
        assert.equal(res.status, 401);
        assert.equal(res.body.code, 'UNAUTHORIZED');
      }
    });

    it('rejects invalid query params, invalid IDs, and malformed or forbidden preference fields with 400', async () => {
      const badRead = await api('/api/v1/notifications?read=invalid');
      assert.equal(badRead.status, 400);
      assert.equal(badRead.body.code, 'VALIDATION_ERROR');

      const badCat = await api('/api/v1/notifications?category=unknown');
      assert.equal(badCat.status, 400);

      const badId = await api('/api/v1/notifications/not-a-number/read', { method: 'PATCH' });
      assert.equal(badId.status, 400);

      const emptyPrefs = await api('/api/v1/notifications/preferences', {
        method: 'PUT',
        body: {},
      });
      assert.equal(emptyPrefs.status, 400);

      const forbiddenPrefs = await api('/api/v1/notifications/preferences', {
        method: 'PUT',
        body: { user_id: 202, channels: { in_app: true } },
      });
      assert.equal(forbiddenPrefs.status, 400);
      assert.ok(forbiddenPrefs.body.details.user_id);

      const badPerm = await api('/api/v1/notifications/preferences', {
        method: 'PUT',
        body: { channels: { browser: true }, browser_permission_state: 'maybe' },
      });
      assert.equal(badPerm.status, 400);
    });
  });

  describe('Listing, Pagination, Detail, Read/Unread State & Archive/Delete', () => {
    it('lists notifications with pagination, filters, detail retrieval, read/unread toggle, and mark-all-read', async () => {
      const n1 = await service.dispatchNotification(101, {
        eventType: 'study_reminder',
        entityId: 11,
        dedupeKey: 'session:11:15m',
        title: 'Algorithms block starting soon',
        body: 'Your 60-minute focus block starts in 15 minutes.',
      });
      const n2 = await service.dispatchNotification(101, {
        eventType: 'upcoming_exam',
        entityId: 22,
        dedupeKey: 'exam:22:48h',
        title: 'Database Midterm in 48 hours',
        body: 'Review B-Trees and normalization.',
      });
      const n3 = await service.dispatchNotification(101, {
        eventType: 'plan_update',
        entityId: 33,
        dedupeKey: 'plan:33:v2',
        title: 'Study plan updated',
        body: 'Your weekly plan v2 is ready for review.',
      });
      // Another user's notification must never leak into User 101's list or unread count
      await service.dispatchNotification(202, {
        eventType: 'task_deadline',
        entityId: 99,
        dedupeKey: 'task:99:24h',
        title: 'User 202 private deadline',
        body: 'Must remain invisible to User 101.',
      });

      assert.equal(n1.created, true);
      assert.equal(n2.created, true);
      assert.equal(n3.created, true);

      // Default listing + pagination
      const listPage1 = await api('/api/v1/notifications?page=1&limit=2');
      assert.equal(listPage1.status, 200);
      assert.equal(listPage1.body.data.items.length, 2);
      assert.equal(listPage1.body.data.unread_count, 3);
      assert.equal(listPage1.body.data.total_count, 3);
      assert.equal(listPage1.body.data.pagination.total_pages, 2);

      // Category filter
      const deadlinesOnly = await api('/api/v1/notifications?category=deadline');
      assert.equal(deadlinesOnly.status, 200);
      assert.equal(deadlinesOnly.body.data.items.length, 1);
      assert.equal(deadlinesOnly.body.data.items[0].id, n2.notification.id);

      // Detail retrieval
      const detail = await api(`/api/v1/notifications/${n1.notification.id}`);
      assert.equal(detail.status, 200);
      assert.equal(detail.body.data.id, n1.notification.id);
      assert.equal(detail.body.data.is_read, false);
      assert.equal(detail.body.data.action_url, '/sessions/11/focus');

      // Mark single notification as read
      const markedRead = await api(`/api/v1/notifications/${n1.notification.id}/read`, {
        method: 'PATCH',
      });
      assert.equal(markedRead.status, 200);
      assert.equal(markedRead.body.data.is_read, true);
      assert.ok(markedRead.body.data.read_at);

      // Unread filter now returns 2 items
      const unreadOnly = await api('/api/v1/notifications?read=unread');
      assert.equal(unreadOnly.status, 200);
      assert.equal(unreadOnly.body.data.items.length, 2);
      assert.equal(unreadOnly.body.data.unread_count, 2);

      // Mark back as unread
      const markedUnread = await api(`/api/v1/notifications/${n1.notification.id}/unread`, {
        method: 'PATCH',
      });
      assert.equal(markedUnread.status, 200);
      assert.equal(markedUnread.body.data.is_read, false);
      assert.equal(markedUnread.body.data.read_at, null);

      // Bulk mark-all-read (POST used by Client)
      const markAll = await api('/api/v1/notifications/read-all', { method: 'POST' });
      assert.equal(markAll.status, 200);
      assert.equal(markAll.body.data.updated_count, 3);
      assert.equal(markAll.body.data.unread_count, 0);

      // User 202's notification is still unread
      const user2List = await api('/api/v1/notifications', { token: user2Token });
      assert.equal(user2List.status, 200);
      assert.equal(user2List.body.data.unread_count, 1);
      assert.equal(user2List.body.data.items.length, 1);
    });

    it('supports soft-archiving (preserving dedupe protection) and permanent deletion', async () => {
      const created = await service.dispatchNotification(101, {
        eventType: 'task_deadline',
        entityId: 50,
        dedupeKey: 'task:50:24h',
        title: 'Submit AWT Lab',
        body: 'Due tomorrow at 18:00.',
      });

      // Soft-archive via DELETE
      const archived = await api(`/api/v1/notifications/${created.notification.id}`, {
        method: 'DELETE',
      });
      assert.equal(archived.status, 200);
      assert.equal(archived.body.data.archived, true);
      assert.equal(archived.body.data.deleted, false);

      // Hidden from default feed
      const activeList = await api('/api/v1/notifications');
      assert.equal(activeList.body.data.items.length, 0);

      // Re-dispatching the exact same event is STILL deduplicated even after archive!
      const reEmitted = await service.dispatchNotification(101, {
        eventType: 'task_deadline',
        entityId: 50,
        dedupeKey: 'task:50:24h',
        title: 'Submit AWT Lab',
        body: 'Due tomorrow at 18:00.',
      });
      assert.equal(reEmitted.created, false);
      assert.equal(reEmitted.duplicate, true);

      // Permanent deletion removes the row
      const hardDeleted = await api(
        `/api/v1/notifications/${created.notification.id}?permanent=true`,
        { method: 'DELETE' }
      );
      assert.equal(hardDeleted.status, 200);
      assert.equal(hardDeleted.body.data.deleted, true);

      const afterDelete = await api(`/api/v1/notifications/${created.notification.id}`);
      assert.equal(afterDelete.status, 404);
    });

    it('enforces strict ownership across detail, read/unread, archive, and delete endpoints', async () => {
      const user1Notif = await service.dispatchNotification(101, {
        eventType: 'account_alert',
        dedupeKey: 'account:101:pwd-1',
        title: 'Password updated',
        body: 'Your password was changed.',
      });
      const id = user1Notif.notification.id;

      for (const [method, path] of [
        ['GET', `/api/v1/notifications/${id}`],
        ['PATCH', `/api/v1/notifications/${id}/read`],
        ['PATCH', `/api/v1/notifications/${id}/unread`],
        ['PATCH', `/api/v1/notifications/${id}/archive`],
        ['DELETE', `/api/v1/notifications/${id}`],
      ]) {
        const res = await api(path, { method, token: user2Token });
        assert.equal(res.status, 404);
        assert.equal(res.body.code, 'RESOURCE_NOT_FOUND');
      }
    });
  });

  describe('Notification Preferences & Server Capability Ceilings', () => {
    it('returns defaults + capabilities, persists updates, and enforces capability ceilings', async () => {
      // Initial GET returns defaults and honest server capabilities
      const initial = await api('/api/v1/notifications/preferences');
      assert.equal(initial.status, 200);
      assert.equal(initial.body.data.capabilities.in_app, true);
      assert.equal(initial.body.data.capabilities.email, true);
      assert.equal(initial.body.data.capabilities.sms, false);
      assert.equal(initial.body.data.capabilities.email_verified, true);
      assert.equal(initial.body.data.preferences.channels.in_app, true);
      assert.equal(initial.body.data.preferences.channels.sms, false);

      // Attempt to enable unsupported SMS and browser without 'granted' permission
      const updated = await api('/api/v1/notifications/preferences', {
        method: 'PUT',
        body: {
          channels: { in_app: true, email: true, browser: true, sms: true },
          alerts: {
            study_reminders: true,
            exam_reminders: false,
            task_deadlines: true,
            account_alerts: true,
            subscription_alerts: false,
          },
          browser_permission_state: 'default',
        },
      });
      assert.equal(updated.status, 200);
      assert.equal(updated.body.data.preferences.channels.sms, false);
      assert.equal(updated.body.data.preferences.channels.browser, false);
      assert.equal(updated.body.data.preferences.alerts.exam_reminders, false);
      assert.equal(updated.body.data.preferences.alerts.subscription_alerts, false);

      // Browser enabled when browser_permission_state is explicitly 'granted'
      const granted = await api('/api/v1/notifications/preferences', {
        method: 'PUT',
        body: {
          channels: { browser: true },
          browser_permission_state: 'granted',
        },
      });
      assert.equal(granted.status, 200);
      assert.equal(granted.body.data.preferences.channels.browser, true);

      // Unverified email user cannot activate email delivery channel
      const unverifiedPut = await api('/api/v1/notifications/preferences', {
        method: 'PUT',
        token: unverifiedUserToken,
        body: { channels: { in_app: true, email: true } },
      });
      assert.equal(unverifiedPut.status, 200);
      assert.equal(unverifiedPut.body.data.capabilities.email_verified, false);
      assert.equal(unverifiedPut.body.data.preferences.channels.email, false);
    });
  });

  describe('Duplicate Prevention, Preference Enforcement & Email Provider Resilience', () => {
    it('generates deduplicated upcoming exam, task deadline, and session reminders while respecting preferences', async () => {
      store.exams.push({
        id: 701,
        user_id: 101,
        title: 'OS Final Exam',
        starts_at: '2026-04-21T10:00:00.000Z', // 22h ahead -> 48h bucket
        subject_name: 'Operating Systems',
      });
      store.tasks.push({
        id: 801,
        user_id: 101,
        title: 'Compiler Lab 5',
        status: 'pending',
        due_at: '2026-04-21T08:00:00.000Z', // 20h ahead -> 24h bucket
        subject_name: 'Compilers',
      });
      store.sessions.push({
        id: 901,
        user_id: 101,
        title: 'OS Memory Paging Review',
        status: 'scheduled',
        starts_at: '2026-04-20T12:10:00.000Z', // 10m ahead -> 15m bucket
        planned_minutes: 45,
        subject_name: 'Operating Systems',
      });

      // Disable exam_reminders so exam alert is suppressed while task & session alerts fire
      await api('/api/v1/notifications/preferences', {
        method: 'PUT',
        body: { alerts: { exam_reminders: false, task_deadlines: true, study_reminders: true } },
      });

      const firstSync = await service.syncUpcomingEventNotifications(101);
      assert.equal(firstSync.created_count, 2);
      assert.equal(firstSync.suppressed_count, 1);
      assert.equal(firstSync.duplicate_count, 0);

      // Second sync immediately after must create ZERO duplicates!
      const secondSync = await service.syncUpcomingEventNotifications(101);
      assert.equal(secondSync.created_count, 0);
      assert.equal(secondSync.duplicate_count, 2);
      assert.equal(secondSync.suppressed_count, 1);

      const list = await api('/api/v1/notifications');
      assert.equal(list.body.data.items.length, 2);
    });

    it('preserves in-app notification creation when email provider fails or is unconfigured', async () => {
      // Scenario A: Email provider throws SMTP error
      emailState.configured = true;
      emailState.shouldFail = true;

      const failedEmailResult = await service.dispatchNotification(101, {
        eventType: 'plan_update',
        entityId: 400,
        dedupeKey: 'plan:400:v1',
        title: 'AI study plan generated',
        body: 'Your updated 14-day schedule is ready.',
      });

      assert.equal(failedEmailResult.created, true);
      assert.equal(failedEmailResult.delivery.in_app, 'delivered');
      assert.equal(failedEmailResult.delivery.email, 'failed');
      assert.ok(failedEmailResult.notification.id);

      // Scenario B: Email provider is unconfigured
      emailState.configured = false;
      emailState.shouldFail = false;

      const unconfiguredPrefs = await api('/api/v1/notifications/preferences');
      assert.equal(unconfiguredPrefs.status, 200);
      assert.equal(unconfiguredPrefs.body.data.capabilities.email, false);
      assert.equal(unconfiguredPrefs.body.data.preferences.channels.email, false);

      const inAppOnlyResult = await service.dispatchNotification(101, {
        eventType: 'study_reminder',
        entityId: 401,
        dedupeKey: 'session:401:15m',
        title: 'Evening focus session',
        body: 'Starts in 15 minutes.',
      });
      assert.equal(inAppOnlyResult.created, true);
      assert.equal(inAppOnlyResult.delivery.in_app, 'delivered');
      assert.equal(inAppOnlyResult.delivery.email, 'skipped');
    });
  });
});
