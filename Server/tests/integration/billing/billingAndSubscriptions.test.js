import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import express from 'express';
import { after, before, beforeEach, describe, it } from 'node:test';
import { ERROR_CODES } from '../../../src/constants/errorCodes.js';
import { FEATURE_KEYS, PLAN_CODES } from '../../../src/constants/subscriptionPlans.js';
import { authenticate } from '../../../src/middleware/authenticate.js';
import { createEntitlementGuard } from '../../../src/middleware/checkEntitlement.js';
import { errorHandler } from '../../../src/middleware/errorHandler.js';
import { requestLogger } from '../../../src/middleware/requestLogger.js';
import {
  createPaymentRouter,
  createPaymentWebhookRouter,
} from '../../../src/modules/payments/payment.routes.js';
import { createPaymentService } from '../../../src/modules/payments/payment.service.js';
import { createSubscriptionRouter } from '../../../src/modules/subscriptions/subscription.routes.js';
import { createSubscriptionService } from '../../../src/modules/subscriptions/subscription.service.js';
import { ConfiguredPaymentProvider } from '../../../src/providers/payment/configuredPaymentProvider.js';
import { signAccessToken } from '../../../src/utils/tokenUtils.js';

const FIXED_NOW = new Date('2026-04-20T12:00:00.000Z');
const WEBHOOK_SECRET = 'whsec_test_billing_module14_secret_98765';

function signStripeWebhook(rawBody, secret = WEBHOOK_SECRET, timestamp = Math.floor(FIXED_NOW.getTime() / 1000)) {
  const sig = crypto
    .createHmac('sha256', secret)
    .update(`${timestamp}.${rawBody}`)
    .digest('hex');
  return `t=${timestamp},v1=${sig}`;
}

function createInMemoryBillingStore() {
  let nextSubId = 100;
  let nextPayId = 500;
  let nextInvId = 800;
  let nextWhId = 900;

  const store = {
    users: [],
    plans: [],
    entitlements: [],
    subscriptions: [],
    payments: [],
    invoices: [],
    webhookEvents: [],
    usageRecords: [],
    activeResources: new Map(),
  };

  const subscriptionRepository = {
    async findActivePlans() {
      return store.plans.filter((p) => p.is_active).sort((a, b) => a.price - b.price);
    },

    async findPlanByCode(code) {
      return store.plans.find((p) => p.code === code) || null;
    },

    async findEntitlementsByPlanIds(planIds) {
      const set = new Set(planIds.map(Number));
      return store.entitlements.filter((e) => set.has(Number(e.plan_id)));
    },

    async findEntitlementsByPlanId(planId) {
      return store.entitlements.filter((e) => Number(e.plan_id) === Number(planId));
    },

    async findCurrentSubscriptionForUser(userId) {
      const rank = {
        ACTIVE: 1,
        PAST_DUE: 2,
        CANCELLED: 3,
        SUSPENDED: 4,
        PENDING: 5,
        EXPIRED: 6,
        REFUNDED: 7,
        FREE: 8,
      };
      const owned = store.subscriptions
        .filter((s) => Number(s.user_id) === Number(userId))
        .sort(
          (a, b) =>
            (rank[a.status] || 99) - (rank[b.status] || 99) ||
            new Date(b.updated_at).getTime() - new Date(a.updated_at).getTime() ||
            b.id - a.id
        );
      if (owned.length === 0) return null;
      const sub = owned[0];
      const plan = store.plans.find((p) => Number(p.id) === Number(sub.plan_id));
      return {
        ...sub,
        plan_code: plan.code,
        plan_name: plan.name,
        plan_price: plan.price,
        plan_currency: plan.currency,
        plan_billing_interval: plan.billing_interval,
      };
    },

    async updateCancellationState(subscriptionId, userId, updates) {
      const sub = store.subscriptions.find(
        (s) => Number(s.id) === Number(subscriptionId) && Number(s.user_id) === Number(userId)
      );
      if (!sub) return null;
      sub.status = updates.status;
      sub.cancel_at_period_end = updates.cancelAtPeriodEnd ? 1 : 0;
      sub.cancelled_at = updates.cancelledAt ? updates.cancelledAt.toISOString() : null;
      sub.cancellation_reason = updates.reason ?? null;
      sub.cancellation_feedback = updates.feedback ?? null;
      sub.updated_at = FIXED_NOW.toISOString();
      return this.findCurrentSubscriptionForUser(userId);
    },

    async countFeatureUsageInWindow(userId, featureKey, periodStart, periodEnd) {
      return store.usageRecords
        .filter(
          (u) =>
            Number(u.user_id) === Number(userId) &&
            u.feature_key === featureKey &&
            new Date(u.period_start).getTime() >= periodStart.getTime() &&
            new Date(u.period_end).getTime() <= periodEnd.getTime()
        )
        .reduce((sum, r) => sum + Number(r.quantity || 0), 0);
    },

    async countActiveWorkspaceResources(userId) {
      return store.activeResources.get(Number(userId)) || { activeSubjects: 0, activeTasks: 0 };
    },
  };

  const paymentRepository = {
    async findPlanByCode(code) {
      return store.plans.find((p) => p.code === code) || null;
    },

    async findUserById(userId) {
      return store.users.find((u) => Number(u.id) === Number(userId)) || null;
    },

    async findActivePaidSubscriptionForUser(userId) {
      const sub = store.subscriptions.find(
        (s) =>
          Number(s.user_id) === Number(userId) &&
          ['ACTIVE', 'PAST_DUE', 'CANCELLED'].includes(s.status)
      );
      if (!sub) return null;
      const plan = store.plans.find((p) => Number(p.id) === Number(sub.plan_id));
      return {
        ...sub,
        plan_code: plan.code,
        plan_name: plan.name,
        plan_price: plan.price,
        plan_currency: plan.currency,
        plan_billing_interval: plan.billing_interval,
      };
    },

    async findPaymentByIdempotencyKeyForUser(userId, idempotencyKey) {
      if (!idempotencyKey) return null;
      const pay = store.payments.find((p) => p.idempotency_key === idempotencyKey);
      if (!pay) return null;
      const sub = store.subscriptions.find((s) => Number(s.id) === Number(pay.subscription_id));
      if (!sub || Number(sub.user_id) !== Number(userId)) return null;
      const plan = store.plans.find((p) => Number(p.id) === Number(sub.plan_id));
      return {
        ...pay,
        user_id: sub.user_id,
        subscription_status: sub.status,
        plan_code: plan.code,
        plan_name: plan.name,
        billing_interval: plan.billing_interval,
      };
    },

    async createPendingSubscription(userId, planId, nowUtc) {
      const id = nextSubId++;
      store.subscriptions.push({
        id,
        user_id: Number(userId),
        plan_id: Number(planId),
        status: 'PENDING',
        starts_at: nowUtc.toISOString(),
        ends_at: null,
        provider_reference: null,
        provider_customer_id: null,
        cancel_at_period_end: 0,
        cancelled_at: null,
        created_at: nowUtc.toISOString(),
        updated_at: nowUtc.toISOString(),
      });
      return id;
    },

    async createPendingPayment(data) {
      const id = nextPayId++;
      store.payments.push({
        id,
        subscription_id: Number(data.subscriptionId),
        provider: data.provider,
        provider_transaction_id: data.providerTransactionId,
        checkout_session_id: data.checkoutSessionId,
        idempotency_key: data.idempotencyKey || null,
        amount: Number(data.amount),
        currency: String(data.currency).toUpperCase(),
        status: 'PENDING',
        paid_at: null,
        failure_reason: null,
        card_brand: null,
        card_last4: null,
        created_at: FIXED_NOW.toISOString(),
        updated_at: FIXED_NOW.toISOString(),
      });
      return id;
    },

    async findCheckoutSessionForUser(userId, sessionId) {
      const pay = store.payments.find(
        (p) => p.checkout_session_id === sessionId || p.provider_transaction_id === sessionId
      );
      if (!pay) return null;
      const sub = store.subscriptions.find((s) => Number(s.id) === Number(pay.subscription_id));
      if (!sub || Number(sub.user_id) !== Number(userId)) return null;
      const plan = store.plans.find((p) => Number(p.id) === Number(sub.plan_id));
      return {
        ...pay,
        user_id: sub.user_id,
        subscription_status: sub.status,
        plan_code: plan.code,
        plan_name: plan.name,
        billing_interval: plan.billing_interval,
      };
    },

    async findTransactionsByUser(userId, { page = 1, limit = 10, status = 'ALL' } = {}) {
      const rows = store.payments
        .map((p) => {
          const sub = store.subscriptions.find((s) => Number(s.id) === Number(p.subscription_id));
          if (!sub || Number(sub.user_id) !== Number(userId)) return null;
          if (status && status !== 'ALL' && p.status !== status) return null;
          const plan = store.plans.find((pl) => Number(pl.id) === Number(sub.plan_id));
          const inv = store.invoices.find((i) => Number(i.payment_id) === Number(p.id));
          return {
            ...p,
            user_id: sub.user_id,
            plan_code: plan?.code,
            plan_name: plan?.name,
            invoice_number: inv?.invoice_number || null,
            receipt_url: inv?.receipt_url || null,
            invoice_status: inv?.status || null,
          };
        })
        .filter(Boolean)
        .sort((a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime() || b.id - a.id);

      const start = (page - 1) * limit;
      return {
        rows: rows.slice(start, start + limit),
        total: rows.length,
        page,
        limit,
      };
    },

    async findTransactionReceiptForUser(userId, transactionId) {
      const txKey = String(transactionId);
      for (const p of store.payments) {
        const sub = store.subscriptions.find((s) => Number(s.id) === Number(p.subscription_id));
        if (!sub || Number(sub.user_id) !== Number(userId)) continue;
        const inv = store.invoices.find((i) => Number(i.payment_id) === Number(p.id));
        if (
          String(p.id) === txKey ||
          p.provider_transaction_id === txKey ||
          inv?.invoice_number === txKey
        ) {
          return {
            id: p.id,
            user_id: sub.user_id,
            status: p.status,
            provider_transaction_id: p.provider_transaction_id,
            invoice_number: inv?.invoice_number || null,
            receipt_url: inv?.receipt_url || null,
            invoice_status: inv?.status || null,
          };
        }
      }
      return null;
    },

    async recordWebhookEventIfNew({ provider, eventId, eventType, payloadSummary }) {
      const dup = store.webhookEvents.find(
        (e) => e.provider === provider && e.event_id === eventId
      );
      if (dup) return { isDuplicate: true, webhookRecordId: null };
      const id = nextWhId++;
      store.webhookEvents.push({
        id,
        provider,
        event_id: eventId,
        event_type: eventType,
        status: 'RECEIVED',
        payload_summary_json: payloadSummary,
        processed_at: null,
      });
      return { isDuplicate: false, webhookRecordId: id };
    },

    async updateWebhookEventStatus(webhookRecordId, status, nowUtc) {
      const ev = store.webhookEvents.find((e) => e.id === webhookRecordId);
      if (ev) {
        ev.status = status;
        ev.processed_at = nowUtc.toISOString();
      }
    },

    async findPaymentForWebhookEvent({ provider, checkoutSessionId, providerTransactionId, subscriptionId }) {
      const pay =
        (checkoutSessionId &&
          store.payments.find((p) => p.provider === provider && p.checkout_session_id === checkoutSessionId)) ||
        (providerTransactionId &&
          store.payments.find(
            (p) => p.provider === provider && p.provider_transaction_id === providerTransactionId
          )) ||
        (subscriptionId &&
          store.payments.find((p) => Number(p.subscription_id) === Number(subscriptionId))) ||
        null;
      if (!pay) return null;
      const sub = store.subscriptions.find((s) => Number(s.id) === Number(pay.subscription_id));
      const plan = store.plans.find((pl) => Number(pl.id) === Number(sub.plan_id));
      return {
        ...pay,
        user_id: sub.user_id,
        plan_id: sub.plan_id,
        subscription_status: sub.status,
        plan_code: plan.code,
        plan_price: plan.price,
        plan_currency: plan.currency,
        billing_interval: plan.billing_interval,
      };
    },

    async findSubscriptionByProviderReferenceOrId({ providerSubscriptionId, subscriptionId }) {
      const sub =
        (providerSubscriptionId &&
          store.subscriptions.find((s) => s.provider_reference === providerSubscriptionId)) ||
        (subscriptionId &&
          store.subscriptions.find((s) => Number(s.id) === Number(subscriptionId))) ||
        null;
      if (!sub) return null;
      const plan = store.plans.find((pl) => Number(pl.id) === Number(sub.plan_id));
      return {
        ...sub,
        plan_code: plan.code,
        plan_price: plan.price,
        plan_currency: plan.currency,
        billing_interval: plan.billing_interval,
      };
    },

    async updatePaymentFromWebhook(paymentId, updates) {
      const pay = store.payments.find((p) => Number(p.id) === Number(paymentId));
      if (!pay) return;
      pay.status = updates.status;
      if (updates.paidAt) pay.paid_at = updates.paidAt.toISOString();
      pay.failure_reason = updates.failureReason ?? null;
      if (updates.cardBrand) pay.card_brand = updates.cardBrand;
      if (updates.cardLast4) pay.card_last4 = updates.cardLast4;
      if (updates.providerTransactionId) pay.provider_transaction_id = updates.providerTransactionId;
      pay.updated_at = FIXED_NOW.toISOString();
    },

    async updateSubscriptionFromWebhook(subscriptionId, updates) {
      const sub = store.subscriptions.find((s) => Number(s.id) === Number(subscriptionId));
      if (!sub) return;
      sub.status = updates.status;
      if (updates.startsAt) sub.starts_at = updates.startsAt.toISOString();
      if (updates.endsAt) sub.ends_at = updates.endsAt.toISOString();
      if (updates.providerReference) sub.provider_reference = updates.providerReference;
      if (updates.providerCustomerId) sub.provider_customer_id = updates.providerCustomerId;
      if (updates.cancelAtPeriodEnd !== null && updates.cancelAtPeriodEnd !== undefined) {
        sub.cancel_at_period_end = updates.cancelAtPeriodEnd ? 1 : 0;
      }
      if (updates.cancelledAt !== undefined) {
        sub.cancelled_at = updates.cancelledAt ? updates.cancelledAt.toISOString() : null;
      }
      sub.updated_at = FIXED_NOW.toISOString();
    },

    async upsertInvoiceForPayment(data) {
      const existing = store.invoices.find((i) => Number(i.payment_id) === Number(data.paymentId));
      if (existing) {
        existing.status = data.status;
        if (data.receiptUrl) existing.receipt_url = data.receiptUrl;
        return;
      }
      store.invoices.push({
        id: nextInvId++,
        subscription_id: Number(data.subscriptionId),
        payment_id: Number(data.paymentId),
        invoice_number: data.invoiceNumber,
        amount: Number(data.amount),
        currency: data.currency,
        issued_at: data.issuedAt.toISOString(),
        status: data.status,
        receipt_url: data.receiptUrl || null,
      });
    },

    async voidInvoiceForPayment(paymentId) {
      const existing = store.invoices.find((i) => Number(i.payment_id) === Number(paymentId));
      if (existing) existing.status = 'VOID';
    },
  };

  return { store, subscriptionRepository, paymentRepository };
}

describe('Module 14 — Subscription, Billing, Webhooks & Server-Side Entitlements', () => {
  const testSecret = 'billing-module14-test-jwt-secret-12345';
  let prevJwtSecret;
  let server;
  let baseUrl;
  let store;
  let providerFlags;
  let providerCalls;
  let user1Token;
  let user2Token;

  before(async () => {
    prevJwtSecret = process.env.JWT_SECRET;
    process.env.JWT_SECRET = testSecret;

    const harness = createInMemoryBillingStore();
    store = harness.store;

    providerFlags = { configured: true };
    providerCalls = { checkoutCount: 0, portalCount: 0, cancelCount: 0, resumeCount: 0 };

    const realSignatureVerifier = new ConfiguredPaymentProvider(
      {
        provider: 'stripe',
        secretKey: 'sk_test_fake_key_for_unit_suite',
        webhookSecret: WEBHOOK_SECRET,
      },
      { nowProvider: () => new Date(FIXED_NOW.getTime()) }
    );

    const testProvider = {
      providerName: 'stripe',
      isConfigured: () => providerFlags.configured,
      verifyWebhookSignature: (raw, headers) =>
        realSignatureVerifier.verifyWebhookSignature(raw, headers),
      parseWebhookEvent: (raw, prov) => realSignatureVerifier.parseWebhookEvent(raw, prov),
      async createCheckoutSession(params) {
        providerCalls.checkoutCount += 1;
        return {
          sessionId: `cs_test_${providerCalls.checkoutCount}`,
          checkoutUrl: `https://checkout.stripe.com/c/pay/cs_test_${providerCalls.checkoutCount}`,
          status: 'unpaid',
          provider: 'stripe',
          receivedAmountCents: params.amountCents,
        };
      },
      async retrieveCheckoutSession(sessionId) {
        return { sessionId, status: 'pending' };
      },
      async createBillingPortalSession({ providerCustomerId }) {
        providerCalls.portalCount += 1;
        return {
          portalUrl: `https://billing.stripe.com/p/session/${providerCustomerId}`,
        };
      },
      async cancelSubscription() {
        providerCalls.cancelCount += 1;
        return { updated: true, cancelAtPeriodEnd: true };
      },
      async resumeSubscription() {
        providerCalls.resumeCount += 1;
        return { updated: true, cancelAtPeriodEnd: false };
      },
    };

    const subscriptionService = createSubscriptionService({
      repository: harness.subscriptionRepository,
      paymentProvider: testProvider,
      nowProvider: () => new Date(FIXED_NOW.getTime()),
      usageService: {
        async getBillingUsageDetails(userId) {
          const sub = await subscriptionService.getCurrentSubscription(userId);
          return {
            tier_name: sub.plan_name,
            plan_code: sub.plan_code,
            subscription_status: sub.status,
            is_premium: sub.is_premium,
            ai_quota: { used: 1, limit: sub.is_premium ? null : 3, is_unlimited: sub.is_premium },
            feature_quotas: [],
            restrictions: [],
          };
        },
      },
    });

    const paymentService = createPaymentService({
      repository: harness.paymentRepository,
      provider: testProvider,
      transactionRunner: async (cb) => cb({}),
      clientBaseUrl: 'http://localhost:5173',
      nowProvider: () => new Date(FIXED_NOW.getTime()),
    });

    const entitlementGuard = createEntitlementGuard(subscriptionService);

    const app = express();
    app.use(requestLogger);
    // Raw-body webhook mounted BEFORE express.json() (BR-13)
    app.use('/api/v1/webhooks/payment', createPaymentWebhookRouter({ service: paymentService }));
    app.use(express.json());
    app.use('/api/v1/subscriptions', createSubscriptionRouter({ service: subscriptionService }));
    app.use(
      '/api/v1/billing',
      createPaymentRouter({ service: paymentService, subService: subscriptionService })
    );

    // Sample protected routes to verify centralized server-side entitlement & quota middleware
    app.get(
      '/api/v1/test-protected/advanced-analytics',
      authenticate,
      entitlementGuard(FEATURE_KEYS.ADVANCED_ANALYTICS),
      (req, res) => res.json({ success: true, data: { entitlement: req.entitlement } })
    );
    app.post(
      '/api/v1/test-protected/ai-plan',
      authenticate,
      entitlementGuard(FEATURE_KEYS.AI_PLAN_GENERATION, {
        quotaErrorCode: ERROR_CODES.AI_QUOTA_EXCEEDED,
      }),
      (req, res) => res.json({ success: true, data: { entitlement: req.entitlement } })
    );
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
    providerFlags.configured = true;
    providerCalls.checkoutCount = 0;
    providerCalls.portalCount = 0;
    providerCalls.cancelCount = 0;
    providerCalls.resumeCount = 0;

    store.users = [
      { id: 101, email: 'learner1@example.com', full_name: 'Learner One' },
      { id: 202, email: 'learner2@example.com', full_name: 'Learner Two' },
    ];
    store.plans = [
      { id: 1, code: PLAN_CODES.FREE, name: 'Free', price: 0.0, currency: 'USD', billing_interval: 'monthly', is_active: 1 },
      { id: 2, code: PLAN_CODES.PREMIUM_MONTHLY, name: 'Premium Monthly', price: 9.0, currency: 'USD', billing_interval: 'monthly', is_active: 1 },
      { id: 3, code: PLAN_CODES.PREMIUM_ANNUAL, name: 'Premium Annual', price: 79.0, currency: 'USD', billing_interval: 'annual', is_active: 1 },
    ];
    store.entitlements = [
      // Free entitlements
      { id: 1, plan_id: 1, feature_key: FEATURE_KEYS.MAX_ACTIVE_SUBJECTS, quota_limit: 6, quota_period: 'lifetime', is_enabled: 1 },
      { id: 2, plan_id: 1, feature_key: FEATURE_KEYS.MAX_ACTIVE_TASKS, quota_limit: 50, quota_period: 'lifetime', is_enabled: 1 },
      { id: 3, plan_id: 1, feature_key: FEATURE_KEYS.AI_PLAN_GENERATION, quota_limit: 3, quota_period: 'weekly', is_enabled: 1 },
      { id: 4, plan_id: 1, feature_key: FEATURE_KEYS.AI_STUDY_ASSISTANT, quota_limit: 10, quota_period: 'monthly', is_enabled: 1 },
      { id: 5, plan_id: 1, feature_key: FEATURE_KEYS.ADVANCED_ANALYTICS, quota_limit: null, quota_period: 'monthly', is_enabled: 0 },
      // Premium monthly entitlements
      { id: 10, plan_id: 2, feature_key: FEATURE_KEYS.MAX_ACTIVE_SUBJECTS, quota_limit: null, quota_period: 'lifetime', is_enabled: 1 },
      { id: 11, plan_id: 2, feature_key: FEATURE_KEYS.MAX_ACTIVE_TASKS, quota_limit: null, quota_period: 'lifetime', is_enabled: 1 },
      { id: 12, plan_id: 2, feature_key: FEATURE_KEYS.AI_PLAN_GENERATION, quota_limit: null, quota_period: 'weekly', is_enabled: 1 },
      { id: 13, plan_id: 2, feature_key: FEATURE_KEYS.AI_STUDY_ASSISTANT, quota_limit: null, quota_period: 'monthly', is_enabled: 1 },
      { id: 14, plan_id: 2, feature_key: FEATURE_KEYS.ADVANCED_ANALYTICS, quota_limit: null, quota_period: 'monthly', is_enabled: 1 },
    ];
    store.subscriptions = [];
    store.payments = [];
    store.invoices = [];
    store.webhookEvents = [];
    store.usageRecords = [];
    store.activeResources.clear();
  });

  async function api(path, { method = 'GET', token = user1Token, body = undefined, headers = {} } = {}) {
    const reqHeaders = { ...headers };
    if (token) reqHeaders.Authorization = `Bearer ${token}`;
    if (body !== undefined && !reqHeaders['Content-Type']) {
      reqHeaders['Content-Type'] = 'application/json';
    }
    const res = await fetch(`${baseUrl}${path}`, {
      method,
      headers: reqHeaders,
      body:
        body === undefined
          ? undefined
          : typeof body === 'string'
            ? body
            : JSON.stringify(body),
    });
    const json = await res.json();
    return { status: res.status, body: json };
  }

  describe('Unauthorized Access & Public Plan Catalog', () => {
    it('rejects unauthenticated requests on all protected billing and subscription routes with 401', async () => {
      for (const [method, path] of [
        ['GET', '/api/v1/subscriptions/me'],
        ['GET', '/api/v1/subscriptions/usage'],
        ['POST', '/api/v1/subscriptions/cancel'],
        ['POST', '/api/v1/subscriptions/resume'],
        ['POST', '/api/v1/billing/checkout-sessions'],
        ['GET', '/api/v1/billing/checkout-sessions/cs_test_1'],
        ['POST', '/api/v1/billing/portal-session'],
        ['GET', '/api/v1/billing/transactions'],
        ['GET', '/api/v1/billing/transactions/1/receipt'],
        ['GET', '/api/v1/billing/usage'],
      ]) {
        const res = await api(path, { method, token: null });
        assert.equal(res.status, 401);
        assert.equal(res.body.code, 'UNAUTHORIZED');
      }
    });

    it('returns authoritative server-side plan catalog publicly via /billing/plans and /subscriptions/plans', async () => {
      const res = await api('/api/v1/billing/plans', { token: null });
      assert.equal(res.status, 200);
      assert.equal(res.body.data.plans.length, 3);
      assert.equal(res.body.data.plans[0].plan_code, 'free');
      assert.equal(res.body.data.plans[1].plan_code, 'premium_monthly');
      assert.equal(res.body.data.plans[1].amount_cents, 900);
      assert.equal(res.body.data.plans[2].plan_code, 'premium_annual');
      assert.equal(res.body.data.plans[2].amount_cents, 7900);
      assert.equal(res.body.data.plans[0].limits.ai_generations_per_week, 3);
    });
  });

  describe('Checkout Validation, Unconfigured Provider Safety & Idempotency', () => {
    it('rejects client-submitted amounts, payment statuses, raw card fields, and free plan checkout', async () => {
      const tampered = await api('/api/v1/billing/checkout-sessions', {
        method: 'POST',
        body: { plan_code: 'premium_monthly', amount: 0.01, status: 'PAID', card_number: '4242' },
      });
      assert.equal(tampered.status, 400);
      assert.equal(tampered.body.code, 'VALIDATION_ERROR');
      assert.ok(tampered.body.details.amount);
      assert.ok(tampered.body.details.status);
      assert.ok(tampered.body.details.card_number);

      const freeAttempt = await api('/api/v1/billing/checkout-sessions', {
        method: 'POST',
        body: { plan_code: 'free' },
      });
      assert.equal(freeAttempt.status, 400);
    });

    it('fails safely with 503 PAYMENT_PROVIDER_ERROR when provider credentials are not configured (never simulates payment)', async () => {
      providerFlags.configured = false;

      const res = await api('/api/v1/billing/checkout-sessions', {
        method: 'POST',
        body: { plan_code: 'premium_monthly' },
      });
      assert.equal(res.status, 503);
      assert.equal(res.body.code, ERROR_CODES.PAYMENT_PROVIDER_ERROR);

      // User remains strictly FREE
      const sub = await api('/api/v1/subscriptions/me');
      assert.equal(sub.body.data.status, 'FREE');
      assert.equal(sub.body.data.is_premium, false);
    });

    it('creates PENDING checkout idempotently and never activates Premium before verified webhook', async () => {
      const first = await api('/api/v1/billing/checkout-sessions', {
        method: 'POST',
        headers: { 'Idempotency-Key': 'chk_idemp_001' },
        body: { plan_code: 'premium_monthly' },
      });
      assert.equal(first.status, 201);
      assert.equal(first.body.data.session_id, 'cs_test_1');
      assert.equal(first.body.data.status, 'pending');
      assert.equal(first.body.data.amount_cents, 900);
      assert.equal(providerCalls.checkoutCount, 1);

      // Duplicate request with same Idempotency-Key does NOT call provider a second time
      const second = await api('/api/v1/billing/checkout-sessions', {
        method: 'POST',
        headers: { 'Idempotency-Key': 'chk_idemp_001' },
        body: { plan_code: 'premium_monthly' },
      });
      assert.equal(second.status, 201);
      assert.equal(second.body.data.session_id, 'cs_test_1');
      assert.equal(providerCalls.checkoutCount, 1);

      // Before webhook, subscription is strictly PENDING and is_premium is FALSE
      const sub = await api('/api/v1/subscriptions/me');
      assert.equal(sub.body.data.status, 'PENDING');
      assert.equal(sub.body.data.is_premium, false);

      // User 2 cannot inspect User 1's checkout session
      const foreign = await api('/api/v1/billing/checkout-sessions/cs_test_1', {
        token: user2Token,
      });
      assert.equal(foreign.status, 404);
    });
  });

  describe('Webhook Signature Verification, Duplicate Idempotency & Lifecycle States', () => {
    it('rejects missing, tampered, or expired webhook signatures with 401 WEBHOOK_SIGNATURE_INVALID', async () => {
      const raw = JSON.stringify({ id: 'evt_bad_1', type: 'checkout.session.completed', data: {} });

      const missing = await api('/api/v1/webhooks/payment/stripe', {
        method: 'POST',
        token: null,
        body: raw,
      });
      assert.equal(missing.status, 401);
      assert.equal(missing.body.code, ERROR_CODES.WEBHOOK_SIGNATURE_INVALID);

      const tampered = await api('/api/v1/webhooks/payment/stripe', {
        method: 'POST',
        token: null,
        headers: { 'stripe-signature': signStripeWebhook(raw, 'wrong_secret') },
        body: raw,
      });
      assert.equal(tampered.status, 401);
      assert.equal(tampered.body.code, ERROR_CODES.WEBHOOK_SIGNATURE_INVALID);

      // Replay attack with timestamp 10 minutes in the past
      const oldTs = Math.floor(FIXED_NOW.getTime() / 1000) - 600;
      const stale = await api('/api/v1/webhooks/payment/stripe', {
        method: 'POST',
        token: null,
        headers: { 'stripe-signature': signStripeWebhook(raw, WEBHOOK_SECRET, oldTs) },
        body: raw,
      });
      assert.equal(stale.status, 401);
      assert.equal(stale.body.code, ERROR_CODES.WEBHOOK_SIGNATURE_INVALID);
    });

    it('activates Premium only on verified matching webhook, handles duplicate events idempotently, and supports cancel/resume/refund', async () => {
      // 1. Start checkout
      const checkout = await api('/api/v1/billing/checkout-sessions', {
        method: 'POST',
        body: { plan_code: 'premium_monthly' },
      });
      assert.equal(checkout.status, 201);
      const sessionId = checkout.body.data.session_id;

      // 2. Reject webhook with tampered amount ($0.01 instead of $9.00)
      const tamperedAmtPayload = JSON.stringify({
        id: 'evt_amt_mismatch',
        type: 'checkout.session.completed',
        data: {
          object: {
            id: sessionId,
            subscription: 'sub_stripe_101',
            customer: 'cus_stripe_101',
            amount_total: 1, // $0.01 != $9.00
            currency: 'usd',
          },
        },
      });
      const mismatchRes = await api('/api/v1/webhooks/payment/stripe', {
        method: 'POST',
        token: null,
        headers: { 'stripe-signature': signStripeWebhook(tamperedAmtPayload) },
        body: tamperedAmtPayload,
      });
      assert.equal(mismatchRes.status, 400);
      assert.equal((await api('/api/v1/subscriptions/me')).body.data.is_premium, false);

      // 3. Valid verified checkout.session.completed activates Premium & creates invoice
      const validPayload = JSON.stringify({
        id: 'evt_paid_101',
        type: 'checkout.session.completed',
        data: {
          object: {
            id: sessionId,
            payment_intent: 'pi_stripe_101',
            subscription: 'sub_stripe_101',
            customer: 'cus_stripe_101',
            amount_total: 900,
            currency: 'usd',
            hosted_invoice_url: 'https://invoice.stripe.com/i/acct_1/inv_101',
            number: 'INV-2026-0101',
            card_brand: 'Visa',
            card_last4: '4242',
          },
        },
      });
      const paidRes = await api('/api/v1/webhooks/payment/stripe', {
        method: 'POST',
        token: null,
        headers: { 'stripe-signature': signStripeWebhook(validPayload) },
        body: validPayload,
      });
      assert.equal(paidRes.status, 200);
      assert.equal(paidRes.body.data.duplicate, false);
      assert.equal(paidRes.body.data.processed, true);

      // 4. Duplicate webhook delivery is acknowledged idempotently with zero double-invoicing
      const dupRes = await api('/api/v1/webhooks/payment/stripe', {
        method: 'POST',
        token: null,
        headers: { 'stripe-signature': signStripeWebhook(validPayload) },
        body: validPayload,
      });
      assert.equal(dupRes.status, 200);
      assert.equal(dupRes.body.data.duplicate, true);
      assert.equal(store.invoices.length, 1);

      // 5. Subscription is now ACTIVE with Premium entitlements + checkout session is verified
      const activeSub = await api('/api/v1/subscriptions/me');
      assert.equal(activeSub.body.data.status, 'ACTIVE');
      assert.equal(activeSub.body.data.is_premium, true);
      assert.equal(activeSub.body.data.can_cancel, true);
      assert.equal(activeSub.body.data.can_manage_payment, true);

      const sessionStatus = await api(`/api/v1/billing/checkout-sessions/${sessionId}`);
      assert.equal(sessionStatus.body.data.status, 'verified');

      // 6. Billing portal, transaction history, and receipt ownership checks
      const portal = await api('/api/v1/billing/portal-session', { method: 'POST' });
      assert.equal(portal.status, 200);
      assert.match(portal.body.data.portal_url, /^https:\/\/billing\.stripe\.com/);

      const txList = await api('/api/v1/billing/transactions?page=1&limit=5&status=PAID');
      assert.equal(txList.status, 200);
      assert.equal(txList.body.data.transactions.length, 1);
      assert.equal(txList.body.data.transactions[0].invoice_number, 'INV-2026-0101');
      assert.equal(txList.body.data.transactions[0].card_last4, '4242');

      const txId = txList.body.data.transactions[0].id;
      const receipt = await api(`/api/v1/billing/transactions/${txId}/receipt`);
      assert.equal(receipt.status, 200);
      assert.equal(receipt.body.data.receipt_url, 'https://invoice.stripe.com/i/acct_1/inv_101');

      const foreignReceipt = await api(`/api/v1/billing/transactions/${txId}/receipt`, {
        token: user2Token,
      });
      assert.equal(foreignReceipt.status, 404);

      // 7. Cancel at period end (retains Premium until ends_at), then resume
      const cancelled = await api('/api/v1/subscriptions/cancel', {
        method: 'POST',
        body: { reason: 'End of semester' },
      });
      assert.equal(cancelled.status, 200);
      assert.equal(cancelled.body.data.status, 'CANCELLED');
      assert.equal(cancelled.body.data.is_premium, true);
      assert.equal(cancelled.body.data.can_resume, true);

      const resumed = await api('/api/v1/subscriptions/resume', { method: 'POST' });
      assert.equal(resumed.status, 200);
      assert.equal(resumed.body.data.status, 'ACTIVE');
      assert.equal(resumed.body.data.auto_renew, true);

      // 8. Verified refund webhook revokes Premium & voids invoice
      const refundPayload = JSON.stringify({
        id: 'evt_refund_101',
        type: 'charge.refunded',
        data: {
          object: {
            payment_intent: 'pi_stripe_101',
            subscription: 'sub_stripe_101',
            failure_reason: 'Customer requested refund',
          },
        },
      });
      const refundRes = await api('/api/v1/webhooks/payment/stripe', {
        method: 'POST',
        token: null,
        headers: { 'stripe-signature': signStripeWebhook(refundPayload) },
        body: refundPayload,
      });
      assert.equal(refundRes.status, 200);

      const afterRefundSub = await api('/api/v1/subscriptions/me');
      assert.equal(afterRefundSub.body.data.status, 'REFUNDED');
      assert.equal(afterRefundSub.body.data.is_premium, false);
      assert.equal(store.invoices[0].status, 'VOID');
    });
  });

  describe('Server-Side Premium Feature & Quota Enforcement', () => {
    it('blocks Free users on Premium features with 403 PREMIUM_REQUIRED and enforces numeric quotas with 403 AI_QUOTA_EXCEEDED', async () => {
      // Free user blocked from advanced_analytics
      const locked = await api('/api/v1/test-protected/advanced-analytics');
      assert.equal(locked.status, 403);
      assert.equal(locked.body.code, ERROR_CODES.PREMIUM_REQUIRED);
      assert.equal(locked.body.details.upgrade_required, true);

      // Free user within weekly AI plan quota (2 used < 3 limit) -> allowed
      store.usageRecords.push({
        user_id: 101,
        feature_key: FEATURE_KEYS.AI_PLAN_GENERATION,
        quantity: 2,
        period_start: '2026-04-20T00:00:00.000Z',
        period_end: '2026-04-26T23:59:59.999Z',
      });
      const underLimit = await api('/api/v1/test-protected/ai-plan', { method: 'POST' });
      assert.equal(underLimit.status, 200);
      assert.equal(underLimit.body.data.entitlement.remaining, 1);

      // Free user at weekly AI plan quota (3 used == 3 limit) -> 403 AI_QUOTA_EXCEEDED
      store.usageRecords.push({
        user_id: 101,
        feature_key: FEATURE_KEYS.AI_PLAN_GENERATION,
        quantity: 1,
        period_start: '2026-04-20T00:00:00.000Z',
        period_end: '2026-04-26T23:59:59.999Z',
      });
      const exhausted = await api('/api/v1/test-protected/ai-plan', { method: 'POST' });
      assert.equal(exhausted.status, 403);
      assert.equal(exhausted.body.code, ERROR_CODES.AI_QUOTA_EXCEEDED);
      assert.equal(exhausted.body.details.used, 3);
      assert.equal(exhausted.body.details.quota_limit, 3);

      // Grant verified ACTIVE Premium subscription -> unlocks advanced_analytics & unlimited AI plans
      store.subscriptions.push({
        id: 777,
        user_id: 101,
        plan_id: 2,
        status: 'ACTIVE',
        starts_at: '2026-04-01T00:00:00.000Z',
        ends_at: '2026-05-01T00:00:00.000Z',
        provider_reference: 'sub_prem_777',
        provider_customer_id: 'cus_prem_777',
        cancel_at_period_end: 0,
        cancelled_at: null,
        created_at: '2026-04-01T00:00:00.000Z',
        updated_at: '2026-04-01T00:00:00.000Z',
      });

      const unlockedAnalytics = await api('/api/v1/test-protected/advanced-analytics');
      assert.equal(unlockedAnalytics.status, 200);
      assert.equal(unlockedAnalytics.body.data.entitlement.is_premium, true);

      const unlockedAi = await api('/api/v1/test-protected/ai-plan', { method: 'POST' });
      assert.equal(unlockedAi.status, 200);
      assert.equal(unlockedAi.body.data.entitlement.is_unlimited, true);

      // Suspended subscription blocks access with 403 PLAN_RESTRICTED
      store.subscriptions[0].status = 'SUSPENDED';
      const suspended = await api('/api/v1/test-protected/ai-plan', { method: 'POST' });
      assert.equal(suspended.status, 403);
      assert.equal(suspended.body.code, ERROR_CODES.PLAN_RESTRICTED);

      // Expired subscription (`ends_at < now`) automatically revokes Premium access!
      store.subscriptions[0].status = 'ACTIVE';
      store.subscriptions[0].ends_at = '2026-04-19T00:00:00.000Z';
      const expired = await api('/api/v1/test-protected/advanced-analytics');
      assert.equal(expired.status, 403);
      assert.equal(expired.body.code, ERROR_CODES.PREMIUM_REQUIRED);
    });
  });
});
