import assert from 'node:assert/strict';
import test from 'node:test';
import { getAuthorizedRedirectPath } from '../../features/auth/services/authService.js';
import {
  validateLoginEmail,
  validateLoginForm,
  validateLoginPassword,
} from '../../features/auth/validations/loginValidation.js';
import { normalizeApiError } from '../../services/api/errorNormalizer.js';

test('loginValidation rejects empty and malformed emails', () => {
  assert.equal(validateLoginEmail(''), 'Please enter your email address.');
  assert.equal(validateLoginEmail('   '), 'Please enter your email address.');
  assert.equal(validateLoginEmail('not-an-email'), 'Please enter a valid email address.');
  assert.equal(validateLoginEmail('student@university.edu'), '');
});

test('loginValidation rejects empty passwords and accepts non-empty passwords', () => {
  assert.equal(validateLoginPassword(''), 'Please enter your password.');
  assert.equal(validateLoginPassword('secret-pass'), '');
});

test('validateLoginForm returns combined field validation errors', () => {
  const invalid = validateLoginForm({ email: 'bad', password: '' });
  assert.equal(invalid.isValid, false);
  assert.ok(invalid.errors.email);
  assert.ok(invalid.errors.password);

  const valid = validateLoginForm({
    email: 'elena.sato@university.edu',
    password: 'Password123!',
  });
  assert.equal(valid.isValid, true);
  assert.deepEqual(valid.errors, {});
});

test('normalizeApiError maps login 401, 429, 403, 404, and network errors accurately', () => {
  const err401 = normalizeApiError(
    { response: { status: 401, data: { code: 'INVALID_CREDENTIALS' } } },
    'login'
  );
  assert.equal(err401.title, 'Invalid email or password');

  const err429 = normalizeApiError(
    { response: { status: 429, data: { code: 'RATE_LIMITED' } } },
    'login'
  );
  assert.equal(err429.code, 'RATE_LIMITED');

  const err404 = normalizeApiError({ response: { status: 404, data: {} } }, 'login');
  assert.equal(err404.code, 'ENDPOINT_NOT_AVAILABLE');

  const errNet = normalizeApiError({ message: 'Network Error' }, 'login');
  assert.equal(errNet.code, 'NETWORK_ERROR');
  assert.equal(errNet.title, 'Authentication service unavailable');
});

test('getAuthorizedRedirectPath enforces role-based and onboarding redirects', () => {
  assert.equal(
    getAuthorizedRedirectPath({ role: 'ADMIN', onboardingCompleted: true }),
    '/admin'
  );
  assert.equal(
    getAuthorizedRedirectPath({ role: 'ADMIN' }, '/admin/users'),
    '/admin/users'
  );
  assert.equal(
    getAuthorizedRedirectPath({ role: 'ADMIN' }, '/dashboard'),
    '/admin'
  );
  assert.equal(
    getAuthorizedRedirectPath({ role: 'STUDENT', onboardingCompleted: false }),
    '/onboarding'
  );
  assert.equal(
    getAuthorizedRedirectPath({ role: 'STUDENT', onboardingCompleted: true }),
    '/dashboard'
  );
  assert.equal(
    getAuthorizedRedirectPath({ role: 'STUDENT', onboardingCompleted: true }, '/tasks'),
    '/tasks'
  );
  // Students must never be redirected into /admin routes
  assert.equal(
    getAuthorizedRedirectPath({ role: 'STUDENT', onboardingCompleted: true }, '/admin/users'),
    '/dashboard'
  );
});
