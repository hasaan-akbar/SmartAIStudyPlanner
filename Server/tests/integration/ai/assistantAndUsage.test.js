import assert from 'node:assert/strict';
import express from 'express';
import { after, before, describe, it } from 'node:test';
import { ERROR_CODES } from '../../../src/constants/errorCodes.js';
import { HTTP_STATUS } from '../../../src/constants/httpStatus.js';
import { ROLES } from '../../../src/constants/roles.js';
import {
  FEATURE_KEYS,
  PLAN_CODES,
  QUOTA_PERIODS,
  SUBSCRIPTION_STATUSES,
} from '../../../src/constants/subscriptionPlans.js';
import { authenticate } from '../../../src/middleware/authenticate.js';
import { errorHandler } from '../../../src/middleware/errorHandler.js';
import { requestLogger } from '../../../src/middleware/requestLogger.js';
import { createAIRouter } from '../../../src/modules/ai/ai.routes.js';
import { createAIService } from '../../../src/modules/ai/ai.service.js';
import { createAIUsageService } from '../../../src/modules/ai/aiUsage.service.js';
import { createSubscriptionController } from '../../../src/modules/subscriptions/subscription.controller.js';
import { createSubscriptionService } from '../../../src/modules/subscriptions/subscription.service.js';
import { ConfiguredAIProvider } from '../../../src/providers/ai/configuredAIProvider.js';
import { signAccessToken } from '../../../src/utils/tokenUtils.js';

/**
 * In-memory relational harness mirroring `ai_conversations`, `ai_messages`,
 * `ai_requests`, `usage_records`, `subscriptions`, `subscription_plans`,
 * `feature_entitlements`, and active workspace counts (`subjects`, `tasks`, `exams`).
 */
function createInMemoryAssistantHarness() {
  const fixedNow = new Date('2026-06-15T10:00:00.000Z');

  const state = {
    nextConversationId: 1,
    nextMessageId: 1,
    nextAIRequestId: 1,
    nextUsageId: 1,
    subscriptionsByUser: new Map([
      // User 1: Free tier (2 assistant prompts/month, 3 plan gens/week, 6 subjects, 50 tasks)
      [
        1,
        {
          planCode: PLAN_CODES.FREE,
          planName: 'Free',
          subscriptionStatus: SUBSCRIPTION_STATUSES.FREE,
          isPremium: false,
          isSuspended: false,
          renewalDate: null,
          entitlements: [
            { feature_key: FEATURE_KEYS.AI_STUDY_ASSISTANT, quota_limit: 2, quota_period: QUOTA_PERIODS.MONTHLY, is_enabled: 1 },
            { feature_key: FEATURE_KEYS.AI_PLAN_GENERATION, quota_limit: 3, quota_period: QUOTA_PERIODS.WEEKLY, is_enabled: 1 },
            { feature_key: FEATURE_KEYS.MAX_ACTIVE_SUBJECTS, quota_limit: 6, quota_period: QUOTA_PERIODS.LIFETIME, is_enabled: 1 },
            { feature_key: FEATURE_KEYS.MAX_ACTIVE_TASKS, quota_limit: 50, quota_period: QUOTA_PERIODS.LIFETIME, is_enabled: 1 },
          ],
        },
      ],
      // User 2: Active Premium Monthly (unlimited AI assistant & planner)
      [
        2,
        {
          planCode: PLAN_CODES.PREMIUM_MONTHLY,
          planName: 'Premium Monthly',
          subscriptionStatus: SUBSCRIPTION_STATUSES.ACTIVE,
          isPremium: true,
          isSuspended: false,
          renewalDate: '2026-07-15T00:00:00.000Z',
          entitlements: [
            { feature_key: FEATURE_KEYS.AI_STUDY_ASSISTANT, quota_limit: null, quota_period: QUOTA_PERIODS.MONTHLY, is_enabled: 1 },
            { feature_key: FEATURE_KEYS.AI_PLAN_GENERATION, quota_limit: null, quota_period: QUOTA_PERIODS.WEEKLY, is_enabled: 1 },
            { feature_key: FEATURE_KEYS.MAX_ACTIVE_SUBJECTS, quota_limit: null, quota_period: QUOTA_PERIODS.LIFETIME, is_enabled: 1 },
            { feature_key: FEATURE_KEYS.MAX_ACTIVE_TASKS, quota_limit: null, quota_period: QUOTA_PERIODS.LIFETIME, is_enabled: 1 },
          ],
        },
      ],
      // User 3: Suspended billing review (AI restricted)
      [
        3,
        {
          planCode: PLAN_CODES.FREE,
          planName: 'Free',
          subscriptionStatus: SUBSCRIPTION_STATUSES.SUSPENDED,
          isPremium: false,
          isSuspended: true,
          renewalDate: null,
          entitlements: [
            { feature_key: FEATURE_KEYS.AI_STUDY_ASSISTANT, quota_limit: 10, quota_period: QUOTA_PERIODS.MONTHLY, is_enabled: 1 },
            { feature_key: FEATURE_KEYS.AI_PLAN_GENERATION, quota_limit: 3, quota_period: QUOTA_PERIODS.WEEKLY, is_enabled: 1 },
          ],
        },
      ],
      // User 4: Missing authoritative entitlement config (must NEVER invent default quota numbers!)
      [
        4,
        {
          planCode: PLAN_CODES.FREE,
          planName: 'Free',
          subscriptionStatus: SUBSCRIPTION_STATUSES.FREE,
          isPremium: false,
          isSuspended: false,
          renewalDate: null,
          entitlements: [],
        },
      ],
    ]),
    workspaceCountsByUser: new Map([
      [1, { activeSubjects: 4, activeTasks: 12 }],
      [2, { activeSubjects: 8, activeTasks: 25 }],
      [3, { activeSubjects: 2, activeTasks: 5 }],
      [4, { activeSubjects: 1, activeTasks: 1 }],
    ]),
    academicSnapshotByUser: new Map([
      [
        1,
        {
          subjects: [{ name: 'Operating Systems', code: 'CS310', difficulty: 'hard' }],
          tasks: [{ title: 'Process Scheduler Lab', due_at: '2026-06-18T18:00:00.000Z', priority: 'high' }],
          exams: [{ title: 'OS Final Exam', starts_at: '2026-06-25T09:00:00.000Z', importance: 'critical' }],
        },
      ],
    ]),
    conversations: [],
    messages: [],
    aiRequests: [],
    usageRecords: [
      // Pre-existing 1 plan generation usage for User 1 so billing consistency check sees real data
      {
        id: 900,
        user_id: 1,
        feature_key: FEATURE_KEYS.AI_PLAN_GENERATION,
        quantity: 1,
        period_start: new Date('2026-06-15T00:00:00.000Z'),
        period_end: new Date('2026-06-21T23:59:59.999Z'),
        created_at: fixedNow,
      },
    ],
  };

  let currentAIProvider = new ConfiguredAIProvider({ provider: 'unconfigured', apiKey: '' });

  const aiRepository = {
    async findEntitlementForUser(userId, featureKey) {
      const sub = state.subscriptionsByUser.get(userId);
      const ent = sub?.entitlements.find((e) => e.feature_key === featureKey) || null;
      if (!sub || !ent) {
        return {
          found: false,
          isKnown: false,
          planCode: sub?.planCode || null,
          planName: sub?.planName || null,
          subscriptionStatus: sub?.subscriptionStatus || null,
          isPremium: false,
          isRestricted: Boolean(sub?.isSuspended),
          isEnabled: false,
          quotaLimit: null,
          quotaPeriod: null,
          renewalDate: sub?.renewalDate || null,
        };
      }
      return {
        found: true,
        isKnown: true,
        planCode: sub.planCode,
        planName: sub.planName,
        subscriptionStatus: sub.subscriptionStatus,
        isPremium: sub.isPremium,
        isRestricted: sub.isSuspended || !Boolean(ent.is_enabled),
        isEnabled: !sub.isSuspended && Boolean(ent.is_enabled),
        quotaLimit: ent.quota_limit === null ? null : Number(ent.quota_limit),
        quotaPeriod: ent.quota_period,
        renewalDate: sub.renewalDate,
      };
    },

    async findAllEntitlementsForUser(userId) {
      const sub = state.subscriptionsByUser.get(userId);
      return {
        planCode: sub?.planCode || PLAN_CODES.FREE,
        planName: sub?.planName || 'Free',
        subscriptionStatus: sub?.subscriptionStatus || SUBSCRIPTION_STATUSES.FREE,
        isPremium: Boolean(sub?.isPremium),
        isSuspended: Boolean(sub?.isSuspended),
        renewalDate: sub?.renewalDate || null,
        entitlements: sub?.entitlements || [],
      };
    },

    async countActiveWorkspaceResources(userId) {
      return state.workspaceCountsByUser.get(userId) || { activeSubjects: 0, activeTasks: 0 };
    },

    async countUsageForPeriod(userId, featureKey, periodStart, periodEnd) {
      return state.usageRecords
        .filter(
          (u) =>
            u.user_id === userId &&
            u.feature_key === featureKey &&
            u.created_at >= periodStart &&
            u.created_at <= periodEnd
        )
        .reduce((sum, u) => sum + u.quantity, 0);
    },

    async recordUsageEvent({ userId, featureKey, quantity, periodStart, periodEnd }) {
      const rec = {
        id: state.nextUsageId++,
        user_id: userId,
        feature_key: featureKey,
        quantity,
        period_start: periodStart,
        period_end: periodEnd,
        created_at: fixedNow,
      };
      state.usageRecords.push(rec);
      return rec;
    },

    async logAIRequestMetadata(record) {
      const entry = {
        id: state.nextAIRequestId++,
        user_id: record.userId,
        feature_key: record.featureKey,
        provider: record.provider,
        model: record.model,
        status: record.status,
        token_usage: record.tokenUsage,
        latency_ms: record.latencyMs,
        error_category: record.errorCategory,
        created_at: fixedNow.toISOString(),
      };
      state.aiRequests.push(entry);
      return entry;
    },

    async findMinimizedAcademicSnapshot(userId) {
      return (
        state.academicSnapshotByUser.get(userId) || {
          subjects: [],
          tasks: [],
          exams: [],
        }
      );
    },

    async listConversationsForUser(userId, { page = 1, limit = 25 } = {}) {
      const owned = state.conversations
        .filter((c) => c.user_id === userId)
        .sort((a, b) => new Date(b.updated_at).getTime() - new Date(a.updated_at).getTime() || b.id - a.id);
      const start = (page - 1) * limit;
      const rows = owned.slice(start, start + limit).map((c) => ({
        ...c,
        message_count: state.messages.filter((m) => m.conversation_id === c.id).length,
      }));
      return { rows, total: owned.length };
    },

    async findConversationByIdForUser(conversationId, userId) {
      const conv = state.conversations.find(
        (c) => c.id === Number(conversationId) && c.user_id === userId
      );
      if (!conv) return null;
      return {
        ...conv,
        message_count: state.messages.filter((m) => m.conversation_id === conv.id).length,
      };
    },

    async createConversationForUser(userId, { title = 'New Study Conversation' } = {}) {
      const conv = {
        id: state.nextConversationId++,
        user_id: userId,
        title,
        created_at: fixedNow.toISOString(),
        updated_at: fixedNow.toISOString(),
      };
      state.conversations.push(conv);
      return { ...conv, message_count: 0 };
    },

    async touchConversationUpdatedAt(conversationId, userId, updatedAt) {
      const conv = state.conversations.find(
        (c) => c.id === Number(conversationId) && c.user_id === userId
      );
      if (conv) {
        conv.updated_at = (updatedAt || fixedNow).toISOString();
      }
    },

    async deleteConversationForUser(conversationId, userId) {
      const idx = state.conversations.findIndex(
        (c) => c.id === Number(conversationId) && c.user_id === userId
      );
      if (idx === -1) return 0;
      state.conversations.splice(idx, 1);
      state.messages = state.messages.filter((m) => m.conversation_id !== Number(conversationId));
      return 1;
    },

    async findMessagesByConversation(conversationId, { limit = 100 } = {}) {
      return state.messages
        .filter((m) => m.conversation_id === Number(conversationId))
        .sort((a, b) => a.id - b.id)
        .slice(0, limit);
    },

    async createMessage({ conversationId, role, content, recommendationId = null }) {
      const msg = {
        id: state.nextMessageId++,
        conversation_id: Number(conversationId),
        role,
        content,
        recommendation_id: recommendationId,
        created_at: fixedNow.toISOString(),
      };
      state.messages.push(msg);
      return msg;
    },
  };

  const transactionRunner = async (cb) => cb({});
  const usageService = createAIUsageService({
    repository: aiRepository,
    nowProvider: () => fixedNow,
  });
  const aiService = createAIService({
    repository: aiRepository,
    usageService,
    aiProviderFactory: () => currentAIProvider,
    transactionRunner,
    nowProvider: () => fixedNow,
  });
  const subscriptionService = createSubscriptionService({
    usageService,
    repository: {
      async findCurrentSubscriptionForUser() {
        return null;
      },
    },
  });
  const subscriptionController = createSubscriptionController(subscriptionService);
  const noopRateLimiter = (_req, _res, next) => next();

  const app = express();
  app.use(requestLogger);
  app.use(express.json());
  app.use('/api/v1/ai', createAIRouter({ service: aiService, rateLimiter: noopRateLimiter }));
  app.get('/api/v1/billing/usage', authenticate, subscriptionController.getUsage);
  app.get('/api/v1/subscriptions/usage', authenticate, subscriptionController.getUsage);
  app.post('/api/v1/subscriptions/cancel', authenticate, subscriptionController.cancel);
  app.use(errorHandler);

  return {
    app,
    state,
    setAIProvider(provider) {
      currentAIProvider = provider;
    },
  };
}

describe('Module 09 — AI Study Assistant & Usage Limits Backend', () => {
  const testSecret = 'ai-assistant-module09-test-jwt-secret-12345';
  let prevJwtSecret;
  let server;
  let baseUrl;
  let harness;
  let freeUserToken;
  let premiumUserToken;
  let suspendedUserToken;
  let unknownQuotaUserToken;

  before(async () => {
    prevJwtSecret = process.env.JWT_SECRET;
    process.env.JWT_SECRET = testSecret;

    harness = createInMemoryAssistantHarness();
    server = await new Promise((resolve) => {
      const s = harness.app.listen(0, '127.0.0.1', () => resolve(s));
    });
    const { port } = server.address();
    baseUrl = `http://127.0.0.1:${port}`;

    freeUserToken = signAccessToken({ sub: 1, role: ROLES.STUDENT }, testSecret, '15m');
    premiumUserToken = signAccessToken({ sub: 2, role: ROLES.STUDENT }, testSecret, '15m');
    suspendedUserToken = signAccessToken({ sub: 3, role: ROLES.STUDENT }, testSecret, '15m');
    unknownQuotaUserToken = signAccessToken({ sub: 4, role: ROLES.STUDENT }, testSecret, '15m');
  });

  after(async () => {
    if (prevJwtSecret === undefined) delete process.env.JWT_SECRET;
    else process.env.JWT_SECRET = prevJwtSecret;

    if (server) {
      await new Promise((resolve) => server.close(resolve));
    }
  });

  it('rejects unauthenticated requests to assistant, AI usage, and billing usage endpoints with 401', async () => {
    for (const path of [
      '/api/v1/ai/usage',
      '/api/v1/billing/usage',
      '/api/v1/subscriptions/usage',
      '/api/v1/ai/assistant/conversations',
    ]) {
      const res = await fetch(`${baseUrl}${path}`);
      const json = await res.json();
      assert.equal(res.status, HTTP_STATUS.UNAUTHORIZED);
      assert.equal(json.code, ERROR_CODES.UNAUTHORIZED);
    }

    const postRes = await fetch(`${baseUrl}/api/v1/ai/assistant/messages`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ message: 'Help me plan my week.' }),
    });
    assert.equal(postRes.status, HTTP_STATUS.UNAUTHORIZED);
  });

  it('validates message length, request structure, and blocks client quota/plan tampering attempts', async () => {
    const emptyRes = await fetch(`${baseUrl}/api/v1/ai/assistant/messages`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${freeUserToken}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({ message: '   ' }),
    });
    assert.equal(emptyRes.status, HTTP_STATUS.BAD_REQUEST);
    assert.equal((await emptyRes.json()).code, ERROR_CODES.VALIDATION_ERROR);

    const tooLongRes = await fetch(`${baseUrl}/api/v1/ai/assistant/messages`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${freeUserToken}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({ message: 'a'.repeat(2001) }),
    });
    assert.equal(tooLongRes.status, HTTP_STATUS.BAD_REQUEST);

    const badConvIdRes = await fetch(`${baseUrl}/api/v1/ai/assistant/messages`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${freeUserToken}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({ message: 'Valid prompt', conversation_id: 'abc' }),
    });
    assert.equal(badConvIdRes.status, HTTP_STATUS.BAD_REQUEST);

    // Client attempts to elevate own plan / reset own usage count -> strictly rejected!
    const tamperRes = await fetch(`${baseUrl}/api/v1/ai/assistant/messages`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${freeUserToken}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({
        message: 'Help me prioritize OS lab',
        is_premium: true,
        quota_limit: 9999,
        used: 0,
      }),
    });
    const tamperJson = await tamperRes.json();
    assert.equal(tamperRes.status, HTTP_STATUS.BAD_REQUEST);
    assert.equal(tamperJson.code, ERROR_CODES.VALIDATION_ERROR);
    assert.ok(tamperJson.details.is_premium);
    assert.ok(tamperJson.details.quota_limit);
    assert.ok(tamperJson.details.used);
  });

  it('handles unconfigured provider, timeout, upstream rate limits, provider errors, and malformed/unsafe replies without charging quota', async () => {
    // 1. Unconfigured provider -> 503 AI_PROVIDER_UNAVAILABLE, zero quota charge
    harness.setAIProvider(new ConfiguredAIProvider({ provider: 'unconfigured', apiKey: '' }));
    const uncfgRes = await fetch(`${baseUrl}/api/v1/ai/assistant/messages`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${freeUserToken}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({ message: 'How should I prepare for my OS final?' }),
    });
    const uncfgJson = await uncfgRes.json();
    assert.equal(uncfgRes.status, HTTP_STATUS.SERVICE_UNAVAILABLE);
    assert.equal(uncfgJson.code, ERROR_CODES.AI_PROVIDER_UNAVAILABLE);

    // 2. Provider timeout -> 504 + TIMEOUT telemetry, zero quota charge
    harness.setAIProvider(
      new ConfiguredAIProvider(
        { provider: 'groq', model: 'llama-3.3-70b-versatile', timeoutMs: 120 },
        {
          sdkExecutor: () => new Promise((resolve) => setTimeout(() => resolve({ content: 'late' }), 500)),
        }
      )
    );
    const timeoutRes = await fetch(`${baseUrl}/api/v1/ai/assistant/messages`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${freeUserToken}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({ message: 'Create a revision checklist.' }),
    });
    assert.equal(timeoutRes.status, HTTP_STATUS.GATEWAY_TIMEOUT);
    assert.equal((await timeoutRes.json()).code, ERROR_CODES.AI_PROVIDER_UNAVAILABLE);

    // 3. Upstream provider rate limit -> 429 RATE_LIMITED, zero quota charge
    harness.setAIProvider(
      new ConfiguredAIProvider(
        { provider: 'openai', model: 'gpt-4o-mini', timeoutMs: 1000 },
        {
          sdkExecutor: async () => {
            const err = new Error('Too Many Requests');
            err.status = 429;
            throw err;
          },
        }
      )
    );
    const rlRes = await fetch(`${baseUrl}/api/v1/ai/assistant/messages`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${freeUserToken}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({ message: 'Explain deadlock avoidance.' }),
    });
    assert.equal(rlRes.status, HTTP_STATUS.TOO_MANY_REQUESTS);
    assert.equal((await rlRes.json()).code, ERROR_CODES.RATE_LIMITED);

    // 4. Malformed empty reply & unsafe HTML/script injection reply -> 502 AI_OUTPUT_INVALID, zero quota charge
    harness.setAIProvider(
      new ConfiguredAIProvider(
        { provider: 'gemini', model: 'gemini-2.0-flash', timeoutMs: 1000 },
        {
          sdkExecutor: async () => ({
            content: 'Here is advice: <script>alert("xss")</script>',
            tokenUsage: 50,
          }),
        }
      )
    );
    const unsafeRes = await fetch(`${baseUrl}/api/v1/ai/assistant/messages`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${freeUserToken}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({ message: 'Give me study tips.' }),
    });
    const unsafeJson = await unsafeRes.json();
    assert.equal(unsafeRes.status, HTTP_STATUS.BAD_GATEWAY);
    assert.equal(unsafeJson.code, ERROR_CODES.AI_OUTPUT_INVALID);

    // Verify ZERO quota consumed and ZERO orphaned conversations/messages created by failed calls
    assert.equal(harness.state.conversations.length, 0);
    assert.equal(harness.state.messages.length, 0);
    const usageRes = await fetch(`${baseUrl}/api/v1/ai/usage`, {
      headers: { Authorization: `Bearer ${freeUserToken}` },
    });
    const usageJson = await usageRes.json();
    assert.equal(usageJson.data.used, 0);
    assert.equal(usageJson.data.remaining, 2);
    assert.ok(harness.state.aiRequests.some((r) => r.status === 'TIMEOUT'));
    assert.ok(harness.state.aiRequests.some((r) => r.status === 'VALIDATION_ERROR'));
    assert.ok(harness.state.aiRequests.some((r) => r.error_category === 'UPSTREAM_RATE_LIMITED'));
  });

  it('creates, continues, lists, fetches, deletes conversations with strict ownership and enforces Free quota exhaustion', async () => {
    let lastCapturedRequest = null;
    harness.setAIProvider(
      new ConfiguredAIProvider(
        { provider: 'openai', model: 'gpt-4o-mini', timeoutMs: 2000 },
        {
          sdkExecutor: async (req) => {
            lastCapturedRequest = req;
            return {
              content:
                '1. Start with the high-priority Process Scheduler Lab before June 18.\n2. Reserve two 60-minute blocks for OS Final Exam active recall.',
              tokenUsage: 185,
              model: 'gpt-4o-mini',
            };
          },
        }
      )
    );

    // Prompt #1 (Free user: 1 / 2) -> auto-creates conversation
    const msg1Res = await fetch(`${baseUrl}/api/v1/ai/assistant/messages`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${freeUserToken}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({ message: 'Help me prioritize my Operating Systems workload this week.' }),
    });
    const msg1Json = await msg1Res.json();

    assert.equal(msg1Res.status, HTTP_STATUS.CREATED);
    assert.equal(msg1Json.success, true);
    assert.ok(msg1Json.data.conversation_id);
    assert.equal(msg1Json.data.user_message.role, 'user');
    assert.equal(msg1Json.data.assistant_message.role, 'assistant');
    assert.equal(msg1Json.data.usage.used, 1);
    assert.equal(msg1Json.data.usage.limit, 2);
    assert.equal(msg1Json.data.usage.remaining, 1);
    assert.ok(lastCapturedRequest.userPrompt.includes('Operating Systems'));
    assert.ok(lastCapturedRequest.userPrompt.includes('Process Scheduler Lab'));

    const convId = msg1Json.data.conversation_id;

    // Cross-user isolation: Premium User 2 cannot read, post into, or delete Free User 1's conversation
    const foreignGet = await fetch(`${baseUrl}/api/v1/ai/assistant/conversations/${convId}`, {
      headers: { Authorization: `Bearer ${premiumUserToken}` },
    });
    assert.equal(foreignGet.status, HTTP_STATUS.NOT_FOUND);

    const foreignPost = await fetch(`${baseUrl}/api/v1/ai/assistant/messages`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${premiumUserToken}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({ conversation_id: convId, message: 'Injecting into another thread' }),
    });
    assert.equal(foreignPost.status, HTTP_STATUS.NOT_FOUND);

    const foreignDel = await fetch(`${baseUrl}/api/v1/ai/assistant/conversations/${convId}`, {
      method: 'DELETE',
      headers: { Authorization: `Bearer ${premiumUserToken}` },
    });
    assert.equal(foreignDel.status, HTTP_STATUS.NOT_FOUND);

    // Prompt #2 in same conversation (Free user: 2 / 2 -> exhausted!)
    const msg2Res = await fetch(`${baseUrl}/api/v1/ai/assistant/messages`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${freeUserToken}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({
        conversation_id: convId,
        message: 'What topics should I focus on first for the OS final?',
      }),
    });
    const msg2Json = await msg2Res.json();
    assert.equal(msg2Res.status, HTTP_STATUS.CREATED);
    assert.equal(msg2Json.data.conversation_id, convId);
    assert.equal(msg2Json.data.usage.used, 2);
    assert.equal(msg2Json.data.usage.remaining, 0);
    assert.equal(msg2Json.data.usage.is_exhausted, true);
    // Thread history was passed to provider
    assert.equal(lastCapturedRequest.history.length, 2);

    // Prompt #3 -> Free user quota exhausted -> 403 AI_QUOTA_EXCEEDED + QUOTA_BLOCKED telemetry!
    const msg3Res = await fetch(`${baseUrl}/api/v1/ai/assistant/messages`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${freeUserToken}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({
        conversation_id: convId,
        message: 'One more question beyond my Free quota.',
      }),
    });
    const msg3Json = await msg3Res.json();
    assert.equal(msg3Res.status, HTTP_STATUS.FORBIDDEN);
    assert.equal(msg3Json.code, ERROR_CODES.AI_QUOTA_EXCEEDED);
    assert.equal(msg3Json.details.used, 2);
    assert.equal(msg3Json.details.quota_limit, 2);
    assert.ok(harness.state.aiRequests.some((r) => r.user_id === 1 && r.status === 'QUOTA_BLOCKED'));

    // Verify GET conversation returns all 4 persisted messages chronologically
    const detailRes = await fetch(`${baseUrl}/api/v1/ai/assistant/conversations/${convId}`, {
      headers: { Authorization: `Bearer ${freeUserToken}` },
    });
    const detailJson = await detailRes.json();
    assert.equal(detailRes.status, HTTP_STATUS.OK);
    assert.equal(detailJson.data.messages.length, 4);

    // Verify explicit conversation creation, listing, and deletion
    const createConvRes = await fetch(`${baseUrl}/api/v1/ai/assistant/conversations`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${freeUserToken}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({ title: 'Finals Prep Strategy' }),
    });
    const createConvJson = await createConvRes.json();
    assert.equal(createConvRes.status, HTTP_STATUS.CREATED);
    const createdId = createConvJson.data.id;

    const listRes = await fetch(`${baseUrl}/api/v1/ai/assistant/conversations`, {
      headers: { Authorization: `Bearer ${freeUserToken}` },
    });
    const listJson = await listRes.json();
    assert.equal(listRes.status, HTTP_STATUS.OK);
    assert.equal(listJson.data.conversations.length, 2);

    const delRes = await fetch(`${baseUrl}/api/v1/ai/assistant/conversations/${createdId}`, {
      method: 'DELETE',
      headers: { Authorization: `Bearer ${freeUserToken}` },
    });
    assert.equal(delRes.status, HTTP_STATUS.NO_CONTENT);

    // Privacy verification: telemetry table `ai_requests` contains zero private prompt text
    const serializedTelemetry = JSON.stringify(harness.state.aiRequests);
    assert.equal(serializedTelemetry.includes('Operating Systems workload'), false);
    assert.equal(serializedTelemetry.includes('Process Scheduler Lab'), false);
  });

  it('enforces Premium unlimited entitlement, Suspended restriction, unknown-quota honesty, and AI/Billing usage consistency', async () => {
    harness.setAIProvider(
      new ConfiguredAIProvider(
        { provider: 'openai', model: 'gpt-4o-mini', timeoutMs: 2000 },
        {
          sdkExecutor: async () => ({
            content: 'Focus on active recall blocks spaced 48 hours apart.',
            tokenUsage: 90,
          }),
        }
      )
    );

    // 1. Premium user enjoys unlimited access
    for (let i = 0; i < 3; i += 1) {
      const res = await fetch(`${baseUrl}/api/v1/ai/assistant/messages`, {
        method: 'POST',
        headers: { Authorization: `Bearer ${premiumUserToken}`, 'Content-Type': 'application/json' },
        body: JSON.stringify({ message: `Premium prompt #${i + 1}` }),
      });
      const json = await res.json();
      assert.equal(res.status, HTTP_STATUS.CREATED);
      assert.equal(json.data.usage.is_unlimited, true);
      assert.equal(json.data.usage.is_premium, true);
      assert.equal(json.data.usage.used, i + 1);
      assert.equal(json.data.usage.limit, null);
    }

    // 2. Suspended user is blocked with 403 PLAN_RESTRICTED
    const suspRes = await fetch(`${baseUrl}/api/v1/ai/assistant/messages`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${suspendedUserToken}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({ message: 'Can I chat while suspended?' }),
    });
    assert.equal(suspRes.status, HTTP_STATUS.FORBIDDEN);
    assert.equal((await suspRes.json()).code, ERROR_CODES.PLAN_RESTRICTED);

    // 3. Unknown authoritative entitlement config fails honestly with 503 (never invents default limits!)
    const unknownUsageRes = await fetch(`${baseUrl}/api/v1/ai/usage`, {
      headers: { Authorization: `Bearer ${unknownQuotaUserToken}` },
    });
    assert.equal(unknownUsageRes.status, HTTP_STATUS.SERVICE_UNAVAILABLE);

    const unknownBillingRes = await fetch(`${baseUrl}/api/v1/billing/usage`, {
      headers: { Authorization: `Bearer ${unknownQuotaUserToken}` },
    });
    assert.equal(unknownBillingRes.status, HTTP_STATUS.SERVICE_UNAVAILABLE);

    // 4. Consistency between GET /api/v1/ai/usage and GET /api/v1/billing/usage (useUsageQuotaDetails contract)
    const [aiUsageRes, billingUsageRes] = await Promise.all([
      fetch(`${baseUrl}/api/v1/ai/usage`, { headers: { Authorization: `Bearer ${freeUserToken}` } }),
      fetch(`${baseUrl}/api/v1/billing/usage`, { headers: { Authorization: `Bearer ${freeUserToken}` } }),
    ]);
    const aiUsageJson = await aiUsageRes.json();
    const billingUsageJson = await billingUsageRes.json();

    assert.equal(aiUsageRes.status, HTTP_STATUS.OK);
    assert.equal(billingUsageRes.status, HTTP_STATUS.OK);

    // Flat AI usage matches nested assistant quota
    assert.equal(aiUsageJson.data.used, 2);
    assert.equal(aiUsageJson.data.limit, 2);
    assert.equal(aiUsageJson.data.remaining, 0);
    assert.equal(aiUsageJson.data.is_exhausted, true);

    // Billing usage (`normalizeUsageQuotaDetails` contract) matches authoritative AI + workspace counts
    assert.equal(billingUsageJson.data.plan_code, PLAN_CODES.FREE);
    assert.equal(billingUsageJson.data.subscription_status, SUBSCRIPTION_STATUSES.FREE);
    assert.equal(billingUsageJson.data.is_premium, false);
    assert.equal(billingUsageJson.data.ai_quota.key, FEATURE_KEYS.AI_PLAN_GENERATION);
    assert.equal(billingUsageJson.data.ai_quota.used, 1);
    assert.equal(billingUsageJson.data.ai_quota.limit, 3);
    assert.equal(billingUsageJson.data.ai_quota.remaining, 2);

    const assistantBilling = billingUsageJson.data.feature_quotas.find(
      (f) => f.key === FEATURE_KEYS.AI_STUDY_ASSISTANT
    );
    const subjectsBilling = billingUsageJson.data.feature_quotas.find(
      (f) => f.key === FEATURE_KEYS.MAX_ACTIVE_SUBJECTS
    );
    const tasksBilling = billingUsageJson.data.feature_quotas.find(
      (f) => f.key === FEATURE_KEYS.MAX_ACTIVE_TASKS
    );

    assert.equal(assistantBilling.used, aiUsageJson.data.used);
    assert.equal(assistantBilling.limit, aiUsageJson.data.limit);
    assert.equal(assistantBilling.is_exceeded, true);
    assert.equal(subjectsBilling.used, 4);
    assert.equal(subjectsBilling.limit, 6);
    assert.equal(tasksBilling.used, 12);
    assert.equal(tasksBilling.limit, 50);

    // Free-tier user attempting to cancel a non-existent paid subscription receives 409 SUBSCRIPTION_STATE_CONFLICT
    const cancelRes = await fetch(`${baseUrl}/api/v1/subscriptions/cancel`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${freeUserToken}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({}),
    });
    assert.equal(cancelRes.status, HTTP_STATUS.CONFLICT);
    assert.equal((await cancelRes.json()).code, ERROR_CODES.SUBSCRIPTION_STATE_CONFLICT);
  });
});
