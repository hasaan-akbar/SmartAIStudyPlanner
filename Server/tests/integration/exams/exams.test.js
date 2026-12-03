import assert from 'node:assert/strict';
import { after, before, describe, it } from 'node:test';
import express from 'express';
import { ERROR_CODES } from '../../../src/constants/errorCodes.js';
import { HTTP_STATUS } from '../../../src/constants/httpStatus.js';
import { ROLES } from '../../../src/constants/roles.js';
import { errorHandler } from '../../../src/middleware/errorHandler.js';
import { notFound } from '../../../src/middleware/notFound.js';
import { requestLogger } from '../../../src/middleware/requestLogger.js';
import {
  createExamController,
  createExamRouter,
} from '../../../src/modules/exams/exam.routes.js';
import { createExamService } from '../../../src/modules/exams/exam.service.js';
import { signAccessToken } from '../../../src/utils/tokenUtils.js';

/**
 * In-memory repository mirroring the exact `examRepository` MySQL contract
 * (joined subjects, topic prep counts, date-range filtering, and duplicate checks).
 */
function createInMemoryExamRepository() {
  let nextExamId = 1;
  const subjects = new Map();
  const exams = [];

  function hydrate(row) {
    if (!row) return null;
    const subj = subjects.get(Number(row.subject_id));
    if (!subj || Number(subj.user_id) !== Number(row.user_id)) return null;
    return {
      ...row,
      subject_name: subj.name,
      subject_code: subj.code,
      subject_color: subj.color,
      subject_status: subj.status,
      prep_total: subj.prep_total ?? 0,
      prep_done: subj.prep_done ?? 0,
    };
  }

  return {
    _state: { subjects, exams },

    seedSubject(subj) {
      subjects.set(Number(subj.id), { ...subj });
    },

    async findByIdForUser(examId, userId) {
      const found = exams.find(
        (e) => Number(e.id) === Number(examId) && Number(e.user_id) === Number(userId)
      );
      return hydrate(found || null);
    },

    async findOwnedSubject(subjectId, userId) {
      const subj = subjects.get(Number(subjectId));
      if (!subj || Number(subj.user_id) !== Number(userId)) return null;
      return subj;
    },

    async findDuplicateExam(userId, { subjectId, title, calendarDate, excludeId = null }) {
      return (
        exams.find((e) => {
          if (Number(e.user_id) !== Number(userId)) return false;
          if (Number(e.subject_id) !== Number(subjectId)) return false;
          if (excludeId !== null && Number(e.id) === Number(excludeId)) return false;
          const sameTitle = e.title.toLowerCase() === title.toLowerCase();
          const examDay = new Date(e.starts_at).toISOString().slice(0, 10);
          return sameTitle && examDay === calendarDate;
        }) || null
      );
    },

    async findAllForUser(
      userId,
      {
        range = 'all',
        subjectId = null,
        importance = null,
        dateFrom = null,
        dateTo = null,
        search = null,
        sortBy = 'starts_at',
        sortOrder = 'asc',
        page = 1,
        limit = 50,
        now = new Date(),
      } = {}
    ) {
      let filtered = exams
        .filter((e) => Number(e.user_id) === Number(userId))
        .map(hydrate)
        .filter(Boolean);

      if (subjectId !== null && subjectId !== undefined) {
        filtered = filtered.filter((e) => Number(e.subject_id) === Number(subjectId));
      }
      if (importance) {
        filtered = filtered.filter((e) => e.importance === importance);
      }

      const startOfTodayUtc = Date.UTC(
        now.getUTCFullYear(),
        now.getUTCMonth(),
        now.getUTCDate(),
        0,
        0,
        0,
        0
      );

      if (range === 'upcoming') {
        filtered = filtered.filter((e) => new Date(e.starts_at).getTime() >= startOfTodayUtc);
      } else if (range === 'past') {
        filtered = filtered.filter((e) => new Date(e.starts_at).getTime() < startOfTodayUtc);
      } else if (range === '7' || range === '14' || range === '30') {
        const days = Number(range);
        const endMs = startOfTodayUtc + (days + 1) * 24 * 60 * 60 * 1000 - 1;
        filtered = filtered.filter((e) => {
          const ts = new Date(e.starts_at).getTime();
          return ts >= startOfTodayUtc && ts <= endMs;
        });
      }

      if (dateFrom) {
        filtered = filtered.filter((e) => new Date(e.starts_at).getTime() >= dateFrom.getTime());
      }
      if (dateTo) {
        filtered = filtered.filter((e) => new Date(e.starts_at).getTime() <= dateTo.getTime());
      }
      if (search) {
        const q = search.toLowerCase();
        filtered = filtered.filter((e) =>
          [e.title, e.location, e.notes, e.subject_name, e.subject_code]
            .filter(Boolean)
            .join(' ')
            .toLowerCase()
            .includes(q)
        );
      }

      const dir = sortOrder === 'desc' ? -1 : 1;
      filtered.sort((a, b) => {
        if (sortBy === 'starts_at') {
          const diff = new Date(a.starts_at).getTime() - new Date(b.starts_at).getTime();
          return diff !== 0 ? diff * dir : a.id - b.id;
        }
        return String(a[sortBy] ?? '').localeCompare(String(b[sortBy] ?? '')) * dir || a.id - b.id;
      });

      const total = filtered.length;
      const offset = (page - 1) * limit;
      return { rows: filtered.slice(offset, offset + limit), total };
    },

    async findOverviewCounts(userId, now = new Date()) {
      const startOfTodayUtc = Date.UTC(
        now.getUTCFullYear(),
        now.getUTCMonth(),
        now.getUTCDate(),
        0,
        0,
        0,
        0
      );
      const imminentEndUtc = startOfTodayUtc + 15 * 24 * 60 * 60 * 1000 - 1;
      const owned = exams.filter((e) => Number(e.user_id) === Number(userId));

      let upcomingCount = 0;
      let pastCount = 0;
      let imminentCount = 0;

      for (const ex of owned) {
        const ts = new Date(ex.starts_at).getTime();
        if (ts < startOfTodayUtc) {
          pastCount += 1;
        } else {
          upcomingCount += 1;
          if (ts <= imminentEndUtc) imminentCount += 1;
        }
      }

      return {
        totalCount: owned.length,
        upcomingCount,
        pastCount,
        imminentCount,
      };
    },

    async createForUser(
      userId,
      { subject_id, title, starts_at, importance, location, notes, syllabus_topics }
    ) {
      const nowIso = new Date().toISOString();
      const created = {
        id: nextExamId++,
        user_id: userId,
        subject_id,
        title,
        starts_at: starts_at instanceof Date ? starts_at.toISOString() : starts_at,
        importance,
        location: location ?? null,
        notes: notes ?? null,
        syllabus_topics_json: JSON.stringify(syllabus_topics || []),
        created_at: nowIso,
        updated_at: nowIso,
      };
      exams.push(created);
      return hydrate(created);
    },

    async updateForUser(examId, userId, updates) {
      const target = exams.find(
        (e) => Number(e.id) === Number(examId) && Number(e.user_id) === Number(userId)
      );
      if (!target) return null;
      if (updates.subject_id !== undefined) target.subject_id = updates.subject_id;
      if (updates.title !== undefined) target.title = updates.title;
      if (updates.starts_at !== undefined) {
        target.starts_at =
          updates.starts_at instanceof Date ? updates.starts_at.toISOString() : updates.starts_at;
      }
      if (updates.importance !== undefined) target.importance = updates.importance;
      if (updates.location !== undefined) target.location = updates.location;
      if (updates.notes !== undefined) target.notes = updates.notes;
      if (updates.syllabus_topics !== undefined) {
        target.syllabus_topics_json = JSON.stringify(updates.syllabus_topics);
      }
      target.updated_at = new Date().toISOString();
      return hydrate(target);
    },

    async deleteForUser(examId, userId) {
      const idx = exams.findIndex(
        (e) => Number(e.id) === Number(examId) && Number(e.user_id) === Number(userId)
      );
      if (idx === -1) return 0;
      exams.splice(idx, 1);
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

describe('Module 06 — Exams & Deadlines Backend API', () => {
  let server;
  let baseUrl;
  let repository;
  let tokenUserA;
  let tokenUserB;
  const savedJwtSecret = process.env.JWT_SECRET;

  before(async () => {
    process.env.JWT_SECRET = 'module-06-exams-test-secret-key-at-least-32-chars!!';
    repository = createInMemoryExamRepository();

    // User A subjects (101 active, 102 active, 103 archived) & User B subject (201 active)
    repository.seedSubject({
      id: 101,
      user_id: 601,
      name: 'Operating Systems',
      code: 'CS-301',
      color: 'teal',
      status: 'active',
      prep_total: 8,
      prep_done: 5,
    });
    repository.seedSubject({
      id: 102,
      user_id: 601,
      name: 'Database Systems',
      code: 'CS-302',
      color: 'navy',
      status: 'active',
      prep_total: 4,
      prep_done: 2,
    });
    repository.seedSubject({
      id: 103,
      user_id: 601,
      name: 'Archived History',
      code: 'HIS-101',
      color: 'amber',
      status: 'archived',
    });
    repository.seedSubject({
      id: 201,
      user_id: 602,
      name: 'Linear Algebra',
      code: 'MTH-201',
      color: 'indigo',
      status: 'active',
    });

    tokenUserA = buildToken(601, 'examsA@example.edu');
    tokenUserB = buildToken(602, 'examsB@example.edu');

    const service = createExamService({
      repository,
      transactionRunner: async (work) => work(null),
      getNow: () => new Date('2026-09-16T12:00:00.000Z'),
    });

    const controller = createExamController({ service });
    const router = createExamRouter({ controller });

    const app = express();
    app.use(express.json({ limit: '1mb' }));
    app.use(requestLogger);
    app.use('/api/v1/exams', router);
    app.use(notFound);
    app.use(errorHandler);

    await new Promise((resolve) => {
      server = app.listen(0, '127.0.0.1', () => {
        const { port } = server.address();
        baseUrl = `http://127.0.0.1:${port}/api/v1/exams`;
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

  it('rejects unauthenticated requests across all exam routes with 401', async () => {
    const endpoints = [
      ['GET', ''],
      ['POST', ''],
      ['GET', '/1'],
      ['PATCH', '/1'],
      ['DELETE', '/1'],
    ];

    for (const [method, path] of endpoints) {
      const res = await apiRequest(path, { method, body: method === 'GET' ? undefined : {} });
      assert.equal(res.status, HTTP_STATUS.UNAUTHORIZED, `Expected 401 for ${method} ${path}`);
      assert.equal(res.body.code, ERROR_CODES.UNAUTHORIZED);
    }
  });

  it('rejects invalid calendar dates, out-of-range years, bad importance, and unauthorized/archived subjects', async () => {
    const bad = await apiRequest('', {
      method: 'POST',
      token: tokenUserA,
      body: {
        title: 'X',
        subject_id: 'abc',
        examDate: '2026-02-30',
        examTime: '09:00',
        importance: 'pop-surprise',
        location: 'L'.repeat(130),
      },
    });
    assert.equal(bad.status, HTTP_STATUS.BAD_REQUEST);
    assert.equal(bad.body.code, ERROR_CODES.VALIDATION_ERROR);
    assert.ok(bad.body.details.title);
    assert.ok(bad.body.details.subject_id);
    assert.ok(bad.body.details.starts_at);
    assert.ok(bad.body.details.importance);
    assert.ok(bad.body.details.location);

    // Reject foreign subject ownership (201 belongs to User B)
    const foreignSubj = await apiRequest('', {
      method: 'POST',
      token: tokenUserA,
      body: {
        title: 'Midterm Exam',
        subject_id: 201,
        starts_at: '2026-09-25T09:00:00.000Z',
      },
    });
    assert.equal(foreignSubj.status, HTTP_STATUS.NOT_FOUND);
    assert.equal(foreignSubj.body.code, ERROR_CODES.SUBJECT_NOT_FOUND);

    // Reject archived subject assignment (103 is archived)
    const archivedSubj = await apiRequest('', {
      method: 'POST',
      token: tokenUserA,
      body: {
        title: 'History Midterm',
        subject_id: 103,
        starts_at: '2026-09-25T09:00:00.000Z',
      },
    });
    assert.equal(archivedSubj.status, HTTP_STATUS.CONFLICT);
    assert.equal(archivedSubj.body.code, ERROR_CODES.SUBJECT_CONFLICT);
  });

  it('creates upcoming and past exams consistently, prevents duplicates, and supports detail/update', async () => {
    // Imminent upcoming exam (+4 days: 2026-09-20)
    const imminent = await apiRequest('', {
      method: 'POST',
      token: tokenUserA,
      body: {
        title: 'OS Midterm Exam',
        subject_id: 101,
        starts_at: '2026-09-20T09:00:00.000Z',
        importance: 'Midterm · High',
        location: 'Auditorium B',
        notes: 'Covers chapters 1-5',
        syllabus_topics: ['Processes', 'Threads', 'processes', 'Deadlocks'],
      },
    });
    assert.equal(imminent.status, HTTP_STATUS.CREATED);
    assert.equal(imminent.body.data.days_remaining, 4);
    assert.equal(imminent.body.data.is_past, false);
    assert.equal(imminent.body.data.is_imminent, true);
    assert.equal(imminent.body.data.status, 'upcoming');
    assert.equal(imminent.body.data.exam_type, 'midterm');
    assert.deepEqual(imminent.body.data.syllabus_topics, ['Processes', 'Threads', 'Deadlocks']);
    assert.equal(imminent.body.data.prep_done, 5);
    assert.equal(imminent.body.data.prep_total, 8);

    // Duplicate exam (same user, subject, title, date) -> 409 DUPLICATE_EXAM
    const dup = await apiRequest('', {
      method: 'POST',
      token: tokenUserA,
      body: {
        title: 'os midterm exam',
        subject_id: 101,
        starts_at: '2026-09-20T14:00:00.000Z',
      },
    });
    assert.equal(dup.status, HTTP_STATUS.CONFLICT);
    assert.equal(dup.body.code, ERROR_CODES.DUPLICATE_EXAM);

    // Past exam (-5 days: 2026-09-11)
    const pastExam = await apiRequest('', {
      method: 'POST',
      token: tokenUserA,
      body: {
        title: 'SQL Quiz 1',
        subject_id: 102,
        starts_at: '2026-09-11T10:30:00.000Z',
        importance: 'quiz',
        location: 'Room 204',
      },
    });
    assert.equal(pastExam.status, HTTP_STATUS.CREATED);
    assert.equal(pastExam.body.data.days_remaining, -5);
    assert.equal(pastExam.body.data.is_past, true);
    assert.equal(pastExam.body.data.is_imminent, false);
    assert.equal(pastExam.body.data.status, 'past');
    assert.equal(pastExam.body.data.importance, 'Quiz · Standard');
    assert.equal(pastExam.body.data.exam_type, 'quiz');

    // Future final exam using separate examDate + examTime (+34 days: 2026-10-20)
    const finalExam = await apiRequest('', {
      method: 'POST',
      token: tokenUserA,
      body: {
        title: 'Database Final Exam',
        subject_id: 102,
        examDate: '2026-10-20',
        examTime: '14:30',
        type: 'final',
        location: 'Main Hall',
      },
    });
    assert.equal(finalExam.status, HTTP_STATUS.CREATED);
    assert.equal(finalExam.body.data.importance, 'Final · High');
    assert.equal(finalExam.body.data.exam_type, 'final');
    assert.equal(finalExam.body.data.starts_at, '2026-10-20T14:30:00.000Z');

    // Partial update preserves untouched fields
    const patched = await apiRequest(`/${imminent.body.data.id}`, {
      method: 'PATCH',
      token: tokenUserA,
      body: { location: 'Hall C - Seat 14' },
    });
    assert.equal(patched.status, HTTP_STATUS.OK);
    assert.equal(patched.body.data.location, 'Hall C - Seat 14');
    assert.equal(patched.body.data.title, 'OS Midterm Exam');
    assert.equal(patched.body.data.notes, 'Covers chapters 1-5');
  });

  it('supports date-range, subject, exam-type, search filtering, sorting, and pagination', async () => {
    // Reject inverted date range & invalid sortBy
    const badRange = await apiRequest('?dateFrom=2026-10-30&dateTo=2026-10-01&sortBy=DROP', {
      token: tokenUserA,
    });
    assert.equal(badRange.status, HTTP_STATUS.BAD_REQUEST);
    assert.ok(badRange.body.details.dateTo);
    assert.ok(badRange.body.details.sortBy);

    // Upcoming exams only (2 upcoming: OS Midterm + Database Final)
    const upcoming = await apiRequest('?range=upcoming', { token: tokenUserA });
    assert.equal(upcoming.status, HTTP_STATUS.OK);
    assert.equal(upcoming.body.data.exams.length, 2);
    assert.equal(upcoming.body.data.exams[0].title, 'OS Midterm Exam');
    assert.equal(upcoming.body.data.exams[1].title, 'Database Final Exam');
    assert.equal(upcoming.body.data.summary.totalCount, 3);
    assert.equal(upcoming.body.data.summary.upcomingCount, 2);
    assert.equal(upcoming.body.data.summary.pastCount, 1);
    assert.equal(upcoming.body.data.summary.imminentCount, 1);

    // Past exams only
    const past = await apiRequest('?range=past', { token: tokenUserA });
    assert.equal(past.body.data.exams.length, 1);
    assert.equal(past.body.data.exams[0].title, 'SQL Quiz 1');

    // Next 7 days only
    const next7 = await apiRequest('?range=7', { token: tokenUserA });
    assert.equal(next7.body.data.exams.length, 1);
    assert.equal(next7.body.data.exams[0].title, 'OS Midterm Exam');

    // Custom dateFrom / dateTo window
    const customRange = await apiRequest('?dateFrom=2026-10-01&dateTo=2026-10-31', {
      token: tokenUserA,
    });
    assert.equal(customRange.body.data.exams.length, 1);
    assert.equal(customRange.body.data.exams[0].title, 'Database Final Exam');

    // Filter by subjectId + exam type
    const byType = await apiRequest('?subjectId=102&type=final', { token: tokenUserA });
    assert.equal(byType.body.data.exams.length, 1);
    assert.equal(byType.body.data.exams[0].exam_type, 'final');

    // Pagination
    const page1 = await apiRequest('?page=1&limit=2&sortBy=starts_at&sortOrder=asc', {
      token: tokenUserA,
    });
    assert.equal(page1.body.data.exams.length, 2);
    assert.equal(page1.body.data.pagination.total, 3);
    assert.equal(page1.body.data.pagination.totalPages, 2);
    assert.equal(page1.body.data.pagination.hasNextPage, true);

    const page2 = await apiRequest('?page=2&limit=2&sortBy=starts_at&sortOrder=asc', {
      token: tokenUserA,
    });
    assert.equal(page2.body.data.exams.length, 1);
    assert.equal(page2.body.data.pagination.hasNextPage, false);
    assert.equal(page2.body.data.pagination.hasPrevPage, true);
  });

  it('prevents cross-user access and supports clean exam deletion', async () => {
    // User B cannot view, edit, or delete User A's exam #1
    const crossGet = await apiRequest('/1', { token: tokenUserB });
    assert.equal(crossGet.status, HTTP_STATUS.NOT_FOUND);
    assert.equal(crossGet.body.code, ERROR_CODES.EXAM_NOT_FOUND);

    const crossPatch = await apiRequest('/1', {
      method: 'PATCH',
      token: tokenUserB,
      body: { title: 'Hijacked Exam' },
    });
    assert.equal(crossPatch.status, HTTP_STATUS.NOT_FOUND);

    const crossDelete = await apiRequest('/1', { method: 'DELETE', token: tokenUserB });
    assert.equal(crossDelete.status, HTTP_STATUS.NOT_FOUND);

    // User A deletes exam #2 cleanly
    const deleted = await apiRequest('/2', { method: 'DELETE', token: tokenUserA });
    assert.equal(deleted.status, HTTP_STATUS.NO_CONTENT);

    const checkDeleted = await apiRequest('/2', { token: tokenUserA });
    assert.equal(checkDeleted.status, HTTP_STATUS.NOT_FOUND);
  });

  it('returns sanitized 503 SERVICE_UNAVAILABLE on database failure without leaking SQL', async () => {
    const failingService = createExamService({
      repository: {
        async findAllForUser() {
          const err = new Error('connect ECONNREFUSED 127.0.0.1:3306 SELECT * FROM exams');
          err.code = 'ECONNREFUSED';
          throw err;
        },
        async findOverviewCounts() {
          return {};
        },
      },
      transactionRunner: async (work) => work(null),
    });

    const app = express();
    app.use(express.json());
    app.use(
      '/api/v1/exams',
      createExamRouter({ controller: createExamController({ service: failingService }) })
    );
    app.use(errorHandler);

    const tempServer = await new Promise((resolve) => {
      const s = app.listen(0, '127.0.0.1', () => resolve(s));
    });

    try {
      const { port } = tempServer.address();
      const response = await fetch(`http://127.0.0.1:${port}/api/v1/exams`, {
        headers: { Authorization: `Bearer ${tokenUserA}` },
      });
      const body = await response.json();
      assert.equal(response.status, HTTP_STATUS.SERVICE_UNAVAILABLE);
      assert.equal(body.code, ERROR_CODES.SERVICE_UNAVAILABLE);
      assert.ok(!JSON.stringify(body).includes('SELECT * FROM exams'));
    } finally {
      await new Promise((resolve) => tempServer.close(resolve));
    }
  });
});
