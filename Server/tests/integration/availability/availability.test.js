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
  createAvailabilityController,
  createAvailabilityRouter,
} from '../../../src/modules/availability/availability.routes.js';
import { createAvailabilityService } from '../../../src/modules/availability/availability.service.js';
import { signAccessToken } from '../../../src/utils/tokenUtils.js';

/**
 * In-memory repository mirroring the exact `availabilityRepository` MySQL contract
 * (`availability_rules`, `availability_exceptions`, `users.timezone`, `user_profiles.time_format`).
 */
function createInMemoryAvailabilityRepository() {
  let nextRuleId = 1;
  let nextExceptionId = 1;

  const userMeta = new Map();
  const rules = [];
  const exceptions = [];

  return {
    _state: { userMeta, rules, exceptions },

    seedUserMeta(userId, { timezone = 'UTC', time_format = '24h' } = {}) {
      userMeta.set(Number(userId), { id: Number(userId), timezone, time_format });
    },

    async findUserAvailabilityMeta(userId) {
      return userMeta.get(Number(userId)) || { id: Number(userId), timezone: 'UTC', time_format: '24h' };
    },

    async findRulesByUser(userId) {
      return rules
        .filter((r) => Number(r.user_id) === Number(userId) && r.is_active === 1)
        .sort((a, b) => a.weekday - b.weekday || a.start_time.localeCompare(b.start_time));
    },

    async replaceRulesForUser(userId, incomingRules) {
      for (let i = rules.length - 1; i >= 0; i -= 1) {
        if (Number(rules[i].user_id) === Number(userId)) {
          rules.splice(i, 1);
        }
      }
      for (const rule of incomingRules) {
        rules.push({
          id: nextRuleId++,
          user_id: Number(userId),
          weekday: rule.weekday,
          start_time: rule.start_time,
          end_time: rule.end_time,
          max_study_minutes: rule.max_study_minutes ?? null,
          is_active: rule.is_active === false ? 0 : 1,
        });
      }
      return this.findRulesByUser(userId);
    },

    async updateUserAvailabilityMeta(userId, { timezone, timeFormat }) {
      const meta = await this.findUserAvailabilityMeta(userId);
      if (timezone) meta.timezone = timezone;
      if (timeFormat) meta.time_format = timeFormat;
      userMeta.set(Number(userId), meta);
    },

    async findExceptionsByUser(userId) {
      return exceptions
        .filter((e) => Number(e.user_id) === Number(userId))
        .sort((a, b) => new Date(a.starts_at).getTime() - new Date(b.starts_at).getTime());
    },

    async replaceExceptionsForUser(userId, incomingExceptions) {
      for (let i = exceptions.length - 1; i >= 0; i -= 1) {
        if (Number(exceptions[i].user_id) === Number(userId)) {
          exceptions.splice(i, 1);
        }
      }
      for (const ex of incomingExceptions) {
        exceptions.push({
          id: nextExceptionId++,
          user_id: Number(userId),
          starts_at: ex.starts_at instanceof Date ? ex.starts_at.toISOString() : ex.starts_at,
          ends_at: ex.ends_at instanceof Date ? ex.ends_at.toISOString() : ex.ends_at,
          exception_type: ex.exception_type || 'UNAVAILABLE',
          notes: ex.notes ?? null,
          created_at: new Date().toISOString(),
        });
      }
      return this.findExceptionsByUser(userId);
    },

    async findOverlappingException(userId, startsAt, endsAt) {
      const startMs = startsAt.getTime();
      const endMs = endsAt.getTime();
      return (
        exceptions.find((e) => {
          if (Number(e.user_id) !== Number(userId)) return false;
          const es = new Date(e.starts_at).getTime();
          const ee = new Date(e.ends_at).getTime();
          return es < endMs && ee > startMs;
        }) || null
      );
    },

    async createExceptionForUser(userId, { starts_at, ends_at, exception_type, notes }) {
      const created = {
        id: nextExceptionId++,
        user_id: Number(userId),
        starts_at: starts_at instanceof Date ? starts_at.toISOString() : starts_at,
        ends_at: ends_at instanceof Date ? ends_at.toISOString() : ends_at,
        exception_type: exception_type || 'UNAVAILABLE',
        notes: notes ?? null,
        created_at: new Date().toISOString(),
      };
      exceptions.push(created);
      return created;
    },

    async deleteExceptionForUser(exceptionId, userId) {
      const idx = exceptions.findIndex(
        (e) => Number(e.id) === Number(exceptionId) && Number(e.user_id) === Number(userId)
      );
      if (idx === -1) return 0;
      exceptions.splice(idx, 1);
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

describe('Module 07 — Weekly Availability & Exceptions Backend API', () => {
  let server;
  let baseUrl;
  let repository;
  let tokenUserA;
  let tokenUserB;
  const savedJwtSecret = process.env.JWT_SECRET;

  before(async () => {
    process.env.JWT_SECRET = 'module-07-availability-test-secret-key-min-32-chars!!';
    repository = createInMemoryAvailabilityRepository();
    repository.seedUserMeta(701, { timezone: 'UTC', time_format: '24h' });
    repository.seedUserMeta(702, { timezone: 'UTC', time_format: '24h' });

    tokenUserA = buildToken(701, 'availA@example.edu');
    tokenUserB = buildToken(702, 'availB@example.edu');

    const service = createAvailabilityService({
      repository,
      transactionRunner: async (work) => work(null),
    });

    const controller = createAvailabilityController({ service });
    const router = createAvailabilityRouter({ controller });

    const app = express();
    app.use(express.json({ limit: '1mb' }));
    app.use(requestLogger);
    app.use('/api/v1/availability', router);
    app.use(notFound);
    app.use(errorHandler);

    await new Promise((resolve) => {
      server = app.listen(0, '127.0.0.1', () => {
        const { port } = server.address();
        baseUrl = `http://127.0.0.1:${port}/api/v1/availability`;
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

  it('rejects unauthenticated requests across all availability endpoints with 401', async () => {
    const endpoints = [
      ['GET', '/rules'],
      ['PUT', '/rules'],
      ['GET', '/exceptions'],
      ['POST', '/exceptions'],
      ['DELETE', '/exceptions/1'],
    ];

    for (const [method, path] of endpoints) {
      const res = await apiRequest(path, { method, body: method === 'GET' ? undefined : {} });
      assert.equal(res.status, HTTP_STATUS.UNAUTHORIZED, `Expected 401 for ${method} ${path}`);
      assert.equal(res.body.code, ERROR_CODES.UNAUTHORIZED);
    }
  });

  it('handles empty schedules cleanly on GET and rejects empty PUT per SRS BR-05', async () => {
    const initial = await apiRequest('/rules', { token: tokenUserA });
    assert.equal(initial.status, HTTP_STATUS.OK);
    assert.deepEqual(initial.body.data.rules, []);
    assert.deepEqual(initial.body.data.daily_capacities, []);
    assert.deepEqual(initial.body.data.exceptions, []);
    assert.equal(initial.body.data.time_format, '24h');
    assert.equal(initial.body.data.summary.activeDays, 0);

    const emptyPut = await apiRequest('/rules', {
      method: 'PUT',
      token: tokenUserA,
      body: { rules: [] },
    });
    assert.equal(emptyPut.status, HTTP_STATUS.BAD_REQUEST);
    assert.equal(emptyPut.body.code, ERROR_CODES.VALIDATION_ERROR);
  });

  it('rejects invalid times, weekdays, overlapping windows, and overlapping embedded exceptions', async () => {
    // Overlapping windows on Monday
    const overlap = await apiRequest('/rules', {
      method: 'PUT',
      token: tokenUserA,
      body: {
        rules: [
          { weekday: 1, start_time: '09:00', end_time: '12:00' },
          { weekday: 1, start_time: '11:30', end_time: '14:00' },
        ],
      },
    });
    assert.equal(overlap.status, HTTP_STATUS.BAD_REQUEST);
    assert.equal(overlap.body.code, ERROR_CODES.VALIDATION_ERROR);

    // Invalid weekday, bad time format, inverted time, invalid time_format & timezone
    const invalid = await apiRequest('/rules', {
      method: 'PUT',
      token: tokenUserA,
      body: {
        rules: [
          { weekday: 8, start_time: '09:00', end_time: '11:00' },
          { weekday: 2, start_time: '25:99', end_time: '26:00' },
          { weekday: 3, start_time: '18:00', end_time: '16:00' },
        ],
        time_format: 'military',
        timezone: 'Invalid/Nowhere',
      },
    });
    assert.equal(invalid.status, HTTP_STATUS.BAD_REQUEST);
    assert.ok(invalid.body.details['rules[0].weekday']);
    assert.ok(invalid.body.details['rules[1].start_time']);
    assert.ok(invalid.body.details['rules[2].end_time']);
    assert.ok(invalid.body.details.time_format);
    assert.ok(invalid.body.details.timezone);

    // Overlapping embedded exceptions
    const overlapEx = await apiRequest('/rules', {
      method: 'PUT',
      token: tokenUserA,
      body: {
        rules: [{ weekday: 1, start_time: '09:00', end_time: '11:00' }],
        exceptions: [
          { date: '2026-10-05', start_time: '10:00:00', end_time: '12:00:00', reason: 'Dentist' },
          { date: '2026-10-05', start_time: '11:30:00', end_time: '13:00:00', reason: 'Lab' },
        ],
      },
    });
    assert.equal(overlapEx.status, HTTP_STATUS.BAD_REQUEST);
  });

  it('persists multi-window daily schedules, capacities, timezone, time_format, and replaces cleanly on update', async () => {
    // Save valid multi-window schedule including adjacent slots on Monday + embedded exception
    const first = await apiRequest('/rules', {
      method: 'PUT',
      token: tokenUserA,
      body: {
        rules: [
          { weekday: 1, start_time: '09:00:00', end_time: '11:00:00', is_active: true },
          { weekday: 1, start_time: '11:00:00', end_time: '13:00:00', is_active: true },
          { weekday: 1, start_time: '18:30:00', end_time: '20:30:00', is_active: true },
          { weekday: 3, start_time: '14:00:00', end_time: '17:30:00', is_active: true },
        ],
        daily_capacities: [
          { weekday: 1, is_active: true, max_study_minutes: 300 },
          { weekday: 3, is_active: true, max_study_minutes: 180 },
        ],
        exceptions: [
          {
            date: '2026-10-12',
            start_time: '14:00:00',
            end_time: '16:00:00',
            reason: 'Family event',
          },
        ],
        timezone: 'Asia/Karachi',
        time_format: '12h',
      },
    });
    assert.equal(first.status, HTTP_STATUS.OK);
    assert.equal(first.body.data.saved, true);
    assert.equal(first.body.data.rules.length, 4);
    assert.equal(first.body.data.exceptions.length, 1);
    assert.equal(first.body.data.exceptions[0].date, '2026-10-12');
    assert.equal(first.body.data.exceptions[0].reason, 'Family event');
    assert.equal(first.body.data.timezone, 'Asia/Karachi');
    assert.equal(first.body.data.time_format, '12h');
    assert.equal(first.body.data.summary.activeDays, 2);
    assert.equal(first.body.data.summary.totalWeeklyCapacityHours, 8);
    assert.equal(first.body.data.summary.totalFreeWindowHours, 9.5);

    // Update schedule — replaces rules atomically without duplicates
    const updated = await apiRequest('/rules', {
      method: 'PUT',
      token: tokenUserA,
      body: {
        rules: [
          { weekday: 2, start_time: '10:00', end_time: '13:00', max_study_minutes: 180 },
          { weekday: 4, start_time: '15:00', end_time: '18:00', max_study_minutes: 180 },
        ],
      },
    });
    assert.equal(updated.status, HTTP_STATUS.OK);
    assert.equal(updated.body.data.rules.length, 2);
    assert.equal(updated.body.data.summary.activeDays, 2);
    assert.equal(updated.body.data.summary.totalWeeklyCapacityHours, 6);
    // Existing exception preserved when `exceptions` omitted from PUT body
    assert.equal(updated.body.data.exceptions.length, 1);
  });

  it('supports standalone exceptions CRUD, conflict rejection, and strict cross-user isolation', async () => {
    // Invalid rollover date -> 400
    const badDate = await apiRequest('/exceptions', {
      method: 'POST',
      token: tokenUserA,
      body: {
        date: '2026-02-30',
        start_time: '09:00',
        end_time: '11:00',
        reason: 'Invalid day',
      },
    });
    assert.equal(badDate.status, HTTP_STATUS.BAD_REQUEST);

    // Overlapping existing 2026-10-12 14:00-16:00 -> 409 SCHEDULE_CONFLICT
    const conflict = await apiRequest('/exceptions', {
      method: 'POST',
      token: tokenUserA,
      body: {
        starts_at: '2026-10-12T15:00:00.000Z',
        ends_at: '2026-10-12T17:00:00.000Z',
        notes: 'Overlapping appointment',
      },
    });
    assert.equal(conflict.status, HTTP_STATUS.CONFLICT);
    assert.equal(conflict.body.code, ERROR_CODES.SCHEDULE_CONFLICT);

    // Create non-overlapping exception
    const created = await apiRequest('/exceptions', {
      method: 'POST',
      token: tokenUserA,
      body: {
        starts_at: '2026-10-20T09:00:00.000Z',
        ends_at: '2026-10-20T12:00:00.000Z',
        exception_type: 'UNAVAILABLE',
        notes: 'Doctor visit',
      },
    });
    assert.equal(created.status, HTTP_STATUS.CREATED);
    assert.equal(created.body.data.date, '2026-10-20');
    assert.equal(created.body.data.reason, 'Doctor visit');

    // Ownership isolation: User B sees empty rules & exceptions and cannot delete User A's exception
    const userBRules = await apiRequest('/rules', { token: tokenUserB });
    assert.equal(userBRules.body.data.rules.length, 0);
    assert.equal(userBRules.body.data.exceptions.length, 0);

    const crossDelete = await apiRequest(`/exceptions/${created.body.data.id}`, {
      method: 'DELETE',
      token: tokenUserB,
    });
    assert.equal(crossDelete.status, HTTP_STATUS.NOT_FOUND);
    assert.equal(crossDelete.body.code, ERROR_CODES.RESOURCE_NOT_FOUND);

    // User A deletes their own exception cleanly
    const del = await apiRequest(`/exceptions/${created.body.data.id}`, {
      method: 'DELETE',
      token: tokenUserA,
    });
    assert.equal(del.status, HTTP_STATUS.NO_CONTENT);
  });

  it('returns sanitized 503 SERVICE_UNAVAILABLE on database failure without leaking SQL', async () => {
    const failingService = createAvailabilityService({
      repository: {
        async findUserAvailabilityMeta() {
          const err = new Error('connect ECONNREFUSED 127.0.0.1:3306 SELECT * FROM availability_rules');
          err.code = 'ECONNREFUSED';
          throw err;
        },
        async findRulesByUser() {
          return [];
        },
        async findExceptionsByUser() {
          return [];
        },
      },
      transactionRunner: async (work) => work(null),
    });

    const app = express();
    app.use(express.json());
    app.use(
      '/api/v1/availability',
      createAvailabilityRouter({ controller: createAvailabilityController({ service: failingService }) })
    );
    app.use(errorHandler);

    const tempServer = await new Promise((resolve) => {
      const s = app.listen(0, '127.0.0.1', () => resolve(s));
    });

    try {
      const { port } = tempServer.address();
      const response = await fetch(`http://127.0.0.1:${port}/api/v1/availability/rules`, {
        headers: { Authorization: `Bearer ${tokenUserA}` },
      });
      const body = await response.json();
      assert.equal(response.status, HTTP_STATUS.SERVICE_UNAVAILABLE);
      assert.equal(body.code, ERROR_CODES.SERVICE_UNAVAILABLE);
      assert.ok(!JSON.stringify(body).includes('SELECT * FROM availability_rules'));
    } finally {
      await new Promise((resolve) => tempServer.close(resolve));
    }
  });
});
