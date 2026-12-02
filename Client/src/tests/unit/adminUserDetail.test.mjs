import assert from 'node:assert/strict';
import test from 'node:test';
import {
  ADMIN_ACTION_REASON_CATEGORIES,
  isValidAdminUserId,
  normalizeAdminUserDetail,
  validateSensitiveActionForm,
} from '../../features/admin/validations/adminUserDetailUtils.js';

test('normalizeAdminUserDetail parses least-privilege metadata and strips secrets and private study notes', () => {
  const detail = normalizeAdminUserDetail({
    data: {
      user: {
        id: 'usr_90214',
        full_name: 'Elena Sato',
        email: 'elena.sato@university.edu',
        email_verified: true,
        account_status: 'active',
        created_at: '2026-09-04T00:00:00Z',
        last_sign_in_at: '2026-11-26T12:00:00Z',
        onboarding_completed: true,
        mfa_enabled: false,
        degree_program: 'B.S. Computer Science',
        password_hash: '$2b$12$hidden',
        mfa_secret: 'SECRET_MFA_KEY',
        session_tokens: ['tok_1', 'tok_2'],
        private_notes: 'Personal study notes must never be shown',
      },
      subscription: {
        plan_name: 'Free Tier',
        status: 'FREE',
        renewal_date: null,
        payment_provider: null,
      },
      usage_summary: {
        ai_plan_generations_used: 3,
        ai_plan_generations_limit: 3,
        ai_assistant_prompts_used: 12,
        ai_assistant_prompts_limit: 15,
        subjects_count: 4,
        focus_sessions_completed: 18,
      },
      audit_history: [
        {
          id: 'aud_1',
          created_at: '2026-11-18T09:42:00Z',
          administrator: 'Marcus Chen',
          action: 'Quota Reset',
          reason: 'Support ticket SUP-1940: cleared failed generation count.',
        },
      ],
    },
  });

  assert.equal(detail.id, 'usr_90214');
  assert.equal(detail.initials, 'ES');
  assert.equal(detail.accountStatus, 'ACTIVE');
  assert.equal(detail.emailVerified, true);
  assert.equal(detail.registration.registeredLabel, 'Sep 04, 2026');
  assert.equal(detail.registration.onboardingLabel, 'Completed');
  assert.equal(detail.registration.authMethodLabel, 'Password (MFA Off)');
  assert.equal(detail.registration.academicProgram, 'B.S. Computer Science');
  assert.equal(detail.subscription.billingStatusCode, 'FREE');
  assert.equal(detail.subscription.paymentProviderLabel, 'None linked');
  assert.equal(detail.usage.aiPlanGenerationsLabel, '3 / 3 this period');
  assert.equal(detail.usage.subjectsCountLabel, '4 configured');
  assert.equal(detail.usage.focusSessionsLabel, '18 completed');
  assert.equal(detail.auditHistory.length, 1);
  assert.equal(detail.auditHistory[0].timestampUtc, 'Nov 18, 2026 · 09:42');

  // Verify zero credential or private coursework leakage
  const serialized = JSON.stringify(detail);
  assert.equal(serialized.includes('password_hash'), false);
  assert.equal(serialized.includes('SECRET_MFA_KEY'), false);
  assert.equal(serialized.includes('tok_1'), false);
  assert.equal(serialized.includes('Personal study notes'), false);
});

test('isValidAdminUserId accepts valid identifiers and rejects malformed or path-traversal values', () => {
  assert.equal(isValidAdminUserId('usr_90214'), true);
  assert.equal(isValidAdminUserId('12345'), true);
  assert.equal(isValidAdminUserId('../etc/passwd'), false);
  assert.equal(isValidAdminUserId(''), false);
  assert.equal(isValidAdminUserId('a'), false);
});

test('validateSensitiveActionForm validates category, reference, and required factual reason note', () => {
  const invalid = validateSensitiveActionForm({
    category: 'Unknown',
    note: 'no',
  });
  assert.equal(invalid.isValid, false);
  assert.ok(invalid.errors.category);
  assert.ok(invalid.errors.note);

  const valid = validateSensitiveActionForm({
    category: ADMIN_ACTION_REASON_CATEGORIES[0],
    reference: 'SEC-4092',
    note: 'Verified repeated automated scraping attempts.',
  });
  assert.equal(valid.isValid, true);
  assert.equal(
    valid.sanitized.formattedReason,
    'Policy violation / abuse (SEC-4092): Verified repeated automated scraping attempts.'
  );
});
