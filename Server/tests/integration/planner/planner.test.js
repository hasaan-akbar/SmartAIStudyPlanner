import assert from 'node:assert/strict';
import express from 'express';
import { after, before, describe, it } from 'node:test';
import { ERROR_CODES } from '../../../src/constants/errorCodes.js';
import { HTTP_STATUS } from '../../../src/constants/httpStatus.js';
import { ROLES } from '../../../src/constants/roles.js';
import { FEATURE_KEYS, PLAN_CODES, QUOTA_PERIODS, SUBSCRIPTION_STATUSES } from '../../../src/constants/subscriptionPlans.js';
import { errorHandler } from '../../../src/middleware/errorHandler.js';
import { requestLogger } from '../../../src/middleware/requestLogger.js';
import { createAIRouter } from '../../../src/modules/ai/ai.routes.js';
import { createAIService } from '../../../src/modules/ai/ai.service.js';
import { createAIUsageService } from '../../../src/modules/ai/aiUsage.service.js';
import { createPlannerRouter } from '../../../src/modules/planner/planner.routes.js';
import { createPlannerService } from '../../../src/modules/planner/planner.service.js';
import { ConfiguredAIProvider } from '../../../src/providers/ai/configuredAIProvider.js';
import { signAccessToken } from '../../../src/utils/tokenUtils.js';

/**
 * In-memory relational store modeling `study_plans`, `study_sessions`, `ai_requests`,
 * `usage_records`, `ai_recommendations`, `subscriptions` / entitlements, and academic inputs.
 * Enables exhaustive HTTP integration testing without a live MySQL instance or external AI API key.
 */
function createInMemoryPlannerHarness() {
  const fixedNow = new Date('2026-06-01T06:00:00.000Z'); // Monday 06:00 UTC

  const state = {
    nextPlanId: 1,
    nextSessionId: 100,
    nextRecommendationId: 500,
    nextAIRequestId: 1,
    nextUsageId: 1,
    users: new Map([
      [
        1,
        {
          id: 1,
          email: 'alice.secret@student.edu',
          password_hash: '$2a$10$DO_NOT_LEAK_HASH',
          phone: '+1-555-0199',
          timezone: 'UTC',
          daily_study_goal_minutes: 180,
          preferred_session_minutes: 60,
          break_duration_minutes: 15,
          scheduling_priority: 'exam-first',
          planCode: PLAN_CODES.FREE,
          planName: 'Free',
          quotaLimit: 3,
        },
      ],
      [
        2,
        {
          id: 2,
          email: 'bob.premium@student.edu',
          timezone: 'UTC',
          daily_study_goal_minutes: 240,
          preferred_session_minutes: 60,
          break_duration_minutes: 15,
          scheduling_priority: 'balanced',
          planCode: PLAN_CODES.PREMIUM_MONTHLY,
          planName: 'Premium Monthly',
          quotaLimit: null, // unlimited
        },
      ],
      [
        3,
        {
          id: 3,
          email: 'carol.blocked@student.edu',
          timezone: 'UTC',
          daily_study_goal_minutes: 120,
          preferred_session_minutes: 60,
          break_duration_minutes: 15,
          scheduling_priority: 'deadline-first',
          planCode: PLAN_CODES.FREE,
          planName: 'Free',
          quotaLimit: 3,
        },
      ],
    ]),
    subjects: [
      { id: 10, user_id: 1, name: 'Algorithms', code: 'CS301', difficulty: 'hard', target_minutes: 180, color: '#0F766E', status: 'active' },
      { id: 11, user_id: 1, name: 'Database Systems', code: 'CS305', difficulty: 'medium', target_minutes: 120, color: '#D97706', status: 'active' },
      { id: 20, user_id: 2, name: 'Operating Systems', code: 'CS310', difficulty: 'hard', target_minutes: 180, color: '#1E3A8A', status: 'active' },
      { id: 30, user_id: 3, name: 'Linear Algebra', code: 'MATH201', difficulty: 'hard', target_minutes: 120, color: '#059669', status: 'active' },
    ],
    tasks: [
      {
        id: 101,
        user_id: 1,
        subject_id: 10,
        title: 'Graph Shortest Paths Problem Set',
        due_at: '2026-06-03T18:00:00.000Z',
        priority: 'high',
        estimated_minutes: 120,
        status: 'pending',
      },
      {
        id: 102,
        user_id: 1,
        subject_id: 11,
        title: 'B-Tree Indexing Lab',
        due_at: '2026-06-05T18:00:00.000Z',
        priority: 'medium',
        estimated_minutes: 60,
        status: 'in_progress',
      },
      {
        id: 201,
        user_id: 2,
        subject_id: 20,
        title: 'Virtual Memory Paging Lab',
        due_at: '2026-06-04T18:00:00.000Z',
        priority: 'high',
        estimated_minutes: 60,
        status: 'pending',
      },
      {
        id: 301,
        user_id: 3,
        subject_id: 30,
        title: 'Eigenvalues Assignment',
        due_at: '2026-06-02T12:00:00.000Z',
        priority: 'high',
        estimated_minutes: 240,
        status: 'pending',
      },
    ],
    exams: [
      {
        id: 201,
        user_id: 1,
        subject_id: 10,
        title: 'Algorithms Midterm',
        starts_at: '2026-06-06T09:00:00.000Z',
        importance: 'high',
        location: 'Hall A',
      },
      {
        id: 301,
        user_id: 3,
        subject_id: 30,
        title: 'Linear Algebra Quiz',
        starts_at: '2026-06-02T14:00:00.000Z',
        importance: 'critical',
        location: 'Room 104',
      },
    ],
    availabilityRules: [
      // User 1: Mon-Fri 09:00-13:00 (240 min window, 180 min/day cap)
      ...[1, 2, 3, 4, 5].map((wd, idx) => ({
        id: idx + 1,
        user_id: 1,
        weekday: wd,
        start_time: '09:00:00',
        end_time: '13:00:00',
        max_study_minutes: 180,
        is_active: 1,
      })),
      // User 2: Mon-Sat 10:00-14:00
      ...[1, 2, 3, 4, 5, 6].map((wd, idx) => ({
        id: 20 + idx,
        user_id: 2,
        weekday: wd,
        start_time: '10:00:00',
        end_time: '14:00:00',
        max_study_minutes: 240,
        is_active: 1,
      })),
      // User 3: Mon 09:00-11:00 only (tight schedule & blocked by exception tests)
      {
        id: 50,
        user_id: 3,
        weekday: 1,
        start_time: '09:00:00',
        end_time: '11:00:00',
        max_study_minutes: 120,
        is_active: 1,
      },
    ],
    availabilityExceptions: [
      // User 1: Tuesday 09:00-11:00 blocked by doctor appointment
      {
        id: 1,
        user_id: 1,
        starts_at: '2026-06-02T09:00:00.000Z',
        ends_at: '2026-06-02T11:00:00.000Z',
        exception_type: 'UNAVAILABLE',
        notes: 'Dentist appointment',
      },
    ],
    plans: [],
    sessions: [
      // Existing completed session for User 1 (must ALWAYS be preserved across activation/regeneration/deletion!)
      {
        id: 90,
        plan_id: null,
        user_id: 1,
        subject_id: 10,
        task_id: null,
        title: 'Completed Warmup Session',
        starts_at: '2026-05-31T10:00:00.000Z',
        ends_at: '2026-05-31T11:00:00.000Z',
        planned_minutes: 60,
        actual_minutes: 60,
        status: 'completed',
        notes: 'Finished early',
      },
    ],
    recommendations: [],
    aiRequests: [],
    usageRecords: [],
  };

  let currentAIProvider = new ConfiguredAIProvider({ provider: 'unconfigured', apiKey: '' });

  const plannerRepository = {
    async findUserPlannerContext(userId) {
      const user = state.users.get(userId);
      return {
        profile: user
          ? {
              id: user.id,
              timezone: user.timezone,
              daily_study_goal_minutes: user.daily_study_goal_minutes,
              preferred_session_minutes: user.preferred_session_minutes,
              break_duration_minutes: user.break_duration_minutes,
              scheduling_priority: user.scheduling_priority,
            }
          : null,
        subjects: state.subjects.filter((s) => s.user_id === userId && s.status === 'active'),
        tasks: state.tasks.filter((t) => t.user_id === userId && t.status !== 'completed'),
        exams: state.exams.filter((e) => e.user_id === userId),
        availabilityRules: state.availabilityRules.filter((r) => r.user_id === userId && r.is_active),
        availabilityExceptions: state.availabilityExceptions.filter((ex) => ex.user_id === userId),
        existingConfirmedSessions: state.sessions.filter((s) => {
          if (s.user_id !== userId || s.status === 'skipped') return false;
          if (s.plan_id === null || s.status === 'completed' || s.status === 'in_progress') return true;
          const p = state.plans.find((pl) => pl.id === s.plan_id);
          return p?.status === 'active';
        }),
      };
    },

    async findPlansByUser(userId, { status = null } = {}) {
      return state.plans
        .filter((p) => p.user_id === userId && (!status || p.status === status))
        .sort((a, b) => b.id - a.id);
    },

    async findActivePlanForUser(userId) {
      return state.plans.find((p) => p.user_id === userId && p.status === 'active') || null;
    },

    async findPlanByIdForUser(planId, userId) {
      return state.plans.find((p) => p.id === Number(planId) && p.user_id === userId) || null;
    },

    async findPlanByIdempotencyKeyForUser(userId, key) {
      return state.plans.find((p) => p.user_id === userId && p.idempotency_key === key) || null;
    },

    async findSessionsByPlanId(planId, userId) {
      return state.sessions
        .filter((s) => s.plan_id === Number(planId) && s.user_id === userId)
        .map((s) => {
          const subj = state.subjects.find((sub) => sub.id === s.subject_id);
          return {
            ...s,
            subject_name: subj?.name || '',
            subject_code: subj?.code || '',
            subject_color: subj?.color || '',
          };
        });
    },

    async findConfirmedSessionsForUser(userId, { excludePlanId = null } = {}) {
      return state.sessions.filter((s) => {
        if (s.user_id !== userId || s.status === 'skipped') return false;
        if (excludePlanId !== null && s.plan_id === Number(excludePlanId)) return false;
        if (s.plan_id === null || s.status === 'completed' || s.status === 'in_progress') return true;
        const p = state.plans.find((pl) => pl.id === s.plan_id);
        return p?.status === 'active';
      });
    },

    async createPlanWithMetadata(userId, data) {
      const plan = {
        id: state.nextPlanId++,
        user_id: userId,
        title: data.title,
        status: data.status || 'draft',
        generation_source: data.generationSource || 'deterministic',
        version_no: data.versionNo || 1,
        idempotency_key: data.idempotencyKey ?? null,
        planning_start_date: data.planningStartDate,
        planning_end_date: data.planningEndDate,
        metadata_json: JSON.stringify(data.metadata || {}),
        generated_at: (data.generatedAt || fixedNow).toISOString(),
        created_at: fixedNow.toISOString(),
        updated_at: fixedNow.toISOString(),
      };
      state.plans.push(plan);
      return plan;
    },

    async updatePlanDraft(planId, userId, updates) {
      const plan = state.plans.find((p) => p.id === Number(planId) && p.user_id === userId);
      if (!plan) return null;
      if (updates.title !== undefined) plan.title = updates.title;
      if (updates.status !== undefined) plan.status = updates.status;
      if (updates.generationSource !== undefined) plan.generation_source = updates.generationSource;
      if (updates.versionNo !== undefined) plan.version_no = updates.versionNo;
      if (updates.planningStartDate !== undefined) plan.planning_start_date = updates.planningStartDate;
      if (updates.planningEndDate !== undefined) plan.planning_end_date = updates.planningEndDate;
      if (updates.metadata !== undefined) plan.metadata_json = JSON.stringify(updates.metadata);
      if (updates.generatedAt !== undefined) plan.generated_at = updates.generatedAt.toISOString();
      plan.updated_at = fixedNow.toISOString();
      return plan;
    },

    async activatePlanWithSessions(planId, userId, { title, sessions = [], preserveCompletedSessions = true, metadata = {} }) {
      for (const p of state.plans) {
        if (p.user_id === userId && p.status === 'active' && p.id !== Number(planId)) {
          p.status = 'archived';
        }
      }

      state.sessions = state.sessions.filter((s) => {
        if (s.user_id !== userId) return true;
        if (s.plan_id === null) return true;
        if (preserveCompletedSessions && (s.status === 'completed' || s.status === 'in_progress')) {
          return true;
        }
        const owningPlan = state.plans.find((p) => p.id === s.plan_id);
        if (owningPlan && (owningPlan.status === 'archived' || owningPlan.id === Number(planId))) {
          return s.status === 'completed' || s.status === 'in_progress';
        }
        return true;
      });

      for (const s of sessions) {
        state.sessions.push({
          id: state.nextSessionId++,
          plan_id: Number(planId),
          user_id: userId,
          subject_id: s.subject_id ?? null,
          task_id: s.task_id ?? null,
          title: s.title,
          starts_at: s.starts_at,
          ends_at: s.ends_at,
          planned_minutes: s.planned_minutes,
          actual_minutes: null,
          status: 'scheduled',
          notes: s.rationale || null,
        });
      }

      const plan = await this.updatePlanDraft(planId, userId, {
        title,
        status: 'active',
        metadata,
      });
      const persistedSessions = await this.findSessionsByPlanId(planId, userId);
      return { plan, sessions: persistedSessions };
    },

    async deletePlanForUser(planId, userId) {
      const idx = state.plans.findIndex((p) => p.id === Number(planId) && p.user_id === userId);
      if (idx === -1) return 0;

      for (const s of state.sessions) {
        if (s.plan_id === Number(planId) && s.user_id === userId && ['completed', 'in_progress'].includes(s.status)) {
          s.plan_id = null;
        }
      }
      state.sessions = state.sessions.filter(
        (s) => !(s.plan_id === Number(planId) && s.user_id === userId)
      );
      state.plans.splice(idx, 1);
      return 1;
    },
  };

  const aiRepository = {
    async findEntitlementForUser(userId, featureKey) {
      const user = state.users.get(userId);
      return {
        planCode: user?.planCode || PLAN_CODES.FREE,
        planName: user?.planName || 'Free',
        subscriptionStatus:
          user?.planCode === PLAN_CODES.FREE ? SUBSCRIPTION_STATUSES.FREE : SUBSCRIPTION_STATUSES.ACTIVE,
        quotaLimit:
          featureKey === FEATURE_KEYS.AI_PLAN_GENERATION
            ? user && Object.prototype.hasOwnProperty.call(user, 'quotaLimit')
              ? user.quotaLimit
              : 3
            : user?.planCode === PLAN_CODES.FREE
              ? 10
              : null,
        quotaPeriod:
          featureKey === FEATURE_KEYS.AI_PLAN_GENERATION
            ? QUOTA_PERIODS.WEEKLY
            : QUOTA_PERIODS.MONTHLY,
        isEnabled: true,
      };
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

    async createRecommendationForUser(userId, { planId, categoryLabel, title, summary, details }) {
      const rec = {
        id: state.nextRecommendationId++,
        user_id: userId,
        plan_id: planId ?? null,
        category_label: categoryLabel,
        title,
        summary,
        status: 'pending',
        details_json: JSON.stringify(details || {}),
        decided_at: null,
        created_at: fixedNow.toISOString(),
      };
      state.recommendations.push(rec);
      return rec;
    },

    async findRecommendationsByUser(userId, { status = null, planId = null } = {}) {
      return state.recommendations.filter(
        (r) =>
          r.user_id === userId &&
          (!status || r.status === status) &&
          (planId === null || r.plan_id === Number(planId))
      );
    },

    async findRecommendationByIdForUser(recId, userId) {
      return state.recommendations.find((r) => r.id === Number(recId) && r.user_id === userId) || null;
    },

    async updateRecommendationDecision(recId, userId, { status, details, decidedAt }) {
      const rec = state.recommendations.find(
        (r) => r.id === Number(recId) && r.user_id === userId && r.status === 'pending'
      );
      if (!rec) return null;
      rec.status = status;
      rec.details_json = JSON.stringify(details || {});
      rec.decided_at = (decidedAt || fixedNow).toISOString();
      return rec;
    },
  };

  const transactionRunner = async (cb) => cb({});
  const aiUsageService = createAIUsageService({
    repository: aiRepository,
    nowProvider: () => fixedNow,
  });
  const plannerService = createPlannerService({
    plannerRepository,
    aiRepository,
    aiUsageService,
    aiProviderFactory: () => currentAIProvider,
    transactionRunner,
    nowProvider: () => fixedNow,
  });
  const aiService = createAIService({
    repository: aiRepository,
    usageService: aiUsageService,
    transactionRunner,
    nowProvider: () => fixedNow,
  });

  const noopRateLimiter = (_req, _res, next) => next();

  const app = express();
  app.use(requestLogger);
  app.use(express.json());
  app.use('/api/v1/plans', createPlannerRouter({ service: plannerService, rateLimiter: noopRateLimiter }));
  app.use('/api/v1/ai', createAIRouter({ service: aiService }));
  app.use(errorHandler);

  return {
    app,
    state,
    fixedNow,
    setAIProvider(provider) {
      currentAIProvider = provider;
    },
  };
}

describe('Module 08 — Study Planner & AI Plan Generation Backend', () => {
  const testSecret = 'planner-module08-test-jwt-secret-98765';
  let prevJwtSecret;
  let server;
  let baseUrl;
  let harness;
  let user1Token;
  let user2Token;
  let user3Token;

  before(async () => {
    prevJwtSecret = process.env.JWT_SECRET;
    process.env.JWT_SECRET = testSecret;

    harness = createInMemoryPlannerHarness();
    server = await new Promise((resolve) => {
      const s = harness.app.listen(0, '127.0.0.1', () => resolve(s));
    });
    const { port } = server.address();
    baseUrl = `http://127.0.0.1:${port}`;

    user1Token = signAccessToken({ sub: 1, role: ROLES.STUDENT }, testSecret, '15m');
    user2Token = signAccessToken({ sub: 2, role: ROLES.STUDENT }, testSecret, '15m');
    user3Token = signAccessToken({ sub: 3, role: ROLES.STUDENT }, testSecret, '15m');
  });

  after(async () => {
    if (prevJwtSecret === undefined) delete process.env.JWT_SECRET;
    else process.env.JWT_SECRET = prevJwtSecret;

    if (server) {
      await new Promise((resolve) => server.close(resolve));
    }
  });

  it('rejects unauthenticated requests to planner and AI recommendation endpoints with 401', async () => {
    for (const path of ['/api/v1/plans', '/api/v1/plans/config', '/api/v1/ai/usage', '/api/v1/ai/recommendations']) {
      const res = await fetch(`${baseUrl}${path}`);
      const json = await res.json();
      assert.equal(res.status, HTTP_STATUS.UNAUTHORIZED);
      assert.equal(json.code, ERROR_CODES.UNAUTHORIZED);
    }

    const genRes = await fetch(`${baseUrl}/api/v1/plans/generate`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ horizon_days: 7 }),
    });
    assert.equal(genRes.status, HTTP_STATUS.UNAUTHORIZED);
  });

  it('returns authoritative planner configuration readiness and AI usage quota', async () => {
    const configRes = await fetch(`${baseUrl}/api/v1/plans/config`, {
      headers: { Authorization: `Bearer ${user1Token}` },
    });
    const configJson = await configRes.json();

    assert.equal(configRes.status, HTTP_STATUS.OK);
    assert.equal(configJson.success, true);
    assert.equal(configJson.data.readiness.active_subjects_count, 2);
    assert.equal(configJson.data.readiness.active_availability_days, 5);
    assert.equal(configJson.data.readiness.can_generate, true);
    assert.equal(configJson.data.quota.quota_limit, 3);
    assert.equal(configJson.data.quota.remaining, 3);

    const usageRes = await fetch(`${baseUrl}/api/v1/ai/usage`, {
      headers: { Authorization: `Bearer ${user1Token}` },
    });
    const usageJson = await usageRes.json();
    assert.equal(usageRes.status, HTTP_STATUS.OK);
    assert.equal(usageJson.data.ai_plan_generation.quota_limit, 3);
    assert.equal(usageJson.data.ai_plan_generation.used, 0);
  });

  it('rejects invalid planner configurations and unowned subject selections with 400 VALIDATION_ERROR', async () => {
    const invalidRange = await fetch(`${baseUrl}/api/v1/plans/generate`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${user1Token}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({
        start_date: '2026-06-10',
        end_date: '2026-06-05',
        preferred_session_minutes: 60,
        priority_strategy: 'invalid-mode',
        timezone: 'Mars/Olympus',
      }),
    });
    const invalidRangeJson = await invalidRange.json();
    assert.equal(invalidRange.status, HTTP_STATUS.BAD_REQUEST);
    assert.equal(invalidRangeJson.code, ERROR_CODES.VALIDATION_ERROR);
    assert.ok(invalidRangeJson.details.end_date);
    assert.ok(invalidRangeJson.details.priority_strategy);
    assert.ok(invalidRangeJson.details.timezone);

    const sessionExceedsCap = await fetch(`${baseUrl}/api/v1/plans/generate`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${user1Token}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({
        start_date: '2026-06-01',
        end_date: '2026-06-07',
        daily_capacity_hours: 1,
        preferred_session_minutes: 90,
      }),
    });
    assert.equal(sessionExceedsCap.status, HTTP_STATUS.BAD_REQUEST);

    // Cross-user subject ownership rejection (subject 20 belongs to User 2)
    const foreignSubject = await fetch(`${baseUrl}/api/v1/plans/generate`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${user1Token}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({
        start_date: '2026-06-01',
        end_date: '2026-06-07',
        subject_ids: [20],
      }),
    });
    assert.equal(foreignSubject.status, HTTP_STATUS.BAD_REQUEST);
    assert.equal((await foreignSubject.json()).code, ERROR_CODES.VALIDATION_ERROR);
  });

  it('generates a deterministic plan honoring availability exceptions, idempotency replay, and grounded recommendations', async () => {
    harness.setAIProvider(new ConfiguredAIProvider({ provider: 'unconfigured', apiKey: '' }));

    const idempotencyKey = 'plan-gen-user1-initial-001';
    const res1 = await fetch(`${baseUrl}/api/v1/plans/generate`, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${user1Token}`,
        'Content-Type': 'application/json',
        'X-Idempotency-Key': idempotencyKey,
      },
      body: JSON.stringify({
        start_date: '2026-06-01',
        end_date: '2026-06-07',
        daily_capacity_hours: 3,
        preferred_session_minutes: 60,
        priority_strategy: 'exam-first',
        timezone: 'UTC',
      }),
    });
    const json1 = await res1.json();

    assert.equal(res1.status, HTTP_STATUS.CREATED);
    assert.equal(json1.success, true);
    assert.equal(json1.data.status, 'draft');
    assert.equal(json1.data.generation_source, 'deterministic');
    assert.equal(json1.data.ai_fallback_used, true);
    assert.equal(json1.data.idempotent_replay, false);
    assert.ok(json1.data.sessions.length > 0);
    assert.equal(json1.data.quota.used, 1);
    assert.equal(json1.data.quota.remaining, 2);

    // Verify ZERO generated sessions overlap User 1's UNAVAILABLE exception (Tue 2026-06-02 09:00-11:00 UTC)
    const exStart = new Date('2026-06-02T09:00:00.000Z').getTime();
    const exEnd = new Date('2026-06-02T11:00:00.000Z').getTime();
    for (const s of json1.data.sessions) {
      const sStart = new Date(s.starts_at).getTime();
      const sEnd = new Date(s.ends_at).getTime();
      assert.equal(sStart < exEnd && exStart < sEnd, false, `Session ${s.title} overlapped unavailable exception`);
      assert.ok([10, 11].includes(s.subject_id), 'Session must reference only owned subjects');
    }

    // Verify idempotent retry returns the exact same draft without duplicate creation or extra quota deduction
    const resReplay = await fetch(`${baseUrl}/api/v1/plans/generate`, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${user1Token}`,
        'Content-Type': 'application/json',
        'Idempotency-Key': idempotencyKey,
      },
      body: JSON.stringify({
        start_date: '2026-06-01',
        end_date: '2026-06-07',
        daily_capacity_hours: 3,
        preferred_session_minutes: 60,
        priority_strategy: 'exam-first',
      }),
    });
    const jsonReplay = await resReplay.json();

    assert.equal(resReplay.status, HTTP_STATUS.OK);
    assert.equal(jsonReplay.data.id, json1.data.id);
    assert.equal(jsonReplay.data.idempotent_replay, true);
    assert.equal(jsonReplay.data.quota.used, 1);
    assert.equal(harness.state.plans.filter((p) => p.user_id === 1).length, 1);
  });

  it('validates structured AI output, strips PII from prompts, and falls back safely on timeout, error, or malicious AI output', async () => {
    let capturedPromptText = '';

    // 1. Valid AI output (enriches plan with validated rationale + recommendation, zero PII in prompt)
    harness.setAIProvider(
      new ConfiguredAIProvider(
        { provider: 'openai', model: 'gpt-4o-mini', timeoutMs: 2000 },
        {
          sdkExecutor: async ({ systemInstruction, userPrompt }) => {
            capturedPromptText = `${systemInstruction}\n${userPrompt}`;
            return {
              rawText: JSON.stringify({
                title: 'AI-Optimized Exam Prep Week',
                rationale_highlights: [
                  {
                    label: 'Exam focus',
                    detail: 'Front-loaded CS301 Algorithms practice ahead of Saturday midterm.',
                  },
                ],
                assumptions: ['Maintained 15-minute recovery buffers between focused blocks.'],
                warnings: [],
                recommendations: [
                  {
                    category_label: 'Exam Readiness',
                    title: 'Review Graph Algorithms Complexity Before Midterm',
                    summary: 'Dedicate your final CS301 block to timed Dijkstra and Bellman-Ford problems.',
                    reasoning: ['Algorithms Midterm is scheduled on 2026-06-06.'],
                    considerations: ['Fits cleanly inside existing 3 hrs/day study cap.'],
                    warnings: [],
                    proposed_changes: ['Convert final CS301 session into timed practice drill.'],
                    related_items: [
                      {
                        kind: 'exam',
                        entity_id: 201,
                        subject_label: 'CS301',
                        title: 'Algorithms Midterm',
                        impact_label: 'High importance exam',
                        emphasis: 'primary',
                      },
                    ],
                  },
                ],
              }),
              tokenUsage: 420,
              model: 'gpt-4o-mini',
            };
          },
        }
      )
    );

    const aiOkRes = await fetch(`${baseUrl}/api/v1/plans/generate`, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${user1Token}`,
        'Content-Type': 'application/json',
        'X-Idempotency-Key': 'plan-gen-user1-ai-success',
      },
      body: JSON.stringify({
        start_date: '2026-06-01',
        end_date: '2026-06-07',
        daily_capacity_hours: 3,
        preferred_session_minutes: 60,
        priority_strategy: 'exam-first',
      }),
    });
    const aiOkJson = await aiOkRes.json();

    assert.equal(aiOkRes.status, HTTP_STATUS.CREATED);
    assert.equal(aiOkJson.data.generation_source, 'ai');
    assert.equal(aiOkJson.data.ai_fallback_used, false);
    assert.equal(aiOkJson.data.title, 'AI-Optimized Exam Prep Week');
    assert.ok(aiOkJson.data.recommendations.length >= 1);
    // Data minimization assertion: NO PII leaked to AI provider
    assert.equal(capturedPromptText.includes('alice.secret@student.edu'), false);
    assert.equal(capturedPromptText.includes('DO_NOT_LEAK_HASH'), false);
    assert.equal(capturedPromptText.includes('+1-555-0199'), false);

    // 2. Untrusted/malicious AI output (SQL/script injection or invented subject ID) -> rejected + deterministic fallback!
    harness.setAIProvider(
      new ConfiguredAIProvider(
        { provider: 'gemini', model: 'gemini-2.0-flash', timeoutMs: 2000 },
        {
          sdkExecutor: async () => ({
            rawText: JSON.stringify({
              title: 'Injected Plan',
              sessions: [
                {
                  subject_id: 99999, // Invented/unowned subject ID!
                  title: 'DROP TABLE study_plans; <script>alert(1)</script>',
                  starts_at: '2026-06-01T09:00:00.000Z',
                  ends_at: '2026-06-01T10:00:00.000Z',
                },
              ],
            }),
            tokenUsage: 110,
          }),
        }
      )
    );

    const maliciousRes = await fetch(`${baseUrl}/api/v1/plans/generate`, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${user1Token}`,
        'Content-Type': 'application/json',
        'X-Idempotency-Key': 'plan-gen-user1-ai-invalid',
      },
      body: JSON.stringify({
        start_date: '2026-06-01',
        end_date: '2026-06-07',
        daily_capacity_hours: 3,
        preferred_session_minutes: 60,
      }),
    });
    const maliciousJson = await maliciousRes.json();

    assert.equal(maliciousRes.status, HTTP_STATUS.CREATED);
    assert.equal(maliciousJson.data.generation_source, 'deterministic');
    assert.equal(maliciousJson.data.ai_fallback_used, true);
    assert.equal(maliciousJson.data.ai_telemetry_status, 'VALIDATION_ERROR');
    assert.ok(maliciousJson.data.sessions.every((s) => s.subject_id !== 99999));

    // 3. Free tier quota exhausted on 4th generation -> 403 PLAN_LIMIT_REACHED + QUOTA_BLOCKED telemetry!
    const overQuotaRes = await fetch(`${baseUrl}/api/v1/plans/generate`, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${user1Token}`,
        'Content-Type': 'application/json',
        'X-Idempotency-Key': 'plan-gen-user1-over-quota',
      },
      body: JSON.stringify({
        start_date: '2026-06-01',
        end_date: '2026-06-07',
      }),
    });
    const overQuotaJson = await overQuotaRes.json();
    assert.equal(overQuotaRes.status, HTTP_STATUS.FORBIDDEN);
    assert.equal(overQuotaJson.code, ERROR_CODES.PLAN_LIMIT_REACHED);
    assert.ok(harness.state.aiRequests.some((r) => r.user_id === 1 && r.status === 'QUOTA_BLOCKED'));

    // 4. AI provider timeout on Premium User 2 -> bounded timeout caught + safe deterministic fallback!
    harness.setAIProvider(
      new ConfiguredAIProvider(
        { provider: 'groq', model: 'llama-3.3-70b-versatile', timeoutMs: 120 },
        {
          sdkExecutor: () => new Promise((resolve) => setTimeout(() => resolve({ rawText: '{}' }), 600)),
        }
      )
    );

    const timeoutRes = await fetch(`${baseUrl}/api/v1/plans/generate`, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${user2Token}`,
        'Content-Type': 'application/json',
        'X-Idempotency-Key': 'plan-gen-user2-timeout',
      },
      body: JSON.stringify({
        start_date: '2026-06-01',
        end_date: '2026-06-07',
      }),
    });
    const timeoutJson = await timeoutRes.json();
    assert.equal(timeoutRes.status, HTTP_STATUS.CREATED);
    assert.equal(timeoutJson.data.generation_source, 'deterministic');
    assert.equal(timeoutJson.data.ai_fallback_used, true);
    assert.equal(timeoutJson.data.ai_telemetry_status, 'TIMEOUT');
    assert.equal(timeoutJson.data.quota.is_unlimited, true);

    // 5. AI provider runtime error on Premium User 2 -> safe deterministic fallback + PROVIDER_ERROR telemetry!
    harness.setAIProvider(
      new ConfiguredAIProvider(
        { provider: 'openai', model: 'gpt-4o-mini', timeoutMs: 1000, maxRetries: 0 },
        {
          sdkExecutor: async () => {
            throw new Error('Upstream 503 service unavailable');
          },
        }
      )
    );

    const providerErrRes = await fetch(`${baseUrl}/api/v1/plans/generate`, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${user2Token}`,
        'Content-Type': 'application/json',
        'X-Idempotency-Key': 'plan-gen-user2-provider-err',
      },
      body: JSON.stringify({
        start_date: '2026-06-01',
        end_date: '2026-06-07',
      }),
    });
    const providerErrJson = await providerErrRes.json();
    assert.equal(providerErrRes.status, HTTP_STATUS.CREATED);
    assert.equal(providerErrJson.data.generation_source, 'deterministic');
    assert.equal(providerErrJson.data.ai_fallback_used, true);
    assert.equal(providerErrJson.data.ai_telemetry_status, 'PROVIDER_ERROR');
  });

  it('handles tight/conflicting deadlines honestly and rejects zero-capacity blocked horizons with 422 INFEASIBLE_SCHEDULE', async () => {
    harness.setAIProvider(new ConfiguredAIProvider({ provider: 'unconfigured', apiKey: '' }));

    // User 3 has only 2 hours on Mon (09:00-11:00) while facing a 4-hour assignment + critical quiz on Tue!
    const tightRes = await fetch(`${baseUrl}/api/v1/plans/generate`, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${user3Token}`,
        'Content-Type': 'application/json',
        'X-Idempotency-Key': 'plan-gen-user3-tight',
      },
      body: JSON.stringify({
        start_date: '2026-06-01',
        end_date: '2026-06-03',
        daily_capacity_hours: 2,
        preferred_session_minutes: 60,
        priority_strategy: 'deadline-first',
      }),
    });
    const tightJson = await tightRes.json();

    assert.equal(tightRes.status, HTTP_STATUS.CREATED);
    assert.equal(tightJson.data.sessions.length, 1); // 09:00-10:00 (next slot needs 15m break -> 10:15-11:15 > 11:00!)
    assert.ok(tightJson.data.unscheduled_items.length > 0, 'Unscheduled workload must be reported honestly');
    assert.ok(tightJson.data.warnings.length > 0, 'Tight deadline conflict warnings must be surfaced');

    // Now block User 3's sole Monday window completely with an UNAVAILABLE exception -> 422 INFEASIBLE_SCHEDULE
    harness.state.availabilityExceptions.push({
      id: 99,
      user_id: 3,
      starts_at: '2026-06-01T08:00:00.000Z',
      ends_at: '2026-06-01T12:00:00.000Z',
      exception_type: 'UNAVAILABLE',
      notes: 'Full morning unavailable',
    });

    const infeasibleRes = await fetch(`${baseUrl}/api/v1/plans/generate`, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${user3Token}`,
        'Content-Type': 'application/json',
        'X-Idempotency-Key': 'plan-gen-user3-blocked',
      },
      body: JSON.stringify({
        start_date: '2026-06-01',
        end_date: '2026-06-03',
        daily_capacity_hours: 2,
        preferred_session_minutes: 60,
      }),
    });
    const infeasibleJson = await infeasibleRes.json();
    assert.equal(infeasibleRes.status, HTTP_STATUS.UNPROCESSABLE_ENTITY);
    assert.equal(infeasibleJson.code, ERROR_CODES.INFEASIBLE_SCHEDULE);
  });

  it('supports plan review, job lookup, conflict-checked edits, atomic activation, regeneration (Premium), deletion, and cross-user isolation', async () => {
    // List plans for User 1
    const listRes = await fetch(`${baseUrl}/api/v1/plans`, {
      headers: { Authorization: `Bearer ${user1Token}` },
    });
    const listJson = await listRes.json();
    assert.equal(listRes.status, HTTP_STATUS.OK);
    assert.equal(listJson.data.total, 3);
    const planId = listJson.data.plans[0].id;
    const jobId = listJson.data.plans[0].job_id;

    // Poll job status for owned job
    const jobRes = await fetch(`${baseUrl}/api/v1/plans/jobs/${encodeURIComponent(jobId)}`, {
      headers: { Authorization: `Bearer ${user1Token}` },
    });
    assert.equal(jobRes.status, HTTP_STATUS.OK);
    assert.equal((await jobRes.json()).data.id, planId);

    // Cross-user isolation: User 2 cannot read, update, or delete User 1's plan or job
    const foreignGet = await fetch(`${baseUrl}/api/v1/plans/${planId}`, {
      headers: { Authorization: `Bearer ${user2Token}` },
    });
    assert.equal(foreignGet.status, HTTP_STATUS.NOT_FOUND);
    assert.equal((await foreignGet.json()).code, ERROR_CODES.PLAN_NOT_FOUND);

    const foreignJob = await fetch(`${baseUrl}/api/v1/plans/jobs/${encodeURIComponent(jobId)}`, {
      headers: { Authorization: `Bearer ${user2Token}` },
    });
    assert.equal(foreignJob.status, HTTP_STATUS.NOT_FOUND);

    // Reject overlapping draft edits with 409 SCHEDULE_CONFLICT
    const overlapEdit = await fetch(`${baseUrl}/api/v1/plans/${planId}`, {
      method: 'PATCH',
      headers: { Authorization: `Bearer ${user1Token}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({
        sessions: [
          {
            subject_id: 10,
            title: 'Session A',
            starts_at: '2026-06-03T09:00:00.000Z',
            ends_at: '2026-06-03T10:30:00.000Z',
          },
          {
            subject_id: 11,
            title: 'Session B Overlap',
            starts_at: '2026-06-03T10:00:00.000Z',
            ends_at: '2026-06-03T11:00:00.000Z',
          },
        ],
      }),
    });
    const overlapJson = await overlapEdit.json();
    assert.equal(overlapEdit.status, HTTP_STATUS.CONFLICT);
    assert.equal(overlapJson.code, ERROR_CODES.SCHEDULE_CONFLICT);

    // Confirm & activate plan -> publishes sessions into study_sessions and preserves completed session #90
    const activateRes = await fetch(`${baseUrl}/api/v1/plans/${planId}`, {
      method: 'PATCH',
      headers: { Authorization: `Bearer ${user1Token}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({
        status: 'active',
        confirmed: true,
        preserve_completed_sessions: true,
      }),
    });
    const activateJson = await activateRes.json();
    assert.equal(activateRes.status, HTTP_STATUS.OK);
    assert.equal(activateJson.data.status, 'active');
    assert.ok(activateJson.data.sessions.length > 0);
    assert.ok(harness.state.sessions.some((s) => s.id === 90 && s.status === 'completed'));

    // GET /api/v1/plans/active returns the activated plan
    const activeRes = await fetch(`${baseUrl}/api/v1/plans/active`, {
      headers: { Authorization: `Bearer ${user1Token}` },
    });
    const activeJson = await activeRes.json();
    assert.equal(activeRes.status, HTTP_STATUS.OK);
    assert.equal(activeJson.data.plan.id, planId);

    // Premium User 2 can regenerate an existing plan (incrementing version_no to 2)
    harness.setAIProvider(new ConfiguredAIProvider({ provider: 'unconfigured', apiKey: '' }));
    const user2PlanId = harness.state.plans.find((p) => p.user_id === 2).id;
    const regenRes = await fetch(`${baseUrl}/api/v1/plans/${user2PlanId}/regenerate`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${user2Token}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({ preserve_completed_sessions: true, priority_strategy: 'difficulty-first' }),
    });
    const regenJson = await regenRes.json();
    assert.equal(regenRes.status, HTTP_STATUS.OK);
    assert.equal(regenJson.data.version_no, 2);
    assert.equal(regenJson.data.status, 'draft');

    // Delete plan preserves completed sessions and returns 204
    const deleteRes = await fetch(`${baseUrl}/api/v1/plans/${user2PlanId}`, {
      method: 'DELETE',
      headers: { Authorization: `Bearer ${user2Token}` },
    });
    assert.equal(deleteRes.status, HTTP_STATUS.NO_CONTENT);
  });

  it('retrieves, accepts, dismisses AI recommendations with strict ownership and leaves AI Assistant out of scope', async () => {
    // List User 1's recommendations created during plan generation
    const listRecsRes = await fetch(`${baseUrl}/api/v1/ai/recommendations`, {
      headers: { Authorization: `Bearer ${user1Token}` },
    });
    const listRecsJson = await listRecsRes.json();
    assert.equal(listRecsRes.status, HTTP_STATUS.OK);
    assert.ok(listRecsJson.data.recommendations.length >= 2);

    const firstRecId = listRecsJson.data.recommendations[0].id;
    const secondRecId = listRecsJson.data.recommendations[1].id;

    // Fetch recommendation detail
    const detailRes = await fetch(`${baseUrl}/api/v1/ai/recommendations/${firstRecId}`, {
      headers: { Authorization: `Bearer ${user1Token}` },
    });
    const detailJson = await detailRes.json();
    assert.equal(detailRes.status, HTTP_STATUS.OK);
    assert.equal(detailJson.data.id, firstRecId);
    assert.equal(detailJson.data.status, 'pending');
    assert.ok(Array.isArray(detailJson.data.reasoning));

    // Cross-user isolation: User 2 receives 404 RECOMMENDATION_NOT_FOUND
    const foreignRecRes = await fetch(`${baseUrl}/api/v1/ai/recommendations/${firstRecId}`, {
      headers: { Authorization: `Bearer ${user2Token}` },
    });
    assert.equal(foreignRecRes.status, HTTP_STATUS.NOT_FOUND);
    assert.equal((await foreignRecRes.json()).code, ERROR_CODES.RECOMMENDATION_NOT_FOUND);

    // Reject unknown adjustment field on recommendation decision
    const badAdjRes = await fetch(`${baseUrl}/api/v1/ai/recommendations/${firstRecId}/decision`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${user1Token}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({
        decision: 'accepted',
        adjustments: { unauthorized_field: 'hack' },
      }),
    });
    assert.equal(badAdjRes.status, HTTP_STATUS.BAD_REQUEST);
    assert.equal((await badAdjRes.json()).code, ERROR_CODES.VALIDATION_ERROR);

    // Accept first recommendation cleanly
    const acceptRes = await fetch(`${baseUrl}/api/v1/ai/recommendations/${firstRecId}/decision`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${user1Token}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({
        decision: 'accepted',
        note: 'Looks helpful for midterm prep',
      }),
    });
    const acceptJson = await acceptRes.json();
    assert.equal(acceptRes.status, HTTP_STATUS.OK);
    assert.equal(acceptJson.data.status, 'accepted');
    assert.equal(acceptJson.data.decision_note, 'Looks helpful for midterm prep');
    assert.ok(acceptJson.data.decided_at);

    // Double decision blocked with 409 RECOMMENDATION_ALREADY_APPLIED
    const repeatRes = await fetch(`${baseUrl}/api/v1/ai/recommendations/${firstRecId}/decision`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${user1Token}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({ decision: 'dismissed' }),
    });
    assert.equal(repeatRes.status, HTTP_STATUS.CONFLICT);
    assert.equal((await repeatRes.json()).code, ERROR_CODES.RECOMMENDATION_ALREADY_APPLIED);

    // Dismiss second recommendation via /dismiss alias
    const dismissRes = await fetch(`${baseUrl}/api/v1/ai/recommendations/${secondRecId}/dismiss`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${user1Token}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({ note: 'Keeping my current cadence' }),
    });
    const dismissJson = await dismissRes.json();
    assert.equal(dismissRes.status, HTTP_STATUS.OK);
    assert.equal(dismissJson.data.status, 'dismissed');
  });
});
