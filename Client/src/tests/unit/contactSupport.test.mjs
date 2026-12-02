import assert from 'node:assert/strict';
import test from 'node:test';
import {
  SUPPORT_FIELD_LIMITS,
  SUPPORT_INQUIRY_CATEGORIES,
  buildSupportRequestPayload,
  createSupportIdempotencyKey,
  normalizeSupportSubmissionResponse,
  validateSupportForm,
} from '../../features/dashboard/validations/supportValidation.js';
import { normalizeApiError } from '../../services/api/errorNormalizer.js';

test('validateSupportForm validates all required fields, categories, and lengths accurately', () => {
  const empty = validateSupportForm({});
  assert.equal(empty.isValid, false);
  assert.ok(empty.errors.fullName);
  assert.ok(empty.errors.email);
  assert.ok(empty.errors.category);
  assert.ok(empty.errors.subject);
  assert.ok(empty.errors.message);

  const invalidDetails = validateSupportForm({
    fullName: 'Elena Sato',
    email: 'not-an-email',
    category: 'unknown_cat',
    subject: 'Hi',
    message: 'Too short',
  });
  assert.equal(invalidDetails.isValid, false);
  assert.equal(invalidDetails.errors.fullName, undefined);
  assert.ok(invalidDetails.errors.email);
  assert.ok(invalidDetails.errors.category);
  assert.ok(invalidDetails.errors.subject);
  assert.ok(invalidDetails.errors.message);

  const valid = validateSupportForm({
    fullName: '  Elena Sato ',
    email: ' elena.sato@university.edu ',
    category: 'planner',
    subject: '  Weekly study hours adjustment  ',
    message: '  My weekly timetable does not reflect Tuesday evening availability.  ',
  });
  assert.equal(valid.isValid, true);
  assert.deepEqual(valid.errors, {});
  assert.equal(valid.sanitized.fullName, 'Elena Sato');
  assert.equal(valid.sanitized.email, 'elena.sato@university.edu');
  assert.equal(SUPPORT_INQUIRY_CATEGORIES.length, 6);
  assert.equal(SUPPORT_FIELD_LIMITS.messageMin, 10);
});

test('buildSupportRequestPayload associates authenticated user ID and omits it for guests', () => {
  const guestPayload = buildSupportRequestPayload({
    fullName: 'Guest Student',
    email: 'guest@edu.org',
    category: 'general',
    subject: 'Question about onboarding',
    message: 'Can I import my subjects after registering an account?',
    authenticatedUser: null,
  });
  assert.equal(guestPayload.user_id, undefined);
  assert.equal(guestPayload.full_name, 'Guest Student');

  const authPayload = buildSupportRequestPayload({
    fullName: 'Elena Sato',
    email: 'elena.sato@university.edu',
    category: 'subscription',
    subject: 'Billing invoice lookup',
    message: 'Checking where to download my latest invoice receipt.',
    authenticatedUser: { id: 'usr_908', email: 'elena.sato@university.edu' },
  });
  assert.equal(authPayload.user_id, 'usr_908');
  assert.equal(authPayload.category, 'subscription');
});

test('createSupportIdempotencyKey generates unique keys and response normalizer extracts ticket reference', () => {
  const k1 = createSupportIdempotencyKey();
  const k2 = createSupportIdempotencyKey();
  assert.ok(k1.startsWith('sup_'));
  assert.ok(k2.startsWith('sup_'));
  assert.notEqual(k1, k2);

  const normalized = normalizeSupportSubmissionResponse(
    {
      data: {
        ticket_id: 'SUP-2026-4412',
        email: 'elena.sato@university.edu',
        status: 'open',
      },
    },
    'fallback@edu.org'
  );
  assert.equal(normalized.ticketId, 'SUP-2026-4412');
  assert.equal(normalized.email, 'elena.sato@university.edu');
  assert.equal(normalized.status, 'open');
});

test('normalizeApiError maps support 422, 429, 404/501, and network errors honestly', () => {
  const err422 = normalizeApiError(
    { response: { status: 422, data: { details: { email: 'Invalid domain' } } } },
    'support'
  );
  assert.equal(err422.status, 422);
  assert.equal(err422.fieldErrors.email, 'Invalid domain');

  const err429 = normalizeApiError({ response: { status: 429, data: {} } }, 'support');
  assert.equal(err429.code, 'RATE_LIMITED');
  assert.equal(err429.title, 'Too many support requests');

  const err404 = normalizeApiError({ response: { status: 404, data: {} } }, 'support');
  assert.equal(err404.code, 'ENDPOINT_NOT_AVAILABLE');
  assert.ok(err404.message.includes('not submitted'));

  const errNet = normalizeApiError({ message: 'Network Error' }, 'support');
  assert.equal(errNet.status, 0);
  assert.equal(errNet.title, 'Support service unavailable');
});
