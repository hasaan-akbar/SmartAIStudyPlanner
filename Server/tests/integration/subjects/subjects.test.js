import assert from 'node:assert/strict';
import { after, before, describe, it } from 'node:test';
import express from 'express';
import { ERROR_CODES } from '../../../src/constants/errorCodes.js';
import { HTTP_STATUS } from '../../../src/constants/httpStatus.js';
import { ROLES } from '../../../src/constants/roles.js';
import { PLAN_CODES } from '../../../src/constants/subscriptionPlans.js';
import { errorHandler } from '../../../src/middleware/errorHandler.js';
import { notFound } from '../../../src/middleware/notFound.js';
import { requestLogger } from '../../../src/middleware/requestLogger.js';
import {
  createSubjectController,
  createSubjectRouter,
} from '../../../src/modules/subjects/subject.routes.js';
import { createSubjectService } from '../../../src/modules/subjects/subject.service.js';
import { signAccessToken } from '../../../src/utils/tokenUtils.js';

/**
 * In-memory repository mirroring the exact `subjectRepository` MySQL contract
 * (including linked topics, tasks, exams, study sessions, and subscription quotas).
 */
function createInMemorySubjectRepository() {
  let nextSubjectId = 1;
  let nextTopicId = 1;

  const subjects = [];
  const topics = [];
  const tasks = [];
  const exams = [];
  const sessions = [];
  const quotasByUser = new Map();

  function attachCounts(row) {
    if (!row) return null;
    const subjTopics = topics.filter((t) => t.subject_id === row.id);
    const subjTasks = tasks.filter((t) => t.subject_id === row.id && t.user_id === row.user_id);
    const subjExams = exams.filter((e) => e.subject_id === row.id && e.user_id === row.user_id);
    const subjSessions = sessions.filter(
      (s) => s.subject_id === row.id && s.user_id === row.user_id
    );
    return {
      ...row,
      topics_total: subjTopics.length,
      topics_done: subjTopics.filter((t) => t.status === 'mastered').length,
      tasks_count: subjTasks.length,
      exams_count: subjExams.length,
      sessions_count: subjSessions.length,
    };
  }

  return {
    _state: { subjects, topics, tasks, exams, sessions, quotasByUser },

    setQuota(userId, { planCode, limit }) {
      quotasByUser.set(userId, { planCode, limit });
    },

    async findAllByUser(
      userId,
      {
        status = 'all',
        difficulty = null,
        search = null,
        sortBy = 'created_at',
        sortOrder = 'desc',
        page = 1,
        limit = 50,
      } = {}
    ) {
      let filtered = subjects.filter((s) => s.user_id === userId);
      if (status === 'active' || status === 'archived') {
        filtered = filtered.filter((s) => s.status === status);
      }
      if (difficulty) {
        filtered = filtered.filter((s) => s.difficulty === difficulty);
      }
      if (search) {
        const q = search.toLowerCase();
        filtered = filtered.filter(
          (s) =>
            s.name.toLowerCase().includes(q) || (s.code && s.code.toLowerCase().includes(q))
        );
      }

      const dir = sortOrder === 'asc' ? 1 : -1;
      filtered.sort((a, b) => {
        const av = a[sortBy] ?? '';
        const bv = b[sortBy] ?? '';
        if (typeof av === 'number' && typeof bv === 'number') {
          return (av - bv) * dir || b.id - a.id;
        }
        return String(av).localeCompare(String(bv)) * dir || b.id - a.id;
      });

      const total = filtered.length;
      const offset = (page - 1) * limit;
      const sliced = filtered.slice(offset, offset + limit).map(attachCounts);
      return { rows: sliced, total };
    },

    async findByIdForUser(subjectId, userId) {
      const found = subjects.find(
        (s) => Number(s.id) === Number(subjectId) && Number(s.user_id) === Number(userId)
      );
      return attachCounts(found || null);
    },

    async findDuplicateByNameOrCode(userId, { name = null, code = null, excludeId = null }) {
      const nameLower = name ? name.toLowerCase() : null;
      const codeLower = code ? code.toLowerCase() : null;

      return (
        subjects.find((s) => {
          if (Number(s.user_id) !== Number(userId)) return false;
          if (excludeId !== null && Number(s.id) === Number(excludeId)) return false;
          const matchName = nameLower && s.name.toLowerCase() === nameLower;
          const matchCode = codeLower && s.code && s.code.toLowerCase() === codeLower;
          return Boolean(matchName || matchCode);
        }) || null
      );
    },

    async countActiveByUser(userId) {
      return subjects.filter((s) => s.user_id === userId && s.status === 'active').length;
    },

    async findSubjectQuotaForUser(userId) {
      return quotasByUser.get(userId) || { planCode: PLAN_CODES.FREE, limit: 6 };
    },

    async createForUser(
      userId,
      { name, code, difficulty, target_minutes, color, description, status, archivedAt = null }
    ) {
      const nowIso = new Date().toISOString();
      const created = {
        id: nextSubjectId++,
        user_id: userId,
        name,
        code: code ?? null,
        difficulty,
        target_minutes,
        color,
        description: description ?? null,
        status,
        archived_at: archivedAt ? archivedAt.toISOString() : null,
        created_at: nowIso,
        updated_at: nowIso,
      };
      subjects.push(created);
      return attachCounts(created);
    },

    async updateForUser(subjectId, userId, updates) {
      const target = subjects.find(
        (s) => Number(s.id) === Number(subjectId) && Number(s.user_id) === Number(userId)
      );
      if (!target) return null;
      for (const [key, val] of Object.entries(updates)) {
        if (val !== undefined) {
          target[key] = val instanceof Date ? val.toISOString() : val;
        }
      }
      target.updated_at = new Date().toISOString();
      return attachCounts(target);
    },

    async countLinkedRecords(subjectId, userId) {
      return {
        examsCount: exams.filter(
          (e) => Number(e.subject_id) === Number(subjectId) && Number(e.user_id) === Number(userId)
        ).length,
        tasksCount: tasks.filter(
          (t) => Number(t.subject_id) === Number(subjectId) && Number(t.user_id) === Number(userId)
        ).length,
        sessionsCount: sessions.filter(
          (s) => Number(s.subject_id) === Number(subjectId) && Number(s.user_id) === Number(userId)
        ).length,
        topicsCount: topics.filter((t) => Number(t.subject_id) === Number(subjectId)).length,
      };
    },

    async unlinkTasksAndSessions(subjectId, userId) {
      for (const task of tasks) {
        if (Number(task.subject_id) === Number(subjectId) && Number(task.user_id) === Number(userId)) {
          task.subject_id = null;
        }
      }
      for (const sess of sessions) {
        if (Number(sess.subject_id) === Number(subjectId) && Number(sess.user_id) === Number(userId)) {
          sess.subject_id = null;
        }
      }
    },

    async deleteForUser(subjectId, userId) {
      const idx = subjects.findIndex(
        (s) => Number(s.id) === Number(subjectId) && Number(s.user_id) === Number(userId)
      );
      if (idx === -1) return 0;
      subjects.splice(idx, 1);
      for (let i = topics.length - 1; i >= 0; i -= 1) {
        if (Number(topics[i].subject_id) === Number(subjectId)) {
          topics.splice(i, 1);
        }
      }
      return 1;
    },

    async findTopicsBySubject(subjectId) {
      return topics.filter((t) => Number(t.subject_id) === Number(subjectId));
    },

    async findTasksBySubject(subjectId, userId) {
      return tasks.filter(
        (t) => Number(t.subject_id) === Number(subjectId) && Number(t.user_id) === Number(userId)
      );
    },

    async findExamsBySubject(subjectId, userId) {
      return exams.filter(
        (e) => Number(e.subject_id) === Number(subjectId) && Number(e.user_id) === Number(userId)
      );
    },

    async findStudySessionsBySubject(subjectId, userId) {
      return sessions.filter(
        (s) => Number(s.subject_id) === Number(subjectId) && Number(s.user_id) === Number(userId)
      );
    },

    async createTopic(subjectId, { title, description, mastery_level, status }) {
      const nowIso = new Date().toISOString();
      const created = {
        id: nextTopicId++,
        subject_id: Number(subjectId),
        title,
        description: description ?? null,
        mastery_level: mastery_level ?? 0,
        status: status || 'not_started',
        created_at: nowIso,
        updated_at: nowIso,
      };
      topics.push(created);
      return created;
    },

    async findTopicById(topicId, subjectId) {
      return (
        topics.find(
          (t) => Number(t.id) === Number(topicId) && Number(t.subject_id) === Number(subjectId)
        ) || null
      );
    },

    async updateTopic(topicId, subjectId, updates) {
      const target = await this.findTopicById(topicId, subjectId);
      if (!target) return null;
      Object.assign(target, updates, { updated_at: new Date().toISOString() });
      return target;
    },

    async deleteTopic(topicId, subjectId) {
      const idx = topics.findIndex(
        (t) => Number(t.id) === Number(topicId) && Number(t.subject_id) === Number(subjectId)
      );
      if (idx === -1) return 0;
      topics.splice(idx, 1);
      return 1;
    },
  };
}

function buildToken(userId, email) {
  return signAccessToken(
    { sub: userId, email, role: ROLES.STUDENT },
    process.env.JWT_SECRET,
    '15m'
  );
}

describe('Module 04 — Subject Management & Syllabus Topics Backend API', () => {
  let server;
  let baseUrl;
  let repository;
  let tokenUserA;
  let tokenUserB;
  let tokenQuotaUser;
  const savedJwtSecret = process.env.JWT_SECRET;

  before(async () => {
    process.env.JWT_SECRET = 'module-04-subjects-test-secret-key-min-32-chars!!';
    repository = createInMemorySubjectRepository();

    // User A: Free default (6 subjects), User B: Premium (unlimited), User C: small quota (2) for quota tests
    repository.setQuota(401, { planCode: PLAN_CODES.FREE, limit: 6 });
    repository.setQuota(402, { planCode: PLAN_CODES.PREMIUM_MONTHLY, limit: null });
    repository.setQuota(403, { planCode: PLAN_CODES.FREE, limit: 2 });

    tokenUserA = buildToken(401, 'studentA@example.edu');
    tokenUserB = buildToken(402, 'studentB@example.edu');
    tokenQuotaUser = buildToken(403, 'quota@example.edu');

    const service = createSubjectService({
      repository,
      transactionRunner: async (work) => work(null),
      getNow: () => new Date('2026-09-16T12:00:00.000Z'), // Wednesday
    });

    const controller = createSubjectController({ service });
    const router = createSubjectRouter({ controller });

    const app = express();
    app.use(express.json({ limit: '1mb' }));
    app.use(requestLogger);
    app.use('/api/v1/subjects', router);
    app.use(notFound);
    app.use(errorHandler);

    await new Promise((resolve) => {
      server = app.listen(0, '127.0.0.1', () => {
        const { port } = server.address();
        baseUrl = `http://127.0.0.1:${port}/api/v1/subjects`;
        resolve();
      });
    });
  });

  after(async () => {
    if (server) {
      await new Promise((resolve) => server.close(resolve));
    }
    if (savedJwtSecret === undefined) {
      delete process.env.JWT_SECRET;
    } else {
      process.env.JWT_SECRET = savedJwtSecret;
    }
  });

  async function apiRequest(path = '', { method = 'GET', token = null, body = undefined } = {}) {
    const headers = {};
    if (token) headers.Authorization = `Bearer ${token}`;
    if (body !== undefined) headers['Content-Type'] = 'application/json';

    const response = await fetch(`${baseUrl}${path}`, {
      method,
      headers,
      body: body !== undefined ? JSON.stringify(body) : undefined,
    });
    const text = await response.text();
    return { status: response.status, body: text ? JSON.parse(text) : null };
  }

  it('rejects unauthenticated requests across all subject and topic endpoints with 401', async () => {
    const endpoints = [
      ['GET', ''],
      ['POST', ''],
      ['GET', '/1'],
      ['PATCH', '/1'],
      ['DELETE', '/1'],
      ['GET', '/1/topics'],
      ['POST', '/1/topics'],
      ['PATCH', '/1/topics/1'],
      ['DELETE', '/1/topics/1'],
    ];

    for (const [method, path] of endpoints) {
      const res = await apiRequest(path, { method, body: method === 'GET' ? undefined : {} });
      assert.equal(res.status, HTTP_STATUS.UNAUTHORIZED, `Expected 401 for ${method} ${path}`);
      assert.equal(res.body.code, ERROR_CODES.UNAUTHORIZED);
    }
  });

  it('creates subjects with validation, enforces per-user duplicate protection, and isolates users', async () => {
    // Reject invalid creation payload
    const bad = await apiRequest('', {
      method: 'POST',
      token: tokenUserA,
      body: {
        name: 'X',
        code: 'A'.repeat(40),
        difficulty: 'extreme',
        targetHours: 45,
        color: 'neon-pink',
        description: 'D'.repeat(260),
      },
    });
    assert.equal(bad.status, HTTP_STATUS.BAD_REQUEST);
    assert.equal(bad.body.code, ERROR_CODES.VALIDATION_ERROR);
    assert.ok(bad.body.details.name);
    assert.ok(bad.body.details.code);
    assert.ok(bad.body.details.difficulty);
    assert.ok(bad.body.details.targetHours);
    assert.ok(bad.body.details.color);
    assert.ok(bad.body.details.description);

    // Create valid subject for User A
    const s1 = await apiRequest('', {
      method: 'POST',
      token: tokenUserA,
      body: {
        name: 'Operating Systems',
        code: 'CS-301',
        difficulty: 'Intensive',
        targetHours: 6,
        color: '#0F766E',
        description: 'Scheduling, concurrency, and virtual memory',
      },
    });
    assert.equal(s1.status, HTTP_STATUS.CREATED);
    assert.equal(s1.body.data.name, 'Operating Systems');
    assert.equal(s1.body.data.code, 'CS-301');
    assert.equal(s1.body.data.difficulty, 'intensive');
    assert.equal(s1.body.data.target_minutes, 360);
    assert.equal(s1.body.data.color, 'teal');
    assert.equal(s1.body.data.status, 'active');

    // Duplicate name (case-insensitive) for same user -> 409 DUPLICATE_SUBJECT
    const dupName = await apiRequest('', {
      method: 'POST',
      token: tokenUserA,
      body: { name: 'operating systems', code: 'CS-999', targetHours: 4 },
    });
    assert.equal(dupName.status, HTTP_STATUS.CONFLICT);
    assert.equal(dupName.body.code, ERROR_CODES.DUPLICATE_SUBJECT);

    // Duplicate code (case-insensitive) for same user -> 409 DUPLICATE_SUBJECT
    const dupCode = await apiRequest('', {
      method: 'POST',
      token: tokenUserA,
      body: { name: 'Systems Lab', code: 'cs-301', targetHours: 3 },
    });
    assert.equal(dupCode.status, HTTP_STATUS.CONFLICT);
    assert.equal(dupCode.body.code, ERROR_CODES.DUPLICATE_SUBJECT);

    // User B CAN create a subject with the exact same name & code (strict per-user scoping)
    const userBSubject = await apiRequest('', {
      method: 'POST',
      token: tokenUserB,
      body: { name: 'Operating Systems', code: 'CS-301', targetHours: 5 },
    });
    assert.equal(userBSubject.status, HTTP_STATUS.CREATED);

    // Add more subjects for User A (including two with null code and one archived)
    await apiRequest('', {
      method: 'POST',
      token: tokenUserA,
      body: { name: 'Database Systems', code: 'CS-302', difficulty: 'Challenging', targetHours: 5, color: 'navy' },
    });
    await apiRequest('', {
      method: 'POST',
      token: tokenUserA,
      body: { name: 'Linear Algebra', code: null, difficulty: 'Standard', targetHours: 3, color: 'amber' },
    });
    await apiRequest('', {
      method: 'POST',
      token: tokenUserA,
      body: {
        name: 'Discrete Mathematics',
        code: null,
        difficulty: 'Standard',
        targetHours: 4,
        color: 'indigo',
        status: 'archived',
      },
    });
  });

  it('supports search, status/difficulty filtering, allowlisted sorting, pagination, and quota reporting', async () => {
    // Reject invalid sortBy column
    const badSort = await apiRequest('?sortBy=DROP_TABLE', { token: tokenUserA });
    assert.equal(badSort.status, HTTP_STATUS.BAD_REQUEST);
    assert.equal(badSort.body.code, ERROR_CODES.VALIDATION_ERROR);

    // Filter active only + sort by name asc + paginate limit=2
    const page1 = await apiRequest('?status=active&sortBy=name&sortOrder=asc&page=1&limit=2', {
      token: tokenUserA,
    });
    assert.equal(page1.status, HTTP_STATUS.OK);
    assert.equal(page1.body.data.subjects.length, 2);
    assert.equal(page1.body.data.subjects[0].name, 'Database Systems');
    assert.equal(page1.body.data.subjects[1].name, 'Linear Algebra');
    assert.equal(page1.body.data.pagination.total, 3);
    assert.equal(page1.body.data.pagination.totalPages, 2);
    assert.equal(page1.body.data.pagination.hasNextPage, true);
    assert.equal(page1.body.data.quota.used, 3);
    assert.equal(page1.body.data.quota.limit, 6);
    assert.equal(page1.body.data.quota.remaining, 3);

    // Page 2
    const page2 = await apiRequest('?status=active&sortBy=name&sortOrder=asc&page=2&limit=2', {
      token: tokenUserA,
    });
    assert.equal(page2.body.data.subjects.length, 1);
    assert.equal(page2.body.data.subjects[0].name, 'Operating Systems');
    assert.equal(page2.body.data.pagination.hasNextPage, false);
    assert.equal(page2.body.data.pagination.hasPrevPage, true);

    // Filter archived
    const archived = await apiRequest('?status=archived', { token: tokenUserA });
    assert.equal(archived.body.data.subjects.length, 1);
    assert.equal(archived.body.data.subjects[0].name, 'Discrete Mathematics');

    // Filter difficulty + search by code
    const searchCode = await apiRequest('?search=cs-301&difficulty=intensive', {
      token: tokenUserA,
    });
    assert.equal(searchCode.body.data.subjects.length, 1);
    assert.equal(searchCode.body.data.subjects[0].code, 'CS-301');
  });

  it('retrieves Subject Overview with linked topics, tasks, exams, and 4-week study history + enforces ownership', async () => {
    const list = await apiRequest('?search=Operating', { token: tokenUserA });
    const subjectId = list.body.data.subjects[0].id;

    // Add topics via nested endpoints
    const t1 = await apiRequest(`/${subjectId}/topics`, {
      method: 'POST',
      token: tokenUserA,
      body: { title: 'CPU Scheduling', status: 'mastered', mastery_level: 95 },
    });
    assert.equal(t1.status, HTTP_STATUS.CREATED);

    const t2 = await apiRequest(`/${subjectId}/topics`, {
      method: 'POST',
      token: tokenUserA,
      body: { title: 'Deadlocks & Semaphores', status: 'in_progress', mastery_level: 40 },
    });
    assert.equal(t2.status, HTTP_STATUS.CREATED);

    // Seed linked task, exam, and completed session in current week (2026-09-14..20)
    repository._state.tasks.push({
      id: 901,
      user_id: 401,
      subject_id: subjectId,
      title: 'Implement Round-Robin Scheduler',
      status: 'pending',
    });
    repository._state.exams.push({
      id: 801,
      user_id: 401,
      subject_id: subjectId,
      title: 'OS Midterm Exam',
      starts_at: '2026-10-10T09:00:00.000Z',
    });
    repository._state.sessions.push({
      id: 701,
      user_id: 401,
      subject_id: subjectId,
      title: 'Concurrency review',
      starts_at: '2026-09-15T10:00:00.000Z',
      ends_at: '2026-09-15T11:30:00.000Z',
      planned_minutes: 90,
      actual_minutes: 90,
      status: 'completed',
    });

    // Overview payload matches both getSubject() and getSubjectOverview() contracts
    const overview = await apiRequest(`/${subjectId}`, { token: tokenUserA });
    assert.equal(overview.status, HTTP_STATUS.OK);
    assert.equal(overview.body.data.id, subjectId);
    assert.equal(overview.body.data.subject.id, subjectId);
    assert.equal(overview.body.data.topics.length, 2);
    assert.equal(overview.body.data.topics_total, 2);
    assert.equal(overview.body.data.topics_done, 1);
    assert.equal(overview.body.data.progress_percent, 50);
    assert.equal(overview.body.data.tasks.length, 1);
    assert.equal(overview.body.data.exams.length, 1);
    assert.equal(overview.body.data.loggedWeeklyHours, 1.5);
    assert.equal(overview.body.data.studyHistory.weeks.length, 4);

    // Update topic and delete topic
    const updatedTopic = await apiRequest(`/${subjectId}/topics/${t2.body.data.id}`, {
      method: 'PATCH',
      token: tokenUserA,
      body: { status: 'mastered', mastery_level: 100 },
    });
    assert.equal(updatedTopic.status, HTTP_STATUS.OK);
    assert.equal(updatedTopic.body.data.status, 'mastered');

    const delTopic = await apiRequest(`/${subjectId}/topics/${t2.body.data.id}`, {
      method: 'DELETE',
      token: tokenUserA,
    });
    assert.equal(delTopic.status, HTTP_STATUS.NO_CONTENT);

    // Ownership restriction: User B cannot read, update, delete, or add topics to User A's subject
    const crossGet = await apiRequest(`/${subjectId}`, { token: tokenUserB });
    assert.equal(crossGet.status, HTTP_STATUS.NOT_FOUND);
    assert.equal(crossGet.body.code, ERROR_CODES.SUBJECT_NOT_FOUND);

    const crossPatch = await apiRequest(`/${subjectId}`, {
      method: 'PATCH',
      token: tokenUserB,
      body: { name: 'Hijacked' },
    });
    assert.equal(crossPatch.status, HTTP_STATUS.NOT_FOUND);

    const crossDelete = await apiRequest(`/${subjectId}`, {
      method: 'DELETE',
      token: tokenUserB,
    });
    assert.equal(crossDelete.status, HTTP_STATUS.NOT_FOUND);

    const crossTopic = await apiRequest(`/${subjectId}/topics`, {
      method: 'POST',
      token: tokenUserB,
      body: { title: 'Unauthorized Topic' },
    });
    assert.equal(crossTopic.status, HTTP_STATUS.NOT_FOUND);
  });

  it('enforces Free active-subject quota on create and restore, and supports partial update + archive', async () => {
    const q1 = await apiRequest('', {
      method: 'POST',
      token: tokenQuotaUser,
      body: { name: 'Calculus I', code: 'MTH-101', targetHours: 4 },
    });
    assert.equal(q1.status, HTTP_STATUS.CREATED);

    const q2 = await apiRequest('', {
      method: 'POST',
      token: tokenQuotaUser,
      body: { name: 'Physics I', code: 'PHY-101', targetHours: 4 },
    });
    assert.equal(q2.status, HTTP_STATUS.CREATED);

    // 3rd active subject exceeds limit of 2 -> 403 QUOTA_EXCEEDED
    const q3Blocked = await apiRequest('', {
      method: 'POST',
      token: tokenQuotaUser,
      body: { name: 'Chemistry I', code: 'CHM-101', targetHours: 3 },
    });
    assert.equal(q3Blocked.status, HTTP_STATUS.FORBIDDEN);
    assert.equal(q3Blocked.body.code, ERROR_CODES.QUOTA_EXCEEDED);

    // Archive q2 -> frees a slot
    const archived = await apiRequest(`/${q2.body.data.id}`, {
      method: 'PATCH',
      token: tokenQuotaUser,
      body: { status: 'archived' },
    });
    assert.equal(archived.status, HTTP_STATUS.OK);
    assert.equal(archived.body.data.archived, true);
    assert.ok(archived.body.data.archived_at);
    assert.equal(archived.body.data.name, 'Physics I'); // preserved on partial update

    // Now Chemistry I succeeds
    const q3Allowed = await apiRequest('', {
      method: 'POST',
      token: tokenQuotaUser,
      body: { name: 'Chemistry I', code: 'CHM-101', targetHours: 3 },
    });
    assert.equal(q3Allowed.status, HTTP_STATUS.CREATED);

    // Trying to restore archived q2 while at limit (2/2) -> 403 QUOTA_EXCEEDED
    const restoreBlocked = await apiRequest(`/${q2.body.data.id}`, {
      method: 'PATCH',
      token: tokenQuotaUser,
      body: { archived: false },
    });
    assert.equal(restoreBlocked.status, HTTP_STATUS.FORBIDDEN);
    assert.equal(restoreBlocked.body.code, ERROR_CODES.QUOTA_EXCEEDED);
  });

  it('handles deletion safely when exams, tasks, or study sessions reference a subject (BR-07)', async () => {
    const osList = await apiRequest('?search=Operating', { token: tokenUserA });
    const osSubjectId = osList.body.data.subjects[0].id;

    // Operating Systems has 1 linked exam -> MUST block permanent deletion with 409 SUBJECT_CONFLICT
    const blockedDelete = await apiRequest(`/${osSubjectId}`, {
      method: 'DELETE',
      token: tokenUserA,
    });
    assert.equal(blockedDelete.status, HTTP_STATUS.CONFLICT);
    assert.equal(blockedDelete.body.code, ERROR_CODES.SUBJECT_CONFLICT);
    assert.equal(blockedDelete.body.details.linkedExamsCount, 1);

    // Database Systems: attach a task + study session (0 exams) -> deletion succeeds & preserves unlinked records
    const dbList = await apiRequest('?search=Database', { token: tokenUserA });
    const dbSubjectId = dbList.body.data.subjects[0].id;

    repository._state.tasks.push({
      id: 950,
      user_id: 401,
      subject_id: dbSubjectId,
      title: 'Normalization worksheet',
      status: 'pending',
    });
    repository._state.sessions.push({
      id: 750,
      user_id: 401,
      subject_id: dbSubjectId,
      title: 'SQL practice',
      starts_at: '2026-09-15T14:00:00.000Z',
      ends_at: '2026-09-15T15:00:00.000Z',
      planned_minutes: 60,
      actual_minutes: 60,
      status: 'completed',
    });

    const safeDelete = await apiRequest(`/${dbSubjectId}`, {
      method: 'DELETE',
      token: tokenUserA,
    });
    assert.equal(safeDelete.status, HTTP_STATUS.NO_CONTENT);

    // Verify historical task & session were preserved with subject_id = null
    const preservedTask = repository._state.tasks.find((t) => t.id === 950);
    const preservedSession = repository._state.sessions.find((s) => s.id === 750);
    assert.equal(preservedTask.subject_id, null);
    assert.equal(preservedSession.subject_id, null);

    // Verify subject no longer exists
    const afterDel = await apiRequest(`/${dbSubjectId}`, { token: tokenUserA });
    assert.equal(afterDel.status, HTTP_STATUS.NOT_FOUND);
  });

  it('returns sanitized 503 SERVICE_UNAVAILABLE on database connectivity failure', async () => {
    const failingService = createSubjectService({
      repository: {
        async findAllByUser() {
          const err = new Error('connect ECONNREFUSED 127.0.0.1:3306 SELECT * FROM subjects');
          err.code = 'ECONNREFUSED';
          throw err;
        },
        async countActiveByUser() {
          return 0;
        },
        async findSubjectQuotaForUser() {
          return { planCode: PLAN_CODES.FREE, limit: 6 };
        },
      },
      transactionRunner: async (work) => work(null),
    });

    const app = express();
    app.use(express.json());
    app.use(
      '/api/v1/subjects',
      createSubjectRouter({ controller: createSubjectController({ service: failingService }) })
    );
    app.use(errorHandler);

    const tempServer = await new Promise((resolve) => {
      const s = app.listen(0, '127.0.0.1', () => resolve(s));
    });

    try {
      const { port } = tempServer.address();
      const response = await fetch(`http://127.0.0.1:${port}/api/v1/subjects`, {
        headers: { Authorization: `Bearer ${tokenUserA}` },
      });
      const body = await response.json();
      assert.equal(response.status, HTTP_STATUS.SERVICE_UNAVAILABLE);
      assert.equal(body.code, ERROR_CODES.SERVICE_UNAVAILABLE);
      assert.ok(!JSON.stringify(body).includes('SELECT * FROM subjects'));
    } finally {
      await new Promise((resolve) => tempServer.close(resolve));
    }
  });
});
