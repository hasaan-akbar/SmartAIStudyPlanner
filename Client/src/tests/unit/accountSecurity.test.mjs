import assert from 'node:assert/strict';
import test from 'node:test';
import {
  evaluateAccountPasswordRules,
  mapSecurityServerFieldErrors,
  normalizeActiveSessionsResponse,
  validateChangePasswordForm,
} from '../../features/profile/validations/securityValidation.js';
import { normalizeApiError } from '../../services/api/errorNormalizer.js';

test('evaluateAccountPasswordRules enforces 12-char mixed-case + number + symbol policy', () => {
  const weak = evaluateAccountPasswordRules('Short1!');
  assert.equal(weak.minLength, false);
  assert.equal(weak.meetsAll, false);

  const noSymbol = evaluateAccountPasswordRules('LongPassword123');
  assert.equal(noSymbol.minLength, true);
  assert.equal(noSymbol.mixedCase, true);
  assert.equal(noSymbol.hasNumber, true);
  assert.equal(noSymbol.hasSymbol, false);
  assert.equal(noSymbol.meetsAll, false);

  const strong = evaluateAccountPasswordRules('StudyPlan2026!Secure');
  assert.equal(strong.meetsAll, true);
});

test('validateChangePasswordForm checks current password, distinct new password, and confirmation', () => {
  const sameAsCurrent = validateChangePasswordForm({
    currentPassword: 'StudyPlan2026!Secure',
    newPassword: 'StudyPlan2026!Secure',
    confirmPassword: 'StudyPlan2026!Secure',
  });
  assert.equal(sameAsCurrent.isValid, false);
  assert.match(sameAsCurrent.errors.newPassword, /different/);

  const mismatch = validateChangePasswordForm({
    currentPassword: 'OldPassword123!#',
    newPassword: 'NewPassword2026!#',
    confirmPassword: 'OtherPassword2026!#',
  });
  assert.equal(mismatch.isValid, false);
  assert.equal(mismatch.errors.confirmPassword, 'Passwords do not match.');

  const valid = validateChangePasswordForm({
    currentPassword: 'OldPassword123!#',
    newPassword: 'NewPassword2026!#',
    confirmPassword: 'NewPassword2026!#',
  });
  assert.equal(valid.isValid, true);
  assert.deepEqual(valid.errors, {});
});

test('normalizeActiveSessionsResponse sorts current session first and omits sensitive tokens', () => {
  const result = normalizeActiveSessionsResponse({
    data: {
      capabilities: { session_revocation: true },
      sessions: [
        {
          id: 'sess-2',
          is_current: false,
          device_type: 'mobile',
          device_label: 'Safari on iOS',
          location: 'Seattle, WA',
          refresh_token: 'SECRET_SHOULD_NOT_APPEAR',
          created_at: '2026-11-20T09:00:00.000Z',
        },
        {
          id: 'sess-1',
          is_current: true,
          device_type: 'desktop',
          device_label: 'Chrome on macOS',
          location: 'Seattle, WA',
          auth_method: 'Verified Email Auth',
          access_token: 'SECRET_TOKEN',
          created_at: '2026-11-24T12:00:00.000Z',
        },
      ],
    },
  });

  assert.equal(result.capabilities.sessionRevocation, true);
  assert.equal(result.sessions.length, 2);
  assert.equal(result.sessions[0].id, 'sess-1');
  assert.equal(result.sessions[0].isCurrent, true);
  assert.equal('access_token' in result.sessions[0], false);
  assert.equal('refresh_token' in result.sessions[1], false);
});

test('mapSecurityServerFieldErrors and normalizeApiError handle invalid current password, rate limits, and 404', () => {
  const mapped = mapSecurityServerFieldErrors({
    current_password: 'Incorrect password',
    new_password: 'Password previously used',
  });
  assert.equal(mapped.currentPassword, 'Incorrect password');
  assert.equal(mapped.newPassword, 'Password previously used');

  const wrongCur = normalizeApiError(
    { response: { status: 401, data: { code: 'INVALID_CURRENT_PASSWORD' } } },
    'accountSecurity'
  );
  assert.equal(wrongCur.code, 'INVALID_CURRENT_PASSWORD');
  assert.ok(wrongCur.fieldErrors.current_password);

  const expired = normalizeApiError(
    { response: { status: 401, data: { code: 'UNAUTHORIZED' } } },
    'accountSecurity'
  );
  assert.equal(expired.code, 'UNAUTHORIZED');
  assert.equal(expired.title, 'Session expired');

  const rateLimited = normalizeApiError(
    { response: { status: 429, data: { code: 'RATE_LIMITED' } } },
    'accountSecurity'
  );
  assert.equal(rateLimited.code, 'RATE_LIMITED');

  const unavailable = normalizeApiError(
    { response: { status: 404, data: {} } },
    'accountSecurity'
  );
  assert.equal(unavailable.code, 'ENDPOINT_NOT_AVAILABLE');
});
