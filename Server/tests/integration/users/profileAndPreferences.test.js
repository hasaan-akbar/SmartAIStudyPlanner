import assert from 'node:assert/strict';
import { after, before, describe, it } from 'node:test';
import express from 'express';
import { ERROR_CODES } from '../../../src/constants/errorCodes.js';
import { HTTP_STATUS } from '../../../src/constants/httpStatus.js';
import { ACCOUNT_STATUSES, ROLES } from '../../../src/constants/roles.js';
import { errorHandler } from '../../../src/middleware/errorHandler.js';
import { notFound } from '../../../src/middleware/notFound.js';
import { requestLogger } from '../../../src/middleware/requestLogger.js';
import { createAuthController, createAuthRouter } from '../../../src/modules/auth/auth.routes.js';
import { createAuthService } from '../../../src/modules/auth/auth.service.js';
import {
  createIntegrationsRouter,
  createPrivacyRouter,
  createUserController,
  createUserRouter,
} from '../../../src/modules/users/user.routes.js';
import { createUserService } from '../../../src/modules/users/user.service.js';
import { comparePassword, hashPassword } from '../../../src/utils/passwordUtils.js';
import { signAccessToken } from '../../../src/utils/tokenUtils.js';

/**
 * In-memory shared store implementing both `userRepository` and `authRepository`
 * Account Security contracts for isolated end-to-end HTTP & security testing.
 */
function createInMemoryAccountStore() {
  let nextSessionId = 1;
  let nextIntegrationId = 1;
  let nextExportId = 1;
  let nextDeletionId = 1;

  const users = new Map();
  const profiles = new Map();
  const sessions = [];
  const integrations = [];
  const exportsList = [];
  const deletionRequests = [];

  async function seedUser({
    id,
    name,
    email,
    password,
    timezone = 'UTC',
    program = 'B.S. Computer Science',
    institution = 'FAST University',
    emailVerified = true,
  }) {
    const passwordHash = await hashPassword(password, 4);
    users.set(id, {
      id,
      name,
      email: email.toLowerCase(),
      password_hash: passwordHash,
      role: ROLES.STUDENT,
      email_verified_at: emailVerified ? '2026-08-20T09:00:00.000Z' : null,
      account_status: ACCOUNT_STATUSES.ACTIVE,
      timezone,
      plan_tier: 'Free',
      plan_code: 'free',
      created_at: '2026-08-20T09:00:00.000Z',
    });
    profiles.set(id, {
      user_id: id,
      avatar_url: null,
      education_level: 'undergraduate',
      institution,
      program,
      semester: 'fall',
      academic_period: 'Sep 2026 - Dec 2026',
      daily_study_goal_minutes: 240,
      weekly_study_goal_hours: 20,
      preferred_session_minutes: 60,
      break_duration_minutes: 10,
      break_reminders_enabled: 1,
      default_horizon_days: 14,
      scheduling_priority: 'balanced',
      subject_study_preferences_json: JSON.stringify({ 'subj-1': true }),
      notification_preferences_json: JSON.stringify({ session_reminders: true }),
      privacy_consents_json: null,
      onboarding_completed_at: '2026-08-21T10:00:00.000Z',
    });
  }

  function seedSession({ userId, userAgent, ipAddress = '198.51.100.12', expiresAt }) {
    const session = {
      id: nextSessionId++,
      user_id: userId,
      token_hash: `hash-session-${nextSessionId}-${userId}`,
      user_agent: userAgent,
      ip_address: ipAddress,
      expires_at: expiresAt || '2026-12-31T00:00:00.000Z',
      revoked_at: null,
      last_active_at: '2026-09-01T10:00:00.000Z',
      created_at: '2026-09-01T08:00:00.000Z',
    };
    sessions.push(session);
    return session;
  }

  const userRepository = {
    async findById(userId) {
      const user = users.get(userId);
      if (!user) return null;
      const profile = profiles.get(userId) || {};
      return {
        id: user.id,
        name: user.name,
        email: user.email,
        role: user.role,
        email_verified_at: user.email_verified_at,
        account_status: user.account_status,
        timezone: user.timezone,
        created_at: user.created_at,
        plan_tier: user.plan_tier,
        plan_code: user.plan_code,
        avatar_url: profile.avatar_url ?? null,
        education_level: profile.education_level ?? null,
        institution: profile.institution ?? null,
        program: profile.program ?? null,
        semester: profile.semester ?? null,
        academic_period: profile.academic_period ?? null,
        daily_study_goal_minutes: profile.daily_study_goal_minutes ?? 180,
        weekly_study_goal_hours: profile.weekly_study_goal_hours ?? null,
        preferred_session_minutes: profile.preferred_session_minutes ?? 60,
        break_duration_minutes: profile.break_duration_minutes ?? 10,
        break_reminders_enabled: profile.break_reminders_enabled ?? 1,
        default_horizon_days: profile.default_horizon_days ?? 14,
        scheduling_priority: profile.scheduling_priority ?? 'balanced',
        subject_study_preferences_json: profile.subject_study_preferences_json ?? null,
        notification_preferences_json: profile.notification_preferences_json ?? null,
        privacy_consents_json: profile.privacy_consents_json ?? null,
        onboarding_completed_at: profile.onboarding_completed_at ?? null,
      };
    },

    async findAuthCredentialsById(userId) {
      const user = users.get(userId);
      if (!user) return null;
      return {
        id: user.id,
        email: user.email,
        password_hash: user.password_hash,
        account_status: user.account_status,
      };
    },

    async findByEmailExcludingUser(email, excludeUserId) {
      const target = String(email).trim().toLowerCase();
      for (const user of users.values()) {
        if (user.id !== excludeUserId && user.email.toLowerCase() === target) {
          return { id: user.id, email: user.email };
        }
      }
      return null;
    },

    async ensureUserProfile(userId) {
      if (!profiles.has(userId)) {
        profiles.set(userId, { user_id: userId });
      }
    },

    async updateUserRecord(userId, { name, email, emailChanged, timezone }) {
      const user = users.get(userId);
      if (name !== undefined) user.name = name;
      if (email !== undefined) {
        user.email = email;
        if (emailChanged) user.email_verified_at = null;
      }
      if (timezone !== undefined) user.timezone = timezone;
    },

    async updateProfileRecord(userId, fields) {
      const profile = profiles.get(userId);
      for (const key of ['education_level', 'institution', 'program', 'semester', 'academic_period']) {
        if (fields[key] !== undefined) {
          profile[key] = fields[key];
        }
      }
    },

    async updatePreferencesRecord(userId, fields) {
      const profile = profiles.get(userId);
      if (fields.daily_study_goal_minutes !== undefined) {
        profile.daily_study_goal_minutes = fields.daily_study_goal_minutes;
      }
      if (fields.weekly_study_goal_hours !== undefined) {
        profile.weekly_study_goal_hours = fields.weekly_study_goal_hours;
      }
      if (fields.preferred_session_minutes !== undefined) {
        profile.preferred_session_minutes = fields.preferred_session_minutes;
      }
      if (fields.break_duration_minutes !== undefined) {
        profile.break_duration_minutes = fields.break_duration_minutes;
      }
      if (fields.break_reminders_enabled !== undefined) {
        profile.break_reminders_enabled = fields.break_reminders_enabled ? 1 : 0;
      }
      if (fields.default_horizon_days !== undefined) {
        profile.default_horizon_days = fields.default_horizon_days;
      }
      if (fields.scheduling_priority !== undefined) {
        profile.scheduling_priority = fields.scheduling_priority;
      }
      if (fields.subject_study_preferences !== undefined) {
        profile.subject_study_preferences_json = JSON.stringify(fields.subject_study_preferences);
      }
    },

    async updateAvatarUrl(userId, avatarUrl) {
      profiles.get(userId).avatar_url = avatarUrl;
    },

    async updatePrivacyConsents(userId, consents) {
      profiles.get(userId).privacy_consents_json = JSON.stringify(consents);
    },

    async findIntegrationsByUserId(userId) {
      return integrations.filter((item) => item.user_id === userId);
    },

    async findIntegrationByProvider(userId, provider) {
      return (
        integrations.find((item) => item.user_id === userId && item.provider === provider) || null
      );
    },

    async upsertIntegrationConnection(
      userId,
      { provider, feedTokenHash, accountLabel, permissionsSummary, connectedAt }
    ) {
      let existing = integrations.find(
        (item) => item.user_id === userId && item.provider === provider
      );
      if (!existing) {
        existing = {
          id: nextIntegrationId++,
          user_id: userId,
          provider,
        };
        integrations.push(existing);
      }
      existing.status = 'connected';
      existing.feed_token_hash = feedTokenHash;
      existing.account_label = accountLabel;
      existing.permissions_summary = permissionsSummary;
      existing.connected_at = connectedAt.toISOString();
      existing.last_synced_at = null;
      existing.revoked_at = null;
      return existing;
    },

    async disconnectIntegration(userId, provider, { revokedAt }) {
      const existing = integrations.find(
        (item) =>
          item.user_id === userId && item.provider === provider && item.status === 'connected'
      );
      if (!existing) return 0;
      existing.status = 'disconnected';
      existing.feed_token_hash = null;
      existing.revoked_at = revokedAt.toISOString();
      return 1;
    },

    async findLatestDataExport(userId) {
      const owned = exportsList
        .filter((e) => e.user_id === userId)
        .sort((a, b) => b.id - a.id);
      return owned[0] || null;
    },

    async createDataExportRequest(userId, { format, status, requestedAt, expiresAt }) {
      const created = {
        id: nextExportId++,
        user_id: userId,
        format,
        status,
        requested_at: requestedAt.toISOString(),
        completed_at: null,
        expires_at: expiresAt.toISOString(),
      };
      exportsList.push(created);
      return created;
    },

    async findActiveDeletionRequest(userId) {
      return (
        deletionRequests.find(
          (d) => d.user_id === userId && ['pending', 'scheduled'].includes(d.status)
        ) || null
      );
    },

    async createDeletionRequest(userId, { status, reason, requestedAt, scheduledFor }) {
      const created = {
        id: nextDeletionId++,
        user_id: userId,
        status,
        reason,
        requested_at: requestedAt.toISOString(),
        scheduled_for: scheduledFor.toISOString(),
        completed_at: null,
      };
      deletionRequests.push(created);
      return created;
    },

    async markAccountDeletionPending(userId) {
      users.get(userId).account_status = ACCOUNT_STATUSES.DELETION_PENDING;
    },

    async revokeAllUserSessions(userId) {
      let count = 0;
      for (const sess of sessions) {
        if (sess.user_id === userId && !sess.revoked_at) {
          sess.revoked_at = new Date().toISOString();
          count += 1;
        }
      }
      return count;
    },
  };

  const authRepository = {
    async findUserById(userId) {
      return users.get(userId) || null;
    },

    async updatePasswordHash(userId, passwordHash) {
      users.get(userId).password_hash = passwordHash;
    },

    async invalidateUnusedPasswordResetTokens() {
      return 0;
    },

    async findActiveSessionsByUserId(userId) {
      return sessions.filter((s) => s.user_id === userId && !s.revoked_at);
    },

    async revokeRefreshSession(sessionId, userId) {
      const target = sessions.find(
        (s) => Number(s.id) === Number(sessionId) && s.user_id === userId && !s.revoked_at
      );
      if (!target) return 0;
      target.revoked_at = new Date().toISOString();
      return 1;
    },

    async revokeOtherSessionsForUser(userId, excludeSessionId) {
      let count = 0;
      for (const sess of sessions) {
        if (
          sess.user_id === userId &&
          !sess.revoked_at &&
          (excludeSessionId === null || Number(sess.id) !== Number(excludeSessionId))
        ) {
          sess.revoked_at = new Date().toISOString();
          count += 1;
        }
      }
      return count;
    },

    async revokeAllSessionsForUser(userId) {
      return userRepository.revokeAllUserSessions(userId);
    },
  };

  return {
    _state: { users, profiles, sessions, integrations, exportsList, deletionRequests },
    seedUser,
    seedSession,
    userRepository,
    authRepository,
  };
}

function buildToken(user, sessionId = null) {
  return signAccessToken(
    {
      sub: user.id,
      email: user.email,
      role: ROLES.STUDENT,
      name: user.name,
      ...(sessionId ? { sid: sessionId } : {}),
    },
    process.env.JWT_SECRET,
    '15m'
  );
}

describe('Module 03 — Student Profile, Preferences, Account Security, Connected Services & Data Privacy', () => {
  let server;
  let baseUrl;
  let store;
  let currentTimeMs;
  let tokenUserA;
  let tokenUserB;
  let sessionA1;
  let sessionA2;
  let sessionA3;
  let sessionB1;
  const savedJwtSecret = process.env.JWT_SECRET;

  before(async () => {
    process.env.JWT_SECRET = 'module-03-test-access-secret-key-at-least-32-chars!!';
    currentTimeMs = Date.parse('2026-09-01T10:00:00.000Z');

    store = createInMemoryAccountStore();
    await store.seedUser({
      id: 301,
      name: 'Ayesha Learner',
      email: 'ayesha.m3@example.edu',
      password: 'OldPassword!2026',
      timezone: 'Asia/Karachi',
    });
    await store.seedUser({
      id: 302,
      name: 'Bilal Learner',
      email: 'bilal.m3@example.edu',
      password: 'BilalPassword!2026',
      timezone: 'UTC',
    });

    sessionA1 = store.seedSession({
      userId: 301,
      userAgent: 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) Chrome/130.0.0.0',
    });
    sessionA2 = store.seedSession({
      userId: 301,
      userAgent: 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0) Mobile Safari/604.1',
    });
    sessionA3 = store.seedSession({
      userId: 301,
      userAgent: 'Mozilla/5.0 (Macintosh; Intel Mac OS X 14_0) Firefox/129.0',
    });
    sessionB1 = store.seedSession({
      userId: 302,
      userAgent: 'Mozilla/5.0 (X11; Linux x86_64) Chrome/130.0.0.0',
    });

    tokenUserA = buildToken(store._state.users.get(301), sessionA1.id);
    tokenUserB = buildToken(store._state.users.get(302), sessionB1.id);

    const userService = createUserService({
      repository: store.userRepository,
      transactionRunner: async (work) => work(null),
      avatarStorage: {
        async save({ userId, mimeType }) {
          const ext = mimeType === 'image/png' ? 'png' : 'jpg';
          return `/uploads/avatars/user-${userId}-verified.${ext}`;
        },
      },
      getNow: () => new Date(currentTimeMs),
      appBaseUrl: () => 'https://planner.example.edu',
    });

    const authService = createAuthService({
      repository: store.authRepository,
      transactionRunner: async (work) => work(null),
      getNow: () => new Date(currentTimeMs),
    });

    const passThroughLimiter = (_req, _res, next) => next();
    const userController = createUserController({ service: userService });
    const authController = createAuthController(authService);

    const app = express();
    app.use(express.json({ limit: '1mb' }));
    app.use(requestLogger);
    app.use(
      '/api/v1/users',
      createUserRouter({ controller: userController, sensitiveRateLimiter: passThroughLimiter })
    );
    app.use('/api/v1/integrations', createIntegrationsRouter({ controller: userController }));
    app.use(
      '/api/v1/privacy',
      createPrivacyRouter({ controller: userController, sensitiveRateLimiter: passThroughLimiter })
    );
    app.use(
      '/api/v1/auth',
      createAuthRouter({ controller: authController, rateLimiter: passThroughLimiter })
    );
    app.use(notFound);
    app.use(errorHandler);

    await new Promise((resolve) => {
      server = app.listen(0, '127.0.0.1', () => {
        const { port } = server.address();
        baseUrl = `http://127.0.0.1:${port}/api/v1`;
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

  async function apiRequest(path, { method = 'GET', token = null, body = undefined } = {}) {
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

  it('blocks unauthenticated requests across all profile, security, integrations, and privacy routes', async () => {
    const endpoints = [
      ['GET', '/users/me'],
      ['GET', '/users/me/profile'],
      ['PUT', '/users/me/profile'],
      ['GET', '/users/me/preferences'],
      ['PATCH', '/users/me/preferences'],
      ['POST', '/users/me/avatar'],
      ['DELETE', '/users/me/avatar'],
      ['GET', '/integrations'],
      ['POST', '/integrations/icalendar/connect'],
      ['DELETE', '/integrations/icalendar'],
      ['GET', '/privacy/status'],
      ['POST', '/privacy/exports'],
      ['PUT', '/privacy/consents'],
      ['POST', '/privacy/deletion-requests'],
      ['POST', '/auth/change-password'],
      ['GET', '/auth/sessions'],
      ['DELETE', '/auth/sessions/1'],
      ['POST', '/auth/sessions/revoke-others'],
    ];

    for (const [method, path] of endpoints) {
      const res = await apiRequest(path, { method, body: method === 'GET' ? undefined : {} });
      assert.equal(res.status, HTTP_STATUS.UNAUTHORIZED, `Expected 401 for ${method} ${path}`);
      assert.equal(res.body.code, ERROR_CODES.UNAUTHORIZED);
    }
  });

  it('retrieves profile safely without password_hash and preserves untouched fields on partial update', async () => {
    const me = await apiRequest('/users/me', { token: tokenUserA });
    assert.equal(me.status, HTTP_STATUS.OK);
    assert.equal(me.body.data.onboardingCompleted, true);
    assert.equal(me.body.data.password_hash, undefined);

    const profile = await apiRequest('/users/me/profile', { token: tokenUserA });
    assert.equal(profile.status, HTTP_STATUS.OK);
    assert.equal(profile.body.data.full_name, 'Ayesha Learner');
    assert.equal(profile.body.data.academic_program, 'B.S. Computer Science');
    assert.equal(profile.body.data.institution, 'FAST University');

    // Partial update: update ONLY institution — full_name, email, program, timezone must stay intact
    const partial = await apiRequest('/users/me/profile', {
      method: 'PUT',
      token: tokenUserA,
      body: {
        institution: 'NUST Islamabad',
      },
    });
    assert.equal(partial.status, HTTP_STATUS.OK);
    assert.equal(partial.body.data.institution, 'NUST Islamabad');
    assert.equal(partial.body.data.full_name, 'Ayesha Learner');
    assert.equal(partial.body.data.email, 'ayesha.m3@example.edu');
    assert.equal(partial.body.data.academic_program, 'B.S. Computer Science');
    assert.equal(partial.body.data.timezone, 'Asia/Karachi');

    // Reject duplicate email belonging to User B
    const dupEmail = await apiRequest('/users/me', {
      method: 'PATCH',
      token: tokenUserA,
      body: { email: 'bilal.m3@example.edu' },
    });
    assert.equal(dupEmail.status, HTTP_STATUS.CONFLICT);
    assert.equal(dupEmail.body.code, ERROR_CODES.EMAIL_ALREADY_EXISTS);

    // Reject invalid profile fields
    const invalid = await apiRequest('/users/me/profile', {
      method: 'PUT',
      token: tokenUserA,
      body: { full_name: 'A', email: 'not-an-email', timezone: 'Fake/Zone' },
    });
    assert.equal(invalid.status, HTTP_STATUS.BAD_REQUEST);
    assert.equal(invalid.body.code, ERROR_CODES.VALIDATION_ERROR);
    assert.ok(invalid.body.details.full_name);
    assert.ok(invalid.body.details.email);
    assert.ok(invalid.body.details.timezone);
  });

  it('prevents users from modifying privileged account fields via profile or preference APIs', async () => {
    const roleAttempt = await apiRequest('/users/me/profile', {
      method: 'PUT',
      token: tokenUserA,
      body: {
        full_name: 'Ayesha Learner',
        role: 'ADMIN',
      },
    });
    assert.equal(roleAttempt.status, HTTP_STATUS.FORBIDDEN);
    assert.equal(roleAttempt.body.code, ERROR_CODES.FORBIDDEN);
    assert.equal(store._state.users.get(301).role, ROLES.STUDENT);

    const planAttempt = await apiRequest('/users/me/preferences', {
      method: 'PATCH',
      token: tokenUserA,
      body: {
        plan_tier: 'Pro',
        account_status: 'ACTIVE',
      },
    });
    assert.equal(planAttempt.status, HTTP_STATUS.FORBIDDEN);
    assert.equal(planAttempt.body.code, ERROR_CODES.FORBIDDEN);
    assert.equal(store._state.users.get(301).plan_tier, 'Free');
  });

  it('validates avatar uploads (magic bytes, URL safety) and supports avatar deletion', async () => {
    // Reject unsafe avatar URL
    const unsafe = await apiRequest('/users/me/avatar', {
      method: 'POST',
      token: tokenUserA,
      body: { avatar_url: 'javascript:alert(1)' },
    });
    assert.equal(unsafe.status, HTTP_STATUS.BAD_REQUEST);

    // Valid multipart PNG upload
    const pngBytes = Buffer.from([
      0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0x00, 0x00, 0x00, 0x0d, 0x49, 0x48, 0x44,
      0x52,
    ]);
    const boundary = '----TestBoundarySASP123';
    const multipartBody = Buffer.concat([
      Buffer.from(
        `--${boundary}\r\nContent-Disposition: form-data; name="avatar"; filename="avatar.png"\r\nContent-Type: image/png\r\n\r\n`
      ),
      pngBytes,
      Buffer.from(`\r\n--${boundary}--\r\n`),
    ]);

    const uploadRes = await fetch(`${baseUrl}/users/me/avatar`, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${tokenUserA}`,
        'Content-Type': `multipart/form-data; boundary=${boundary}`,
      },
      body: multipartBody,
    });
    const uploadJson = await uploadRes.json();
    assert.equal(uploadRes.status, HTTP_STATUS.OK);
    assert.equal(uploadJson.data.avatar_url, '/uploads/avatars/user-301-verified.png');

    // Delete avatar
    const del = await apiRequest('/users/me/avatar', { method: 'DELETE', token: tokenUserA });
    assert.equal(del.status, HTTP_STATUS.NO_CONTENT);
    assert.equal(store._state.profiles.get(301).avatar_url, null);
  });

  it('preserves existing preferences on partial PATCH and enforces merged cross-field rules', async () => {
    // Partial update: only update priority and subject preferences
    const patched = await apiRequest('/users/me/preferences', {
      method: 'PATCH',
      token: tokenUserA,
      body: {
        scheduling_priority: 'exam-first',
        subject_study_preferences: { 'subj-1': true, 'subj-2': false },
      },
    });
    assert.equal(patched.status, HTTP_STATUS.OK);
    assert.equal(patched.body.data.scheduling_priority, 'exam-first');
    assert.equal(patched.body.data.daily_study_goal_minutes, 240);
    assert.equal(patched.body.data.weekly_study_goal_hours, 20);
    assert.deepEqual(patched.body.data.subject_study_preferences, {
      'subj-1': true,
      'subj-2': false,
    });

    // Cross-field failure on partial update: set daily capacity to 0.5h (30m) while existing session is 60m
    const conflict = await apiRequest('/users/me/preferences', {
      method: 'PATCH',
      token: tokenUserA,
      body: {
        daily_capacity_hours: 0.5,
      },
    });
    assert.equal(conflict.status, HTTP_STATUS.BAD_REQUEST);
    assert.equal(conflict.body.code, ERROR_CODES.VALIDATION_ERROR);
  });

  it('enforces current-password verification on change-password and isolates session revocation', async () => {
    // List sessions — must NOT expose token_hash or raw ip_address
    const listBefore = await apiRequest('/auth/sessions', { token: tokenUserA });
    assert.equal(listBefore.status, HTTP_STATUS.OK);
    assert.equal(listBefore.body.data.sessions.length, 3);
    assert.equal(listBefore.body.data.sessions[0].id, sessionA1.id);
    assert.equal(listBefore.body.data.sessions[0].is_current, true);
    assert.equal(listBefore.body.data.sessions[0].token_hash, undefined);
    assert.equal(listBefore.body.data.sessions[0].ip_address, undefined);

    // Cross-user isolation: User B cannot revoke User A's session
    const crossRevoke = await apiRequest(`/auth/sessions/${sessionA2.id}`, {
      method: 'DELETE',
      token: tokenUserB,
    });
    assert.equal(crossRevoke.status, HTTP_STATUS.NOT_FOUND);
    assert.equal(crossRevoke.body.code, ERROR_CODES.SESSION_NOT_FOUND);

    // User A revokes one of their own other sessions
    const singleRevoke = await apiRequest(`/auth/sessions/${sessionA2.id}`, {
      method: 'DELETE',
      token: tokenUserA,
    });
    assert.equal(singleRevoke.status, HTTP_STATUS.NO_CONTENT);

    // Wrong current password rejected with 401 INVALID_CURRENT_PASSWORD
    const wrongPw = await apiRequest('/auth/change-password', {
      method: 'POST',
      token: tokenUserA,
      body: {
        current_password: 'WrongPassword!2026',
        new_password: 'BrandNewStrong!2027',
        confirm_password: 'BrandNewStrong!2027',
      },
    });
    assert.equal(wrongPw.status, HTTP_STATUS.UNAUTHORIZED);
    assert.equal(wrongPw.body.code, ERROR_CODES.INVALID_CURRENT_PASSWORD);

    // Valid password change updates hash and revokes remaining other session (sessionA3), preserving sessionA1
    const changed = await apiRequest('/auth/change-password', {
      method: 'POST',
      token: tokenUserA,
      body: {
        current_password: 'OldPassword!2026',
        new_password: 'BrandNewStrong!2027',
        confirm_password: 'BrandNewStrong!2027',
      },
    });
    assert.equal(changed.status, HTTP_STATUS.OK);
    assert.equal(changed.body.data.updated, true);
    assert.equal(changed.body.data.revokedOtherSessions, 1);

    const newHashValid = await comparePassword(
      'BrandNewStrong!2027',
      store._state.users.get(301).password_hash
    );
    assert.equal(newHashValid, true);

    const listAfter = await apiRequest('/auth/sessions', { token: tokenUserA });
    assert.equal(listAfter.body.data.sessions.length, 1);
    assert.equal(listAfter.body.data.sessions[0].id, sessionA1.id);

    // Seed another session and verify POST /auth/sessions/revoke-others
    store.seedSession({ userId: 301, userAgent: 'Mozilla/5.0 (Linux; Android 14) Chrome/130.0' });
    const revokeOthers = await apiRequest('/auth/sessions/revoke-others', {
      method: 'POST',
      token: tokenUserA,
    });
    assert.equal(revokeOthers.status, HTTP_STATUS.OK);
    assert.equal(revokeOthers.body.data.revokedCount, 1);
  });

  it('supports genuine iCalendar integration only and rejects planned/unsupported providers', async () => {
    const initial = await apiRequest('/integrations', { token: tokenUserA });
    assert.equal(initial.status, HTTP_STATUS.OK);
    assert.equal(initial.body.data.integrations.length, 1);
    assert.equal(initial.body.data.integrations[0].provider, 'icalendar');
    assert.equal(initial.body.data.integrations[0].status, 'not_connected');

    // Reject planned future providers
    const unsupported = await apiRequest('/integrations/google_calendar/connect', {
      method: 'POST',
      token: tokenUserA,
    });
    assert.equal(unsupported.status, HTTP_STATUS.BAD_REQUEST);

    // Connect genuine iCalendar feed
    const connected = await apiRequest('/integrations/icalendar/connect', {
      method: 'POST',
      token: tokenUserA,
    });
    assert.equal(connected.status, HTTP_STATUS.OK);
    assert.equal(connected.body.data.integration.status, 'connected');
    assert.match(
      connected.body.data.integration.feed_url,
      /^https:\/\/planner\.example\.edu\/api\/v1\/calendar\/feed\/[a-f0-9]+\.ics$/
    );

    // Raw token is NOT stored in DB (only SHA-256 hash)
    const dbRow = store._state.integrations.find((r) => r.user_id === 301);
    assert.equal(dbRow.feed_token_hash.length, 64);
    assert.ok(!connected.body.data.integration.feed_url.includes(dbRow.feed_token_hash));

    // Duplicate connect blocked with 409 INTEGRATION_ALREADY_CONNECTED
    const dup = await apiRequest('/integrations/icalendar/connect', {
      method: 'POST',
      token: tokenUserA,
    });
    assert.equal(dup.status, HTTP_STATUS.CONFLICT);
    assert.equal(dup.body.code, ERROR_CODES.INTEGRATION_ALREADY_CONNECTED);

    // User B cannot see or disconnect User A's integration
    const userBList = await apiRequest('/integrations', { token: tokenUserB });
    assert.equal(userBList.body.data.integrations[0].status, 'not_connected');

    // Disconnect cleanly
    const disconnected = await apiRequest('/integrations/icalendar', {
      method: 'DELETE',
      token: tokenUserA,
    });
    assert.equal(disconnected.status, HTTP_STATUS.NO_CONTENT);
  });

  it('handles data privacy consents, exports with cooldown, and password-verified account deletion', async () => {
    const status = await apiRequest('/privacy/status', { token: tokenUserA });
    assert.equal(status.status, HTTP_STATUS.OK);
    assert.equal(status.body.data.capabilities.require_password_for_deletion, true);

    // Update consents
    const consents = await apiRequest('/privacy/consents', {
      method: 'PUT',
      token: tokenUserA,
      body: { ai_personalization: false, product_telemetry: true },
    });
    assert.equal(consents.status, HTTP_STATUS.OK);
    assert.deepEqual(consents.body.data.consents, {
      ai_personalization: false,
      product_telemetry: true,
    });

    // Queue data export
    const export1 = await apiRequest('/privacy/exports', {
      method: 'POST',
      token: tokenUserA,
      body: { format: 'json' },
    });
    assert.equal(export1.status, HTTP_STATUS.ACCEPTED);
    assert.equal(export1.body.data.export_request.status, 'queued');

    // Second export blocked while in progress
    const exportDup = await apiRequest('/privacy/exports', {
      method: 'POST',
      token: tokenUserA,
      body: { format: 'csv' },
    });
    assert.equal(exportDup.status, HTTP_STATUS.CONFLICT);
    assert.equal(exportDup.body.code, ERROR_CODES.EXPORT_IN_PROGRESS);

    // Mark export completed and test 24h cooldown
    store._state.exportsList[0].status = 'completed';
    const exportCooldown = await apiRequest('/privacy/exports', {
      method: 'POST',
      token: tokenUserA,
      body: { format: 'csv' },
    });
    assert.equal(exportCooldown.status, HTTP_STATUS.TOO_MANY_REQUESTS);
    assert.equal(exportCooldown.body.code, ERROR_CODES.EXPORT_COOLDOWN_ACTIVE);

    // Account deletion rejects wrong current password
    const badDel = await apiRequest('/privacy/deletion-requests', {
      method: 'POST',
      token: tokenUserA,
      body: {
        confirmation_phrase: 'DELETE',
        acknowledged_retention_policy: true,
        current_password: 'OldPassword!2026', // already changed earlier!
      },
    });
    assert.equal(badDel.status, HTTP_STATUS.UNAUTHORIZED);
    assert.equal(badDel.body.code, ERROR_CODES.INVALID_CURRENT_PASSWORD);

    // Valid account deletion with new current password schedules deletion & revokes all sessions
    const validDel = await apiRequest('/privacy/deletion-requests', {
      method: 'POST',
      token: tokenUserA,
      body: {
        confirmation_phrase: 'DELETE',
        acknowledged_retention_policy: true,
        current_password: 'BrandNewStrong!2027',
      },
    });
    assert.equal(validDel.status, HTTP_STATUS.ACCEPTED);
    assert.equal(validDel.body.data.deletion_request.status, 'scheduled');
    assert.equal(store._state.users.get(301).account_status, ACCOUNT_STATUSES.DELETION_PENDING);
    assert.equal(
      store._state.sessions.filter((s) => s.user_id === 301 && !s.revoked_at).length,
      0
    );

    // Duplicate deletion blocked with 409 DELETION_ALREADY_PENDING
    const dupDel = await apiRequest('/users/me/deletion-request', {
      method: 'POST',
      token: tokenUserA,
      body: {
        confirmation_phrase: 'DELETE',
        acknowledged_retention_policy: true,
        current_password: 'BrandNewStrong!2027',
      },
    });
    assert.equal(dupDel.status, HTTP_STATUS.CONFLICT);
    assert.equal(dupDel.body.code, ERROR_CODES.DELETION_ALREADY_PENDING);

    // Verify User B remains completely unaffected
    assert.equal(store._state.users.get(302).account_status, ACCOUNT_STATUSES.ACTIVE);
  });

  it('returns sanitized 503 SERVICE_UNAVAILABLE on database failure without leaking SQL', async () => {
    const failingService = createUserService({
      repository: {
        async findById() {
          const err = new Error('connect ECONNREFUSED 127.0.0.1:3306 SELECT * FROM users');
          err.code = 'ECONNREFUSED';
          throw err;
        },
      },
      transactionRunner: async (work) => work(null),
    });

    const app = express();
    app.use(express.json());
    app.use(
      '/api/v1/users',
      createUserRouter({ controller: createUserController({ service: failingService }) })
    );
    app.use(errorHandler);

    const tempServer = await new Promise((resolve) => {
      const s = app.listen(0, '127.0.0.1', () => resolve(s));
    });

    try {
      const { port } = tempServer.address();
      const response = await fetch(`http://127.0.0.1:${port}/api/v1/users/me/profile`, {
        headers: { Authorization: `Bearer ${tokenUserB}` },
      });
      const body = await response.json();
      assert.equal(response.status, HTTP_STATUS.SERVICE_UNAVAILABLE);
      assert.equal(body.code, ERROR_CODES.SERVICE_UNAVAILABLE);
      assert.ok(!JSON.stringify(body).includes('SELECT * FROM users'));
    } finally {
      await new Promise((resolve) => tempServer.close(resolve));
    }
  });
});
