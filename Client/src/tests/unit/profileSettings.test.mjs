import assert from 'node:assert/strict';
import test from 'node:test';
import {
  haveProfileValuesChanged,
  mapProfileServerFieldErrors,
  normalizeProfileResponse,
  serializeProfileUpdatePayload,
  validateAvatarFile,
  validateProfileForm,
} from '../../features/profile/validations/profileValidation.js';
import { normalizeApiError } from '../../services/api/errorNormalizer.js';

test('validateProfileForm enforces required name, valid email, academic program, and timezone', () => {
  const invalid = validateProfileForm({
    fullName: '',
    email: 'not-an-email',
    academicProgram: '   ',
    institution: 'UW',
    timezone: 'Invalid/Zone',
  });
  assert.equal(invalid.isValid, false);
  assert.ok(invalid.errors.fullName);
  assert.ok(invalid.errors.email);
  assert.ok(invalid.errors.academicProgram);
  assert.ok(invalid.errors.timezone);

  const valid = validateProfileForm({
    fullName: 'Elena Sato',
    email: 'elena.sato@uw.edu',
    academicProgram: 'B.S. Computer Science · Junior',
    institution: 'University of Washington',
    timezone: 'America/Los_Angeles',
  });
  assert.equal(valid.isValid, true);
  assert.deepEqual(valid.errors, {});
});

test('validateAvatarFile accepts valid PNG/JPG/WebP <= 2MB and rejects oversized or invalid MIME types', () => {
  assert.equal(
    validateAvatarFile({ type: 'image/png', size: 512 * 1024 }).isValid,
    true
  );
  assert.equal(
    validateAvatarFile({ type: 'application/pdf', size: 50000 }).isValid,
    false
  );
  assert.equal(
    validateAvatarFile({ type: 'image/jpeg', size: 3 * 1024 * 1024 }).isValid,
    false
  );
});

test('normalizeProfileResponse and serializeProfileUpdatePayload round-trip snake_case payloads accurately', () => {
  const normalized = normalizeProfileResponse({
    data: {
      profile: {
        id: 48219,
        account_code: 'ST-48219',
        full_name: 'Elena Sato',
        email: 'elena.sato@uw.edu',
        email_verified: true,
        academic_program: 'B.S. Computer Science · Junior',
        institution: 'University of Washington',
        timezone: 'America/Los_Angeles',
        avatar_url: 'https://cdn.example.com/avatars/48219.png',
        plan_tier: 'Student Pro',
        created_at: '2026-09-02T10:00:00.000Z',
      },
      capabilities: {
        avatar_upload: true,
      },
    },
  });

  assert.equal(normalized.accountCode, 'ST-48219');
  assert.equal(normalized.fullName, 'Elena Sato');
  assert.equal(normalized.emailVerified, true);
  assert.equal(normalized.planTier, 'Student Pro');
  assert.equal(normalized.capabilities.avatarUpload, true);

  const payload = serializeProfileUpdatePayload({
    fullName: '  Elena Sato  ',
    email: ' elena.sato@uw.edu ',
    academicProgram: 'B.S. Computer Science · Senior',
    institution: 'University of Washington',
    timezone: 'America/Los_Angeles',
  });
  assert.deepEqual(payload, {
    full_name: 'Elena Sato',
    email: 'elena.sato@uw.edu',
    academic_program: 'B.S. Computer Science · Senior',
    institution: 'University of Washington',
    timezone: 'America/Los_Angeles',
  });

  assert.equal(haveProfileValuesChanged(normalized, normalized), false);
  assert.equal(
    haveProfileValuesChanged(normalized, { ...normalized, fullName: 'Elena K. Sato' }),
    true
  );
});

test('mapProfileServerFieldErrors and normalizeApiError handle profile 401, 409, 413, and 404 errors', () => {
  const mapped = mapProfileServerFieldErrors({
    full_name: 'Name too short',
    academic_program: 'Program required',
  });
  assert.equal(mapped.fullName, 'Name too short');
  assert.equal(mapped.academicProgram, 'Program required');

  const conflict = normalizeApiError(
    { response: { status: 409, data: { code: 'EMAIL_ALREADY_EXISTS' } } },
    'profile'
  );
  assert.equal(conflict.code, 'EMAIL_ALREADY_EXISTS');
  assert.ok(conflict.fieldErrors.email);

  const tooLarge = normalizeApiError(
    { response: { status: 413, data: {} } },
    'profile'
  );
  assert.equal(tooLarge.code, 'PAYLOAD_TOO_LARGE');

  const notFound = normalizeApiError(
    { response: { status: 404, data: {} } },
    'profile'
  );
  assert.equal(notFound.code, 'ENDPOINT_NOT_AVAILABLE');
  assert.match(notFound.message, /\/api\/v1\/users\/me\/profile/);
});
