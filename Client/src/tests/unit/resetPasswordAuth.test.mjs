import assert from 'node:assert/strict';
import test from 'node:test';
import {
  evaluatePasswordStrength,
  getPasswordRequirements,
  validateResetPasswordForm,
} from '../../features/auth/validations/registerValidation.js';
import { normalizeApiError } from '../../services/api/errorNormalizer.js';

test('getPasswordRequirements evaluates all 4 reset password rules individually', () => {
  assert.deepEqual(getPasswordRequirements('abc'), {
    minLength: false,
    mixedCase: false,
    hasNumber: false,
    hasSymbol: false,
  });
  assert.deepEqual(getPasswordRequirements('StudyPlan1!'), {
    minLength: true,
    mixedCase: true,
    hasNumber: true,
    hasSymbol: true,
  });
});

test('validateResetPasswordForm enforces all 4 password criteria and matching confirmation', () => {
  const weak = validateResetPasswordForm({
    password: 'password123',
    confirmPassword: 'password123',
  });
  assert.equal(weak.isValid, false);
  assert.equal(weak.errors.password, 'Please meet all password requirements above.');
  assert.equal(weak.errors.confirmPassword, undefined);

  const mismatch = validateResetPasswordForm({
    password: 'StudyPlan1!',
    confirmPassword: 'OtherPlan1!',
  });
  assert.equal(mismatch.isValid, false);
  assert.equal(mismatch.errors.confirmPassword, 'Passwords do not match.');

  const valid = validateResetPasswordForm({
    password: 'StudyPlan1!',
    confirmPassword: 'StudyPlan1!',
  });
  assert.equal(valid.isValid, true);
  assert.deepEqual(valid.errors, {});
  assert.equal(evaluatePasswordStrength('StudyPlan1!').compactLabel, 'Strength: Strong');
});

test('normalizeApiError maps expired, used, invalid, 404, 429, and network errors for resetPassword', () => {
  const expired = normalizeApiError(
    { response: { status: 410, data: { code: 'TOKEN_EXPIRED' } } },
    'resetPassword'
  );
  assert.equal(expired.code, 'TOKEN_EXPIRED');
  assert.equal(expired.title, 'Reset link expired');

  const used = normalizeApiError(
    { response: { status: 400, data: { code: 'TOKEN_USED' } } },
    'resetPassword'
  );
  assert.equal(used.code, 'TOKEN_USED');
  assert.equal(used.title, 'Invalid reset link');

  const invalid = normalizeApiError(
    { response: { status: 401, data: { code: 'TOKEN_INVALID' } } },
    'resetPassword'
  );
  assert.equal(invalid.code, 'TOKEN_INVALID');

  const notFound = normalizeApiError(
    { response: { status: 404, data: {} } },
    'resetPassword'
  );
  assert.equal(notFound.code, 'ENDPOINT_NOT_AVAILABLE');

  const rate = normalizeApiError(
    { response: { status: 429, data: { code: 'RATE_LIMITED' } } },
    'resetPassword'
  );
  assert.equal(rate.code, 'RATE_LIMITED');

  const net = normalizeApiError({ message: 'Network Error' }, 'resetPassword');
  assert.equal(net.code, 'NETWORK_ERROR');
});
