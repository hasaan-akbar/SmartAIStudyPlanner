import assert from 'node:assert/strict';
import { after, before, describe, it } from 'node:test';
import { createApp } from '../../src/app.js';
import { ERROR_CODES } from '../../src/constants/errorCodes.js';
import { HTTP_STATUS } from '../../src/constants/httpStatus.js';
import { ROLES } from '../../src/constants/roles.js';
import { startServer } from '../../src/server.js';
import { signAccessToken } from '../../src/utils/tokenUtils.js';

describe('Backend Foundation — HTTP Integration & Lifecycle', () => {
  let server;
  let baseUrl;
  const testSecret = 'api-foundation-test-jwt-secret-12345';
  let prevJwtSecret;

  before(async () => {
    prevJwtSecret = process.env.JWT_SECRET;
    process.env.JWT_SECRET = testSecret;

    const app = createApp();
    server = await new Promise((resolve) => {
      const s = app.listen(0, '127.0.0.1', () => resolve(s));
    });
    const { port } = server.address();
    baseUrl = `http://127.0.0.1:${port}`;
  });

  after(async () => {
    if (prevJwtSecret === undefined) delete process.env.JWT_SECRET;
    else process.env.JWT_SECRET = prevJwtSecret;

    if (server) {
      await new Promise((resolve) => server.close(resolve));
    }
  });

  it('responds with 200 OK, requestId, and security headers on /health and /api/v1/health', async () => {
    for (const endpoint of ['/health', '/api/v1/health']) {
      const res = await fetch(`${baseUrl}${endpoint}`);
      const json = await res.json();

      assert.equal(res.status, HTTP_STATUS.OK);
      assert.equal(json.success, true);
      assert.equal(json.data.status, 'ok');
      assert.ok(json.requestId);
      assert.equal(res.headers.get('x-content-type-options'), 'nosniff');
      assert.equal(res.headers.get('x-frame-options'), 'DENY');
      assert.equal(res.headers.get('x-powered-by'), null);
      assert.equal(res.headers.get('x-request-id'), json.requestId);
    }
  });

  it('returns consistent 404 envelope for unknown routes', async () => {
    const res = await fetch(`${baseUrl}/api/v1/non-existent-foundation-endpoint`);
    const json = await res.json();

    assert.equal(res.status, HTTP_STATUS.NOT_FOUND);
    assert.equal(json.success, false);
    assert.equal(json.code, ERROR_CODES.ENDPOINT_NOT_AVAILABLE);
    assert.ok(json.requestId);
    assert.equal(typeof json.details, 'object');
  });

  it('handles malformed JSON with 400 BAD_REQUEST and oversized payloads with 413', async () => {
    const badJsonRes = await fetch(`${baseUrl}/api/v1/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: '{"email": "broken',
    });
    const badJsonBody = await badJsonRes.json();
    assert.equal(badJsonRes.status, HTTP_STATUS.BAD_REQUEST);
    assert.equal(badJsonBody.code, ERROR_CODES.BAD_REQUEST);

    const oversizedRes = await fetch(`${baseUrl}/api/v1/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ data: 'x'.repeat(1_200_000) }),
    });
    const oversizedBody = await oversizedRes.json();
    assert.equal(oversizedRes.status, HTTP_STATUS.PAYLOAD_TOO_LARGE);
    assert.equal(oversizedBody.code, ERROR_CODES.PAYLOAD_TOO_LARGE);
  });

  it('enforces CORS allowlist for approved and unapproved origins', async () => {
    const allowedRes = await fetch(`${baseUrl}/api/v1/health`, {
      headers: { Origin: 'http://localhost:5173' },
    });
    assert.equal(allowedRes.status, HTTP_STATUS.OK);
    assert.equal(allowedRes.headers.get('access-control-allow-origin'), 'http://localhost:5173');
    assert.equal(allowedRes.headers.get('access-control-allow-credentials'), 'true');

    const blockedRes = await fetch(`${baseUrl}/api/v1/health`, {
      headers: { Origin: 'https://unapproved.example.com' },
    });
    const blockedBody = await blockedRes.json();
    assert.equal(blockedRes.status, HTTP_STATUS.FORBIDDEN);
    assert.equal(blockedBody.code, ERROR_CODES.FORBIDDEN);
  });

  it('enforces authentication and role authorization across protected API routes', async () => {
    const unauthRes = await fetch(`${baseUrl}/api/v1/subjects`);
    assert.equal(unauthRes.status, HTTP_STATUS.UNAUTHORIZED);

    const studentToken = signAccessToken({ sub: 10, role: ROLES.STUDENT }, testSecret, '5m');
    const studentOnAdmin = await fetch(`${baseUrl}/api/v1/admin/users`, {
      headers: { Authorization: `Bearer ${studentToken}` },
    });
    const studentOnAdminBody = await studentOnAdmin.json();
    assert.equal(studentOnAdmin.status, HTTP_STATUS.FORBIDDEN);
    assert.equal(studentOnAdminBody.code, ERROR_CODES.ADMIN_ACCESS_DENIED);

    const studentOnSubjects = await fetch(`${baseUrl}/api/v1/subjects`, {
      headers: { Authorization: `Bearer ${studentToken}` },
    });
    assert.notEqual(studentOnSubjects.status, HTTP_STATUS.UNAUTHORIZED);
    assert.notEqual(studentOnSubjects.status, HTTP_STATUS.FORBIDDEN);

    const studentOnDashboard = await fetch(`${baseUrl}/api/v1/dashboard/summary`, {
      headers: { Authorization: `Bearer ${studentToken}` },
    });
    assert.notEqual(studentOnDashboard.status, HTTP_STATUS.UNAUTHORIZED);
    assert.notEqual(studentOnDashboard.status, HTTP_STATUS.FORBIDDEN);
    assert.notEqual(studentOnDashboard.status, HTTP_STATUS.NOT_IMPLEMENTED);

    const adminToken = signAccessToken({ sub: 1, role: ROLES.ADMIN }, testSecret, '5m');
    const adminOnUsers = await fetch(`${baseUrl}/api/v1/admin/users`, {
      headers: { Authorization: `Bearer ${adminToken}` },
    });
    assert.notEqual(adminOnUsers.status, HTTP_STATUS.UNAUTHORIZED);
    assert.notEqual(adminOnUsers.status, HTTP_STATUS.FORBIDDEN);
    assert.notEqual(adminOnUsers.status, HTTP_STATUS.NOT_IMPLEMENTED);
  });

  it('verifies startServer() boot, fail-fast secret validation, and graceful shutdown', async () => {
    await assert.rejects(
      () =>
        startServer({
          port: 0,
          host: '127.0.0.1',
          registerSignalHandlers: false,
          requireRuntimeSecrets: true,
        }),
      (error) => error?.code === 'INVALID_ENVIRONMENT'
    );

    const { server: bootedServer, shutdown } = await startServer({
      port: 0,
      host: '127.0.0.1',
      registerSignalHandlers: false,
      verifyDbOnStart: false,
      requireRuntimeSecrets: false,
    });

    try {
      const { port } = bootedServer.address();
      const res = await fetch(`http://127.0.0.1:${port}/api/v1/health`);
      assert.equal(res.status, HTTP_STATUS.OK);
    } finally {
      await shutdown('TEST_SHUTDOWN');
    }

    assert.equal(bootedServer.listening, false);
  });
});
