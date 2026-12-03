import assert from 'node:assert/strict';
import express from 'express';
import { after, before, describe, it } from 'node:test';
import { ERROR_CODES } from '../../../src/constants/errorCodes.js';
import { HTTP_STATUS } from '../../../src/constants/httpStatus.js';
import { ROLES } from '../../../src/constants/roles.js';
import { errorHandler } from '../../../src/middleware/errorHandler.js';
import { requestLogger } from '../../../src/middleware/requestLogger.js';
import { createSessionRouter } from '../../../src/modules/sessions/session.routes.js';
import { createSessionService } from '../../../src/modules/sessions/session.service.js';
import { signAccessToken } from '../../../src/utils/tokenUtils.js';

/**
 * In-memory relational harness mirroring `study_sessions` + owned `subjects`, `tasks`, `study_plans`,
 * with a controllable virtual clock to deterministically verify server-side duration calculations.
 */
function createInMemorySessionHarness() {
  let currentNowMs = new Date('2026-06-15T09:00:00.000Z').getTime();

  const state = {
    nextSessionId: 1,
    subjects: [
      { id: 10, user_id: 1, name: 'Algorithms', code: 'CS301', color: '#0F766E', status: 'active' },
      { id: 20, user_id: 2, name: 'Compilers', code: 'CS410', color: '#D97706', status: 'active' },
    ],
    tasks: [
      { id: 101, user_id: 1, subject_id: 10, title: 'Dynamic Programming Set', status: 'in_progress' },
      { id: 201, user_id: 2, subject_id: 20, title: 'AST Parser Lab', status: 'pending' },
    ],
    plans: [
      { id: 50, user_id: 1, title: 'June Study Plan', status: 'active' },
      { id: 60, user_id: 2, title: 'User 2 Plan', status: 'active' },
    ],
    sessions: [],
  };

  function enrichSession(row) {
    if (!row) return null;
    const subj = state.subjects.find((s) => s.id === row.subject_id && s.user_id === row.user_id);
    const task = state.tasks.find((t) => t.id === row.task_id && t.user_id === row.user_id);
    return {
      ...row,
      subject_name: subj?.name || '',
      subject_code: subj?.code || '',
      subject_color: subj?.color || '',
      task_title: task?.title || '',
      task_status: task?.status || '',
    };
  }

  const repository = {
    async findByIdForUser(sessionId, userId) {
      const found = state.sessions.find(
        (s) => s.id === Number(sessionId) && s.user_id === userId
      );
      return enrichSession(found || null);
    },

    async findByIdempotencyKeyForUser(userId, key) {
      const found = state.sessions.find((s) => s.user_id === userId && s.idempotency_key === key);
      return enrichSession(found || null);
    },

    async findActiveOrPausedForUser(userId, { activeOnly = false } = {}) {
      const candidates = state.sessions.filter(
        (s) =>
          s.user_id === userId &&
          (activeOnly ? s.status === 'in_progress' : s.status === 'in_progress' || s.status === 'paused')
      );
      candidates.sort((a, b) => {
        if (a.status === 'in_progress' && b.status !== 'in_progress') return -1;
        if (b.status === 'in_progress' && a.status !== 'in_progress') return 1;
        return b.id - a.id;
      });
      return enrichSession(candidates[0] || null);
    },

    async findInRangeForUser(userId, { from, to, subjectId, taskId, planId, status, page = 1, limit = 100 } = {}) {
      let filtered = state.sessions.filter((s) => s.user_id === userId);
      if (from) {
        const fromMs = new Date(from).getTime();
        filtered = filtered.filter((s) => new Date(s.ends_at).getTime() >= fromMs);
      }
      if (to) {
        const toMs = new Date(to).getTime();
        filtered = filtered.filter((s) => new Date(s.starts_at).getTime() <= toMs);
      }
      if (subjectId !== null && subjectId !== undefined) {
        filtered = filtered.filter((s) => s.subject_id === Number(subjectId));
      }
      if (taskId !== null && taskId !== undefined) {
        filtered = filtered.filter((s) => s.task_id === Number(taskId));
      }
      if (planId !== null && planId !== undefined) {
        filtered = filtered.filter((s) => s.plan_id === Number(planId));
      }
      if (status) {
        filtered = filtered.filter((s) => s.status === status);
      }
      filtered.sort((a, b) => new Date(a.starts_at).getTime() - new Date(b.starts_at).getTime());
      const start = (page - 1) * limit;
      return {
        rows: filtered.slice(start, start + limit).map(enrichSession),
        total: filtered.length,
      };
    },

    async findOverlappingForUser(userId, startsAt, endsAt, excludeSessionId = null) {
      const sMs = new Date(startsAt).getTime();
      const eMs = new Date(endsAt).getTime();
      return (
        state.sessions.find((row) => {
          if (row.user_id !== userId) return false;
          if (!['scheduled', 'in_progress', 'paused'].includes(row.status)) return false;
          if (excludeSessionId !== null && row.id === Number(excludeSessionId)) return false;
          const rStart = new Date(row.starts_at).getTime();
          const rEnd = new Date(row.ends_at).getTime();
          return rStart < eMs && sMs < rEnd;
        }) || null
      );
    },

    async findOwnedSubject(subjectId, userId) {
      return state.subjects.find((s) => s.id === Number(subjectId) && s.user_id === userId) || null;
    },

    async findOwnedTask(taskId, userId) {
      return state.tasks.find((t) => t.id === Number(taskId) && t.user_id === userId) || null;
    },

    async findOwnedPlan(planId, userId) {
      return state.plans.find((p) => p.id === Number(planId) && p.user_id === userId) || null;
    },

    async createForUser(userId, data) {
      const nowIso = new Date(currentNowMs).toISOString();
      const row = {
        id: state.nextSessionId++,
        user_id: userId,
        plan_id: data.plan_id ?? null,
        subject_id: data.subject_id ?? null,
        task_id: data.task_id ?? null,
        title: data.title,
        starts_at: new Date(data.starts_at).toISOString(),
        ends_at: new Date(data.ends_at).toISOString(),
        planned_minutes: data.planned_minutes,
        actual_minutes: data.actual_minutes ?? null,
        actual_started_at: data.actual_started_at ? new Date(data.actual_started_at).toISOString() : null,
        actual_ended_at: data.actual_ended_at ? new Date(data.actual_ended_at).toISOString() : null,
        segment_started_at: data.segment_started_at ? new Date(data.segment_started_at).toISOString() : null,
        accumulated_seconds: data.accumulated_seconds ?? 0,
        idempotency_key: data.idempotency_key ?? null,
        status: data.status || 'scheduled',
        notes: data.notes ?? null,
        created_at: nowIso,
        updated_at: nowIso,
      };
      state.sessions.push(row);
      return enrichSession(row);
    },

    async updateForUser(sessionId, userId, updates) {
      const row = state.sessions.find((s) => s.id === Number(sessionId) && s.user_id === userId);
      if (!row) return null;
      const dateFields = new Set([
        'starts_at',
        'ends_at',
        'actual_started_at',
        'actual_ended_at',
        'segment_started_at',
      ]);
      for (const [key, val] of Object.entries(updates)) {
        if (val === undefined) continue;
        row[key] = val && dateFields.has(key) ? new Date(val).toISOString() : val;
      }
      row.updated_at = new Date(currentNowMs).toISOString();
      return enrichSession(row);
    },
  };

  const sessionService = createSessionService({
    repository,
    transactionRunner: async (cb) => cb({}),
    nowProvider: () => new Date(currentNowMs),
  });

  const app = express();
  app.use(requestLogger);
  app.use(express.json());
  app.use('/api/v1/sessions', createSessionRouter({ service: sessionService }));
  app.use(errorHandler);

  return {
    app,
    state,
    getNow: () => new Date(currentNowMs),
    advanceMinutes(minutes) {
      currentNowMs += minutes * 60_000;
    },
  };
}

describe('Module 10 — Focus Study Session Backend', () => {
  const testSecret = 'focus-session-module10-test-jwt-secret-12345';
  let prevJwtSecret;
  let server;
  let baseUrl;
  let harness;
  let user1Token;
  let user2Token;

  before(async () => {
    prevJwtSecret = process.env.JWT_SECRET;
    process.env.JWT_SECRET = testSecret;

    harness = createInMemorySessionHarness();
    server = await new Promise((resolve) => {
      const s = harness.app.listen(0, '127.0.0.1', () => resolve(s));
    });
    const { port } = server.address();
    baseUrl = `http://127.0.0.1:${port}`;

    user1Token = signAccessToken({ sub: 1, role: ROLES.STUDENT }, testSecret, '15m');
    user2Token = signAccessToken({ sub: 2, role: ROLES.STUDENT }, testSecret, '15m');
  });

  after(async () => {
    if (prevJwtSecret === undefined) delete process.env.JWT_SECRET;
    else process.env.JWT_SECRET = prevJwtSecret;

    if (server) {
      await new Promise((resolve) => server.close(resolve));
    }
  });

  it('rejects unauthenticated requests to all focus session endpoints with 401', async () => {
    for (const path of ['/api/v1/sessions', '/api/v1/sessions/active', '/api/v1/sessions/1']) {
      const res = await fetch(`${baseUrl}${path}`);
      assert.equal(res.status, HTTP_STATUS.UNAUTHORIZED);
      assert.equal((await res.json()).code, ERROR_CODES.UNAUTHORIZED);
    }

    const startRes = await fetch(`${baseUrl}/api/v1/sessions/start`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ title: 'Unauth Session' }),
    });
    assert.equal(startRes.status, HTTP_STATUS.UNAUTHORIZED);
  });

  it('rejects invalid inputs, client timer-field spoofing, and inflated ad-hoc durations with 400 VALIDATION_ERROR', async () => {
    // 1. Client attempts to spoof server-authoritative fields
    const spoofRes = await fetch(`${baseUrl}/api/v1/sessions/start`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${user1Token}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({
        title: 'Spoofed Timer',
        accumulated_seconds: 9999,
        user_id: 2,
      }),
    });
    const spoofJson = await spoofRes.json();
    assert.equal(spoofRes.status, HTTP_STATUS.BAD_REQUEST);
    assert.equal(spoofJson.code, ERROR_CODES.VALIDATION_ERROR);
    assert.ok(spoofJson.details.accumulated_seconds);
    assert.ok(spoofJson.details.user_id);

    // 2. Client logs an ad-hoc completed session claiming 120 minutes inside a 10-minute window -> rejected!
    const forgedDurationRes = await fetch(`${baseUrl}/api/v1/sessions`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${user1Token}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({
        title: 'Forged Ad-hoc Session',
        status: 'completed',
        starts_at: '2026-06-15T08:40:00.000Z',
        ends_at: '2026-06-15T08:50:00.000Z',
        actual_minutes: 120,
      }),
    });
    const forgedJson = await forgedDurationRes.json();
    assert.equal(forgedDurationRes.status, HTTP_STATUS.BAD_REQUEST);
    assert.equal(forgedJson.code, ERROR_CODES.VALIDATION_ERROR);

    // 3. Future completion timestamp rejected
    const futureRes = await fetch(`${baseUrl}/api/v1/sessions`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${user1Token}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({
        title: 'Future Session',
        status: 'completed',
        starts_at: '2026-06-15T09:00:00.000Z',
        ends_at: '2026-06-15T12:00:00.000Z',
      }),
    });
    assert.equal(futureRes.status, HTTP_STATUS.BAD_REQUEST);
  });

  it('tracks start, duplicate start, active lookup, interruption/pause, resume, and authoritative server-calculated completion', async () => {
    const startKey = 'focus-start-user1-001';

    // 1. Start new focus session associated with User 1's task (auto-inherits subject_id 10!) and plan 50
    const startRes = await fetch(`${baseUrl}/api/v1/sessions/start`, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${user1Token}`,
        'Content-Type': 'application/json',
        'X-Idempotency-Key': startKey,
      },
      body: JSON.stringify({
        title: 'DP Tabulation Focus Block',
        planned_minutes: 45,
        task_id: 101,
        plan_id: 50,
      }),
    });
    const startJson = await startRes.json();
    assert.equal(startRes.status, HTTP_STATUS.CREATED);
    assert.equal(startJson.data.status, 'in_progress');
    assert.equal(startJson.data.subject_id, 10);
    assert.equal(startJson.data.task_id, 101);
    assert.equal(startJson.data.plan_id, 50);
    assert.ok(startJson.data.actual_started_at);
    const sessionId = startJson.data.id;

    // 2. Duplicate start with same X-Idempotency-Key -> idempotent 200 replay, zero duplicate sessions
    const dupKeyRes = await fetch(`${baseUrl}/api/v1/sessions/start`, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${user1Token}`,
        'Content-Type': 'application/json',
        'Idempotency-Key': startKey,
      },
      body: JSON.stringify({ title: 'DP Tabulation Focus Block', planned_minutes: 45 }),
    });
    const dupKeyJson = await dupKeyRes.json();
    assert.equal(dupKeyRes.status, HTTP_STATUS.OK);
    assert.equal(dupKeyJson.data.id, sessionId);
    assert.equal(dupKeyJson.data.idempotent_replay, true);
    assert.equal(harness.state.sessions.length, 1);

    // 3. Starting a DIFFERENT concurrent session while one is in_progress -> 409 SESSION_CONFLICT
    const concurrentRes = await fetch(`${baseUrl}/api/v1/sessions/start`, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${user1Token}`,
        'Content-Type': 'application/json',
        'X-Idempotency-Key': 'focus-start-user1-002',
      },
      body: JSON.stringify({ title: 'Second Concurrent Session' }),
    });
    const concurrentJson = await concurrentRes.json();
    assert.equal(concurrentRes.status, HTTP_STATUS.CONFLICT);
    assert.equal(concurrentJson.code, ERROR_CODES.SESSION_CONFLICT);
    assert.equal(concurrentJson.details.active_session_id, sessionId);

    // 4. Advance clock 12 minutes; duplicate POST /:id/start must NOT reset actual_started_at
    harness.advanceMinutes(12);
    const dupStartById = await fetch(`${baseUrl}/api/v1/sessions/${sessionId}/start`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${user1Token}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({}),
    });
    const dupStartByIdJson = await dupStartById.json();
    assert.equal(dupStartById.status, HTTP_STATUS.OK);
    assert.equal(dupStartByIdJson.data.duplicate_start, true);
    assert.equal(dupStartByIdJson.data.actual_started_at, startJson.data.actual_started_at);
    assert.equal(dupStartByIdJson.data.elapsed_seconds, 720);

    // 5. GET /api/v1/sessions/active returns live server-calculated elapsed_seconds = 720
    const activeRes = await fetch(`${baseUrl}/api/v1/sessions/active`, {
      headers: { Authorization: `Bearer ${user1Token}` },
    });
    const activeJson = await activeRes.json();
    assert.equal(activeRes.status, HTTP_STATUS.OK);
    assert.equal(activeJson.data.session.id, sessionId);
    assert.equal(activeJson.data.session.elapsed_seconds, 720);

    // 6. Interrupt active session (e.g. network drop) -> pauses & banks 720s + appends note
    const interruptRes = await fetch(`${baseUrl}/api/v1/sessions/${sessionId}/interrupt`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${user1Token}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({ reason: 'Wi-Fi disconnected briefly' }),
    });
    const interruptJson = await interruptRes.json();
    assert.equal(interruptRes.status, HTTP_STATUS.OK);
    assert.equal(interruptJson.data.status, 'paused');
    assert.equal(interruptJson.data.accumulated_seconds, 720);
    assert.ok(interruptJson.data.notes.includes('Wi-Fi disconnected briefly'));

    // 7. Advance clock 10 minutes while paused -> paused duration MUST NOT count!
    harness.advanceMinutes(10);
    const pausedActiveRes = await fetch(`${baseUrl}/api/v1/sessions/active`, {
      headers: { Authorization: `Bearer ${user1Token}` },
    });
    assert.equal((await pausedActiveRes.json()).data.session.elapsed_seconds, 720);

    // 8. Resume session -> advance 18 minutes -> complete with FORGED client duration (999 min)
    const resumeRes = await fetch(`${baseUrl}/api/v1/sessions/${sessionId}/resume`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${user1Token}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({}),
    });
    assert.equal(resumeRes.status, HTTP_STATUS.OK);
    assert.equal((await resumeRes.json()).data.status, 'in_progress');

    harness.advanceMinutes(18); // Total active focus = 12 + 18 = 30 minutes (1800 seconds)

    const completeKey = 'sess-complete-user1-001';
    const completeRes = await fetch(`${baseUrl}/api/v1/sessions/${sessionId}/complete`, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${user1Token}`,
        'Content-Type': 'application/json',
        'X-Idempotency-Key': completeKey,
      },
      body: JSON.stringify({
        actual_minutes: 999, // Forged client duration — MUST be ignored in favor of server timestamps!
        notes: 'Finished knapsack and coin-change recurrences.',
      }),
    });
    const completeJson = await completeRes.json();
    assert.equal(completeRes.status, HTTP_STATUS.OK);
    assert.equal(completeJson.data.status, 'completed');
    assert.equal(completeJson.data.accumulated_seconds, 1800);
    assert.equal(completeJson.data.actual_minutes, 30);
    assert.equal(completeJson.data.duration_source, 'server_timer');
    assert.ok(completeJson.data.actual_ended_at);

    // 9. Idempotent completion retry with same key returns 200 without error
    const retryComplete = await fetch(`${baseUrl}/api/v1/sessions/${sessionId}/complete`, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${user1Token}`,
        'Content-Type': 'application/json',
        'X-Idempotency-Key': completeKey,
      },
      body: JSON.stringify({ notes: 'Retry' }),
    });
    assert.equal(retryComplete.status, HTTP_STATUS.OK);
    assert.equal((await retryComplete.json()).data.idempotent_replay, true);

    // 10. Active session endpoint now returns null
    const noActiveRes = await fetch(`${baseUrl}/api/v1/sessions/active`, {
      headers: { Authorization: `Bearer ${user1Token}` },
    });
    assert.equal((await noActiveRes.json()).data.session, null);
  });

  it('prevents invalid state transitions, detects schedule overlaps, supports cancellation, and logs ad-hoc completed history', async () => {
    const completedId = harness.state.sessions[0].id;

    // Terminal state protection: cannot start, pause, resume, cancel, complete (without matching key), or reschedule completed session
    for (const action of ['start', 'pause', 'resume', 'cancel', 'complete']) {
      const res = await fetch(`${baseUrl}/api/v1/sessions/${completedId}/${action}`, {
        method: 'POST',
        headers: { Authorization: `Bearer ${user1Token}`, 'Content-Type': 'application/json' },
        body: JSON.stringify({}),
      });
      assert.equal(res.status, HTTP_STATUS.CONFLICT, `Expected 409 for completed -> ${action}`);
      assert.equal((await res.json()).code, ERROR_CODES.SESSION_CONFLICT);
    }

    // Create a scheduled session for later today
    const sched1Res = await fetch(`${baseUrl}/api/v1/sessions`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${user1Token}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({
        title: 'Scheduled Afternoon Block',
        subject_id: 10,
        status: 'scheduled',
        starts_at: '2026-06-15T14:00:00.000Z',
        ends_at: '2026-06-15T15:00:00.000Z',
        planned_minutes: 60,
      }),
    });
    const sched1Json = await sched1Res.json();
    assert.equal(sched1Res.status, HTTP_STATUS.CREATED);
    const schedId = sched1Json.data.id;

    // Cannot pause or resume a scheduled session before starting -> 409
    const pauseSched = await fetch(`${baseUrl}/api/v1/sessions/${schedId}/pause`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${user1Token}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({}),
    });
    assert.equal(pauseSched.status, HTTP_STATUS.CONFLICT);

    // Overlapping scheduled session rejected with 409 SESSION_CONFLICT
    const overlapRes = await fetch(`${baseUrl}/api/v1/sessions`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${user1Token}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({
        title: 'Overlapping Block',
        status: 'scheduled',
        starts_at: '2026-06-15T14:30:00.000Z',
        ends_at: '2026-06-15T15:30:00.000Z',
      }),
    });
    assert.equal(overlapRes.status, HTTP_STATUS.CONFLICT);
    assert.equal((await overlapRes.json()).code, ERROR_CODES.SESSION_CONFLICT);

    // Cancel scheduled session -> transitions cleanly to 'skipped'
    const cancelRes = await fetch(`${baseUrl}/api/v1/sessions/${schedId}/cancel`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${user1Token}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({ reason: 'Moved to tomorrow' }),
    });
    const cancelJson = await cancelRes.json();
    assert.equal(cancelRes.status, HTTP_STATUS.OK);
    assert.equal(cancelJson.data.status, 'skipped');

    // Cannot complete a cancelled/skipped session -> 409
    const completeSkipped = await fetch(`${baseUrl}/api/v1/sessions/${schedId}/complete`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${user1Token}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({}),
    });
    assert.equal(completeSkipped.status, HTTP_STATUS.CONFLICT);

    // Valid ad-hoc completed session submission (matching Screen 31 useFocusSession.js contract)
    const adhocRes = await fetch(`${baseUrl}/api/v1/sessions`, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${user1Token}`,
        'Content-Type': 'application/json',
        'X-Idempotency-Key': 'adhoc-complete-user1-001',
      },
      body: JSON.stringify({
        title: 'Quick Revision Sprint',
        subject_id: 10,
        status: 'completed',
        planned_minutes: 25,
        starts_at: '2026-06-15T08:00:00.000Z',
        ends_at: '2026-06-15T08:25:00.000Z',
        actual_minutes: 25,
        actual_seconds: 1500,
        notes: 'Reviewed graph traversal notes.',
      }),
    });
    const adhocJson = await adhocRes.json();
    assert.equal(adhocRes.status, HTTP_STATUS.CREATED);
    assert.equal(adhocJson.data.status, 'completed');
    assert.equal(adhocJson.data.actual_minutes, 25);

    // Session history listing & filtering for later analytics
    const historyRes = await fetch(`${baseUrl}/api/v1/sessions?status=completed&subject_id=10`, {
      headers: { Authorization: `Bearer ${user1Token}` },
    });
    const historyJson = await historyRes.json();
    assert.equal(historyRes.status, HTTP_STATUS.OK);
    assert.equal(historyJson.data.sessions.length, 2);
    assert.equal(historyJson.data.pagination.total, 2);
  });

  it('enforces strict cross-user ownership on sessions and linked subjects, tasks, and plans', async () => {
    const user1SessionId = harness.state.sessions[0].id;

    // User 2 cannot link User 1's subject (10), task (101), or plan (50)
    const foreignSubject = await fetch(`${baseUrl}/api/v1/sessions/start`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${user2Token}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({ title: 'Foreign Subject Attempt', subject_id: 10 }),
    });
    assert.equal(foreignSubject.status, HTTP_STATUS.NOT_FOUND);
    assert.equal((await foreignSubject.json()).code, ERROR_CODES.SUBJECT_NOT_FOUND);

    const foreignTask = await fetch(`${baseUrl}/api/v1/sessions/start`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${user2Token}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({ title: 'Foreign Task Attempt', task_id: 101 }),
    });
    assert.equal(foreignTask.status, HTTP_STATUS.NOT_FOUND);
    assert.equal((await foreignTask.json()).code, ERROR_CODES.TASK_NOT_FOUND);

    const foreignPlan = await fetch(`${baseUrl}/api/v1/sessions/start`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${user2Token}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({ title: 'Foreign Plan Attempt', plan_id: 50 }),
    });
    assert.equal(foreignPlan.status, HTTP_STATUS.NOT_FOUND);
    assert.equal((await foreignPlan.json()).code, ERROR_CODES.PLAN_NOT_FOUND);

    // User 2 cannot read, update, start, pause, interrupt, complete, or cancel User 1's session
    const foreignGet = await fetch(`${baseUrl}/api/v1/sessions/${user1SessionId}`, {
      headers: { Authorization: `Bearer ${user2Token}` },
    });
    assert.equal(foreignGet.status, HTTP_STATUS.NOT_FOUND);
    assert.equal((await foreignGet.json()).code, ERROR_CODES.SESSION_NOT_FOUND);

    const foreignPatch = await fetch(`${baseUrl}/api/v1/sessions/${user1SessionId}`, {
      method: 'PATCH',
      headers: { Authorization: `Bearer ${user2Token}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({ notes: 'Tampered note' }),
    });
    assert.equal(foreignPatch.status, HTTP_STATUS.NOT_FOUND);

    const foreignCancel = await fetch(`${baseUrl}/api/v1/sessions/${user1SessionId}/cancel`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${user2Token}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({}),
    });
    assert.equal(foreignCancel.status, HTTP_STATUS.NOT_FOUND);
  });
});
