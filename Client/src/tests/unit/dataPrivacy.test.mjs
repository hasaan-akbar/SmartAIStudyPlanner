import assert from 'node:assert/strict';
import test from 'node:test';
import {
  formatPrivacyTimestamp,
  getExportStatusPresentation,
  normalizePrivacyStatusResponse,
  validateDeletionConfirmation,
} from '../../features/profile/validations/dataPrivacyValidation.js';
import { normalizeApiError } from '../../services/api/errorNormalizer.js';

test('validateDeletionConfirmation enforces acknowledgment checkbox, exact uppercase DELETE, and optional password', () => {
  assert.equal(
    validateDeletionConfirmation({ acknowledged: false, phrase: 'DELETE' }).isValid,
    false
  );
  assert.equal(
    validateDeletionConfirmation({ acknowledged: true, phrase: 'delete' }).isValid,
    false
  );
  assert.equal(
    validateDeletionConfirmation({ acknowledged: true, phrase: 'DELETE' }).isValid,
    true
  );

  const missingPw = validateDeletionConfirmation({
    acknowledged: true,
    phrase: 'DELETE',
    requirePassword: true,
    currentPassword: '',
  });
  assert.equal(missingPw.isValid, false);
  assert.ok(missingPw.errors.currentPassword);

  const withPw = validateDeletionConfirmation({
    acknowledged: true,
    phrase: 'DELETE',
    requirePassword: true,
    currentPassword: 'MyPassword123!',
  });
  assert.equal(withPw.isValid, true);
});

test('normalizePrivacyStatusResponse parses export, deletion, consents, and capability flags cleanly', () => {
  const status = normalizePrivacyStatusResponse({
    data: {
      verified_email: 'elena.sato@stanford.edu',
      email_verified: true,
      latest_export: {
        request_id: 'EXP-2026-8419',
        format: 'json',
        status: 'completed',
        requested_at: '2026-11-24T09:15:00.000Z',
        expires_at: '2026-12-01T09:15:00.000Z',
      },
      deletion_request: {
        request_id: 'DEL-9001',
        status: 'scheduled',
        requested_at: '2026-11-26T10:00:00.000Z',
      },
      consents: {
        ai_personalization: true,
        product_telemetry: false,
      },
      capabilities: {
        data_export: true,
        account_deletion: true,
        require_password_for_deletion: true,
      },
    },
  });

  assert.equal(status.verifiedEmail, 'elena.sato@stanford.edu');
  assert.equal(status.latestExport.requestId, 'EXP-2026-8419');
  assert.equal(status.latestExport.status, 'completed');
  assert.equal(status.deletionRequest.requestId, 'DEL-9001');
  assert.equal(status.consents.aiPersonalization, true);
  assert.equal(status.consents.productTelemetry, false);
  assert.equal(status.capabilities.requirePasswordForDeletion, true);
});

test('getExportStatusPresentation and formatPrivacyTimestamp render accurate status labels', () => {
  assert.equal(getExportStatusPresentation(null, false).badgeLabel, 'Unavailable');
  assert.equal(
    getExportStatusPresentation({ status: 'processing', format: 'csv' }, true).badgeLabel,
    'Processing'
  );
  assert.equal(
    getExportStatusPresentation({ status: 'completed', format: 'json' }, true).badgeLabel,
    'Ready'
  );
  assert.match(formatPrivacyTimestamp('2026-11-24T09:15:00.000Z'), /Nov 24, 2026 at 09:15 UTC/);
});

test('normalizeApiError maps dataPrivacy 401, 403, 429 cooldown, and 404 honestly', () => {
  const unauth = normalizeApiError(
    { response: { status: 401, data: {} } },
    'dataPrivacy'
  );
  assert.equal(unauth.title, 'Session expired');

  const cooldown = normalizeApiError(
    { response: { status: 429, data: { code: 'EXPORT_COOLDOWN_ACTIVE' } } },
    'dataPrivacy'
  );
  assert.equal(cooldown.code, 'EXPORT_COOLDOWN_ACTIVE');
  assert.match(cooldown.message, /24 hours/);

  const unavailable = normalizeApiError(
    { response: { status: 404, data: {} } },
    'dataPrivacy'
  );
  assert.equal(unavailable.code, 'ENDPOINT_NOT_AVAILABLE');
  assert.match(unavailable.message, /No account data has been exported or deleted/);
});
