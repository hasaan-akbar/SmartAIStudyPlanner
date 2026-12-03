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
  createTaskController,
  createTaskRouter,
} from '../../../src/modules/tasks/task.routes.js';
import { createTaskService } from '../../../src/modules/tasks/task.service.js';
import { signAccessToken } from '../../../src/utils/tokenUtils.js';

const PRIORITY_RANK = { low: 1, medium: 2, high: 3 };
const STATUS_RANK = { pending: 1, in_progress: 2, completed: 3 };

/**
 * In-memory repository implementing the exact `taskRepository` MySQL contract
 * (including joined subjects, archived/deleted subject scenarios, subtasks, linked sessions, and quotas).
 */
function createInMemoryTaskRepository() {
  let nextTaskId = 1;
  let nextSubtaskId = 1;

  const subjects = new Map();
  const tasks = [];
  const subtasks = [];
  const sessions = [];
  const quotasByUser = new Map();

  function hydrateWithSubject(row) {
    if (!row) return null;
    const subj =
      row.subject_id !== null && row.subject_id !== undefined
        ? subjects.get(Number(row.subject_id))
        : null;
    const ownedSubj = subj && Number(subj.user_id) === Number(row.user_id) ? subj : null;

    return {
      ...row,
      subject_name: ownedSubj ? ownedSubj.name : null,
      subject_code: ownedSubj ? ownedSubj.code : null,
      subject_color: ownedSubj ? ownedSubj.color : null,
      subject_status: ownedSubj ? ownedSubj.status : null,
    };
  }

  return {
    _state: { subjects, tasks, subtasks, sessions, quotasByUser },

    seedSubject(subject) {
      subjects.set(Number(subject.id), { ...subject });
    },

    setQuota(userId, { planCode, limit }) {
      quotasByUser.set(userId, { planCode, limit });
    },

    async findByIdForUser(taskId, userId) {
      const found = tasks.find(
        (t) => Number(t.id) === Number(taskId) && Number(t.user_id) === Number(userId)
      );
      return hydrateWithSubject(found || null);
    },

    async findOwnedSubject(subjectId, userId) {
      const subj = subjects.get(Number(subjectId));
      if (!subj || Number(subj.user_id) !== Number(userId)) return null;
      return subj;
    },

    async findAllForUser(
      userId,
      {
        status = 'all',
        priority = 'all',
        subjectId = null,
        unassignedOnly = false,
        dueFilter = 'all',
        dueFrom = null,
        dueTo = null,
        search = null,
        sortBy = 'due_at',
        sortOrder = 'asc',
        page = 1,
        limit = 50,
        now = new Date(),
      } = {}
    ) {
      let filtered = tasks
        .filter((t) => Number(t.user_id) === Number(userId))
        .map(hydrateWithSubject);

      if (status && status !== 'all') {
        filtered = filtered.filter((t) => t.status === status);
      }
      if (priority && priority !== 'all') {
        filtered = filtered.filter((t) => t.priority === priority);
      }
      if (unassignedOnly) {
        filtered = filtered.filter((t) => t.subject_id === null || t.subject_id === undefined);
      } else if (subjectId !== null && subjectId !== undefined) {
        filtered = filtered.filter((t) => Number(t.subject_id) === Number(subjectId));
      }

      const nowMs = now.getTime();
      if (dueFilter === 'overdue') {
        filtered = filtered.filter(
          (t) => t.status !== 'completed' && t.due_at && new Date(t.due_at).getTime() < nowMs
        );
      } else if (dueFilter === 'week') {
        const weekEnd = nowMs + 7 * 24 * 60 * 60 * 1000;
        filtered = filtered.filter(
          (t) =>
            t.status !== 'completed' &&
            t.due_at &&
            new Date(t.due_at).getTime() >= nowMs &&
            new Date(t.due_at).getTime() <= weekEnd
        );
      } else if (dueFilter === 'upcoming') {
        filtered = filtered.filter(
          (t) => t.status !== 'completed' && t.due_at && new Date(t.due_at).getTime() >= nowMs
        );
      }

      if (dueFrom) {
        filtered = filtered.filter(
          (t) => t.due_at && new Date(t.due_at).getTime() >= dueFrom.getTime()
        );
      }
      if (dueTo) {
        filtered = filtered.filter(
          (t) => t.due_at && new Date(t.due_at).getTime() <= dueTo.getTime()
        );
      }
      if (search) {
        const q = search.toLowerCase();
        filtered = filtered.filter((t) =>
          [t.title, t.description, t.subject_name, t.subject_code]
            .filter(Boolean)
            .join(' ')
            .toLowerCase()
            .includes(q)
        );
      }

      const dir = sortOrder === 'desc' ? -1 : 1;
      filtered.sort((a, b) => {
        if (sortBy === 'due_at') {
          const aNull = a.due_at ? 0 : 1;
          const bNull = b.due_at ? 0 : 1;
          if (aNull !== bNull) return aNull - bNull;
          if (a.due_at && b.due_at) {
            const diff = new Date(a.due_at).getTime() - new Date(b.due_at).getTime();
            if (diff !== 0) return diff * dir;
          }
          return b.id - a.id;
        }
        if (sortBy === 'priority') {
          const diff = (PRIORITY_RANK[a.priority] || 0) - (PRIORITY_RANK[b.priority] || 0);
          return diff !== 0 ? diff * dir : b.id - a.id;
        }
        if (sortBy === 'status') {
          const diff = (STATUS_RANK[a.status] || 0) - (STATUS_RANK[b.status] || 0);
          return diff !== 0 ? diff * dir : b.id - a.id;
        }
        if (sortBy === 'estimated_minutes') {
          const diff = a.estimated_minutes - b.estimated_minutes;
          return diff !== 0 ? diff * dir : b.id - a.id;
        }
        return String(a[sortBy] ?? '').localeCompare(String(b[sortBy] ?? '')) * dir || b.id - a.id;
      });

      const total = filtered.length;
      const offset = (page - 1) * limit;
      return { rows: filtered.slice(offset, offset + limit), total };
    },

    async findSummaryForUser(userId, now = new Date()) {
      const owned = tasks.filter((t) => Number(t.user_id) === Number(userId));
      let pendingCount = 0;
      let inProgressCount = 0;
      let completedCount = 0;
      let overdueCount = 0;

      for (const t of owned) {
        if (t.status === 'completed') {
          completedCount += 1;
        } else {
          if (t.status === 'in_progress') inProgressCount += 1;
          else pendingCount += 1;
          if (t.due_at && new Date(t.due_at).getTime() < now.getTime()) {
            overdueCount += 1;
          }
        }
      }

      return {
        totalCount: owned.length,
        activeCount: pendingCount + inProgressCount,
        pendingCount,
        inProgressCount,
        completedCount,
        overdueCount,
      };
    },

    async countActiveTasksForUser(userId) {
      return tasks.filter((t) => Number(t.user_id) === Number(userId) && t.status !== 'completed')
        .length;
    },

    async findTaskQuotaForUser(userId) {
      return quotasByUser.get(userId) || { planCode: PLAN_CODES.FREE, limit: 50 };
    },

    async createForUser(
      userId,
      { subject_id, title, description, due_at, priority, estimated_minutes, status, completed_at }
    ) {
      const nowIso = new Date().toISOString();
      const created = {
        id: nextTaskId++,
        user_id: userId,
        subject_id: subject_id ?? null,
        title,
        description: description ?? null,
        due_at: due_at instanceof Date ? due_at.toISOString() : due_at ?? null,
        priority,
        estimated_minutes,
        status,
        completed_at: completed_at instanceof Date ? completed_at.toISOString() : completed_at ?? null,
        created_at: nowIso,
        updated_at: nowIso,
      };
      tasks.push(created);
      return hydrateWithSubject(created);
    },

    async updateForUser(taskId, userId, updates) {
      const target = tasks.find(
        (t) => Number(t.id) === Number(taskId) && Number(t.user_id) === Number(userId)
      );
      if (!target) return null;
      for (const [key, val] of Object.entries(updates)) {
        if (val !== undefined) {
          target[key] = val instanceof Date ? val.toISOString() : val;
        }
      }
      target.updated_at = new Date().toISOString();
      return hydrateWithSubject(target);
    },

    async updateStatusForUser(taskId, userId, { status, completedAt }) {
      const target = tasks.find(
        (t) => Number(t.id) === Number(taskId) && Number(t.user_id) === Number(userId)
      );
      if (!target) return null;
      target.status = status;
      target.completed_at = completedAt instanceof Date ? completedAt.toISOString() : completedAt ?? null;
      target.updated_at = new Date().toISOString();
      return hydrateWithSubject(target);
    },

    async unlinkSessionsForTask(taskId, userId) {
      for (const sess of sessions) {
        if (Number(sess.task_id) === Number(taskId) && Number(sess.user_id) === Number(userId)) {
          sess.task_id = null;
        }
      }
    },

    async deleteForUser(taskId, userId) {
      const idx = tasks.findIndex(
        (t) => Number(t.id) === Number(taskId) && Number(t.user_id) === Number(userId)
      );
      if (idx === -1) return 0;
      tasks.splice(idx, 1);
      for (let i = subtasks.length - 1; i >= 0; i -= 1) {
        if (Number(subtasks[i].task_id) === Number(taskId)) {
          subtasks.splice(i, 1);
        }
      }
      return 1;
    },

    async findSubtasksByTask(taskId) {
      return subtasks
        .filter((st) => Number(st.task_id) === Number(taskId))
        .sort((a, b) => a.sort_order - b.sort_order || a.id - b.id);
    },

    async findSubtasksByTaskIds(taskIds) {
      const idSet = new Set(taskIds.map(Number));
      return subtasks
        .filter((st) => idSet.has(Number(st.task_id)))
        .sort((a, b) => a.task_id - b.task_id || a.sort_order - b.sort_order || a.id - b.id);
    },

    async syncSubtasks(taskId, incoming) {
      for (let i = subtasks.length - 1; i >= 0; i -= 1) {
        if (Number(subtasks[i].task_id) === Number(taskId)) {
          subtasks.splice(i, 1);
        }
      }
      if (Array.isArray(incoming)) {
        incoming.forEach((st, idx) => {
          subtasks.push({
            id: nextSubtaskId++,
            task_id: Number(taskId),
            title: st.title,
            is_completed: st.is_completed ? 1 : 0,
            sort_order: st.sort_order ?? idx,
          });
        });
      }
      return this.findSubtasksByTask(taskId);
    },

    async toggleSubtask(subtaskId, taskId, isCompleted) {
      const found = subtasks.find(
        (st) => Number(st.id) === Number(subtaskId) && Number(st.task_id) === Number(taskId)
      );
      if (!found) return null;
      found.is_completed = isCompleted ? 1 : 0;
      return found;
    },

    async findStudySessionsByTask(taskId, userId) {
      return sessions.filter(
        (s) => Number(s.task_id) === Number(taskId) && Number(s.user_id) === Number(userId)
      );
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

describe('Module 05 — Task Management & Subtasks Backend API', () => {
  let server;
  let baseUrl;
  let repository;
  let currentNowMs;
  let tokenUserA;
  let tokenUserB;
  let tokenQuotaUser;
  const savedJwtSecret = process.env.JWT_SECRET;

  before(async () => {
    process.env.JWT_SECRET = 'module-05-tasks-test-secret-key-at-least-32-chars!!';
    currentNowMs = Date.parse('2026-09-16T12:00:00.000Z');

    repository = createInMemoryTaskRepository();
    repository.setQuota(501, { planCode: PLAN_CODES.FREE, limit: 50 });
    repository.setQuota(502, { planCode: PLAN_CODES.PREMIUM_MONTHLY, limit: null });
    repository.setQuota(503, { planCode: PLAN_CODES.FREE, limit: 2 });

    // Seed owned subjects for User A (10 = active, 11 = archived) and User B (20 = active)
    repository.seedSubject({
      id: 10,
      user_id: 501,
      name: 'Operating Systems',
      code: 'CS-301',
      color: 'teal',
      status: 'active',
    });
    repository.seedSubject({
      id: 11,
      user_id: 501,
      name: 'Legacy Compiler Lab',
      code: 'CS-299',
      color: 'navy',
      status: 'archived',
    });
    repository.seedSubject({
      id: 12,
      user_id: 501,
      name: 'Database Systems',
      code: 'CS-302',
      color: 'amber',
      status: 'active',
    });
    repository.seedSubject({
      id: 20,
      user_id: 502,
      name: 'Machine Learning',
      code: 'AI-401',
      color: 'indigo',
      status: 'active',
    });

    tokenUserA = buildToken(501, 'tasksA@example.edu');
    tokenUserB = buildToken(502, 'tasksB@example.edu');
    tokenQuotaUser = buildToken(503, 'tasksQuota@example.edu');

    const service = createTaskService({
      repository,
      transactionRunner: async (work) => work(null),
      getNow: () => new Date(currentNowMs),
    });

    const controller = createTaskController({ service });
    const router = createTaskRouter({ controller });

    const app = express();
    app.use(express.json({ limit: '1mb' }));
    app.use(requestLogger);
    app.use('/api/v1/tasks', router);
    app.use(notFound);
    app.use(errorHandler);

    await new Promise((resolve) => {
      server = app.listen(0, '127.0.0.1', () => {
        const { port } = server.address();
        baseUrl = `http://127.0.0.1:${port}/api/v1/tasks`;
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

  it('rejects unauthenticated requests across all task and subtask routes with 401', async () => {
    const endpoints = [
      ['GET', ''],
      ['POST', ''],
      ['GET', '/1'],
      ['PATCH', '/1'],
      ['PATCH', '/1/status'],
      ['DELETE', '/1'],
      ['GET', '/1/subtasks'],
      ['PATCH', '/1/subtasks/1'],
    ];

    for (const [method, path] of endpoints) {
      const res = await apiRequest(path, { method, body: method === 'GET' ? undefined : {} });
      assert.equal(res.status, HTTP_STATUS.UNAUTHORIZED, `Expected 401 for ${method} ${path}`);
      assert.equal(res.body.code, ERROR_CODES.UNAUTHORIZED);
    }
  });

  it('validates due dates, status allowlists, durations, and subject ownership on create', async () => {
    // Invalid calendar date (Feb 30), invalid status ('overdue'), invalid duration
    const bad = await apiRequest('', {
      method: 'POST',
      token: tokenUserA,
      body: {
        title: 'A',
        due_at: '2026-02-30T10:00:00Z',
        priority: 'critical',
        estimated_minutes: 999,
        status: 'overdue',
      },
    });
    assert.equal(bad.status, HTTP_STATUS.BAD_REQUEST);
    assert.equal(bad.body.code, ERROR_CODES.VALIDATION_ERROR);
    assert.ok(bad.body.details.title);
    assert.ok(bad.body.details.due_at);
    assert.ok(bad.body.details.priority);
    assert.ok(bad.body.details.estimated_minutes);
    assert.ok(bad.body.details.status);

    // Reject associating a task with another user's subject (20 belongs to User B)
    const foreignSubject = await apiRequest('', {
      method: 'POST',
      token: tokenUserA,
      body: {
        title: 'Cross-user subject probe',
        subject_id: 20,
      },
    });
    assert.equal(foreignSubject.status, HTTP_STATUS.NOT_FOUND);
    assert.equal(foreignSubject.body.code, ERROR_CODES.SUBJECT_NOT_FOUND);

    // Reject assigning a new task to an archived subject (11 is archived)
    const archivedSubject = await apiRequest('', {
      method: 'POST',
      token: tokenUserA,
      body: {
        title: 'Task for archived course',
        subject_id: 11,
      },
    });
    assert.equal(archivedSubject.status, HTTP_STATUS.CONFLICT);
    assert.equal(archivedSubject.body.code, ERROR_CODES.SUBJECT_CONFLICT);
  });

  it('creates tasks with subtasks, derives overdue/progress dynamically, and transitions status cleanly', async () => {
    // 1. Overdue pending task with 2 subtasks (1 done -> 50% progress)
    const t1 = await apiRequest('', {
      method: 'POST',
      token: tokenUserA,
      body: {
        title: 'Implement Thread Scheduler',
        description: 'Build round-robin and priority queues in C',
        subject_id: 10,
        due_at: '2026-09-14T23:59:00.000Z', // 2 days before currentNowMs
        priority: 'high',
        estimated_minutes: 120,
        status: 'pending',
        subtasks: [
          { title: 'Write queue data structure', is_completed: true, sort_order: 0 },
          { title: 'Add preemption timer', is_completed: false, sort_order: 1 },
        ],
      },
    });
    assert.equal(t1.status, HTTP_STATUS.CREATED);
    assert.equal(t1.body.data.status, 'pending'); // NOT silently mutated to overdue!
    assert.equal(t1.body.data.is_overdue, true);
    assert.equal(t1.body.data.subtasks_total, 2);
    assert.equal(t1.body.data.subtasks_completed, 1);
    assert.equal(t1.body.data.progress_percent, 50);
    assert.equal(t1.body.data.subject_code, 'CS-301');

    // Toggle second subtask via nested endpoint -> progress reaches 100%
    const secondSubtaskId = t1.body.data.subtasks[1].id;
    const toggledSubtask = await apiRequest(`/${t1.body.data.id}/subtasks/${secondSubtaskId}`, {
      method: 'PATCH',
      token: tokenUserA,
      body: { is_completed: true },
    });
    assert.equal(toggledSubtask.status, HTTP_STATUS.OK);
    assert.equal(toggledSubtask.body.data.is_completed, true);

    const detail = await apiRequest(`/${t1.body.data.id}`, { token: tokenUserA });
    assert.equal(detail.body.data.subtasks_completed, 2);
    assert.equal(detail.body.data.progress_percent, 100);

    // Transition to completed -> sets completed_at and clears is_overdue
    const completed = await apiRequest(`/${t1.body.data.id}/status`, {
      method: 'PATCH',
      token: tokenUserA,
      body: { status: 'completed' },
    });
    assert.equal(completed.status, HTTP_STATUS.OK);
    assert.equal(completed.body.data.status, 'completed');
    assert.equal(completed.body.data.is_completed, true);
    assert.equal(completed.body.data.is_overdue, false);
    assert.equal(completed.body.data.completed_at, '2026-09-16T12:00:00.000Z');

    // Reopen task back to pending -> clears completed_at and restores dynamic is_overdue: true
    const reopened = await apiRequest(`/${t1.body.data.id}/status`, {
      method: 'PATCH',
      token: tokenUserA,
      body: { status: 'pending' },
    });
    assert.equal(reopened.status, HTTP_STATUS.OK);
    assert.equal(reopened.body.data.status, 'pending');
    assert.equal(reopened.body.data.completed_at, null);
    assert.equal(reopened.body.data.is_overdue, true);

    // Reject invalid status transition payload
    const badStatus = await apiRequest(`/${t1.body.data.id}/status`, {
      method: 'PATCH',
      token: tokenUserA,
      body: { status: 'overdue' },
    });
    assert.equal(badStatus.status, HTTP_STATUS.BAD_REQUEST);
  });

  it('supports filtering (subject, priority, status, due date, search), sorting, and pagination', async () => {
    // Seed additional tasks for User A
    await apiRequest('', {
      method: 'POST',
      token: tokenUserA,
      body: {
        title: 'B+ Tree Indexing Lab',
        subject_id: 12,
        due_at: '2026-09-19T18:00:00.000Z', // due within 7 days
        priority: 'medium',
        estimated_minutes: 90,
        status: 'in_progress',
      },
    });
    await apiRequest('', {
      method: 'POST',
      token: tokenUserA,
      body: {
        title: 'Read Memory Virtualization Paper',
        subject_id: 10,
        due_at: '2026-10-05T12:00:00.000Z',
        priority: 'low',
        estimated_minutes: 45,
        status: 'completed',
      },
    });
    await apiRequest('', {
      method: 'POST',
      token: tokenUserA,
      body: {
        title: 'Organize Semester Notes',
        subject_id: null,
        due_at: null,
        priority: 'low',
        estimated_minutes: 30,
        status: 'pending',
      },
    });

    // Reject invalid sortBy & dueTo < dueFrom
    const badQuery = await apiRequest(
      '?sortBy=DROP_TABLE&dueFrom=2026-10-10&dueTo=2026-10-01',
      { token: tokenUserA }
    );
    assert.equal(badQuery.status, HTTP_STATUS.BAD_REQUEST);
    assert.ok(badQuery.body.details.sortBy);
    assert.ok(badQuery.body.details.dueTo);

    // Filter by due=overdue
    const overdue = await apiRequest('?due=overdue', { token: tokenUserA });
    assert.equal(overdue.status, HTTP_STATUS.OK);
    assert.equal(overdue.body.data.tasks.length, 1);
    assert.equal(overdue.body.data.tasks[0].title, 'Implement Thread Scheduler');

    // Filter by due=week & subjectId=12
    const dueWeek = await apiRequest('?due=week&subjectId=12', { token: tokenUserA });
    assert.equal(dueWeek.body.data.tasks.length, 1);
    assert.equal(dueWeek.body.data.tasks[0].title, 'B+ Tree Indexing Lab');

    // Filter by unassigned subject
    const unassigned = await apiRequest('?subjectId=unassigned', { token: tokenUserA });
    assert.equal(unassigned.body.data.tasks.length, 1);
    assert.equal(unassigned.body.data.tasks[0].subject_label, 'General');

    // Sort by priority-desc and paginate limit=2
    const page1 = await apiRequest('?sortBy=priority-desc&page=1&limit=2', { token: tokenUserA });
    assert.equal(page1.body.data.tasks.length, 2);
    assert.equal(page1.body.data.tasks[0].priority, 'high');
    assert.equal(page1.body.data.tasks[1].priority, 'medium');
    assert.equal(page1.body.data.pagination.total, 4);
    assert.equal(page1.body.data.pagination.totalPages, 2);
    assert.equal(page1.body.data.pagination.hasNextPage, true);
    assert.equal(page1.body.data.summary.overdueCount, 1);
    assert.equal(page1.body.data.summary.completedCount, 1);

    const page2 = await apiRequest('?sortBy=priority-desc&page=2&limit=2', { token: tokenUserA });
    assert.equal(page2.body.data.tasks.length, 2);
    assert.equal(page2.body.data.pagination.hasNextPage, false);
    assert.equal(page2.body.data.pagination.hasPrevPage, true);
  });

  it('handles tasks whose associated subject is later archived or deleted cleanly', async () => {
    // Archive subject 12 (Database Systems) AFTER a task was already linked to it
    repository._state.subjects.get(12).status = 'archived';

    const listWithArchived = await apiRequest('?subjectId=12', { token: tokenUserA });
    assert.equal(listWithArchived.status, HTTP_STATUS.OK);
    const dbTask = listWithArchived.body.data.tasks[0];
    assert.equal(dbTask.subject_archived, true);
    assert.equal(dbTask.subject_status, 'archived');

    // Updating the existing task while keeping its already-linked archived subject MUST succeed
    const patchArchivedSubjectTask = await apiRequest(`/${dbTask.id}`, {
      method: 'PATCH',
      token: tokenUserA,
      body: { title: 'B+ Tree Indexing Lab (Updated)', subject_id: 12 },
    });
    assert.equal(patchArchivedSubjectTask.status, HTTP_STATUS.OK);
    assert.equal(patchArchivedSubjectTask.body.data.title, 'B+ Tree Indexing Lab (Updated)');

    // Simulate subject deletion (ON DELETE SET NULL sets task.subject_id = null)
    const rawTask = repository._state.tasks.find((t) => t.id === dbTask.id);
    rawTask.subject_id = null;

    const afterSubjectDeleted = await apiRequest(`/${dbTask.id}`, { token: tokenUserA });
    assert.equal(afterSubjectDeleted.status, HTTP_STATUS.OK);
    assert.equal(afterSubjectDeleted.body.data.subject_id, null);
    assert.equal(afterSubjectDeleted.body.data.subject, null);
    assert.equal(afterSubjectDeleted.body.data.subject_label, 'General');
  });

  it('enforces Free active-task quota, cross-user ownership, and safe session unlinking on delete', async () => {
    // Quota user has limit = 2 active tasks
    const q1 = await apiRequest('', {
      method: 'POST',
      token: tokenQuotaUser,
      body: { title: 'Quota Task 1' },
    });
    assert.equal(q1.status, HTTP_STATUS.CREATED);

    const q2 = await apiRequest('', {
      method: 'POST',
      token: tokenQuotaUser,
      body: { title: 'Quota Task 2' },
    });
    assert.equal(q2.status, HTTP_STATUS.CREATED);

    const q3Blocked = await apiRequest('', {
      method: 'POST',
      token: tokenQuotaUser,
      body: { title: 'Quota Task 3' },
    });
    assert.equal(q3Blocked.status, HTTP_STATUS.FORBIDDEN);
    assert.equal(q3Blocked.body.code, ERROR_CODES.QUOTA_EXCEEDED);

    // Ownership checks: User B cannot view, update, toggle status, or delete User A's task 1
    const crossGet = await apiRequest('/1', { token: tokenUserB });
    assert.equal(crossGet.status, HTTP_STATUS.NOT_FOUND);
    assert.equal(crossGet.body.code, ERROR_CODES.TASK_NOT_FOUND);

    const crossPatch = await apiRequest('/1', {
      method: 'PATCH',
      token: tokenUserB,
      body: { title: 'Hijacked Task' },
    });
    assert.equal(crossPatch.status, HTTP_STATUS.NOT_FOUND);

    const crossStatus = await apiRequest('/1/status', {
      method: 'PATCH',
      token: tokenUserB,
      body: { status: 'completed' },
    });
    assert.equal(crossStatus.status, HTTP_STATUS.NOT_FOUND);

    const crossDelete = await apiRequest('/1', { method: 'DELETE', token: tokenUserB });
    assert.equal(crossDelete.status, HTTP_STATUS.NOT_FOUND);

    // Link a study session to Task 1, then delete Task 1 -> session must be preserved with task_id = null
    repository._state.sessions.push({
      id: 9901,
      user_id: 501,
      task_id: 1,
      subject_id: 10,
      title: 'Scheduler Focus Session',
      status: 'completed',
    });

    const delTask = await apiRequest('/1', { method: 'DELETE', token: tokenUserA });
    assert.equal(delTask.status, HTTP_STATUS.NO_CONTENT);
    assert.equal(repository._state.sessions.find((s) => s.id === 9901).task_id, null);

    const verifyDeleted = await apiRequest('/1', { token: tokenUserA });
    assert.equal(verifyDeleted.status, HTTP_STATUS.NOT_FOUND);
  });

  it('returns sanitized 503 SERVICE_UNAVAILABLE on database failure without leaking SQL', async () => {
    const failingService = createTaskService({
      repository: {
        async findAllForUser() {
          const err = new Error('connect ECONNREFUSED 127.0.0.1:3306 SELECT * FROM tasks');
          err.code = 'ECONNREFUSED';
          throw err;
        },
        async findSummaryForUser() {
          return {};
        },
        async countActiveTasksForUser() {
          return 0;
        },
        async findTaskQuotaForUser() {
          return { planCode: PLAN_CODES.FREE, limit: 50 };
        },
      },
      transactionRunner: async (work) => work(null),
    });

    const app = express();
    app.use(express.json());
    app.use(
      '/api/v1/tasks',
      createTaskRouter({ controller: createTaskController({ service: failingService }) })
    );
    app.use(errorHandler);

    const tempServer = await new Promise((resolve) => {
      const s = app.listen(0, '127.0.0.1', () => resolve(s));
    });

    try {
      const { port } = tempServer.address();
      const response = await fetch(`http://127.0.0.1:${port}/api/v1/tasks`, {
        headers: { Authorization: `Bearer ${tokenUserA}` },
      });
      const body = await response.json();
      assert.equal(response.status, HTTP_STATUS.SERVICE_UNAVAILABLE);
      assert.equal(body.code, ERROR_CODES.SERVICE_UNAVAILABLE);
      assert.ok(!JSON.stringify(body).includes('SELECT * FROM tasks'));
    } finally {
      await new Promise((resolve) => tempServer.close(resolve));
    }
  });
});
