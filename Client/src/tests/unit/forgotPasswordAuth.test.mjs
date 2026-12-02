import assert from 'node:assert/strict';
import test from 'node:test';
import { validateLoginEmail } from '../../features/auth/validations/loginValidation.js';
import { normalizeApiError } from '../../services/api/errorNormalizer.js';

test('forgotPassword reuses email format and required validation', () => {
  assert.ok(validateLoginEmail(''));
  assert.ok(validateLoginEmail('invalid-email'));
  assert.equal(validateLoginEmail('elena.sato@university.edu'), '');
});

test('normalizeApiError maps forgotPassword rate-limit, validation, 404, and network errors without account enumeration', () => {
  const rate = normalizeApiError(
    { response: { status: 429, data: { code: 'RATE_LIMITED' } } },
    'forgotPassword'
  );
  assert.equal(rate.code, 'RATE_LIMITED');
  assert.equal(rate.title, 'Too many recovery requests');

  const invalid = normalizeApiError(
    { response: { status: 400, data: {} } },
    'forgotPassword'
  );
  assert.equal(invalid.title, 'Invalid email address');

  const notFound = normalizeApiError(
    { response: { status: 404, data: {} } },
    'forgotPassword'
  );
  assert.equal(notFound.code, 'ENDPOINT_NOT_AVAILABLE');
  assert.ok(!notFound.message.toLowerCase().includes('no account'));

  const net = normalizeApiError({ message: 'Network Error' }, 'forgotPassword');
  assert.equal(net.code, 'NETWORK_ERROR');
});
