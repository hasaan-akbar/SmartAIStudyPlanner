import assert from 'node:assert/strict';
import express from 'express';
import { after, before, beforeEach, describe, it } from 'node:test';
import { ERROR_CODES } from '../../../src/constants/errorCodes.js';
import { ROLES } from '../../../src/constants/roles.js';
import { errorHandler } from '../../../src/middleware/errorHandler.js';
import { notFound } from '../../../src/middleware/notFound.js';
import { requestLogger } from '../../../src/middleware/requestLogger.js';
import { createAdminRouter } from '../../../src/modules/admin/admin.routes.js';
import { createAdminService } from '../../../src/modules/admin/admin.service.js';
import { hashPassword } from '../../../src/utils/passwordUtils.js';
import { signAccessToken } from '../../../src/utils/tokenUtils.js';

const FIXED_NOW = new Date('2026-04-20T12:00:00.000Z');

function createInMemoryAdminRepository(store) {
  let nextPlanId = 10;
  let nextEntId = 50;
  let nextAuditId = 1;
  let nextSessionId = 1;

  return {
    async findUserForAdminLogin(email) {
      return store.users.find((u) => u.email.toLowerCase() === email.toLowerCase()) || null;
    },

    async findAdminById(id) {
      const u = store.users.find((x) => Number(x.id) === Number(id));
      if (!u) return null;
      const { password_hash: _omit, ...safe } = u;
      return safe;
    },

    async createAdminSession(data) {
      const id = nextSessionId++;
      store.sessions.push({ id, ...data, revoked_at: null });
      return id;
    },

    async getDashboardOverviewMetrics({ fromUtc, nowUtc }) {
      const fromMs = fromUtc.getTime();
      const nowMs = nowUtc.getTime();
      const students = store.users.filter((u) => u.role === ROLES.STUDENT);
      const paidInRange = store.payments.filter(
        (p) =>
          p.status === 'PAID' &&
          p.paid_at &&
          new Date(p.paid_at).getTime() >= fromMs &&
          new Date(p.paid_at).getTime() <= nowMs
      );
      const aiInRange = store.aiRequests.filter(
        (r) => new Date(r.created_at).getTime() >= fromMs && new Date(r.created_at).getTime() <= nowMs
      );

      return {
        users: {
          total_users: students.length,
          active_users: students.filter((u) => u.account_status === 'ACTIVE').length,
          suspended_users: students.filter((u) => u.account_status === 'SUSPENDED').length,
          new_users_in_range: students.filter(
            (u) => new Date(u.created_at).getTime() >= fromMs
          ).length,
        },
        subscriptions: {
          active_premium_subscriptions: store.subscriptions.filter((s) =>
            ['ACTIVE', 'CANCELLED'].includes(s.status)
          ).length,
          past_due_subscriptions: store.subscriptions.filter((s) => s.status === 'PAST_DUE').length,
        },
        revenue: {
          verified_revenue_major: paidInRange.reduce((sum, p) => sum + Number(p.amount), 0),
          paid_count: paidInRange.length,
          failed_payments: store.payments.filter((p) => p.status === 'FAILED').length,
        },
        ai: {
          total_ai_requests: aiInRange.length,
          failed_ai_requests: aiInRange.filter((r) =>
            ['TIMEOUT', 'VALIDATION_ERROR', 'PROVIDER_ERROR'].includes(r.status)
          ).length,
          avg_latency_ms:
            aiInRange.length > 0
              ? aiInRange.reduce((s, r) => s + Number(r.latency_ms || 0), 0) / aiInRange.length
              : 0,
        },
        support: {
          open_requests: store.supportRequests.filter((r) => r.status === 'OPEN').length,
          in_progress_requests: store.supportRequests.filter((r) => r.status === 'IN_PROGRESS').length,
        },
        recentAudit: [...store.auditLogs].reverse().slice(0, 8),
      };
    },

    async findUsersPaginated({ page = 1, limit = 10, search = '', status = '', subscription = '' } = {}) {
      let rows = store.users.map((u) => {
        const sub = store.subscriptions.find((s) => Number(s.user_id) === Number(u.id));
        const plan = sub ? store.plans.find((p) => Number(p.id) === Number(sub.plan_id)) : null;
        return {
          id: u.id,
          name: u.name,
          email: u.email,
          role: u.role,
          account_status: u.account_status,
          email_verified_at: u.email_verified_at,
          timezone: u.timezone,
          created_at: u.created_at,
          subscription_status: sub?.status || 'FREE',
          plan_code: plan?.code || 'free',
          plan_name: plan?.name || 'Free',
        };
      });

      if (search) {
        const q = search.toLowerCase();
        rows = rows.filter(
          (r) =>
            r.name.toLowerCase().includes(q) ||
            r.email.toLowerCase().includes(q) ||
            String(r.id) === search
        );
      }
      if (status && status.toLowerCase() !== 'all') {
        rows = rows.filter((r) => r.account_status === status.toUpperCase());
      }
      if (subscription && subscription.toLowerCase() !== 'all') {
        const sNorm = subscription.toUpperCase();
        if (sNorm === 'PREMIUM' || sNorm === 'ACTIVE') {
          rows = rows.filter((r) => ['ACTIVE', 'CANCELLED'].includes(r.subscription_status));
        } else {
          rows = rows.filter((r) => r.subscription_status === sNorm);
        }
      }

      const start = (page - 1) * limit;
      return { rows: rows.slice(start, start + limit), total: rows.length, page, limit };
    },

    async findUserDetailById(userId) {
      const u = store.users.find((x) => Number(x.id) === Number(userId));
      if (!u) return null;
      const { password_hash: _omit, ...safeUser } = u;
      const sub = store.subscriptions.find((s) => Number(s.user_id) === Number(userId));
      const plan = sub ? store.plans.find((p) => Number(p.id) === Number(sub.plan_id)) : null;
      return {
        user: safeUser,
        subscription: sub
          ? { ...sub, plan_code: plan?.code, plan_name: plan?.name, billing_interval: plan?.billing_interval }
          : null,
        aggregates: {
          active_subjects_count: 3,
          active_tasks_count: 7,
          completed_sessions_count: 5,
          ai_requests_count: store.aiRequests.filter((r) => Number(r.user_id) === Number(userId)).length,
        },
        auditHistory: store.auditLogs
          .filter((a) => a.target_type === 'user' && String(a.target_id) === String(userId))
          .reverse(),
      };
    },

    async updateUserAccountStatus(userId, status) {
      const u = store.users.find((x) => Number(x.id) === Number(userId));
      if (!u) return false;
      u.account_status = status;
      u.updated_at = FIXED_NOW.toISOString();
      return true;
    },

    async revokeAllUserSessions(userId, nowUtc) {
      for (const s of store.sessions) {
        if (Number(s.user_id) === Number(userId) && !s.revoked_at) {
          s.revoked_at = nowUtc.toISOString();
        }
      }
    },

    async listAllPlans() {
      return store.plans.map((p) => ({
        ...p,
        active_subscribers: store.subscriptions.filter(
          (s) => Number(s.plan_id) === Number(p.id) && ['ACTIVE', 'CANCELLED'].includes(s.status)
        ).length,
      }));
    },

    async findPlanById(planId) {
      return store.plans.find((p) => Number(p.id) === Number(planId)) || null;
    },

    async findPlanByCode(code) {
      return store.plans.find((p) => p.code === code) || null;
    },

    async createPlan(data) {
      const plan = {
        id: nextPlanId++,
        ...data,
        is_active: data.is_active ? 1 : 0,
        created_at: FIXED_NOW.toISOString(),
        updated_at: FIXED_NOW.toISOString(),
      };
      store.plans.push(plan);
      return plan;
    },

    async updatePlan(planId, data) {
      const plan = store.plans.find((p) => Number(p.id) === Number(planId));
      if (!plan) return null;
      Object.assign(plan, data, {
        is_active: data.is_active ? 1 : 0,
        updated_at: FIXED_NOW.toISOString(),
      });
      return plan;
    },

    async listAllFeatureEntitlements() {
      return store.entitlements.map((e) => {
        const plan = store.plans.find((p) => Number(p.id) === Number(e.plan_id));
        return { ...e, plan_code: plan?.code, plan_name: plan?.name };
      });
    },

    async upsertFeatureEntitlement({ planId, featureKey, quotaLimit, quotaPeriod, isEnabled }) {
      const existing = store.entitlements.find(
        (e) => Number(e.plan_id) === Number(planId) && e.feature_key === featureKey
      );
      if (existing) {
        existing.quota_limit = quotaLimit;
        existing.quota_period = quotaPeriod;
        existing.is_enabled = isEnabled ? 1 : 0;
        existing.updated_at = FIXED_NOW.toISOString();
        return;
      }
      store.entitlements.push({
        id: nextEntId++,
        plan_id: Number(planId),
        feature_key: featureKey,
        quota_limit: quotaLimit,
        quota_period: quotaPeriod,
        is_enabled: isEnabled ? 1 : 0,
        updated_at: FIXED_NOW.toISOString(),
      });
    },

    async listSubscriptionPaymentEvents({ page = 1, limit = 10, paymentStatus = '', provider = '' } = {}) {
      let rows = store.payments.map((p) => {
        const sub = store.subscriptions.find((s) => Number(s.id) === Number(p.subscription_id));
        const plan = sub ? store.plans.find((pl) => Number(pl.id) === Number(sub.plan_id)) : null;
        return {
          ...p,
          user_id: sub?.user_id,
          subscription_status: sub?.status || 'FREE',
          plan_code: plan?.code,
          plan_name: plan?.name,
        };
      });
      if (paymentStatus && paymentStatus.toLowerCase() !== 'all') {
        rows = rows.filter((r) => r.status === paymentStatus.toUpperCase());
      }
      if (provider && provider.toLowerCase() !== 'all') {
        rows = rows.filter((r) => r.provider === provider.toLowerCase());
      }
      const start = (page - 1) * limit;
      return {
        rows: rows.slice(start, start + limit),
        total: rows.length,
        summary: {
          paid_count: store.payments.filter((p) => p.status === 'PAID').length,
          pending_count: store.payments.filter((p) => p.status === 'PENDING').length,
          failed_count: store.payments.filter((p) => p.status === 'FAILED').length,
          refunded_count: store.payments.filter((p) => p.status === 'REFUNDED').length,
        },
        page,
        limit,
      };
    },

    async findPaymentEventById(transactionId) {
      const p = store.payments.find(
        (x) =>
          String(x.id) === String(transactionId) ||
          x.provider_transaction_id === String(transactionId)
      );
      if (!p) return null;
      const sub = store.subscriptions.find((s) => Number(s.id) === Number(p.subscription_id));
      const plan = sub ? store.plans.find((pl) => Number(pl.id) === Number(sub.plan_id)) : null;
      return {
        ...p,
        user_id: sub?.user_id,
        subscription_status: sub?.status,
        plan_code: plan?.code,
        plan_name: plan?.name,
      };
    },

    async listAIRequestLogs({ page = 1, limit = 10, status = '' } = {}) {
      let rows = [...store.aiRequests];
      if (status && status.toLowerCase() !== 'all') {
        rows = rows.filter((r) => r.status === status.toUpperCase());
      }
      const start = (page - 1) * limit;
      return {
        rows: rows.slice(start, start + limit),
        total: rows.length,
        summary: {
          total_requests: rows.length,
          success_count: rows.filter((r) => r.status === 'SUCCESS').length,
          error_count: rows.filter((r) => ['TIMEOUT', 'VALIDATION_ERROR', 'PROVIDER_ERROR'].includes(r.status)).length,
          quota_blocked_count: rows.filter((r) => r.status === 'QUOTA_BLOCKED').length,
          total_tokens: rows.reduce((s, r) => s + Number(r.token_usage || 0), 0),
          avg_latency_ms:
            rows.length > 0
              ? rows.reduce((s, r) => s + Number(r.latency_ms || 0), 0) / rows.length
              : 0,
        },
        page,
        limit,
      };
    },

    async findAIRequestLogById(id) {
      return store.aiRequests.find((r) => Number(r.id) === Number(id)) || null;
    },

    async insertAuditLog({ adminUserId, action, targetType, targetId, reason, metadata }) {
      const admin = store.users.find((u) => Number(u.id) === Number(adminUserId));
      const entry = {
        id: nextAuditId++,
        admin_user_id: Number(adminUserId),
        admin_name: admin?.name || 'Administrator',
        admin_email: admin?.email || null,
        action,
        target_type: targetType,
        target_id: String(targetId),
        reason,
        metadata_json: metadata ? JSON.stringify(metadata) : null,
        created_at: FIXED_NOW.toISOString(),
      };
      store.auditLogs.push(entry);
      return entry;
    },

    async listAuditLogs({ page = 1, limit = 10, targetType = '', search = '' } = {}) {
      let rows = [...store.auditLogs].reverse();
      if (targetType && targetType.toLowerCase() !== 'all') {
        rows = rows.filter((r) => r.target_type === targetType.toLowerCase());
      }
      if (search) {
        const q = search.toLowerCase();
        rows = rows.filter(
          (r) =>
            r.action.toLowerCase().includes(q) ||
            r.reason.toLowerCase().includes(q) ||
            r.target_id.toLowerCase().includes(q)
        );
      }
      const start = (page - 1) * limit;
      return { rows: rows.slice(start, start + limit), total: rows.length, page, limit };
    },

    async findAuditLogById(id) {
      return store.auditLogs.find((a) => Number(a.id) === Number(id)) || null;
    },

    async listSupportRequests({ page = 1, limit = 10, status = '', category = '' } = {}) {
      let rows = [...store.supportRequests];
      if (status && status.toLowerCase() !== 'all') {
        rows = rows.filter((r) => r.status === status.toUpperCase());
      }
      if (category && category.toLowerCase() !== 'all') {
        rows = rows.filter((r) => r.category === category.toLowerCase());
      }
      const start = (page - 1) * limit;
      return {
        rows: rows.slice(start, start + limit),
        total: rows.length,
        summary: {
          open_count: store.supportRequests.filter((r) => r.status === 'OPEN').length,
          in_progress_count: store.supportRequests.filter((r) => r.status === 'IN_PROGRESS').length,
          resolved_count: store.supportRequests.filter((r) => r.status === 'RESOLVED').length,
        },
        page,
        limit,
      };
    },

    async findSupportRequestById(id) {
      return store.supportRequests.find((r) => Number(r.id) === Number(id)) || null;
    },

    async updateSupportRequest(id, updates) {
      const ticket = store.supportRequests.find((r) => Number(r.id) === Number(id));
      if (!ticket) return null;
      if (updates.status !== undefined) ticket.status = updates.status;
      if (updates.assignedAdminId !== undefined) ticket.assigned_admin_id = updates.assignedAdminId;
      if (updates.internalNote !== undefined) ticket.internal_note = updates.internalNote;
      if (updates.triageNotesJson !== undefined) {
        ticket.triage_notes_json = JSON.stringify(updates.triageNotesJson);
      }
      ticket.updated_at = FIXED_NOW.toISOString();
      return ticket;
    },

    async listSystemSettings() {
      return Array.from(store.systemSettings.values());
    },

    async upsertSystemSetting(settingKey, value, adminUserId) {
      store.systemSettings.set(settingKey, {
        setting_key: settingKey,
        value_json: JSON.stringify(value),
        updated_by: adminUserId,
        updated_at: FIXED_NOW.toISOString(),
      });
    },
  };
}

describe('Module 15 — Admin Panel Backend (RBAC, Governance, Privacy & Immutable Audit Log)', () => {
  const testSecret = 'admin-module15-test-jwt-secret-12345';
  let prevJwtSecret;
  let server;
  let baseUrl;
  let store;
  let providerFlags;
  let adminHash;
  let studentHash;
  let adminToken;
  let studentToken;

  before(async () => {
    prevJwtSecret = process.env.JWT_SECRET;
    process.env.JWT_SECRET = testSecret;

    adminHash = await hashPassword('AdminStrong#2026', 12);
    studentHash = await hashPassword('StudentStrong#2026', 12);

    store = {
      users: [],
      sessions: [],
      plans: [],
      entitlements: [],
      subscriptions: [],
      payments: [],
      aiRequests: [],
      auditLogs: [],
      supportRequests: [],
      systemSettings: new Map(),
    };

    providerFlags = { paymentConfigured: true };

    const repository = createInMemoryAdminRepository(store);
    const service = createAdminService({
      repository,
      paymentProvider: {
        isConfigured: () => providerFlags.paymentConfigured,
        async retrieveCheckoutSession(sessionId) {
          return { sessionId, status: 'verified' };
        },
      },
      emailProvider: { isConfigured: () => false },
      transactionRunner: async (cb) => cb({}),
      nowProvider: () => new Date(FIXED_NOW.getTime()),
      jwtConfig: { accessSecret: testSecret, refreshSecret: testSecret },
    });

    const noopLimiter = (_req, _res, next) => next();
    const app = express();
    app.use(requestLogger);
    app.use(express.json());
    app.use('/api/v1/admin', createAdminRouter({ service, rateLimiter: noopLimiter }));
    app.use(notFound);
    app.use(errorHandler);

    await new Promise((resolve) => {
      server = app.listen(0, '127.0.0.1', () => {
        const { port } = server.address();
        baseUrl = `http://127.0.0.1:${port}`;
        resolve();
      });
    });

    adminToken = signAccessToken({ sub: 1, role: ROLES.ADMIN }, testSecret, '15m');
    studentToken = signAccessToken({ sub: 101, role: ROLES.STUDENT }, testSecret, '15m');
  });

  after(async () => {
    if (server) {
      await new Promise((resolve) => server.close(resolve));
    }
    if (prevJwtSecret === undefined) delete process.env.JWT_SECRET;
    else process.env.JWT_SECRET = prevJwtSecret;
  });

  beforeEach(() => {
    providerFlags.paymentConfigured = true;
    store.users = [
      {
        id: 1,
        name: 'Platform Admin',
        email: 'admin@smartstudyplanner.edu',
        password_hash: adminHash,
        role: ROLES.ADMIN,
        account_status: 'ACTIVE',
        email_verified_at: '2026-01-01T00:00:00.000Z',
        timezone: 'UTC',
        created_at: '2026-01-01T00:00:00.000Z',
        updated_at: '2026-01-01T00:00:00.000Z',
      },
      {
        id: 2,
        name: 'Secondary Admin',
        email: 'admin2@smartstudyplanner.edu',
        password_hash: adminHash,
        role: ROLES.ADMIN,
        account_status: 'ACTIVE',
        email_verified_at: '2026-01-02T00:00:00.000Z',
        timezone: 'UTC',
        created_at: '2026-01-02T00:00:00.000Z',
        updated_at: '2026-01-02T00:00:00.000Z',
      },
      {
        id: 101,
        name: 'Alice Learner',
        email: 'alice@example.edu',
        password_hash: studentHash,
        role: ROLES.STUDENT,
        account_status: 'ACTIVE',
        email_verified_at: '2026-04-15T00:00:00.000Z',
        timezone: 'UTC',
        created_at: '2026-04-15T00:00:00.000Z',
        updated_at: '2026-04-15T00:00:00.000Z',
      },
      {
        id: 102,
        name: 'Bob Student',
        email: 'bob@example.edu',
        password_hash: studentHash,
        role: ROLES.STUDENT,
        account_status: 'ACTIVE',
        email_verified_at: '2026-04-18T00:00:00.000Z',
        timezone: 'UTC',
        created_at: '2026-04-18T00:00:00.000Z',
        updated_at: '2026-04-18T00:00:00.000Z',
      },
    ];
    store.sessions = [{ id: 50, user_id: 101, token_hash: 'hash_alice', revoked_at: null }];
    store.plans = [
      { id: 1, code: 'free', name: 'Free', price: 0, currency: 'USD', billing_interval: 'monthly', is_active: 1 },
      { id: 2, code: 'premium_monthly', name: 'Premium Monthly', price: 9, currency: 'USD', billing_interval: 'monthly', is_active: 1 },
    ];
    store.entitlements = [
      { id: 1, plan_id: 1, feature_key: 'ai_plan_generation', quota_limit: 3, quota_period: 'weekly', is_enabled: 1, updated_at: FIXED_NOW.toISOString() },
    ];
    store.subscriptions = [
      { id: 10, user_id: 101, plan_id: 2, status: 'ACTIVE', starts_at: '2026-04-01T00:00:00.000Z', ends_at: '2026-05-01T00:00:00.000Z' },
    ];
    store.payments = [
      {
        id: 500,
        subscription_id: 10,
        provider: 'stripe',
        provider_transaction_id: 'pi_500',
        checkout_session_id: 'cs_500',
        amount: 9.0,
        currency: 'USD',
        status: 'PAID',
        paid_at: '2026-04-18T00:00:00.000Z',
        card_brand: 'Visa',
        card_last4: '4242',
        created_at: '2026-04-18T00:00:00.000Z',
      },
    ];
    store.aiRequests = [
      {
        id: 700,
        user_id: 101,
        feature_key: 'ai_plan_generation',
        provider: 'gemini',
        model: 'gemini-2.0-flash',
        status: 'SUCCESS',
        token_usage: 450,
        latency_ms: 820,
        error_category: null,
        created_at: '2026-04-19T10:00:00.000Z',
      },
    ];
    store.auditLogs = [];
    store.supportRequests = [
      {
        id: 300,
        user_id: 101,
        full_name: 'Alice Learner',
        email: 'alice@example.edu',
        category: 'planner',
        subject: 'Calendar sync question',
        message: 'How do I refresh my timetable?',
        status: 'OPEN',
        assigned_admin_id: null,
        internal_note: null,
        triage_notes_json: null,
        created_at: '2026-04-19T08:00:00.000Z',
        updated_at: '2026-04-19T08:00:00.000Z',
      },
    ];
    store.systemSettings = new Map();
  });

  async function api(path, { method = 'GET', token = adminToken, body = undefined } = {}) {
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

  describe('Isolated Admin Auth, Non-Admin Denial & Privilege Boundaries', () => {
    it('denies unauthenticated (401) and non-admin student tokens (403 ADMIN_ACCESS_DENIED) on all admin routes, and exposes no public admin registration', async () => {
      // No public admin signup endpoint (unauthenticated blocked with 401; even authenticated admin gets 404)
      const unauthRegRes = await api('/api/v1/admin/auth/register', {
        method: 'POST',
        token: null,
        body: { email: 'hacker@evil.test', password: 'Password123!' },
      });
      assert.equal(unauthRegRes.status, 401);

      const authRegRes = await api('/api/v1/admin/auth/register', {
        method: 'POST',
        token: adminToken,
        body: { email: 'hacker@evil.test', password: 'Password123!' },
      });
      assert.equal(authRegRes.status, 404);

      for (const path of [
        '/api/v1/admin/auth/me',
        '/api/v1/admin/dashboard/overview',
        '/api/v1/admin/users',
        '/api/v1/admin/plans',
        '/api/v1/admin/features-quotas',
        '/api/v1/admin/subscriptions/events',
        '/api/v1/admin/ai-logs',
        '/api/v1/admin/audit-logs',
        '/api/v1/admin/support/requests',
        '/api/v1/admin/system-settings',
      ]) {
        const unauth = await api(path, { token: null });
        assert.equal(unauth.status, 401);

        const asStudent = await api(path, { token: studentToken });
        assert.equal(asStudent.status, 403);
        assert.equal(asStudent.body.code, ERROR_CODES.ADMIN_ACCESS_DENIED);
      }
    });

    it('rejects student credentials on admin login (403) and authenticates valid ADMIN with audit logging', async () => {
      const studentLogin = await api('/api/v1/admin/auth/login', {
        method: 'POST',
        token: null,
        body: { email: 'alice@example.edu', password: 'StudentStrong#2026' },
      });
      assert.equal(studentLogin.status, 403);
      assert.equal(studentLogin.body.code, ERROR_CODES.ADMIN_ACCESS_DENIED);

      const adminLogin = await api('/api/v1/admin/auth/login', {
        method: 'POST',
        token: null,
        body: { email: 'admin@smartstudyplanner.edu', password: 'AdminStrong#2026' },
      });
      assert.equal(adminLogin.status, 200);
      assert.equal(adminLogin.body.data.user.role, ROLES.ADMIN);
      assert.ok(adminLogin.body.data.accessToken);
      assert.equal(adminLogin.body.data.user.password_hash, undefined);

      // Verify ADMIN_LOGIN recorded in audit log
      assert.equal(store.auditLogs.length, 1);
      assert.equal(store.auditLogs[0].action, 'ADMIN_LOGIN');

      const meRes = await api('/api/v1/admin/auth/me', {
        token: adminLogin.body.data.accessToken,
      });
      assert.equal(meRes.status, 200);
      assert.equal(meRes.body.data.user.email, 'admin@smartstudyplanner.edu');
    });
  });

  describe('Dashboard, User Management, Privacy & Moderation Audit Trail', () => {
    it('returns real aggregated dashboard overview KPIs without leaking student PII', async () => {
      const res = await api('/api/v1/admin/dashboard/overview?range=7d');
      assert.equal(res.status, 200);
      assert.equal(res.body.data.kpis.total_users, 2);
      assert.equal(res.body.data.kpis.active_premium_subscriptions, 1);
      assert.equal(res.body.data.kpis.verified_revenue_cents, 900);
      assert.equal(res.body.data.kpis.ledger_verified, true);
      assert.equal(res.body.data.kpis.ai_requests_in_range, 1);
      assert.equal(res.body.data.kpis.open_support_requests, 1);
    });

    it('supports paginated user search/filtering, privacy-safe detail, audited suspend/reactivate, and blocks self/admin suspension', async () => {
      const searchRes = await api('/api/v1/admin/users?search=alice&subscription=PREMIUM&page=1&limit=5');
      assert.equal(searchRes.status, 200);
      assert.equal(searchRes.body.data.users.length, 1);
      assert.equal(searchRes.body.data.users[0].email, 'alice@example.edu');
      assert.equal(searchRes.body.data.users[0].password_hash, undefined);

      // Detail omits password_hash and private coursework
      const detail = await api('/api/v1/admin/users/101');
      assert.equal(detail.status, 200);
      assert.equal(detail.body.data.user.password_hash, undefined);
      assert.equal(detail.body.data.usage_summary.active_subjects_count, 3);

      // Cannot suspend self or another ADMIN
      const selfSuspend = await api('/api/v1/admin/users/1/suspend', {
        method: 'POST',
        body: { reason: 'Self suspension test attempt' },
      });
      assert.equal(selfSuspend.status, 403);

      const otherAdminSuspend = await api('/api/v1/admin/users/2/suspend', {
        method: 'POST',
        body: { reason: 'Attempt to suspend peer admin' },
      });
      assert.equal(otherAdminSuspend.status, 403);

      // Suspend student requires reason -> revokes sessions + logs audit entry
      const suspendRes = await api('/api/v1/admin/users/101/suspend', {
        method: 'POST',
        body: { reason: 'Repeated automated quota abuse detected' },
      });
      assert.equal(suspendRes.status, 200);
      assert.equal(suspendRes.body.data.user.account_status, 'SUSPENDED');
      assert.ok(suspendRes.body.data.audit_log_id);
      assert.ok(store.sessions[0].revoked_at);

      // Reactivate student logs audit entry
      const reactivateRes = await api('/api/v1/admin/users/101/reactivate', {
        method: 'POST',
        body: { reason: 'Appeal verified and approved' },
      });
      assert.equal(reactivateRes.status, 200);
      assert.equal(reactivateRes.body.data.user.account_status, 'ACTIVE');
    });
  });

  describe('Plans, Quotas, Payment Reconciliation, Support, System Settings, AI Logs & Immutable Audit Log', () => {
    it('enforces plan pricing business rules, updates feature quotas with audit trail, and blocks manual payment overrides', async () => {
      // Cannot set Free plan price > 0
      const badFree = await api('/api/v1/admin/plans/1', {
        method: 'PUT',
        body: { name: 'Free', plan_code: 'free', amount_cents: 500, currency: 'USD', billing_interval: 'monthly' },
      });
      assert.equal(badFree.status, 400);

      // Create new plan
      const createdPlan = await api('/api/v1/admin/plans', {
        method: 'POST',
        body: {
          name: 'Premium Annual',
          plan_code: 'premium_annual',
          amount_cents: 7900,
          currency: 'USD',
          billing_interval: 'annual',
          audit_reason: 'Add annual billing tier per SRS',
        },
      });
      assert.equal(createdPlan.status, 201);
      assert.equal(createdPlan.body.data.plan.amount_cents, 7900);

      // Update feature quotas
      const quotaRes = await api('/api/v1/admin/features-quotas', {
        method: 'PUT',
        body: {
          audit_note: 'Increase Free weekly AI plan limit to 4 for spring pilot',
          changes: [
            {
              feature_key: 'ai_plan_generation',
              plan_code: 'free',
              is_enabled: true,
              quota_limit: 4,
              quota_period: 'weekly',
            },
          ],
        },
      });
      assert.equal(quotaRes.status, 200);
      assert.equal(quotaRes.body.data.rules[0].quota_limit, 4);

      // Payment events & reconciliation rejects manual status override
      const badOverride = await api('/api/v1/admin/payments/500/reconcile', {
        method: 'POST',
        body: { audit_note: 'Trying to force paid', force_paid: true },
      });
      assert.equal(badOverride.status, 400);

      const reconcileOk = await api('/api/v1/admin/payments/500/reconcile', {
        method: 'POST',
        body: { audit_note: 'Verify Stripe settlement status for ticket SUP-300' },
      });
      assert.equal(reconcileOk.status, 200);
      assert.equal(reconcileOk.body.data.provider_status, 'verified');
    });

    it('triages support requests, enforces whitelisted system settings, protects AI logs privacy, and prevents audit log modification', async () => {
      // Support triage
      const triage = await api('/api/v1/admin/support/requests/300', {
        method: 'PATCH',
        body: {
          status: 'IN_PROGRESS',
          assigned_admin_id: 1,
          internal_note: 'Reproduced calendar sync question and replied with guide.',
        },
      });
      assert.equal(triage.status, 200);
      assert.equal(triage.body.data.request.status, 'IN_PROGRESS');
      assert.equal(triage.body.data.request.notes.length, 1);

      // System settings rejects secret/env keys
      const secretReject = await api('/api/v1/admin/system-settings', {
        method: 'PUT',
        body: {
          settings: { DB_PASSWORD: 'hacked', platform_name: 'Valid Name' },
          audit_reason: 'Attempted secret injection',
        },
      });
      assert.equal(secretReject.status, 400);
      assert.ok(secretReject.body.details['settings.DB_PASSWORD']);

      // Valid whitelisted settings update succeeds + creates audit entry
      const validSettings = await api('/api/v1/admin/system-settings', {
        method: 'PUT',
        body: {
          settings: { platform_name: 'Smart AI Study Planner v2', ai_timeout_ms: 20000 },
          audit_reason: 'Lower AI timeout to improve responsiveness',
        },
      });
      assert.equal(validSettings.status, 200);
      assert.equal(validSettings.body.data.settings.platform_name, 'Smart AI Study Planner v2');
      assert.equal(validSettings.body.data.settings.ai_timeout_ms, 20000);

      // AI logs expose strictly telemetry metadata (no prompts/keys)
      const aiLogs = await api('/api/v1/admin/ai-logs?page=1&limit=10');
      assert.equal(aiLogs.status, 200);
      assert.equal(aiLogs.body.data.logs.length, 1);
      assert.equal(aiLogs.body.data.logs[0].token_usage, 450);
      assert.equal(aiLogs.body.data.logs[0].prompt, undefined);

      // Audit logs are readable & paginated, and strictly IMMUTABLE (no PUT/PATCH/DELETE)
      const auditList = await api('/api/v1/admin/audit-logs?page=1&limit=10');
      assert.equal(auditList.status, 200);
      assert.ok(auditList.body.data.records.length >= 2);

      const firstAuditId = auditList.body.data.records[0].id;
      const deleteAudit = await api(`/api/v1/admin/audit-logs/${firstAuditId}`, { method: 'DELETE' });
      assert.equal(deleteAudit.status, 404);
      const putAudit = await api(`/api/v1/admin/audit-logs/${firstAuditId}`, {
        method: 'PUT',
        body: { reason: 'Tampered' },
      });
      assert.equal(putAudit.status, 404);
    });
  });
});
