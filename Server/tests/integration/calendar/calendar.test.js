import assert from 'node:assert/strict';
import express from 'express';
import { after, before, describe, it } from 'node:test';
import { ERROR_CODES } from '../../../src/constants/errorCodes.js';
import { HTTP_STATUS } from '../../../src/constants/httpStatus.js';
import { ROLES } from '../../../src/constants/roles.js';
import { errorHandler } from '../../../src/middleware/errorHandler.js';
import { requestLogger } from '../../../src/middleware/requestLogger.js';
import { createCalendarRouter } from '../../../src/modules/calendar/calendar.routes.js';
import { createCalendarService } from '../../../src/modules/calendar/calendar.service.js';
import { signAccessToken } from '../../../src/utils/tokenUtils.js';

/**
 * In-memory relational harness mirroring canonical `study_sessions`, `tasks`, `exams`,
 * `availability_rules`, `availability_exceptions`, `study_plans`, `subjects`, `users.timezone`,
 * and standalone `calendar_events`.
 */
function createInMemoryCalendarHarness() {
  const fixedNow = new Date('2026-06-15T12:00:00.000Z');

  const state = {
    nextEventId: 1,
    userTimezones: new Map([
      [1, 'Asia/Karachi'], // UTC+5
      [2, 'America/New_York'], // UTC-4 in June (EDT)
    ]),
    subjects: [
      { id: 10, user_id: 1, name: 'Algorithms', code: 'CS301', color: '#0F766E' },
      { id: 11, user_id: 1, name: 'Databases', code: 'CS305', color: '#D97706' },
      { id: 20, user_id: 2, name: 'Networks', code: 'CS420', color: '#1E3A8A' },
    ],
    plans: [
      { id: 50, user_id: 1, title: 'Midterm Study Plan', status: 'active', generation_source: 'ai' },
      { id: 51, user_id: 1, title: 'Unconfirmed Draft', status: 'draft', generation_source: 'deterministic' },
    ],
    sessions: [
      // Timezone boundary test session for User 1:
      // 2026-06-14T20:00:00Z = 2026-06-15 01:00 Asia/Karachi (PKT) = 2026-06-14 16:00 America/New_York (EDT)
      {
        id: 100,
        user_id: 1,
        plan_id: 50,
        subject_id: 10,
        task_id: 201,
        title: 'Late Night Graph Theory Drill',
        starts_at: '2026-06-14T20:00:00.000Z',
        ends_at: '2026-06-14T21:00:00.000Z',
        planned_minutes: 60,
        actual_minutes: 60,
        status: 'completed',
        notes: 'Completed on time',
      },
      // Earlier session outside June 15 PKT (2026-06-14T18:00Z = 2026-06-14 23:00 PKT)
      {
        id: 101,
        user_id: 1,
        plan_id: 50,
        subject_id: 11,
        task_id: null,
        title: 'SQL Normalization Review',
        starts_at: '2026-06-14T18:00:00.000Z',
        ends_at: '2026-06-14T18:45:00.000Z',
        planned_minutes: 45,
        actual_minutes: null,
        status: 'scheduled',
        notes: '',
      },
      // Session overlapping Exam #300 on June 16 (conflict detection test!)
      {
        id: 102,
        user_id: 1,
        plan_id: 50,
        subject_id: 10,
        task_id: null,
        title: 'Algorithms Revision Overlap',
        starts_at: '2026-06-16T09:30:00.000Z',
        ends_at: '2026-06-16T10:30:00.000Z',
        planned_minutes: 60,
        actual_minutes: null,
        status: 'scheduled',
        notes: '',
      },
      // Session tied to unconfirmed draft plan #51 -> must NOT appear on timetable!
      {
        id: 103,
        user_id: 1,
        plan_id: 51,
        subject_id: 10,
        task_id: null,
        title: 'Hidden Draft Plan Session',
        starts_at: '2026-06-16T12:00:00.000Z',
        ends_at: '2026-06-16T13:00:00.000Z',
        planned_minutes: 60,
        actual_minutes: null,
        status: 'scheduled',
        notes: '',
      },
      // User 2 session (ownership isolation test)
      {
        id: 200,
        user_id: 2,
        plan_id: null,
        subject_id: 20,
        task_id: null,
        title: 'User 2 Private Session',
        starts_at: '2026-06-15T14:00:00.000Z',
        ends_at: '2026-06-15T15:00:00.000Z',
        planned_minutes: 60,
        actual_minutes: null,
        status: 'scheduled',
        notes: '',
      },
    ],
    tasks: [
      // Overdue task on June 15 morning (before fixedNow 12:00Z)
      {
        id: 201,
        user_id: 1,
        subject_id: 10,
        title: 'Dijkstra Lab Report',
        description: 'Submit PDF',
        due_at: '2026-06-15T08:00:00.000Z',
        priority: 'high',
        estimated_minutes: 90,
        status: 'pending',
        completed_at: null,
      },
      // Upcoming task on June 17
      {
        id: 202,
        user_id: 1,
        subject_id: 11,
        title: 'ER Diagram Assignment',
        description: 'Draw schema',
        due_at: '2026-06-17T16:00:00.000Z',
        priority: 'medium',
        estimated_minutes: 60,
        status: 'in_progress',
        completed_at: null,
      },
    ],
    exams: [
      {
        id: 300,
        user_id: 1,
        subject_id: 10,
        title: 'Algorithms Midterm',
        starts_at: '2026-06-16T09:00:00.000Z', // 09:00-10:30 overlaps session #102!
        importance: 'high',
        location: 'Hall B',
        notes: 'Chapters 1-5',
      },
    ],
    availabilityRules: [
      { id: 1, user_id: 1, weekday: 1, start_time: '09:00:00', end_time: '13:00:00', max_study_minutes: 180, is_active: 1 },
      { id: 2, user_id: 1, weekday: 2, start_time: '09:00:00', end_time: '13:00:00', max_study_minutes: 180, is_active: 1 },
    ],
    availabilityExceptions: [
      {
        id: 400,
        user_id: 1,
        starts_at: '2026-06-15T15:00:00.000Z',
        ends_at: '2026-06-15T16:30:00.000Z',
        exception_type: 'UNAVAILABLE',
        notes: 'Dentist Visit',
      },
    ],
    calendarEvents: [],
  };

  const repository = {
    async findUserTimezone(userId) {
      return state.userTimezones.get(userId) || 'UTC';
    },

    async findStudySessionsInRange(userId, { fromUtc, toUtc, subjectId = null, planId = null }) {
      const fromMs = fromUtc.getTime();
      const toMs = toUtc.getTime();
      return state.sessions
        .filter((s) => {
          if (s.user_id !== userId) return false;
          const plan = s.plan_id ? state.plans.find((p) => p.id === s.plan_id && p.user_id === userId) : null;
          if (s.plan_id && plan && plan.status === 'draft' && !['completed', 'in_progress'].includes(s.status)) {
            return false;
          }
          if (subjectId !== null && s.subject_id !== Number(subjectId)) return false;
          if (planId !== null && s.plan_id !== Number(planId)) return false;
          const sMs = new Date(s.starts_at).getTime();
          const eMs = new Date(s.ends_at).getTime();
          return sMs <= toMs && eMs >= fromMs;
        })
        .map((s) => {
          const subj = state.subjects.find((sub) => sub.id === s.subject_id);
          const plan = state.plans.find((p) => p.id === s.plan_id);
          return {
            ...s,
            subject_name: subj?.name || '',
            subject_code: subj?.code || '',
            subject_color: subj?.color || '',
            plan_title: plan?.title || null,
            plan_status: plan?.status || null,
            plan_generation_source: plan?.generation_source || null,
          };
        });
    },

    async findTaskDeadlinesInRange(userId, { fromUtc, toUtc, subjectId = null }) {
      const fromMs = fromUtc.getTime();
      const toMs = toUtc.getTime();
      return state.tasks
        .filter((t) => {
          if (t.user_id !== userId || !t.due_at) return false;
          if (subjectId !== null && t.subject_id !== Number(subjectId)) return false;
          const dueMs = new Date(t.due_at).getTime();
          return dueMs >= fromMs && dueMs <= toMs;
        })
        .map((t) => {
          const subj = state.subjects.find((sub) => sub.id === t.subject_id);
          return {
            ...t,
            subject_name: subj?.name || '',
            subject_code: subj?.code || '',
            subject_color: subj?.color || '',
          };
        });
    },

    async findExamsInRange(userId, { fromUtc, toUtc, subjectId = null }) {
      const fromMs = fromUtc.getTime();
      const toMs = toUtc.getTime();
      return state.exams
        .filter((e) => {
          if (e.user_id !== userId) return false;
          if (subjectId !== null && e.subject_id !== Number(subjectId)) return false;
          const startMs = new Date(e.starts_at).getTime();
          return startMs >= fromMs && startMs <= toMs;
        })
        .map((e) => {
          const subj = state.subjects.find((sub) => sub.id === e.subject_id);
          return {
            ...e,
            subject_name: subj?.name || '',
            subject_code: subj?.code || '',
            subject_color: subj?.color || '',
          };
        });
    },

    async findAvailabilityRulesForUser(userId) {
      return state.availabilityRules.filter((r) => r.user_id === userId && r.is_active);
    },

    async findAvailabilityExceptionsInRange(userId, { fromUtc, toUtc }) {
      const fromMs = fromUtc.getTime();
      const toMs = toUtc.getTime();
      return state.availabilityExceptions.filter((ex) => {
        if (ex.user_id !== userId) return false;
        const sMs = new Date(ex.starts_at).getTime();
        const eMs = new Date(ex.ends_at).getTime();
        return sMs <= toMs && eMs >= fromMs;
      });
    },

    async findEventsInRangeForUser(userId, { fromUtc = null, toUtc = null, eventType = null, page = 1, limit = 100 } = {}) {
      const filtered = state.calendarEvents
        .filter((ev) => {
          if (ev.user_id !== userId) return false;
          if (eventType && ev.event_type !== eventType) return false;
          if (fromUtc && new Date(ev.ends_at).getTime() < fromUtc.getTime()) return false;
          if (toUtc && new Date(ev.starts_at).getTime() > toUtc.getTime()) return false;
          return true;
        })
        .sort((a, b) => new Date(a.starts_at).getTime() - new Date(b.starts_at).getTime());

      const start = (page - 1) * limit;
      return {
        rows: filtered.slice(start, start + limit),
        total: filtered.length,
      };
    },

    async findEventByIdForUser(eventId, userId) {
      return state.calendarEvents.find((ev) => ev.id === Number(eventId) && ev.user_id === userId) || null;
    },

    async createEventForUser(userId, data) {
      const ev = {
        id: state.nextEventId++,
        user_id: userId,
        title: data.title,
        event_type: data.event_type,
        starts_at: new Date(data.starts_at).toISOString(),
        ends_at: new Date(data.ends_at).toISOString(),
        reference_type: null,
        reference_id: null,
        notes: data.notes ?? null,
        created_at: fixedNow.toISOString(),
        updated_at: fixedNow.toISOString(),
      };
      state.calendarEvents.push(ev);
      return ev;
    },

    async updateEventForUser(eventId, userId, updates) {
      const ev = state.calendarEvents.find((e) => e.id === Number(eventId) && e.user_id === userId);
      if (!ev) return null;
      if (updates.title !== undefined) ev.title = updates.title;
      if (updates.event_type !== undefined) ev.event_type = updates.event_type;
      if (updates.starts_at !== undefined) ev.starts_at = new Date(updates.starts_at).toISOString();
      if (updates.ends_at !== undefined) ev.ends_at = new Date(updates.ends_at).toISOString();
      if (updates.notes !== undefined) ev.notes = updates.notes;
      ev.updated_at = fixedNow.toISOString();
      return ev;
    },

    async deleteEventForUser(eventId, userId) {
      const idx = state.calendarEvents.findIndex((e) => e.id === Number(eventId) && e.user_id === userId);
      if (idx === -1) return 0;
      state.calendarEvents.splice(idx, 1);
      return 1;
    },
  };

  const service = createCalendarService({
    repository,
    transactionRunner: async (cb) => cb({}),
    nowProvider: () => fixedNow,
  });

  const app = express();
  app.use(requestLogger);
  app.use(express.json());
  app.use('/api/v1/calendar', createCalendarRouter({ service }));
  app.use(errorHandler);

  return { app, state };
}

describe('Module 11 — Calendar & Timetable Backend', () => {
  const testSecret = 'calendar-module11-test-jwt-secret-12345';
  let prevJwtSecret;
  let server;
  let baseUrl;
  let harness;
  let user1Token;
  let user2Token;

  before(async () => {
    prevJwtSecret = process.env.JWT_SECRET;
    process.env.JWT_SECRET = testSecret;

    harness = createInMemoryCalendarHarness();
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

  it('rejects unauthenticated requests to calendar timetable and events endpoints with 401', async () => {
    for (const path of ['/api/v1/calendar', '/api/v1/calendar/events']) {
      const res = await fetch(`${baseUrl}${path}`);
      assert.equal(res.status, HTTP_STATUS.UNAUTHORIZED);
      assert.equal((await res.json()).code, ERROR_CODES.UNAUTHORIZED);
    }

    const postRes = await fetch(`${baseUrl}/api/v1/calendar/events`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        title: 'Study Group',
        event_type: 'personal',
        starts_at: '2026-06-15T10:00:00.000Z',
        ends_at: '2026-06-15T11:00:00.000Z',
      }),
    });
    assert.equal(postRes.status, HTTP_STATUS.UNAUTHORIZED);
  });

  it('validates date ranges, max span, timezone identifiers, and blocks duplicate exam/task/study event creation', async () => {
    // End date before start date -> 400
    const reversedRes = await fetch(`${baseUrl}/api/v1/calendar?from=2026-06-20&to=2026-06-15`, {
      headers: { Authorization: `Bearer ${user1Token}` },
    });
    assert.equal(reversedRes.status, HTTP_STATUS.BAD_REQUEST);
    assert.equal((await reversedRes.json()).code, ERROR_CODES.VALIDATION_ERROR);

    // Date range exceeding 93 days -> 400
    const hugeRangeRes = await fetch(`${baseUrl}/api/v1/calendar?from=2026-01-01&to=2026-12-31`, {
      headers: { Authorization: `Bearer ${user1Token}` },
    });
    assert.equal(hugeRangeRes.status, HTTP_STATUS.BAD_REQUEST);

    // Invalid timezone -> 400
    const badTzRes = await fetch(`${baseUrl}/api/v1/calendar?timezone=Invalid/Nowhere`, {
      headers: { Authorization: `Bearer ${user1Token}` },
    });
    assert.equal(badTzRes.status, HTTP_STATUS.BAD_REQUEST);

    // Reject creating duplicate exam/deadline/study records via standalone calendar_events
    for (const forbiddenType of ['exam', 'deadline', 'study']) {
      const dupRes = await fetch(`${baseUrl}/api/v1/calendar/events`, {
        method: 'POST',
        headers: { Authorization: `Bearer ${user1Token}`, 'Content-Type': 'application/json' },
        body: JSON.stringify({
          title: 'Do Not Duplicate',
          event_type: forbiddenType,
          starts_at: '2026-06-15T10:00:00.000Z',
          ends_at: '2026-06-15T11:00:00.000Z',
        }),
      });
      assert.equal(dupRes.status, HTTP_STATUS.BAD_REQUEST);
      assert.equal((await dupRes.json()).code, ERROR_CODES.VALIDATION_ERROR);
    }
  });

  it('handles IANA timezone date-range boundaries and local-date projections accurately', async () => {
    // Session #100 is 2026-06-14T20:00:00Z -> 2026-06-15 01:00 in Asia/Karachi (+05:00),
    // whereas Session #101 is 2026-06-14T18:00:00Z -> 2026-06-14 23:00 in Asia/Karachi!
    const pktRes = await fetch(
      `${baseUrl}/api/v1/calendar?from=2026-06-15&to=2026-06-15&timezone=Asia/Karachi&type=session`,
      { headers: { Authorization: `Bearer ${user1Token}` } }
    );
    const pktJson = await pktRes.json();

    assert.equal(pktRes.status, HTTP_STATUS.OK);
    assert.equal(pktJson.data.range.timezone, 'Asia/Karachi');
    assert.equal(pktJson.data.range.from, '2026-06-14T19:00:00.000Z');
    assert.equal(pktJson.data.range.to, '2026-06-15T18:59:59.999Z');
    assert.equal(pktJson.data.events.length, 1);
    assert.equal(pktJson.data.events[0].id, 'session-100');
    assert.equal(pktJson.data.events[0].local_date_key, '2026-06-15');
    assert.equal(pktJson.data.events[0].local_start_time, '01:00');
    assert.equal(pktJson.data.events[0].local_end_time, '02:00');

    // Same calendar date 2026-06-15 in America/New_York (EDT -04:00) spans 2026-06-15T04:00Z..2026-06-16T03:59:59.999Z
    // so Session #100 (2026-06-14T20:00Z = June 14 16:00 EDT) is properly EXCLUDED!
    const nyRes = await fetch(
      `${baseUrl}/api/v1/calendar?from=2026-06-15&to=2026-06-15&timezone=America/New_York&type=session`,
      { headers: { Authorization: `Bearer ${user1Token}` } }
    );
    const nyJson = await nyRes.json();
    assert.equal(nyRes.status, HTTP_STATUS.OK);
    assert.equal(nyJson.data.events.length, 0);
  });

  it('aggregates canonical sessions, tasks, exams, availability, and standalone events with read-only metadata, conflict detection, and filters', async () => {
    // Create one independently editable personal event for User 1
    const createEvRes = await fetch(`${baseUrl}/api/v1/calendar/events`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${user1Token}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({
        title: 'Library Study Group Meetup',
        event_type: 'personal',
        starts_at: '2026-06-16T14:00:00.000Z',
        ends_at: '2026-06-16T15:00:00.000Z',
        notes: 'Room 204',
      }),
    });
    const createEvJson = await createEvRes.json();
    assert.equal(createEvRes.status, HTTP_STATUS.CREATED);
    assert.equal(createEvJson.data.is_derived, false);
    assert.equal(createEvJson.data.is_editable, true);
    assert.equal(createEvJson.data.is_deletable, true);
    const createdEventId = createEvJson.data.event_id;

    // Fetch combined week timetable (June 15 - June 21)
    const weekRes = await fetch(`${baseUrl}/api/v1/calendar?from=2026-06-15&to=2026-06-21&timezone=UTC`, {
      headers: { Authorization: `Bearer ${user1Token}` },
    });
    const weekJson = await weekRes.json();
    assert.equal(weekRes.status, HTTP_STATUS.OK);

    const events = weekJson.data.events;
    // Draft plan session #103 must be excluded; User 2 session #200 must be excluded!
    assert.equal(events.some((e) => e.id === 'session-103'), false);
    assert.equal(events.some((e) => e.id === 'session-200'), false);

    // Derived vs. editable flags verified across all sources
    const sessionEv = events.find((e) => e.id === 'session-102');
    const examEv = events.find((e) => e.id === 'exam-300');
    const taskEv = events.find((e) => e.id === 'task-201');
    const availEv = events.find((e) => e.id === 'exception-400');
    const personalEv = events.find((e) => e.id === `event-${createdEventId}`);

    assert.ok(sessionEv && examEv && taskEv && availEv && personalEv);
    for (const derived of [sessionEv, examEv, taskEv, availEv]) {
      assert.equal(derived.is_derived, true);
      assert.equal(derived.is_editable, false);
      assert.equal(derived.is_deletable, false);
    }
    assert.equal(sessionEv.canonical_endpoint, '/api/v1/sessions/102');
    assert.equal(examEv.canonical_endpoint, '/api/v1/exams/300');
    assert.equal(taskEv.canonical_endpoint, '/api/v1/tasks/201');
    assert.equal(personalEv.is_derived, false);
    assert.equal(personalEv.is_editable, true);
    assert.equal(personalEv.is_deletable, true);

    // Conflict detection caught Exam #300 (09:00-10:30) overlapping Session #102 (09:30-10:30) by 60 min!
    assert.equal(weekJson.data.conflicts.length, 1);
    assert.equal(weekJson.data.conflicts[0].overlap_minutes, 60);

    // Filter by event type (`exam,task`)
    const typeRes = await fetch(
      `${baseUrl}/api/v1/calendar?from=2026-06-15&to=2026-06-21&timezone=UTC&type=exam,task`,
      { headers: { Authorization: `Bearer ${user1Token}` } }
    );
    const typeJson = await typeRes.json();
    assert.ok(typeJson.data.events.every((e) => e.kind === 'exam' || e.kind === 'task'));
    assert.equal(typeJson.data.events.length, 3); // exam-300 + task-201 + task-202

    // Filter by subject (`subject_id=11`)
    const subjRes = await fetch(
      `${baseUrl}/api/v1/calendar?from=2026-06-15&to=2026-06-21&timezone=UTC&subject_id=11`,
      { headers: { Authorization: `Bearer ${user1Token}` } }
    );
    const subjJson = await subjRes.json();
    assert.equal(subjJson.data.events.length, 1);
    assert.equal(subjJson.data.events[0].id, 'task-202');

    // Filter by status (`status=overdue`)
    const overdueRes = await fetch(
      `${baseUrl}/api/v1/calendar?from=2026-06-15&to=2026-06-21&timezone=UTC&status=overdue`,
      { headers: { Authorization: `Bearer ${user1Token}` } }
    );
    const overdueJson = await overdueRes.json();
    assert.equal(overdueJson.data.events.length, 1);
    assert.equal(overdueJson.data.events[0].id, 'task-201');
  });

  it('supports standalone calendar events CRUD and enforces strict cross-user ownership isolation', async () => {
    // List User 1's standalone events
    const listRes = await fetch(`${baseUrl}/api/v1/calendar/events`, {
      headers: { Authorization: `Bearer ${user1Token}` },
    });
    const listJson = await listRes.json();
    assert.equal(listRes.status, HTTP_STATUS.OK);
    assert.equal(listJson.data.events.length, 1);
    const eventId = listJson.data.events[0].event_id;

    // Cross-user isolation: User 2 sees ZERO of User 1's events and gets 404 on update/delete
    const user2List = await fetch(`${baseUrl}/api/v1/calendar/events`, {
      headers: { Authorization: `Bearer ${user2Token}` },
    });
    assert.equal((await user2List.json()).data.events.length, 0);

    const foreignPatch = await fetch(`${baseUrl}/api/v1/calendar/events/${eventId}`, {
      method: 'PATCH',
      headers: { Authorization: `Bearer ${user2Token}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({ title: 'Unauthorized Edit' }),
    });
    assert.equal(foreignPatch.status, HTTP_STATUS.NOT_FOUND);

    const foreignDel = await fetch(`${baseUrl}/api/v1/calendar/events/${eventId}`, {
      method: 'DELETE',
      headers: { Authorization: `Bearer ${user2Token}` },
    });
    assert.equal(foreignDel.status, HTTP_STATUS.NOT_FOUND);

    // Owner updates and deletes standalone event cleanly
    const patchRes = await fetch(`${baseUrl}/api/v1/calendar/events/${eventId}`, {
      method: 'PATCH',
      headers: { Authorization: `Bearer ${user1Token}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({ title: 'Updated Library Reminder', event_type: 'reminder' }),
    });
    const patchJson = await patchRes.json();
    assert.equal(patchRes.status, HTTP_STATUS.OK);
    assert.equal(patchJson.data.title, 'Updated Library Reminder');
    assert.equal(patchJson.data.event_type, 'reminder');

    const delRes = await fetch(`${baseUrl}/api/v1/calendar/events/${eventId}`, {
      method: 'DELETE',
      headers: { Authorization: `Bearer ${user1Token}` },
    });
    assert.equal(delRes.status, HTTP_STATUS.NO_CONTENT);
  });
});
