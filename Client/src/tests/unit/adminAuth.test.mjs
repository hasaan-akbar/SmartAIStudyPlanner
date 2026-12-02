import assert from 'node:assert/strict';
import test from 'node:test';
import {
  isAuthorizedAdminUser,
  validateAdminMfaCode,
} from '../../features/admin/services/adminAuthService.js';
import { normalizeApiError } from '../../services/api/errorNormalizer.js';

test('isAuthorizedAdminUser strictly allows only ADMIN role accounts', () => {
  assert.equal(isAuthorizedAdminUser({ role: 'ADMIN' }), true);
  assert.equal(isAuthorizedAdminUser({ role: 'admin' }), true);
  assert.equal(isAuthorizedAdminUser({ role: 'STUDENT' }), false);
  assert.equal(isAuthorizedAdminUser({ role: 'PREMIUM' }), false);
  assert.equal(isAuthorizedAdminUser({}), false);
  assert.equal(isAuthorizedAdminUser(null), false);
});

test('validateAdminMfaCode enforces 6-digit TOTP codes and backup recovery codes', () => {
  assert.equal(validateAdminMfaCode('', false), 'Please enter the 6-digit verification code.');
  assert.equal(validateAdminMfaCode('12345', false), 'Verification code must be exactly 6 digits.');
  assert.equal(validateAdminMfaCode('12345a', false), 'Verification code must be exactly 6 digits.');
  assert.equal(validateAdminMfaCode('482910', false), '');

  assert.equal(validateAdminMfaCode('', true), 'Please enter your backup recovery code.');
  assert.equal(validateAdminMfaCode('123', true), 'Please enter a valid backup recovery code.');
  assert.equal(validateAdminMfaCode('ABCD-EFGH-1234', true), '');
});

test('normalizeApiError maps adminLogin 403, 401, MFA failure, 429, 404, and network errors accurately', () => {
  const denied = normalizeApiError(
    { response: { status: 403, data: { code: 'ADMIN_ACCESS_DENIED' } } },
    'adminLogin'
  );
  assert.equal(denied.code, 'ADMIN_ACCESS_DENIED');
  assert.equal(denied.title, 'Administrator access required');

  const mfaErr = normalizeApiError(
    { response: { status: 401, data: { code: 'INVALID_MFA_CODE' } } },
    'adminLogin'
  );
  assert.equal(mfaErr.code, 'INVALID_MFA_CODE');
  assert.equal(mfaErr.title, 'Verification code rejected');

  const credErr = normalizeApiError(
    { response: { status: 401, data: { code: 'INVALID_CREDENTIALS' } } },
    'adminLogin'
  );
  assert.equal(credErr.title, 'Authentication failed');

  const rateErr = normalizeApiError(
    { response: { status: 429, data: { code: 'RATE_LIMITED' } } },
    'adminLogin'
  );
  assert.equal(rateErr.code, 'RATE_LIMITED');

  const notFound = normalizeApiError(
    { response: { status: 404, data: {} } },
    'adminLogin'
  );
  assert.equal(notFound.code, 'ENDPOINT_NOT_AVAILABLE');

  const net = normalizeApiError({ message: 'Network Error' }, 'adminLogin');
  assert.equal(net.code, 'NETWORK_ERROR');
});
