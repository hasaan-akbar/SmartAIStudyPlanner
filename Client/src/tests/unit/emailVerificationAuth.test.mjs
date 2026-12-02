import assert from 'node:assert/strict';
import test from 'node:test';
import { maskEmailAddress } from '../../features/auth/validations/loginValidation.js';
import { normalizeApiError } from '../../services/api/errorNormalizer.js';

test('maskEmailAddress masks destination emails safely for UI display', () => {
  assert.equal(maskEmailAddress('elena.sato@university.edu'), 'el***@university.edu');
  assert.equal(maskEmailAddress('ab@edu.pk'), 'a***@edu.pk');
  assert.equal(maskEmailAddress(''), '');
  assert.equal(maskEmailAddress('invalid'), '');
});

test('normalizeApiError maps expired, used, invalid, rate-limited, 404, and network errors for verifyEmail', () => {
  const expired = normalizeApiError(
    { response: { status: 410, data: { code: 'TOKEN_EXPIRED' } } },
    'verifyEmail'
  );
  assert.equal(expired.code, 'TOKEN_EXPIRED');
  assert.equal(expired.title, 'Verification link expired');

  const used = normalizeApiError(
    { response: { status: 400, data: { code: 'TOKEN_USED' } } },
    'verifyEmail'
  );
  assert.equal(used.code, 'TOKEN_USED');
  assert.equal(used.title, 'Invalid verification link');

  const invalid = normalizeApiError(
    { response: { status: 401, data: { code: 'TOKEN_INVALID' } } },
    'verifyEmail'
  );
  assert.equal(invalid.code, 'TOKEN_INVALID');

  const rate = normalizeApiError(
    { response: { status: 429, data: { code: 'RATE_LIMITED', retryAfterSeconds: 45 } } },
    'verifyEmail'
  );
  assert.equal(rate.code, 'RATE_LIMITED');
  assert.equal(rate.retryAfterSeconds, 45);

  const notFound = normalizeApiError(
    { response: { status: 404, data: {} } },
    'verifyEmail'
  );
  assert.equal(notFound.code, 'ENDPOINT_NOT_AVAILABLE');

  const net = normalizeApiError({ message: 'Network Error' }, 'verifyEmail');
  assert.equal(net.code, 'NETWORK_ERROR');
});
