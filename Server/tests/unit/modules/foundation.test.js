import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { validateEnvironment } from '../../../src/config/environment.js';
import { ERROR_CODES } from '../../../src/constants/errorCodes.js';
import { HTTP_STATUS } from '../../../src/constants/httpStatus.js';
import { PERMISSIONS } from '../../../src/constants/permissions.js';
import { ACCOUNT_STATUSES, ROLES } from '../../../src/constants/roles.js';
import { authenticate, optionalAuthenticate } from '../../../src/middleware/authenticate.js';
import { authorize, requirePermissions } from '../../../src/middleware/authorize.js';
import { errorHandler } from '../../../src/middleware/errorHandler.js';
import { createRateLimiter } from '../../../src/middleware/rateLimiter.js';
import { validateRequest } from '../../../src/middleware/validateRequest.js';
import { ApiError } from '../../../src/utils/ApiError.js';
import { signAccessToken } from '../../../src/utils/tokenUtils.js';
import { assertSafeTestDatabaseName } from '../../setup/testDatabase.js';

function createMockRes() {
  const headers = new Map();
  let statusCode = 200;
  let body = null;
  return {
    locals: { requestId: 'test-req-123' },
    setHeader(k, v) {
      headers.set(k.toLowerCase(), v);
    },
    getHeader(k) {
      return headers.get(k.toLowerCase());
    },
    status(code) {
      statusCode = code;
      return this;
    },
    json(payload) {
      body = payload;
      return this;
    },
    get _status() {
      return statusCode;
    },
    get _body() {
      return body;
    },
  };
}

describe('Backend Foundation — Environment Validation', () => {
  it('fails clearly when required runtime secrets are missing or placeholders', () => {
    const result = validateEnvironment({
      rawEnv: {
        NODE_ENV: 'production',
        PORT: '5000',
        DB_HOST: 'localhost',
        DB_NAME: 'smart_ai_study_planner',
        DB_USER: 'your_db_username',
        JWT_SECRET: 'replace_with_strong_random_secret',
        JWT_REFRESH_SECRET: '',
      },
      requireRuntimeSecrets: true,
    });

    assert.equal(result.valid, false);
    assert.deepEqual(result.missing, ['DB_USER', 'JWT_SECRET', 'JWT_REFRESH_SECRET']);
    assert.ok(result.errors.length >= 3);
  });

  it('rejects invalid PORT, DB_PORT, NODE_ENV, API_PREFIX, and wildcard CORS_ORIGIN', () => {
    const result = validateEnvironment({
      rawEnv: {
        NODE_ENV: 'invalid_env',
        PORT: '99999',
        DB_PORT: '0',
        API_PREFIX: 'api/v1',
        CORS_ORIGIN: '*',
      },
      requireRuntimeSecrets: false,
    });

    assert.equal(result.valid, false);
    assert.ok(result.errors.some((e) => e.includes('NODE_ENV')));
    assert.ok(result.errors.some((e) => e.includes('PORT')));
    assert.ok(result.errors.some((e) => e.includes('DB_PORT')));
    assert.ok(result.errors.some((e) => e.includes('API_PREFIX')));
    assert.ok(result.errors.some((e) => e.includes('CORS_ORIGIN')));
  });

  it('passes when all production environment fields are properly configured', () => {
    const result = validateEnvironment({
      rawEnv: {
        NODE_ENV: 'production',
        PORT: '5000',
        DB_HOST: '127.0.0.1',
        DB_PORT: '3306',
        DB_NAME: 'smart_ai_study_planner',
        DB_USER: 'sasp_app',
        DB_POOL_LIMIT: '15',
        JWT_SECRET: 'unit-test-access-secret-not-for-prod-123456',
        JWT_REFRESH_SECRET: 'unit-test-refresh-secret-not-for-prod-123456',
        CORS_ORIGIN: 'https://planner.example.edu',
        API_PREFIX: '/api/v1',
      },
      requireRuntimeSecrets: true,
    });

    assert.equal(result.valid, true);
    assert.deepEqual(result.missing, []);
    assert.deepEqual(result.errors, []);
  });
});

describe('Backend Foundation — Authentication & Authorization Middleware', () => {
  const testSecret = 'unit-test-jwt-secret-foundation-only';

  it('rejects missing, invalid, expired, and suspended tokens cleanly', () => {
    const prevSecret = process.env.JWT_SECRET;
    process.env.JWT_SECRET = testSecret;

    try {
      // Missing token
      let captured;
      authenticate({ headers: {} }, {}, (err) => {
        captured = err;
      });
      assert.equal(captured.statusCode, HTTP_STATUS.UNAUTHORIZED);
      assert.equal(captured.code, ERROR_CODES.UNAUTHORIZED);

      // Invalid token
      captured = null;
      authenticate({ headers: { authorization: 'Bearer invalid.jwt.token' } }, {}, (err) => {
        captured = err;
      });
      assert.equal(captured.statusCode, HTTP_STATUS.UNAUTHORIZED);
      assert.equal(captured.code, ERROR_CODES.TOKEN_INVALID);

      // Expired token
      const expired = signAccessToken({ sub: 42, role: ROLES.STUDENT }, testSecret, '-1s');
      captured = null;
      authenticate({ headers: { authorization: `Bearer ${expired}` } }, {}, (err) => {
        captured = err;
      });
      assert.equal(captured.statusCode, HTTP_STATUS.UNAUTHORIZED);
      assert.equal(captured.code, ERROR_CODES.SESSION_EXPIRED);

      // Suspended account
      const suspended = signAccessToken(
        { sub: 42, role: ROLES.STUDENT, accountStatus: ACCOUNT_STATUSES.SUSPENDED },
        testSecret,
        '5m'
      );
      captured = null;
      authenticate({ headers: { authorization: `Bearer ${suspended}` } }, {}, (err) => {
        captured = err;
      });
      assert.equal(captured.statusCode, HTTP_STATUS.FORBIDDEN);
      assert.equal(captured.code, ERROR_CODES.ACCOUNT_SUSPENDED);

      // Valid token
      const valid = signAccessToken(
        { sub: 77, email: 'student@example.test', role: ROLES.STUDENT },
        testSecret,
        '5m'
      );
      const req = { headers: { authorization: `Bearer ${valid}` } };
      captured = 'unset';
      authenticate(req, {}, (err) => {
        captured = err;
      });
      assert.equal(captured, undefined);
      assert.equal(req.user.id, 77);
      assert.equal(req.user.role, ROLES.STUDENT);
      assert.equal(Object.isFrozen(req.user), true);

      // Optional auth without token leaves req.user = null
      const optReq = { headers: {} };
      optionalAuthenticate(optReq, {}, () => {});
      assert.equal(optReq.user, null);
    } finally {
      if (prevSecret === undefined) delete process.env.JWT_SECRET;
      else process.env.JWT_SECRET = prevSecret;
    }
  });

  it('enforces role isolation and fine-grained permissions', () => {
    const adminOnly = authorize(ROLES.ADMIN);
    let err;
    adminOnly({ user: { id: 1, role: ROLES.STUDENT } }, {}, (e) => {
      err = e;
    });
    assert.equal(err.statusCode, HTTP_STATUS.FORBIDDEN);
    assert.equal(err.code, ERROR_CODES.ADMIN_ACCESS_DENIED);

    err = 'unset';
    adminOnly({ user: { id: 2, role: ROLES.ADMIN } }, {}, (e) => {
      err = e;
    });
    assert.equal(err, undefined);

    const permGuard = requirePermissions(PERMISSIONS.ADMIN_AUDIT_LOGS_READ);
    permGuard({ user: { id: 1, role: ROLES.STUDENT } }, {}, (e) => {
      err = e;
    });
    assert.equal(err.statusCode, HTTP_STATUS.FORBIDDEN);
  });
});

describe('Backend Foundation — Validation, Rate Limiter, Error Handler & Test DB Guard', () => {
  it('populates req.validated without mutating Express v5 getter-only req.query', () => {
    const req = { params: { id: '12' }, body: { title: 'Test' } };
    Object.defineProperty(req, 'query', {
      get() {
        return { page: '2' };
      },
    });

    const middleware = validateRequest({
      query(q) {
        return { errors: {}, value: { page: Number(q.page) } };
      },
    });

    let err = 'unset';
    middleware(req, {}, (e) => {
      err = e;
    });
    assert.equal(err, undefined);
    assert.equal(req.validated.query.page, 2);
  });

  it('enforces fixed-window rate limits with 429 and Retry-After', () => {
    const limiter = createRateLimiter({ windowMs: 60_000, maxRequests: 2, keyPrefix: 'test' });
    const req = { ip: '127.0.0.1' };

    for (let i = 0; i < 2; i += 1) {
      const res = createMockRes();
      let err;
      limiter(req, res, (e) => {
        err = e;
      });
      assert.equal(err, undefined);
    }

    const res3 = createMockRes();
    let err3;
    limiter(req, res3, (e) => {
      err3 = e;
    });
    assert.equal(err3.statusCode, HTTP_STATUS.TOO_MANY_REQUESTS);
    assert.equal(err3.code, ERROR_CODES.RATE_LIMITED);
    assert.ok(Number(res3.getHeader('retry-after')) >= 1);
  });

  it('sanitizes database connectivity errors and duplicate-key conflicts in errorHandler', () => {
    const req = { method: 'GET', originalUrl: '/api/v1/subjects', requestId: 'req-db-1' };

    const resDb = createMockRes();
    const dbErr = Object.assign(new Error('connect ECONNREFUSED 127.0.0.1:3306 secret'), {
      code: 'ECONNREFUSED',
    });
    errorHandler(dbErr, req, resDb, () => {});
    assert.equal(resDb._status, HTTP_STATUS.SERVICE_UNAVAILABLE);
    assert.equal(resDb._body.code, ERROR_CODES.SERVICE_UNAVAILABLE);
    assert.equal(resDb._body.message.includes('secret'), false);

    const resDup = createMockRes();
    errorHandler(Object.assign(new Error('Duplicate entry'), { code: 'ER_DUP_ENTRY' }), req, resDup, () => {});
    assert.equal(resDup._status, HTTP_STATUS.CONFLICT);
    assert.equal(resDup._body.code, ERROR_CODES.CONFLICT);

    const resApi = createMockRes();
    errorHandler(ApiError.badRequest('Invalid input', { email: 'Required' }), req, resApi, () => {});
    assert.equal(resApi._status, HTTP_STATUS.BAD_REQUEST);
    assert.deepEqual(resApi._body.details, { email: 'Required' });
    assert.equal(resApi._body.requestId, 'req-db-1');
  });

  it('prevents running test DB utilities against non-test databases', () => {
    assert.throws(() => assertSafeTestDatabaseName('smart_ai_study_planner'), /Refusing/);
    assert.doesNotThrow(() => assertSafeTestDatabaseName('smart_ai_study_planner_test'));
  });
});
