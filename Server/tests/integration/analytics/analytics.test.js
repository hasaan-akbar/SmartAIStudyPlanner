import { after, before, beforeEach, describe, it } from 'node:test';
import assert from 'node:assert/strict';
import express from 'express';
import { errorHandler } from '../../../src/middleware/errorHandler.js';
import { requestLogger } from '../../../src/middleware/requestLogger.js';
import { createAnalyticsController } from '../../../src/modules/analytics/analytics.controller.js';
import { createAnalyticsRouter } from '../../../src/modules/analytics/analytics.routes.js';
import {
  createAnalyticsService,
  resolveAuthoritativeActualMinutes,
  resolveAuthoritativePlannedMinutes,
} from '../../../src/modules/analytics/analytics.service.js';
import { signAccessToken } from '../../../src/utils/tokenUtils.js';

const FIXED_NOW = new Date('2026-04-20T12:00:00.000Z');

/**
 * In-memory fake analytics repository mirroring the exact SQL filtering and
 * aggregation semantics of `analytics.repository.js` without requiring live MySQL.
 */
function createInMemoryAnalyticsRepository(store) {
  function inDateRange(ts, fromUtc, toUtc) {
    if (!ts) return false;
    const ms = new Date(ts).getTime();
    return ms >= fromUtc.getTime() && ms <= toUtc.getTime();
  }

  function isTaskInRange(task, fromUtc, toUtc) {
    const ref = task.completed_at || task.due_at;
    if (ref) return inDateRange(ref, fromUtc, toUtc);
    return new Date(task.created_at).getTime() <= toUtc.getTime();
  }

  return {
    async getDashboardSnapshot(userId, { weekStartUtc, weekEndUtc, nowUtc }) {
      const user = store.users.find((u) => Number(u.id) === Number(userId)) || null;
      const subjectMap = new Map(
        store.subjects
          .filter((s) => Number(s.user_id) === Number(userId))
          .map((s) => [Number(s.id), s])
      );

      const weekSessions = store.sessions
        .filter(
          (s) => Number(s.user_id) === Number(userId) && inDateRange(s.starts_at, weekStartUtc, weekEndUtc)
        )
        .sort((a, b) => new Date(a.starts_at) - new Date(b.starts_at))
        .map((s) => {
          const subj = s.subject_id ? subjectMap.get(Number(s.subject_id)) : null;
          return {
            ...s,
            subject_code: subj?.code || null,
            subject_name: subj?.name || null,
          };
        });

      const userTasks = store.tasks.filter((t) => Number(t.user_id) === Number(userId));
      let completedTasks = 0;
      let overdueTasks = 0;
      let pendingTasks = 0;
      for (const t of userTasks) {
        if (t.status === 'completed') completedTasks += 1;
        else if (t.due_at && new Date(t.due_at).getTime() < nowUtc.getTime()) overdueTasks += 1;
        else pendingTasks += 1;
      }

      const recentTasks = userTasks.slice(0, 12).map((t) => {
        const subj = t.subject_id ? subjectMap.get(Number(t.subject_id)) : null;
        return {
          ...t,
          subject_code: subj?.code || null,
          subject_name: subj?.name || null,
        };
      });

      const upcomingExams = store.exams
        .filter(
          (e) =>
            Number(e.user_id) === Number(userId) &&
            new Date(e.starts_at).getTime() >= nowUtc.getTime()
        )
        .sort((a, b) => new Date(a.starts_at) - new Date(b.starts_at))
        .slice(0, 6)
        .map((e) => {
          const subj = e.subject_id ? subjectMap.get(Number(e.subject_id)) : null;
          return {
            ...e,
            subject_code: subj?.code || null,
            subject_name: subj?.name || null,
          };
        });

      const subjectProgress = store.subjects
        .filter((s) => Number(s.user_id) === Number(userId) && s.status === 'active')
        .map((s) => {
          const topics = (store.topics || []).filter((tp) => Number(tp.subject_id) === Number(s.id));
          return {
            id: s.id,
            code: s.code,
            name: s.name,
            color: s.color || 'teal',
            total_topics: topics.length,
            completed_topics: topics.filter((tp) => tp.status === 'mastered').length,
          };
        });

      const unreadNotificationCount = (store.notifications || []).filter(
        (n) => Number(n.user_id) === Number(userId) && !n.read_at && !n.archived_at
      ).length;

      const recommendation =
        (store.recommendations || [])
          .filter((r) => Number(r.user_id) === Number(userId) && r.status === 'pending')
          .sort((a, b) => new Date(b.created_at) - new Date(a.created_at))[0] || null;

      return {
        profile: user,
        unreadNotificationCount,
        weekSessions,
        taskCounts: {
          total_tasks: userTasks.length,
          completed_tasks: completedTasks,
          overdue_tasks: overdueTasks,
          pending_tasks: pendingTasks,
        },
        tasks: recentTasks,
        upcomingExams,
        subjectProgress,
        recommendation,
      };
    },

    async findUserTimezone(userId) {
      return store.users.find((u) => u.id === userId)?.timezone || 'UTC';
    },

    async findOwnedSubjectById(userId, subjectId) {
      return (
        store.subjects.find(
          (s) => Number(s.user_id) === Number(userId) && Number(s.id) === Number(subjectId)
        ) || null
      );
    },

    async getSessionSummaryInRange(userId, { fromUtc, toUtc, subjectId = null }) {
      const matching = store.sessions.filter(
        (s) =>
          Number(s.user_id) === Number(userId) &&
          inDateRange(s.starts_at, fromUtc, toUtc) &&
          (subjectId === null || Number(s.subject_id) === Number(subjectId))
      );

      let completed = 0;
      let skipped = 0;
      let inProgress = 0;
      let scheduled = 0;
      let plannedMinutes = 0;
      let actualMinutes = 0;

      for (const sess of matching) {
        if (sess.status === 'completed') completed += 1;
        else if (sess.status === 'skipped') skipped += 1;
        else if (sess.status === 'in_progress' || sess.status === 'paused') inProgress += 1;
        else if (sess.status === 'scheduled') scheduled += 1;

        plannedMinutes += resolveAuthoritativePlannedMinutes(sess);
        actualMinutes += resolveAuthoritativeActualMinutes(sess);
      }

      return {
        total_sessions: matching.length,
        completed_sessions: completed,
        skipped_sessions: skipped,
        in_progress_sessions: inProgress,
        scheduled_sessions: scheduled,
        planned_minutes: plannedMinutes,
        actual_minutes: actualMinutes,
      };
    },

    async getTaskSummaryInRange(userId, { fromUtc, toUtc, subjectId = null, nowUtc }) {
      const matching = store.tasks.filter(
        (t) =>
          Number(t.user_id) === Number(userId) &&
          isTaskInRange(t, fromUtc, toUtc) &&
          (subjectId === null || Number(t.subject_id) === Number(subjectId))
      );

      let completed = 0;
      let pending = 0;
      let inProgress = 0;
      let overdue = 0;

      for (const task of matching) {
        if (task.status === 'completed') completed += 1;
        else if (task.status === 'pending') pending += 1;
        else if (task.status === 'in_progress') inProgress += 1;

        if (
          task.status !== 'completed' &&
          task.due_at &&
          new Date(task.due_at).getTime() < nowUtc.getTime()
        ) {
          overdue += 1;
        }
      }

      return {
        total_tasks: matching.length,
        completed_tasks: completed,
        pending_tasks: pending,
        in_progress_tasks: inProgress,
        overdue_tasks: overdue,
      };
    },

    async getSubjectAggregatesInRange(userId, { fromUtc, toUtc, subjectId = null }) {
      const subjects = store.subjects.filter(
        (s) =>
          Number(s.user_id) === Number(userId) &&
          (subjectId === null || Number(s.id) === Number(subjectId))
      );

      const sessionMap = new Map();
      for (const sess of store.sessions) {
        if (Number(sess.user_id) !== Number(userId)) continue;
        if (!inDateRange(sess.starts_at, fromUtc, toUtc)) continue;
        if (subjectId !== null && Number(sess.subject_id) !== Number(subjectId)) continue;

        const key = sess.subject_id === null || sess.subject_id === undefined ? null : Number(sess.subject_id);
        if (!sessionMap.has(key)) {
          sessionMap.set(key, {
            subject_id: key,
            total_sessions: 0,
            completed_sessions: 0,
            planned_minutes: 0,
            actual_minutes: 0,
          });
        }
        const agg = sessionMap.get(key);
        agg.total_sessions += 1;
        if (sess.status === 'completed') agg.completed_sessions += 1;
        agg.planned_minutes += resolveAuthoritativePlannedMinutes(sess);
        agg.actual_minutes += resolveAuthoritativeActualMinutes(sess);
      }

      const taskMap = new Map();
      for (const task of store.tasks) {
        if (Number(task.user_id) !== Number(userId)) continue;
        if (!isTaskInRange(task, fromUtc, toUtc)) continue;
        if (subjectId !== null && Number(task.subject_id) !== Number(subjectId)) continue;

        const key = task.subject_id === null || task.subject_id === undefined ? null : Number(task.subject_id);
        if (!taskMap.has(key)) {
          taskMap.set(key, {
            subject_id: key,
            total_tasks: 0,
            completed_tasks: 0,
            pending_tasks: 0,
            in_progress_tasks: 0,
          });
        }
        const agg = taskMap.get(key);
        agg.total_tasks += 1;
        if (task.status === 'completed') agg.completed_tasks += 1;
        else if (task.status === 'pending') agg.pending_tasks += 1;
        else if (task.status === 'in_progress') agg.in_progress_tasks += 1;
      }

      return {
        subjects,
        sessionGroups: Array.from(sessionMap.values()),
        taskGroups: Array.from(taskMap.values()),
      };
    },

    async getSessionsForTrendAndInsights(userId, { fromUtc, toUtc, subjectId = null }) {
      return store.sessions
        .filter(
          (s) =>
            Number(s.user_id) === Number(userId) &&
            inDateRange(s.starts_at, fromUtc, toUtc) &&
            (subjectId === null || Number(s.subject_id) === Number(subjectId))
        )
        .sort((a, b) => new Date(a.starts_at).getTime() - new Date(b.starts_at).getTime());
    },

    async getCompletedTaskTimestampsInRange(userId, { fromUtc, toUtc, subjectId = null }) {
      return store.tasks
        .filter(
          (t) =>
            Number(t.user_id) === Number(userId) &&
            t.status === 'completed' &&
            inDateRange(t.completed_at || t.due_at, fromUtc, toUtc) &&
            (subjectId === null || Number(t.subject_id) === Number(subjectId))
        )
        .map((t) => ({ completed_ref_at: t.completed_at || t.due_at }));
    },

    async getExamAndPlanSummary(userId, { fromUtc, toUtc, subjectId = null, nowUtc }) {
      const exams = store.exams.filter(
        (e) =>
          Number(e.user_id) === Number(userId) &&
          inDateRange(e.starts_at, fromUtc, toUtc) &&
          (subjectId === null || Number(e.subject_id) === Number(subjectId))
      );

      let upcoming = 0;
      let completed = 0;
      for (const exam of exams) {
        if (new Date(exam.starts_at).getTime() >= nowUtc.getTime()) upcoming += 1;
        else completed += 1;
      }

      const plans = store.plans.filter((p) => Number(p.user_id) === Number(userId));
      const activePlans = plans.filter((p) => p.status === 'active').length;

      return {
        total_exams: exams.length,
        upcoming_exams: upcoming,
        completed_exams: completed,
        total_plans: plans.length,
        active_plans: activePlans,
      };
    },
  };
}

describe('Module 12 — Progress Analytics API (/api/v1/analytics/progress)', () => {
  const testSecret = 'analytics-module12-test-jwt-secret-12345';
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
      users: [],
      subjects: [],
      tasks: [],
      sessions: [],
      exams: [],
      plans: [],
    };

    const repository = createInMemoryAnalyticsRepository(store);
    const service = createAnalyticsService({
      repository,
      nowProvider: () => new Date(FIXED_NOW.getTime()),
    });
    const controller = createAnalyticsController(service);
    const router = createAnalyticsRouter(controller);

    const app = express();
    app.use(express.json());
    app.use(requestLogger);
    app.use('/api/v1/analytics', router);
    app.get('/api/v1/dashboard/summary', (req, res, next) => {
      req.url = '/dashboard-summary';
      router(req, res, next);
    });
    app.use(errorHandler);

    await new Promise((resolve) => {
      server = app.listen(0, '127.0.0.1', () => {
        const { port } = server.address();
        baseUrl = `http://127.0.0.1:${port}`;
        resolve();
      });
    });

    user1Token = signAccessToken({ sub: 101, email: 'learner1@example.com', role: 'student' }, testSecret, '15m');
    user2Token = signAccessToken({ sub: 202, email: 'learner2@example.com', role: 'student' }, testSecret, '15m');
  });

  after(async () => {
    if (server) {
      await new Promise((resolve) => server.close(resolve));
    }
    if (prevJwtSecret === undefined) {
      delete process.env.JWT_SECRET;
    } else {
      process.env.JWT_SECRET = prevJwtSecret;
    }
  });

  beforeEach(() => {
    store.users = [
      {
        id: 101,
        name: 'Ayesha Khan',
        timezone: 'UTC',
        program: 'B.S. Computer Science',
        academic_period: 'Spring 2026',
        daily_study_goal_minutes: 180,
        weekly_study_goal_hours: 15,
      },
      { id: 202, name: 'Bilal Ahmed', timezone: 'America/New_York' },
    ];
    store.subjects = [];
    store.topics = [];
    store.tasks = [];
    store.sessions = [];
    store.exams = [];
    store.plans = [];
    store.notifications = [];
    store.recommendations = [];
  });

  async function requestAnalytics(path, token = user1Token) {
    const headers = {};
    if (token) headers.Authorization = `Bearer ${token}`;
    const res = await fetch(`${baseUrl}${path}`, { headers });
    const body = await res.json();
    return { status: res.status, body };
  }

  describe('Authentication & Query Validation', () => {
    it('rejects unauthenticated requests with 401 UNAUTHORIZED', async () => {
      const { status, body } = await requestAnalytics('/api/v1/analytics/progress', null);
      assert.equal(status, 401);
      assert.equal(body.success, false);
      assert.equal(body.code, 'UNAUTHORIZED');
    });

    it('rejects invalid range parameter with 400 VALIDATION_ERROR', async () => {
      const { status, body } = await requestAnalytics('/api/v1/analytics/progress?range=year');
      assert.equal(status, 400);
      assert.equal(body.code, 'VALIDATION_ERROR');
      assert.ok(body.details.range);
    });

    it('rejects malformed dates, missing pair, inverted window, and excessive span (>366d)', async () => {
      const malformed = await requestAnalytics(
        '/api/v1/analytics/progress?from=not-a-date&to=2026-04-20'
      );
      assert.equal(malformed.status, 400);
      assert.equal(malformed.body.code, 'VALIDATION_ERROR');

      const missingPair = await requestAnalytics('/api/v1/analytics/progress?from=2026-04-01');
      assert.equal(missingPair.status, 400);

      const inverted = await requestAnalytics(
        '/api/v1/analytics/progress?from=2026-04-20&to=2026-04-01'
      );
      assert.equal(inverted.status, 400);

      const tooWide = await requestAnalytics(
        '/api/v1/analytics/progress?from=2025-01-01&to=2026-04-20'
      );
      assert.equal(tooWide.status, 400);
      assert.ok(tooWide.body.details.to);
    });

    it('rejects invalid subject_id and invalid IANA timezone with 400 VALIDATION_ERROR', async () => {
      const badSubject = await requestAnalytics('/api/v1/analytics/progress?subject_id=abc');
      assert.equal(badSubject.status, 400);
      assert.ok(badSubject.body.details.subject_id);

      const badTz = await requestAnalytics('/api/v1/analytics/progress?timezone=Mars/Olympus');
      assert.equal(badTz.status, 400);
      assert.ok(badTz.body.details.timezone);
    });

    it('returns real student dashboard summary on both /api/v1/dashboard/summary and /api/v1/analytics/dashboard-summary', async () => {
      store.subjects.push({
        id: 1,
        user_id: 101,
        name: 'Algorithms',
        code: 'CS301',
        color: 'teal',
        target_minutes: 180,
        status: 'active',
      });
      store.topics.push(
        { id: 1, subject_id: 1, status: 'mastered' },
        { id: 2, subject_id: 1, status: 'in_progress' }
      );
      store.sessions.push(
        {
          id: 10,
          user_id: 101,
          subject_id: 1,
          title: 'Graph Traversal Review',
          starts_at: '2026-04-20T09:00:00.000Z',
          ends_at: '2026-04-20T10:30:00.000Z',
          planned_minutes: 90,
          actual_minutes: 90,
          status: 'completed',
        },
        {
          id: 11,
          user_id: 101,
          subject_id: 1,
          title: 'Dynamic Programming Practice',
          starts_at: '2026-04-20T15:00:00.000Z',
          ends_at: '2026-04-20T16:00:00.000Z',
          planned_minutes: 60,
          status: 'scheduled',
        }
      );
      store.tasks.push(
        {
          id: 20,
          user_id: 101,
          subject_id: 1,
          title: 'Problem Set 4',
          due_at: '2026-04-19T18:00:00.000Z',
          priority: 'high',
          status: 'pending',
        },
        {
          id: 21,
          user_id: 101,
          subject_id: 1,
          title: 'Lecture Notes Summary',
          due_at: '2026-04-21T18:00:00.000Z',
          priority: 'medium',
          status: 'completed',
          completed_at: '2026-04-20T08:00:00.000Z',
        }
      );
      store.exams.push({
        id: 30,
        user_id: 101,
        subject_id: 1,
        title: 'Midterm Exam',
        starts_at: '2026-04-25T09:00:00.000Z',
        importance: 'high',
        location: 'Hall B',
      });
      store.notifications.push({ id: 40, user_id: 101, read_at: null, archived_at: null });
      store.recommendations.push({
        id: 50,
        user_id: 101,
        category_label: 'Exam Prep',
        title: 'Shift CS301 Revision Earlier',
        summary: 'Add 30 minutes before Friday to finish DP topics ahead of your midterm.',
        status: 'pending',
        created_at: '2026-04-20T10:00:00.000Z',
      });

      const dashRes = await requestAnalytics('/api/v1/dashboard/summary');
      assert.equal(dashRes.status, 200);
      assert.equal(dashRes.body.success, true);

      const d = dashRes.body.data;
      assert.equal(d.studentName, 'Ayesha Khan');
      assert.equal(d.programLabel, 'B.S. Computer Science');
      assert.equal(d.termLabel, 'Spring 2026');
      assert.equal(d.unreadNotificationCount, 1);
      assert.equal(d.dailyGoal.completedHours, 1.5);
      assert.equal(d.dailyGoal.targetHours, 3);
      assert.equal(d.dailyGoal.percent, 50);
      assert.equal(d.weeklyTarget.completedHours, 1.5);
      assert.equal(d.weeklyTarget.targetHours, 15);
      assert.equal(d.tasksSummary.overdueCount, 1);
      assert.equal(d.tasksSummary.completedCount, 1);
      assert.equal(d.tasksSummary.activeCount, 1);
      assert.equal(d.todaySessions.length, 2);
      assert.equal(d.todaySessions[0].status, 'completed');
      assert.equal(d.todaySessions[1].status, 'up_next');
      assert.equal(d.nextExam.title, 'Midterm Exam');
      assert.equal(d.nextExam.daysUntil, 5);
      assert.equal(d.subjectProgress[0].percent, 50);
      assert.equal(d.recommendation.id, 50);
      assert.equal(d.weeklyStudyHours.days.length, 7);

      const aliasRes = await requestAnalytics('/api/v1/analytics/dashboard-summary');
      assert.equal(aliasRes.status, 200);
      assert.equal(aliasRes.body.data.studentName, 'Ayesha Khan');

      // User 2 isolation: sees none of User 1's sessions, tasks, exams, or recommendations
      const user2Res = await requestAnalytics('/api/v1/dashboard/summary', user2Token);
      assert.equal(user2Res.status, 200);
      assert.equal(user2Res.body.data.studentName, 'Bilal Ahmed');
      assert.equal(user2Res.body.data.todaySessions.length, 0);
      assert.equal(user2Res.body.data.tasks.length, 0);
      assert.equal(user2Res.body.data.upcomingExams.length, 0);
      assert.equal(user2Res.body.data.nextExam, null);
      assert.equal(user2Res.body.data.recommendation, null);
      assert.equal(user2Res.body.data.unreadNotificationCount, 0);
    });
  });

  describe('Empty Dataset & Insufficient History Honesty', () => {
    it('returns exact zeroes and empty arrays for a brand-new user with zero records (no fabricated metrics)', async () => {
      const { status, body } = await requestAnalytics('/api/v1/analytics/progress?range=30d');
      assert.equal(status, 200);
      assert.equal(body.success, true);

      const data = body.data;
      assert.equal(data.range_key, '30d');
      assert.equal(data.days, 30);
      assert.equal(data.has_sufficient_history, false);
      assert.equal(data.trend_meta.available, false);
      assert.equal(data.trend_meta.completed_sessions, 0);

      assert.deepEqual(data.summary, {
        total_minutes: 0,
        total_hours: 0,
        planned_minutes: 0,
        planned_hours: 0,
        avg_weekly_hours: 0,
        total_sessions: 0,
        completed_sessions: 0,
        skipped_sessions: 0,
        in_progress_sessions: 0,
        scheduled_sessions: 0,
        session_completion_rate: 0,
        total_tasks: 0,
        completed_tasks: 0,
        pending_tasks: 0,
        in_progress_tasks: 0,
        overdue_tasks: 0,
        task_completion_rate: 0,
        total_subjects: 0,
        active_subjects: 0,
        total_exams: 0,
        upcoming_exams: 0,
        completed_exams: 0,
        total_plans: 0,
        active_plans: 0,
      });

      assert.deepEqual(data.subject_distribution, []);
      assert.deepEqual(data.weekly_trend, []);
      assert.deepEqual(data.weekly_history, []);
      assert.deepEqual(data.insights, []);
    });

    it('returns real summary metrics but empty trend series when completed_sessions < 2', async () => {
      store.subjects.push({
        id: 1,
        user_id: 101,
        name: 'Algorithms',
        code: 'CS301',
        color: 'teal',
        target_minutes: 180,
        status: 'active',
      });
      store.sessions.push({
        id: 10,
        user_id: 101,
        subject_id: 1,
        starts_at: '2026-04-18T09:00:00.000Z',
        ends_at: '2026-04-18T10:00:00.000Z',
        planned_minutes: 60,
        actual_minutes: 54,
        accumulated_seconds: 3240,
        status: 'completed',
      });

      const { status, body } = await requestAnalytics('/api/v1/analytics/progress?range=30d');
      assert.equal(status, 200);

      const data = body.data;
      assert.equal(data.has_sufficient_history, false);
      assert.equal(data.trend_meta.available, false);
      assert.equal(data.summary.completed_sessions, 1);
      assert.equal(data.summary.total_minutes, 54);
      assert.equal(data.summary.total_hours, 0.9);
      assert.equal(data.subject_distribution.length, 1);
      assert.equal(data.subject_distribution[0].actual_minutes, 54);
      // Strictly never fabricates weekly trend series below threshold
      assert.deepEqual(data.weekly_trend, []);
      assert.deepEqual(data.weekly_history, []);
    });
  });

  describe('Accurate Multi-Source Calculations, Durations, Trends & Insights', () => {
    beforeEach(() => {
      store.subjects = [
        {
          id: 1,
          user_id: 101,
          name: 'Algorithms',
          code: 'CS301',
          color: 'teal',
          target_minutes: 240,
          status: 'active',
        },
        {
          id: 2,
          user_id: 101,
          name: 'Database Systems',
          code: 'CS310',
          color: 'amber',
          target_minutes: 180,
          status: 'active',
        },
        {
          id: 3,
          user_id: 101,
          name: 'Archived History',
          code: 'HIS101',
          color: 'navy',
          target_minutes: 60,
          status: 'archived',
        },
      ];

      store.sessions = [
        // Week 1 (within 30d window, outside 7d window): explicit actual_minutes = 90
        {
          id: 1,
          user_id: 101,
          subject_id: 1,
          starts_at: '2026-04-02T09:00:00.000Z',
          ends_at: '2026-04-02T10:30:00.000Z',
          planned_minutes: 90,
          actual_minutes: 90,
          status: 'completed',
        },
        // Week 2 (within 30d window): actual_minutes null -> falls back to accumulated_seconds (3600s = 60 min)
        {
          id: 2,
          user_id: 101,
          subject_id: 1,
          starts_at: '2026-04-10T10:00:00.000Z',
          ends_at: '2026-04-10T11:00:00.000Z',
          planned_minutes: 60,
          actual_minutes: null,
          accumulated_seconds: 3600,
          status: 'completed',
        },
        // Week 3 (within 7d window): actual_minutes & accumulated_seconds null -> falls back to actual_started_at..actual_ended_at (45 min)
        {
          id: 3,
          user_id: 101,
          subject_id: 2,
          starts_at: '2026-04-16T08:30:00.000Z',
          ends_at: '2026-04-16T09:30:00.000Z',
          actual_started_at: '2026-04-16T08:35:00.000Z',
          actual_ended_at: '2026-04-16T09:20:00.000Z',
          planned_minutes: 60,
          actual_minutes: null,
          accumulated_seconds: 0,
          status: 'completed',
        },
        // Week 3 (within 7d window): skipped evening session -> 0 actual minutes, 30 planned minutes
        {
          id: 4,
          user_id: 101,
          subject_id: 2,
          starts_at: '2026-04-17T19:00:00.000Z',
          ends_at: '2026-04-17T19:30:00.000Z',
          planned_minutes: 30,
          actual_minutes: null,
          status: 'skipped',
        },
        // Week 3 (within 7d window): scheduled session -> 0 actual minutes, 45 planned minutes
        {
          id: 5,
          user_id: 101,
          subject_id: 1,
          starts_at: '2026-04-19T14:00:00.000Z',
          ends_at: '2026-04-19T14:45:00.000Z',
          planned_minutes: 45,
          actual_minutes: null,
          status: 'scheduled',
        },
        // Out of 30d window (within 90d semester window): 120 min
        {
          id: 6,
          user_id: 101,
          subject_id: 1,
          starts_at: '2026-02-20T09:00:00.000Z',
          ends_at: '2026-02-20T11:00:00.000Z',
          planned_minutes: 120,
          actual_minutes: 120,
          status: 'completed',
        },
      ];

      store.tasks = [
        // Completed task in range (CS301)
        {
          id: 1,
          user_id: 101,
          subject_id: 1,
          status: 'completed',
          due_at: '2026-04-12T12:00:00.000Z',
          completed_at: '2026-04-11T15:00:00.000Z',
          created_at: '2026-04-01T00:00:00.000Z',
        },
        // Completed task in 7d range (CS310)
        {
          id: 2,
          user_id: 101,
          subject_id: 2,
          status: 'completed',
          due_at: '2026-04-18T12:00:00.000Z',
          completed_at: '2026-04-17T10:00:00.000Z',
          created_at: '2026-04-10T00:00:00.000Z',
        },
        // Overdue pending task in range (CS301)
        {
          id: 3,
          user_id: 101,
          subject_id: 1,
          status: 'pending',
          due_at: '2026-04-15T12:00:00.000Z',
          completed_at: null,
          created_at: '2026-04-05T00:00:00.000Z',
        },
        // Upcoming in_progress task in range (CS310)
        {
          id: 4,
          user_id: 101,
          subject_id: 2,
          status: 'in_progress',
          due_at: '2026-04-20T18:00:00.000Z',
          completed_at: null,
          created_at: '2026-04-15T00:00:00.000Z',
        },
      ];

      store.exams = [
        {
          id: 1,
          user_id: 101,
          subject_id: 1,
          title: 'Algorithms Quiz',
          starts_at: '2026-04-10T09:00:00.000Z',
        },
        {
          id: 2,
          user_id: 101,
          subject_id: 2,
          title: 'DB Midterm',
          starts_at: '2026-04-20T16:00:00.000Z',
        },
      ];

      store.plans = [
        { id: 1, user_id: 101, status: 'active' },
        { id: 2, user_id: 101, status: 'archived' },
      ];
    });

    it('computes exact summary, timestamp-derived durations, subject shares, weekly trends, and grounded insights for 30d', async () => {
      const { status, body } = await requestAnalytics('/api/v1/analytics/progress?range=30d');
      assert.equal(status, 200);

      const data = body.data;
      assert.equal(data.has_sufficient_history, true);
      assert.equal(data.trend_meta.available, true);

      // Completed sessions in 30d: 90 + 60 + 45 = 195 min (3.3 hrs)
      // Planned sessions in 30d: 90 + 60 + 60 + 30 + 45 = 285 min (4.8 hrs)
      assert.equal(data.summary.total_minutes, 195);
      assert.equal(data.summary.total_hours, 3.3);
      assert.equal(data.summary.planned_minutes, 285);
      assert.equal(data.summary.planned_hours, 4.8);
      assert.equal(data.summary.total_sessions, 5);
      assert.equal(data.summary.completed_sessions, 3);
      assert.equal(data.summary.skipped_sessions, 1);
      assert.equal(data.summary.scheduled_sessions, 1);
      // 3 / (3 + 1) = 75%
      assert.equal(data.summary.session_completion_rate, 75);

      // Tasks: 4 total, 2 completed, 1 pending, 1 in_progress, 1 overdue
      assert.equal(data.summary.total_tasks, 4);
      assert.equal(data.summary.completed_tasks, 2);
      assert.equal(data.summary.pending_tasks, 1);
      assert.equal(data.summary.in_progress_tasks, 1);
      assert.equal(data.summary.overdue_tasks, 1);
      assert.equal(data.summary.task_completion_rate, 50);

      // Subjects, exams, plans
      assert.equal(data.summary.total_subjects, 3);
      assert.equal(data.summary.active_subjects, 2);
      assert.equal(data.summary.total_exams, 2);
      assert.equal(data.summary.completed_exams, 1);
      assert.equal(data.summary.upcoming_exams, 1);
      assert.equal(data.summary.total_plans, 2);
      assert.equal(data.summary.active_plans, 1);

      // Subject distribution (only active-in-range subjects: CS301 and CS310, sorted by actual_minutes desc)
      assert.equal(data.subject_distribution.length, 2);
      assert.equal(data.subject_distribution[0].subject_id, 1);
      assert.equal(data.subject_distribution[0].label, 'CS301 · Algorithms');
      assert.equal(data.subject_distribution[0].actual_minutes, 150);
      assert.equal(data.subject_distribution[0].planned_minutes, 195);
      assert.equal(data.subject_distribution[0].share_percent, 77); // Math.round(150/195*100)
      assert.equal(data.subject_distribution[0].completed_tasks, 1);
      assert.equal(data.subject_distribution[0].total_tasks, 2);

      assert.equal(data.subject_distribution[1].subject_id, 2);
      assert.equal(data.subject_distribution[1].actual_minutes, 45);
      assert.equal(data.subject_distribution[1].planned_minutes, 90);
      assert.equal(data.subject_distribution[1].share_percent, 23);

      // Weekly trend sums must reconcile 100% with summary totals
      assert.equal(data.weekly_trend.length, 5);
      const trendActualSum = data.weekly_trend.reduce((s, b) => s + b.actual_minutes, 0);
      const trendPlannedSum = data.weekly_trend.reduce((s, b) => s + b.planned_minutes, 0);
      const trendCompletedSessions = data.weekly_trend.reduce((s, b) => s + b.completed_sessions, 0);
      const trendCompletedTasks = data.weekly_trend.reduce((s, b) => s + b.completed_tasks, 0);
      assert.equal(trendActualSum, 195);
      assert.equal(trendPlannedSum, 285);
      assert.equal(trendCompletedSessions, 3);
      assert.equal(trendCompletedTasks, 2);

      // weekly_history is exact reverse of weekly_trend
      assert.deepEqual(
        data.weekly_history.map((w) => w.key),
        [...data.weekly_trend].reverse().map((w) => w.key)
      );

      // Grounded insights: morning (3/3 = 100% vs 0/1 evening), 1 skipped, avg session length (65 min)
      const insightIds = data.insights.map((i) => i.id);
      assert.ok(insightIds.includes('morning-completion'));
      assert.ok(insightIds.includes('skipped-summary'));
      assert.ok(insightIds.includes('avg-session-length'));
    });

    it('accurately filters by preset ranges (7d vs sem) and custom from/to window', async () => {
      // 7d window (Apr 14..Apr 20): only 1 completed session (45m), so trends are withheld!
      const sevenDay = await requestAnalytics('/api/v1/analytics/progress?range=7d');
      assert.equal(sevenDay.status, 200);
      assert.equal(sevenDay.body.data.summary.completed_sessions, 1);
      assert.equal(sevenDay.body.data.summary.total_minutes, 45);
      assert.equal(sevenDay.body.data.has_sufficient_history, false);
      assert.deepEqual(sevenDay.body.data.weekly_trend, []);

      // Semester window (90d): includes Feb 20 session (+120m = 315m total, 4 completed)
      const sem = await requestAnalytics('/api/v1/analytics/progress?range=sem');
      assert.equal(sem.status, 200);
      assert.equal(sem.body.data.summary.completed_sessions, 4);
      assert.equal(sem.body.data.summary.total_minutes, 315);
      assert.equal(sem.body.data.has_sufficient_history, true);

      // Custom window (2026-04-01..2026-04-12): includes sessions 1 & 2 (150 min, 2 completed)
      const custom = await requestAnalytics(
        '/api/v1/analytics/progress?from=2026-04-01&to=2026-04-12'
      );
      assert.equal(custom.status, 200);
      assert.equal(custom.body.data.range_key, 'custom');
      assert.equal(custom.body.data.days, 12);
      assert.equal(custom.body.data.summary.completed_sessions, 2);
      assert.equal(custom.body.data.summary.total_minutes, 150);
      assert.equal(custom.body.data.has_sufficient_history, true);
    });

    it('filters accurately by owned subject_id and returns 404 for unknown or foreign subject_id', async () => {
      const scoped = await requestAnalytics('/api/v1/analytics/progress?range=30d&subject_id=1');
      assert.equal(scoped.status, 200);
      assert.equal(scoped.body.data.subject_id, 1);
      assert.equal(scoped.body.data.summary.completed_sessions, 2);
      assert.equal(scoped.body.data.summary.total_minutes, 150);
      assert.equal(scoped.body.data.subject_distribution.length, 1);
      assert.equal(scoped.body.data.subject_distribution[0].subject_id, 1);
      assert.equal(scoped.body.data.subject_distribution[0].share_percent, 100);

      // User 2 cannot query User 1's subject_id = 1
      const foreign = await requestAnalytics(
        '/api/v1/analytics/progress?range=30d&subject_id=1',
        user2Token
      );
      assert.equal(foreign.status, 404);
      assert.equal(foreign.body.code, 'RESOURCE_NOT_FOUND');
    });

    it('enforces strict user ownership isolation across all analytics metrics', async () => {
      // User 2 has zero records while User 1 has rich study history
      const res = await requestAnalytics('/api/v1/analytics/progress?range=sem', user2Token);
      assert.equal(res.status, 200);
      assert.equal(res.body.data.timezone, 'America/New_York');
      assert.equal(res.body.data.has_sufficient_history, false);
      assert.equal(res.body.data.summary.total_minutes, 0);
      assert.equal(res.body.data.summary.total_sessions, 0);
      assert.equal(res.body.data.summary.total_tasks, 0);
      assert.equal(res.body.data.summary.total_subjects, 0);
      assert.equal(res.body.data.summary.total_exams, 0);
      assert.equal(res.body.data.summary.total_plans, 0);
      assert.deepEqual(res.body.data.subject_distribution, []);
      assert.deepEqual(res.body.data.weekly_trend, []);
    });
  });
});
