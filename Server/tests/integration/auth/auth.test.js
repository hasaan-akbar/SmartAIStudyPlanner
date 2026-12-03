import assert from 'node:assert/strict';
import { after, before, describe, it } from 'node:test';
import express from 'express';
import { ERROR_CODES } from '../../../src/constants/errorCodes.js';
import { HTTP_STATUS } from '../../../src/constants/httpStatus.js';
import { ACCOUNT_STATUSES, ROLES } from '../../../src/constants/roles.js';
import { authenticate } from '../../../src/middleware/authenticate.js';
import { errorHandler } from '../../../src/middleware/errorHandler.js';
import { notFound } from '../../../src/middleware/notFound.js';
import { createRateLimiter } from '../../../src/middleware/rateLimiter.js';
import { requestLogger } from '../../../src/middleware/requestLogger.js';
import { createAuthController, createAuthRouter } from '../../../src/modules/auth/auth.routes.js';
import { createAuthService } from '../../../src/modules/auth/auth.service.js';
import { EmailProvider } from '../../../src/providers/email/emailProvider.js';
import { ApiResponse } from '../../../src/utils/ApiResponse.js';
import { hashToken, signAccessToken } from '../../../src/utils/tokenUtils.js';

/**
 * In-memory repository implementing the exact `authRepository` contract
 * for deterministic, isolated, zero-side-effect HTTP & security testing.
 */
function createInMemoryAuthRepository() {
  let nextUserId = 1;
  let nextSessionId = 1;
  let nextEmailTokenId = 1;
  let nextResetTokenId = 1;

  const users = [];
  const sessions = [];
  const emailTokens = [];
  const resetTokens = [];

  return {
    _state: { users, sessions, emailTokens, resetTokens },

    async findUserByNormalizedEmail(email) {
      const target = String(email).trim().toLowerCase();
      return users.find((u) => u.email.toLowerCase() === target) || null;
    },

    async findUserById(id) {
      return users.find((u) => u.id === id) || null;
    },

    async createUser({ name, email, passwordHash, timezone = 'UTC' }) {
      const normalized = email.toLowerCase();
      if (users.some((u) => u.email.toLowerCase() === normalized)) {
        throw Object.assign(new Error('Duplicate entry'), { code: 'ER_DUP_ENTRY' });
      }
      const user = {
        id: nextUserId++,
        name,
        email: normalized,
        password_hash: passwordHash,
        role: ROLES.STUDENT,
        email_verified_at: null,
        account_status: ACCOUNT_STATUSES.PENDING_VERIFICATION,
        timezone,
        onboarding_completed_at: null,
        created_at: new Date().toISOString(),
      };
      users.push(user);
      return user;
    },

    async storeRefreshSession({ userId, tokenHash, userAgent, ipAddress, expiresAt }) {
      const session = {
        id: nextSessionId++,
        user_id: userId,
        token_hash: tokenHash,
        user_agent: userAgent,
        ip_address: ipAddress,
        expires_at: expiresAt instanceof Date ? expiresAt.toISOString() : expiresAt,
        revoked_at: null,
        created_at: new Date().toISOString(),
      };
      sessions.push(session);
      return { id: session.id };
    },

    async findRefreshSessionByTokenHash(tokenHash) {
      return sessions.find((s) => s.token_hash === tokenHash) || null;
    },

    async revokeRefreshSession(sessionId, userId) {
      const s = sessions.find((row) => row.id === sessionId && row.user_id === userId && !row.revoked_at);
      if (!s) return 0;
      s.revoked_at = new Date().toISOString();
      return 1;
    },

    async revokeRefreshSessionByTokenHash(tokenHash) {
      const s = sessions.find((row) => row.token_hash === tokenHash && !row.revoked_at);
      if (!s) return 0;
      s.revoked_at = new Date().toISOString();
      return 1;
    },

    async revokeAllSessionsForUser(userId) {
      let count = 0;
      for (const s of sessions) {
        if (s.user_id === userId && !s.revoked_at) {
          s.revoked_at = new Date().toISOString();
          count += 1;
        }
      }
      return count;
    },

    async invalidateUnusedEmailVerificationTokens(userId) {
      for (const t of emailTokens) {
        if (t.user_id === userId && !t.used_at) t.used_at = new Date().toISOString();
      }
    },

    async saveEmailVerificationToken({ userId, tokenHash, expiresAt }) {
      const row = {
        id: nextEmailTokenId++,
        user_id: userId,
        token_hash: tokenHash,
        expires_at: expiresAt instanceof Date ? expiresAt.toISOString() : expiresAt,
        used_at: null,
      };
      emailTokens.push(row);
      return { id: row.id };
    },

    async findEmailVerificationTokenByHash(tokenHash) {
      return emailTokens.find((t) => t.token_hash === tokenHash) || null;
    },

    async markEmailVerificationTokenUsed(tokenId) {
      const t = emailTokens.find((row) => row.id === tokenId && !row.used_at);
      if (!t) return 0;
      t.used_at = new Date().toISOString();
      return 1;
    },

    async markUserEmailVerified(userId) {
      const user = users.find((u) => u.id === userId);
      if (!user) return;
      user.email_verified_at = user.email_verified_at || new Date().toISOString();
      if (user.account_status === ACCOUNT_STATUSES.PENDING_VERIFICATION) {
        user.account_status = ACCOUNT_STATUSES.ACTIVE;
      }
    },

    async invalidateUnusedPasswordResetTokens(userId) {
      for (const t of resetTokens) {
        if (t.user_id === userId && !t.used_at) t.used_at = new Date().toISOString();
      }
    },

    async savePasswordResetToken({ userId, tokenHash, expiresAt }) {
      const row = {
        id: nextResetTokenId++,
        user_id: userId,
        token_hash: tokenHash,
        expires_at: expiresAt instanceof Date ? expiresAt.toISOString() : expiresAt,
        used_at: null,
      };
      resetTokens.push(row);
      return { id: row.id };
    },

    async findPasswordResetTokenByHash(tokenHash) {
      return resetTokens.find((t) => t.token_hash === tokenHash) || null;
    },

    async markPasswordResetTokenUsed(tokenId) {
      const t = resetTokens.find((row) => row.id === tokenId && !row.used_at);
      if (!t) return 0;
      t.used_at = new Date().toISOString();
      return 1;
    },

    async updatePasswordHash(userId, passwordHash) {
      const user = users.find((u) => u.id === userId);
      if (user) user.password_hash = passwordHash;
    },
  };
}

function extractTokenFromEmail(text, segment) {
  const regex = new RegExp(`/${segment}/([a-f0-9]+)`, 'i');
  const match = regex.exec(String(text || ''));
  return match ? match[1] : null;
}

function extractCookiePair(setCookieHeader, cookieName) {
  if (!setCookieHeader) return null;
  const regex = new RegExp(`${cookieName}=([^;]+)`);
  const match = regex.exec(setCookieHeader);
  return match ? `${cookieName}=${match[1]}` : null;
}

describe('Module 01 — Authentication Backend Integration & Security Suite', () => {
  const testAccessSecret = 'auth-module-test-access-secret-abcdef123456';
  const testRefreshSecret = 'auth-module-test-refresh-secret-654321fedcba';
  let prevAccessSecret;
  let prevRefreshSecret;
  let currentNow;
  let repo;
  let sentEmails;
  let server;
  let baseUrl;

  before(async () => {
    prevAccessSecret = process.env.JWT_SECRET;
    prevRefreshSecret = process.env.JWT_REFRESH_SECRET;
    process.env.JWT_SECRET = testAccessSecret;
    process.env.JWT_REFRESH_SECRET = testRefreshSecret;

    currentNow = new Date('2026-12-03T10:00:00.000Z');
    repo = createInMemoryAuthRepository();
    sentEmails = [];

    const mockEmailProvider = new EmailProvider(
      { fromAddress: 'no-reply@example.test', fromName: 'Smart AI Study Planner' },
      {
        transport: {
          async sendMail(message) {
            sentEmails.push(message);
          },
        },
      }
    );

    const service = createAuthService({
      repository: repo,
      emailProvider: mockEmailProvider,
      transactionRunner: async (cb) => cb(null),
      getNow: () => new Date(currentNow.getTime()),
    });

    const controller = createAuthController(service);
    const permissiveRateLimiter = createRateLimiter({
      windowMs: 60_000,
      maxRequests: 200,
      keyPrefix: 'auth-test',
    });

    const app = express();
    app.use(requestLogger);
    app.use(express.json());
    app.use('/api/v1/auth', createAuthRouter({ controller, rateLimiter: permissiveRateLimiter }));
    app.get('/api/v1/protected-probe', authenticate, (req, res) =>
      ApiResponse.ok(res, { user: req.user }, 'Protected resource accessed.')
    );
    app.use(notFound);
    app.use(errorHandler);

    server = await new Promise((resolve) => {
      const s = app.listen(0, '127.0.0.1', () => resolve(s));
    });
    baseUrl = `http://127.0.0.1:${server.address().port}`;
  });

  after(async () => {
    if (prevAccessSecret === undefined) delete process.env.JWT_SECRET;
    else process.env.JWT_SECRET = prevAccessSecret;
    if (prevRefreshSecret === undefined) delete process.env.JWT_REFRESH_SECRET;
    else process.env.JWT_REFRESH_SECRET = prevRefreshSecret;

    if (server) {
      await new Promise((resolve) => server.close(resolve));
    }
  });

  it('rejects invalid registration inputs with 400 VALIDATION_ERROR field map', async () => {
    const res = await fetch(`${baseUrl}/api/v1/auth/register`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        name: 'A',
        email: 'not-an-email',
        password: 'weak',
        acceptedTerms: false,
      }),
    });
    const json = await res.json();

    assert.equal(res.status, HTTP_STATUS.BAD_REQUEST);
    assert.equal(json.code, ERROR_CODES.VALIDATION_ERROR);
    assert.ok(json.details.name);
    assert.ok(json.details.email);
    assert.ok(json.details.password);
    assert.ok(json.details.acceptedTerms);
  });

  it('registers a new STUDENT account, hashes password & token, ignores client role, and rejects duplicates', async () => {
    const res = await fetch(`${baseUrl}/api/v1/auth/register`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        name: '  Alice Learner  ',
        email: 'Alice@Example.Test',
        password: 'StrongPassword1!',
        acceptedTerms: true,
        role: 'ADMIN', // Must be ignored by server
      }),
    });
    const json = await res.json();

    assert.equal(res.status, HTTP_STATUS.CREATED);
    assert.equal(json.success, true);
    assert.equal(json.data.user.email, 'alice@example.test');
    assert.equal(json.data.user.role, ROLES.STUDENT);
    assert.equal(json.data.user.emailVerified, false);
    assert.equal(json.data.user.onboardingCompleted, false);
    assert.equal(json.data.requiresEmailVerification, true);
    assert.equal('password_hash' in json.data.user, false);

    // Verify password stored as bcrypt hash & verification token stored as SHA-256 hash
    const storedUser = repo._state.users[0];
    assert.ok(storedUser.password_hash.startsWith('$2'));
    assert.notEqual(storedUser.password_hash, 'StrongPassword1!');

    const verificationEmail = sentEmails.at(-1);
    const rawVerifyToken = extractTokenFromEmail(verificationEmail.text, 'verify-email');
    assert.ok(rawVerifyToken && rawVerifyToken.length === 64);
    assert.equal(repo._state.emailTokens[0].token_hash, hashToken(rawVerifyToken));

    // Duplicate registration rejected with 409 EMAIL_ALREADY_EXISTS
    const dupRes = await fetch(`${baseUrl}/api/v1/auth/register`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        name: 'Alice Duplicate',
        email: 'ALICE@example.test',
        password: 'StrongPassword1!',
        acceptedTerms: true,
      }),
    });
    const dupJson = await dupRes.json();
    assert.equal(dupRes.status, HTTP_STATUS.CONFLICT);
    assert.equal(dupJson.code, ERROR_CODES.EMAIL_ALREADY_EXISTS);
  });

  it('handles email verification invalid, expired, resend anti-enumeration, valid, and replay states', async () => {
    // 1. Invalid token -> 401 TOKEN_INVALID
    const invalidRes = await fetch(`${baseUrl}/api/v1/auth/verify-email`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ token: 'nonexistent-token-value' }),
    });
    assert.equal(invalidRes.status, HTTP_STATUS.UNAUTHORIZED);
    assert.equal((await invalidRes.json()).code, ERROR_CODES.TOKEN_INVALID);

    // 2. Expired token (> 24 hours later) -> 410 TOKEN_EXPIRED
    const firstToken = extractTokenFromEmail(sentEmails.at(-1).text, 'verify-email');
    currentNow = new Date('2026-12-05T10:00:00.000Z');
    const expiredRes = await fetch(`${baseUrl}/api/v1/auth/verify-email`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ token: firstToken }),
    });
    assert.equal(expiredRes.status, HTTP_STATUS.GONE);
    assert.equal((await expiredRes.json()).code, ERROR_CODES.TOKEN_EXPIRED);

    // 3. Resend verification returns identical 200 for unknown vs known email (anti-enumeration)
    const unknownResend = await fetch(`${baseUrl}/api/v1/auth/resend-verification`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: 'nobody@example.test' }),
    });
    assert.equal(unknownResend.status, HTTP_STATUS.OK);
    const emailCountBeforeKnown = sentEmails.length;

    const knownResend = await fetch(`${baseUrl}/api/v1/auth/resend-verification`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: 'alice@example.test' }),
    });
    assert.equal(knownResend.status, HTTP_STATUS.OK);
    assert.equal(sentEmails.length, emailCountBeforeKnown + 1);

    // 4. Valid fresh verification token succeeds and activates account
    const freshToken = extractTokenFromEmail(sentEmails.at(-1).text, 'verify-email');
    const okRes = await fetch(`${baseUrl}/api/v1/auth/verify-email`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ token: freshToken }),
    });
    const okJson = await okRes.json();
    assert.equal(okRes.status, HTTP_STATUS.OK);
    assert.equal(okJson.data.verified, true);
    assert.equal(repo._state.users[0].account_status, ACCOUNT_STATUSES.ACTIVE);

    // 5. Reusing same token -> 401 TOKEN_USED
    const replayRes = await fetch(`${baseUrl}/api/v1/auth/verify-email`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ token: freshToken }),
    });
    assert.equal(replayRes.status, HTTP_STATUS.UNAUTHORIZED);
    assert.equal((await replayRes.json()).code, ERROR_CODES.TOKEN_USED);
  });

  it('authenticates login, protects routes, rotates refresh tokens, detects replay, and revokes on logout', async () => {
    // Invalid credentials (wrong password & unknown email return identical 401 INVALID_CREDENTIALS)
    const wrongPass = await fetch(`${baseUrl}/api/v1/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: 'alice@example.test', password: 'WrongPassword1!' }),
    });
    const wrongUser = await fetch(`${baseUrl}/api/v1/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: 'missing@example.test', password: 'WrongPassword1!' }),
    });
    assert.equal(wrongPass.status, HTTP_STATUS.UNAUTHORIZED);
    assert.equal(wrongUser.status, HTTP_STATUS.UNAUTHORIZED);
    assert.equal((await wrongPass.json()).code, ERROR_CODES.INVALID_CREDENTIALS);
    assert.equal((await wrongUser.json()).code, ERROR_CODES.INVALID_CREDENTIALS);

    // Successful login
    const loginRes = await fetch(`${baseUrl}/api/v1/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: 'alice@example.test', password: 'StrongPassword1!', rememberMe: true }),
    });
    const loginJson = await loginRes.json();
    const setCookie = loginRes.headers.get('set-cookie');

    assert.equal(loginRes.status, HTTP_STATUS.OK);
    assert.ok(loginJson.data.accessToken);
    assert.equal('refreshToken' in loginJson.data, false);
    assert.equal('password_hash' in loginJson.data.user, false);
    assert.equal(loginJson.data.user.emailVerified, true);
    assert.ok(setCookie && setCookie.includes('HttpOnly') && setCookie.includes('sasp_refresh_token='));

    // Protected route with valid JWT
    const protectedOk = await fetch(`${baseUrl}/api/v1/protected-probe`, {
      headers: { Authorization: `Bearer ${loginJson.data.accessToken}` },
    });
    assert.equal(protectedOk.status, HTTP_STATUS.OK);

    // Protected route with expired JWT -> 401 SESSION_EXPIRED
    const expiredJwt = signAccessToken({ sub: 1, role: ROLES.STUDENT }, testAccessSecret, '-5s');
    const expiredProbe = await fetch(`${baseUrl}/api/v1/protected-probe`, {
      headers: { Authorization: `Bearer ${expiredJwt}` },
    });
    assert.equal(expiredProbe.status, HTTP_STATUS.UNAUTHORIZED);
    assert.equal((await expiredProbe.json()).code, ERROR_CODES.SESSION_EXPIRED);

    // Refresh token rotation
    const firstCookie = extractCookiePair(setCookie, 'sasp_refresh_token');
    const refreshRes = await fetch(`${baseUrl}/api/v1/auth/refresh`, {
      method: 'POST',
      headers: { Cookie: firstCookie },
    });
    const refreshJson = await refreshRes.json();
    const rotatedCookie = extractCookiePair(refreshRes.headers.get('set-cookie'), 'sasp_refresh_token');

    assert.equal(refreshRes.status, HTTP_STATUS.OK);
    assert.ok(refreshJson.data.accessToken);
    assert.ok(rotatedCookie && rotatedCookie !== firstCookie);

    // Logout revokes current rotated session and clears cookie
    const logoutRes = await fetch(`${baseUrl}/api/v1/auth/logout`, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${refreshJson.data.accessToken}`,
        Cookie: rotatedCookie,
      },
    });
    assert.equal(logoutRes.status, HTTP_STATUS.OK);

    // Replaying revoked refresh cookie after logout -> 401 SESSION_EXPIRED
    const replayRefresh = await fetch(`${baseUrl}/api/v1/auth/refresh`, {
      method: 'POST',
      headers: { Cookie: rotatedCookie },
    });
    assert.equal(replayRefresh.status, HTTP_STATUS.UNAUTHORIZED);
    assert.equal((await replayRefresh.json()).code, ERROR_CODES.SESSION_EXPIRED);
  });

  it('executes forgot-password anti-enumeration, reset token expiry/verify, password update, and session revocation', async () => {
    // 1. Forgot password returns identical 200 for unknown and known emails
    const unknownForgot = await fetch(`${baseUrl}/api/v1/auth/forgot-password`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: 'does-not-exist@example.test' }),
    });
    assert.equal(unknownForgot.status, HTTP_STATUS.OK);
    const beforeResetEmailCount = sentEmails.length;

    const knownForgot = await fetch(`${baseUrl}/api/v1/auth/forgot-password`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: 'alice@example.test' }),
    });
    assert.equal(knownForgot.status, HTTP_STATUS.OK);
    assert.equal(sentEmails.length, beforeResetEmailCount + 1);

    const firstResetToken = extractTokenFromEmail(sentEmails.at(-1).text, 'reset-password');
    assert.ok(firstResetToken && firstResetToken.length === 64);

    // 2. Verify valid reset token -> 200 { valid: true }
    const verifyOk = await fetch(`${baseUrl}/api/v1/auth/reset-password/verify`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ token: firstResetToken }),
    });
    assert.equal(verifyOk.status, HTTP_STATUS.OK);
    assert.equal((await verifyOk.json()).data.valid, true);

    // 3. Expired reset token (> 30 min) -> 410 TOKEN_EXPIRED
    currentNow = new Date(currentNow.getTime() + 35 * 60 * 1000);
    const verifyExpired = await fetch(`${baseUrl}/api/v1/auth/reset-password/verify`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ token: firstResetToken }),
    });
    assert.equal(verifyExpired.status, HTTP_STATUS.GONE);
    assert.equal((await verifyExpired.json()).code, ERROR_CODES.TOKEN_EXPIRED);

    // 4. Request fresh reset token, create an active login session, then reset password
    await fetch(`${baseUrl}/api/v1/auth/forgot-password`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: 'alice@example.test' }),
    });
    const freshResetToken = extractTokenFromEmail(sentEmails.at(-1).text, 'reset-password');

    const activeLogin = await fetch(`${baseUrl}/api/v1/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: 'alice@example.test', password: 'StrongPassword1!' }),
    });
    const preResetCookie = extractCookiePair(activeLogin.headers.get('set-cookie'), 'sasp_refresh_token');

    const resetRes = await fetch(`${baseUrl}/api/v1/auth/reset-password`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ token: freshResetToken, password: 'NewSecurePassword2!' }),
    });
    assert.equal(resetRes.status, HTTP_STATUS.OK);
    assert.equal((await resetRes.json()).data.updated, true);

    // 5. Reusing reset token fails with 401 TOKEN_USED
    const reuseReset = await fetch(`${baseUrl}/api/v1/auth/reset-password`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ token: freshResetToken, password: 'AnotherPassword3!' }),
    });
    assert.equal(reuseReset.status, HTTP_STATUS.UNAUTHORIZED);
    assert.equal((await reuseReset.json()).code, ERROR_CODES.TOKEN_USED);

    // 6. Pre-reset refresh session was revoked atomically
    const revokedAfterReset = await fetch(`${baseUrl}/api/v1/auth/refresh`, {
      method: 'POST',
      headers: { Cookie: preResetCookie },
    });
    assert.equal(revokedAfterReset.status, HTTP_STATUS.UNAUTHORIZED);

    // 7. Old password fails, new password succeeds
    const oldLogin = await fetch(`${baseUrl}/api/v1/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: 'alice@example.test', password: 'StrongPassword1!' }),
    });
    assert.equal(oldLogin.status, HTTP_STATUS.UNAUTHORIZED);

    const newLogin = await fetch(`${baseUrl}/api/v1/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: 'alice@example.test', password: 'NewSecurePassword2!' }),
    });
    assert.equal(newLogin.status, HTTP_STATUS.OK);
  });

  it('enforces rate limiting and degrades gracefully on email or database failures', async () => {
    // 1. Tight rate limit check (2 requests allowed, 3rd -> 429 RATE_LIMITED)
    const strictLimiter = createRateLimiter({ windowMs: 60_000, maxRequests: 2, keyPrefix: 'strict-auth' });
    const failingRepo = {
      async findUserByNormalizedEmail() {
        throw Object.assign(new Error('connect ECONNREFUSED 127.0.0.1:3306'), { code: 'ECONNREFUSED' });
      },
    };
    const dbFailService = createAuthService({ repository: failingRepo });
    const miniApp = express();
    miniApp.use(requestLogger);
    miniApp.use(express.json());
    miniApp.use('/api/v1/auth', createAuthRouter({ controller: createAuthController(dbFailService), rateLimiter: strictLimiter }));
    miniApp.use(errorHandler);

    const miniServer = await new Promise((resolve) => {
      const s = miniApp.listen(0, '127.0.0.1', () => resolve(s));
    });
    const miniBase = `http://127.0.0.1:${miniServer.address().port}`;

    try {
      const r1 = await fetch(`${miniBase}/api/v1/auth/login`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: 'dbdown@example.test', password: 'StrongPassword1!' }),
      });
      assert.equal(r1.status, HTTP_STATUS.SERVICE_UNAVAILABLE);
      assert.equal((await r1.json()).code, ERROR_CODES.SERVICE_UNAVAILABLE);

      await fetch(`${miniBase}/api/v1/auth/login`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: 'dbdown@example.test', password: 'StrongPassword1!' }),
      });

      const r3 = await fetch(`${miniBase}/api/v1/auth/login`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: 'dbdown@example.test', password: 'StrongPassword1!' }),
      });
      assert.equal(r3.status, HTTP_STATUS.TOO_MANY_REQUESTS);
      assert.equal((await r3.json()).code, ERROR_CODES.RATE_LIMITED);
    } finally {
      await new Promise((resolve) => miniServer.close(resolve));
    }
  });
});
