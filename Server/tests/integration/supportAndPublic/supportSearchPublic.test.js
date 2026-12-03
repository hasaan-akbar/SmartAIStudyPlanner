import assert from 'node:assert/strict';
import express from 'express';
import { after, before, beforeEach, describe, it } from 'node:test';
import { ERROR_CODES } from '../../../src/constants/errorCodes.js';
import { PLAN_CODES } from '../../../src/constants/subscriptionPlans.js';
import { errorHandler } from '../../../src/middleware/errorHandler.js';
import { createRateLimiter } from '../../../src/middleware/rateLimiter.js';
import { requestLogger } from '../../../src/middleware/requestLogger.js';
import { createSearchRouter } from '../../../src/modules/search/search.routes.js';
import { createSearchService } from '../../../src/modules/search/search.service.js';
import { createSubscriptionRouter } from '../../../src/modules/subscriptions/subscription.routes.js';
import { createSubscriptionService } from '../../../src/modules/subscriptions/subscription.service.js';
import { createSupportRouter } from '../../../src/modules/support/support.routes.js';
import { createSupportService } from '../../../src/modules/support/support.service.js';
import { signAccessToken } from '../../../src/utils/tokenUtils.js';

const FIXED_NOW = new Date('2026-04-20T12:00:00.000Z');

function createInMemoryRepositories(store) {
  let nextTicketId = 1;

  const supportRepository = {
    async findByIdempotencyKey(key) {
      if (!key) return null;
      return store.supportRequests.find((r) => r.idempotency_key === key) || null;
    },

    async findRecentDuplicateSubmission({ email, subject, sinceUtc }) {
      const sinceMs = sinceUtc.getTime();
      return (
        store.supportRequests.find(
          (r) =>
            r.email.toLowerCase() === email.toLowerCase() &&
            r.subject === subject &&
            new Date(r.created_at).getTime() >= sinceMs
        ) || null
      );
    },

    async createSupportRequest(data) {
      if (data.idempotencyKey) {
        const dup = await this.findByIdempotencyKey(data.idempotencyKey);
        if (dup) return { created: false, duplicate: true, row: dup };
      }
      const row = {
        id: nextTicketId++,
        user_id: data.userId,
        idempotency_key: data.idempotencyKey,
        full_name: data.fullName,
        email: data.email,
        category: data.category,
        subject: data.subject,
        message: data.message,
        status: 'OPEN',
        assigned_admin_id: null,
        internal_note: null,
        triage_notes_json: null,
        created_at: FIXED_NOW.toISOString(),
        updated_at: FIXED_NOW.toISOString(),
      };
      store.supportRequests.push(row);
      return { created: true, duplicate: false, row };
    },

    async listForUser(userId, { page = 1, limit = 10, status = 'ALL' } = {}) {
      let rows = store.supportRequests.filter((r) => Number(r.user_id) === Number(userId));
      if (status && status !== 'ALL') {
        rows = rows.filter((r) => r.status === status);
      }
      const start = (page - 1) * limit;
      return { rows: rows.slice(start, start + limit), total: rows.length, page, limit };
    },

    async findByIdForUser(ticketId, userId) {
      return (
        store.supportRequests.find(
          (r) => Number(r.id) === Number(ticketId) && Number(r.user_id) === Number(userId)
        ) || null
      );
    },
  };

  const searchRepository = {
    async searchSubjectsForUser(userId, { q = '', showAll = false, limit = 20 }) {
      const owned = store.subjects.filter((s) => Number(s.user_id) === Number(userId));
      if (!q && showAll) return owned.slice(0, limit);
      const needle = q.toLowerCase();
      return owned
        .filter(
          (s) =>
            s.name.toLowerCase().includes(needle) ||
            String(s.code || '').toLowerCase().includes(needle) ||
            String(s.description || '').toLowerCase().includes(needle)
        )
        .slice(0, limit);
    },

    async searchTasksForUser(userId, { q = '', showAll = false, limit = 20, nowUtc }) {
      const owned = store.tasks.filter((t) => Number(t.user_id) === Number(userId));
      if (!q && showAll) return owned.slice(0, limit);
      const needle = q.toLowerCase();
      const overdueMode = needle === 'overdue';
      return owned
        .filter((t) => {
          const textMatch =
            t.title.toLowerCase().includes(needle) ||
            String(t.description || '').toLowerCase().includes(needle);
          if (overdueMode) {
            const isOverdue =
              t.status !== 'completed' &&
              t.due_at &&
              new Date(t.due_at).getTime() < nowUtc.getTime();
            return isOverdue || textMatch;
          }
          return textMatch;
        })
        .slice(0, limit);
    },

    async searchExamsForUser(userId, { q = '', showAll = false, limit = 20 }) {
      const owned = store.exams.filter((e) => Number(e.user_id) === Number(userId));
      if (!q && showAll) return owned.slice(0, limit);
      const needle = q.toLowerCase();
      return owned
        .filter(
          (e) =>
            e.title.toLowerCase().includes(needle) ||
            String(e.location || '').toLowerCase().includes(needle)
        )
        .slice(0, limit);
    },

    async searchSessionsForUser(userId, { q = '', showAll = false, limit = 20 }) {
      const owned = store.sessions.filter(
        (s) => Number(s.user_id) === Number(userId) && s.plan_status !== 'draft'
      );
      if (!q && showAll) return owned.slice(0, limit);
      const needle = q.toLowerCase();
      return owned
        .filter(
          (s) =>
            String(s.title || '').toLowerCase().includes(needle) ||
            String(s.subject_name || '').toLowerCase().includes(needle)
        )
        .slice(0, limit);
    },
  };

  const subscriptionRepository = {
    async findActivePlans() {
      return store.plans.filter((p) => p.is_active);
    },
    async findEntitlementsByPlanIds(planIds) {
      const set = new Set(planIds.map(Number));
      return store.entitlements.filter((e) => set.has(Number(e.plan_id)));
    },
  };

  return { supportRepository, searchRepository, subscriptionRepository };
}

describe('Module 16 — Support, Public Pricing & Authorized Global Search Backend', () => {
  const testSecret = 'support-search-module16-test-jwt-secret-12345';
  let prevJwtSecret;
  let server;
  let baseUrl;
  let store;
  let user1Token;
  let user2Token;

  before(async () => {
    prevJwtSecret = process.env.JWT_SECRET;
    process.env.JWT_SECRET = testSecret;

    store = {
      supportRequests: [],
      subjects: [],
      tasks: [],
      exams: [],
      sessions: [],
      plans: [],
      entitlements: [],
    };

    const { supportRepository, searchRepository, subscriptionRepository } =
      createInMemoryRepositories(store);

    const supportService = createSupportService({
      repository: supportRepository,
      nowProvider: () => new Date(FIXED_NOW.getTime()),
    });
    const searchService = createSearchService({
      repository: searchRepository,
      nowProvider: () => new Date(FIXED_NOW.getTime()),
    });
    const subscriptionService = createSubscriptionService({
      repository: subscriptionRepository,
      paymentProvider: { providerName: 'unconfigured', isConfigured: () => false },
    });

    const strictSupportLimiter = createRateLimiter({
      windowMs: 60_000,
      maxRequests: 6,
      keyPrefix: 'test_support',
    });

    const app = express();
    app.use(requestLogger);
    app.use(express.json());
    app.use('/api/v1/support', createSupportRouter({ service: supportService, rateLimiter: strictSupportLimiter }));
    app.use('/api/v1/search', createSearchRouter({ service: searchService }));
    app.use('/api/v1/billing', createSubscriptionRouter({ service: subscriptionService }));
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
  });

  after(async () => {
    if (server) {
      await new Promise((resolve) => server.close(resolve));
    }
    if (prevJwtSecret === undefined) delete process.env.JWT_SECRET;
    else process.env.JWT_SECRET = prevJwtSecret;
  });

  beforeEach(() => {
    store.supportRequests = [];
    store.subjects = [
      { id: 1, user_id: 101, code: 'CS301', name: 'Algorithms', difficulty: 'intensive', target_minutes: 240, color: 'teal', status: 'active' },
      { id: 2, user_id: 202, code: 'CS999', name: 'Algorithms Secret User2', difficulty: 'standard', target_minutes: 120, color: 'navy', status: 'active' },
    ];
    store.tasks = [
      { id: 10, user_id: 101, title: 'Graph Traversal Lab', status: 'pending', priority: 'high', due_at: '2026-04-18T12:00:00.000Z', subject_code: 'CS301', subject_name: 'Algorithms' },
      { id: 11, user_id: 101, title: 'Dynamic Programming Homework', status: 'in_progress', priority: 'medium', due_at: '2026-04-25T12:00:00.000Z', subject_code: 'CS301', subject_name: 'Algorithms' },
      { id: 12, user_id: 202, title: 'User 2 Overdue Private Task', status: 'pending', priority: 'high', due_at: '2026-04-10T12:00:00.000Z', subject_code: 'CS999', subject_name: 'Algorithms Secret User2' },
    ];
    store.exams = [
      { id: 20, user_id: 101, title: 'Algorithms Midterm Quiz', starts_at: '2026-04-24T09:00:00.000Z', importance: 'high', location: 'Hall B', subject_code: 'CS301', subject_name: 'Algorithms' },
      { id: 21, user_id: 202, title: 'User 2 Quiz', starts_at: '2026-04-24T09:00:00.000Z', importance: 'high', location: 'Private', subject_code: 'CS999', subject_name: 'Secret' },
    ];
    store.sessions = [
      { id: 30, user_id: 101, title: 'Algorithms Focus Sprint', status: 'scheduled', starts_at: '2026-04-21T10:00:00.000Z', planned_minutes: 60, subject_code: 'CS301', subject_name: 'Algorithms', plan_status: 'active' },
      { id: 31, user_id: 101, title: 'Unconfirmed Draft Algorithms Session', status: 'scheduled', starts_at: '2026-04-22T10:00:00.000Z', planned_minutes: 60, subject_code: 'CS301', subject_name: 'Algorithms', plan_status: 'draft' },
    ];
    store.plans = [
      { id: 1, code: PLAN_CODES.FREE, name: 'Free', price: 0.0, currency: 'USD', billing_interval: 'monthly', is_active: 1 },
      { id: 2, code: PLAN_CODES.PREMIUM_MONTHLY, name: 'Premium Monthly', price: 9.0, currency: 'USD', billing_interval: 'monthly', is_active: 1 },
      { id: 3, code: PLAN_CODES.PREMIUM_ANNUAL, name: 'Premium Annual', price: 79.0, currency: 'USD', billing_interval: 'annual', is_active: 1 },
    ];
    store.entitlements = [
      { id: 1, plan_id: 1, feature_key: 'max_active_subjects', quota_limit: 6, quota_period: 'lifetime', is_enabled: 1 },
      { id: 2, plan_id: 1, feature_key: 'ai_plan_generation', quota_limit: 3, quota_period: 'weekly', is_enabled: 1 },
    ];
  });

  async function api(path, { method = 'GET', token = null, body = undefined, headers = {} } = {}) {
    const reqHeaders = { ...headers };
    if (token) reqHeaders.Authorization = `Bearer ${token}`;
    if (body !== undefined) reqHeaders['Content-Type'] = 'application/json';
    const res = await fetch(`${baseUrl}${path}`, {
      method,
      headers: reqHeaders,
      body: body !== undefined ? JSON.stringify(body) : undefined,
    });
    const json = await res.json();
    return { status: res.status, body: json, headers: res.headers };
  }

  describe('Contact Support Submission, Validation, Spam/Abuse Protection & User Retrieval', () => {
    it('rejects invalid inputs, XSS script tags, honeypot spam, URL spam, and server-managed fields', async () => {
      const badInput = await api('/api/v1/support/requests', {
        method: 'POST',
        body: { full_name: 'A', email: 'invalid', category: 'hack', subject: 'Hi', message: 'short' },
      });
      assert.equal(badInput.status, 400);
      assert.equal(badInput.body.code, 'VALIDATION_ERROR');

      const honeypot = await api('/api/v1/support/requests', {
        method: 'POST',
        body: {
          full_name: 'Bot Spammer',
          email: 'bot@spam.test',
          category: 'general',
          subject: 'Legit looking subject',
          message: 'This is a long enough spam message with honeypot filled.',
          website: 'https://spam-bot.invalid',
        },
      });
      assert.equal(honeypot.status, 400);
      assert.ok(honeypot.body.details.website);

      const urlSpam = await api('/api/v1/support/requests', {
        method: 'POST',
        body: {
          full_name: 'Link Spammer',
          email: 'links@spam.test',
          category: 'general',
          subject: 'Check these links',
          message:
            'Visit https://a.test https://b.test https://c.test https://d.test https://e.test https://f.test now!',
        },
      });
      assert.equal(urlSpam.status, 400);
      assert.ok(urlSpam.body.details.message);

      const scriptInjection = await api('/api/v1/support/requests', {
        method: 'POST',
        body: {
          full_name: 'Test User',
          email: 'xss@example.edu',
          category: 'technical',
          subject: 'Bug report',
          message: 'Hello <script>alert(1)</script> broken form test.',
          status: 'RESOLVED',
        },
      });
      assert.equal(scriptInjection.status, 400);
      assert.ok(scriptInjection.body.details.status);
    });

    it('accepts authenticated & guest submissions without trusting spoofed user_id, deduplicates via Idempotency-Key, blocks duplicate bursts, and enforces ownership + privacy on retrieval', async () => {
      // Guest attempts to spoof user_id=101 -> server forces user_id=null!
      const guestSubmit = await api('/api/v1/support/requests', {
        method: 'POST',
        body: {
          user_id: 101,
          full_name: 'Guest Visitor',
          email: 'guest@example.edu',
          category: 'general',
          subject: 'Pricing question from guest',
          message: 'Do you offer university student discounts for annual plans?',
        },
      });
      assert.equal(guestSubmit.status, 201);
      assert.equal(guestSubmit.body.data.user_id, null);
      assert.match(guestSubmit.body.data.ticket_id, /^SUP-/);

      // Duplicate burst with same email + subject within 5 min -> 429 RATE_LIMITED
      const duplicateBurst = await api('/api/v1/support/requests', {
        method: 'POST',
        body: {
          full_name: 'Guest Visitor',
          email: 'guest@example.edu',
          category: 'general',
          subject: 'Pricing question from guest',
          message: 'Sending the exact same inquiry again right away.',
        },
      });
      assert.equal(duplicateBurst.status, 429);
      assert.equal(duplicateBurst.body.code, ERROR_CODES.RATE_LIMITED);

      // Authenticated User 1 submits with Idempotency-Key (even spoofing user_id=202 -> forced to 101!)
      const authSubmit = await api('/api/v1/support/requests', {
        method: 'POST',
        token: user1Token,
        headers: { 'Idempotency-Key': 'sup_idemp_user1_001' },
        body: {
          user_id: 202,
          full_name: 'Alice Learner',
          email: 'alice@example.edu',
          category: 'planner',
          subject: 'Schedule generation help',
          message: 'My afternoon availability block is not appearing in my study plan.',
        },
      });
      assert.equal(authSubmit.status, 201);
      assert.equal(authSubmit.body.data.user_id, 101);
      const user1TicketId = authSubmit.body.data.id;

      // Retry with same Idempotency-Key returns same ticket idempotently
      const idempRetry = await api('/api/v1/support/requests', {
        method: 'POST',
        token: user1Token,
        headers: { 'Idempotency-Key': 'sup_idemp_user1_001' },
        body: {
          full_name: 'Alice Learner',
          email: 'alice@example.edu',
          category: 'planner',
          subject: 'Schedule generation help',
          message: 'My afternoon availability block is not appearing in my study plan.',
        },
      });
      assert.equal(idempRetry.status, 201);
      assert.equal(idempRetry.body.data.id, user1TicketId);
      assert.equal(idempRetry.body.data.duplicate, true);

      // Simulate Admin adding private internal triage note on shared support_requests row
      store.supportRequests.find((r) => r.id === user1TicketId).internal_note =
        'Confidential internal admin triage note';

      // Unauthenticated GET /support/requests -> 401
      const unauthList = await api('/api/v1/support/requests');
      assert.equal(unauthList.status, 401);

      // User 1 retrieves ONLY their own ticket AND internal_note is NEVER exposed!
      const user1List = await api('/api/v1/support/requests', { token: user1Token });
      assert.equal(user1List.status, 200);
      assert.equal(user1List.body.data.requests.length, 1);
      assert.equal(user1List.body.data.requests[0].id, user1TicketId);
      assert.equal(user1List.body.data.requests[0].internal_note, undefined);

      // User 2 cannot view User 1's support ticket
      const foreignTicket = await api(`/api/v1/support/requests/${user1TicketId}`, {
        token: user2Token,
      });
      assert.equal(foreignTicket.status, 404);

      // Exceeding the strict support submission rate limit triggers 429 RATE_LIMITED + Retry-After
      const rateLimitedGuest = await api('/api/v1/support/requests', {
        method: 'POST',
        body: {
          full_name: 'Burst Visitor',
          email: 'burst@example.edu',
          category: 'general',
          subject: 'Another inquiry past limit',
          message: 'Sending another request past the per-IP rate limit ceiling.',
        },
      });
      assert.equal(rateLimitedGuest.status, 429);
      assert.equal(rateLimitedGuest.body.code, ERROR_CODES.RATE_LIMITED);
      assert.ok(rateLimitedGuest.headers.get('retry-after'));
    });
  });

  describe('Public Authoritative Pricing Retrieval', () => {
    it('serves authoritative server-side plans publicly without authentication', async () => {
      const res = await api('/api/v1/billing/plans');
      assert.equal(res.status, 200);
      assert.equal(res.body.data.plans.length, 3);
      assert.equal(res.body.data.plans[1].amount_cents, 900);
      assert.equal(res.body.data.plans[2].amount_cents, 7900);
      assert.equal(res.body.data.plans[0].limits.max_active_subjects, 6);
    });
  });

  describe('Global Search Authorization, Scoping & Filtering', () => {
    it('rejects unauthenticated search requests with 401 and invalid params with 400', async () => {
      const unauth = await api('/api/v1/search?q=Algorithms');
      assert.equal(unauth.status, 401);
      assert.equal(unauth.body.code, 'UNAUTHORIZED');

      const badType = await api('/api/v1/search?q=Algo&type=admin_logs', { token: user1Token });
      assert.equal(badType.status, 400);
      assert.equal(badType.body.code, 'VALIDATION_ERROR');

      const tooLong = await api(`/api/v1/search?q=${'a'.repeat(125)}`, { token: user1Token });
      assert.equal(tooLong.status, 400);
    });

    it('returns strictly user-owned subjects, tasks, exams, and active sessions (excluding drafts and foreign user records)', async () => {
      const res = await api('/api/v1/search?q=Algorithms', { token: user1Token });
      assert.equal(res.status, 200);

      const { results, counts } = res.body.data;
      assert.equal(counts.subjects, 1);
      assert.equal(results.subjects[0].id, 1);
      assert.equal(counts.exams, 1);
      assert.equal(results.exams[0].id, 20);
      // Draft session #31 excluded; only active session #30 returned
      assert.equal(counts.sessions, 1);
      assert.equal(results.sessions[0].id, 30);

      // Overdue quick suggestion matches User 1's overdue task ONLY (never User 2's overdue task #12!)
      const overdueRes = await api('/api/v1/search?q=Overdue&type=tasks', { token: user1Token });
      assert.equal(overdueRes.status, 200);
      assert.equal(overdueRes.body.data.counts.tasks, 1);
      assert.equal(overdueRes.body.data.results.tasks[0].id, 10);
      assert.equal(overdueRes.body.data.results.tasks[0].isOverdue, true);

      // Show all scope returns only User 2's owned items for User 2
      const user2All = await api('/api/v1/search?scope=all', { token: user2Token });
      assert.equal(user2All.status, 200);
      assert.equal(user2All.body.data.counts.subjects, 1);
      assert.equal(user2All.body.data.results.subjects[0].id, 2);
      assert.equal(user2All.body.data.counts.tasks, 1);
      assert.equal(user2All.body.data.results.tasks[0].id, 12);
    });
  });
});
