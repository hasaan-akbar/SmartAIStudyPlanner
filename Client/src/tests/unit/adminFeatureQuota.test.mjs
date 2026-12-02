import assert from 'node:assert/strict';
import test from 'node:test';
import { ADMIN_PRIMARY_NAV } from '../../app/constants/navigation.js';
import { ADMIN_ROUTES } from '../../app/constants/routes.js';
import {
  diffFeatureQuotaRules,
  normalizeFeatureQuotaResponse,
  validateEntitlementAuditNote,
  validateFeatureQuotaChanges,
  validateFeatureQuotaRule,
} from '../../features/admin/validations/adminFeatureQuotaUtils.js';
import { normalizeApiError } from '../../services/api/errorNormalizer.js';

test('normalizeFeatureQuotaResponse parses policy version, entitlement rules, unlimited quotas, and audit log', () => {
  const result = normalizeFeatureQuotaResponse({
    data: {
      policy_version: 'v2026.11.24',
      rules: [
        {
          id: 'r_1',
          feature_key: 'ai_plan_generation',
          plan_code: 'plan_free_core',
          plan_name: 'Free Core',
          is_enabled: true,
          quota_limit: 3,
          quota_period: 'weekly',
          updated_at: '2026-11-24T08:15:00Z',
          updated_by: 'E. Vance',
        },
        {
          id: 'r_2',
          feature_key: 'multi_week_horizon',
          plan_code: 'plan_premium_monthly',
          plan_name: 'Premium',
          is_enabled: true,
          quota_limit: null,
          quota_period: 'unlimited',
          updated_label: 'Nov 10 · M. Chen',
        },
        {
          id: 'r_3',
          feature_key: 'multi_week_horizon',
          plan_code: 'plan_free_core',
          plan_name: 'Free Core',
          is_enabled: false,
          quota_limit: 0,
          quota_period: 'none',
        },
      ],
      audit_log: [
        {
          id: 'aud_1',
          created_at: '2026-11-24T08:15:00Z',
          administrator: 'Elena Vance',
          policy_scope: 'ai_plan_generation (Free Core)',
          audit_note: 'Set weekly limit to 3 generations on Free Core tier.',
        },
      ],
    },
  });

  assert.equal(result.policyVersion, 'v2026.11.24');
  assert.equal(result.rules.length, 3);
  assert.equal(result.rules[0].status, 'Enabled');
  assert.equal(result.rules[0].limit, '3');
  assert.equal(result.rules[0].period, 'Weekly');
  assert.equal(result.rules[1].limit, 'Unlimited');
  assert.equal(result.rules[1].period, 'Unlimited');
  assert.equal(result.rules[2].status, 'Disabled');
  assert.equal(result.rules[2].limit, '0');
  assert.equal(result.rules[2].period, 'None');
  assert.equal(result.auditLog.length, 1);
  assert.equal(result.auditLog[0].timestampUtc, 'Nov 24, 2026 · 08:15');

  assert.equal(normalizeFeatureQuotaResponse({ data: {} }), null);
  assert.equal(normalizeFeatureQuotaResponse(null), null);
});

test('validateFeatureQuotaRule rejects invalid quota values and enforces disabled/unlimited invariants', () => {
  // Negative or fractional limits rejected
  const neg = validateFeatureQuotaRule({
    id: 'r_1',
    featureKey: 'ai_plan_generation',
    planCode: 'plan_free_core',
    status: 'Enabled',
    limit: '-5',
    period: 'Weekly',
  });
  assert.equal(neg.isValid, false);

  const frac = validateFeatureQuotaRule({
    id: 'r_1',
    featureKey: 'ai_plan_generation',
    planCode: 'plan_free_core',
    status: 'Enabled',
    limit: '3.5',
    period: 'Weekly',
  });
  assert.equal(frac.isValid, false);

  // Enabled feature with period=None rejected
  const missingPeriod = validateFeatureQuotaRule({
    id: 'r_1',
    featureKey: 'ai_plan_generation',
    planCode: 'plan_free_core',
    status: 'Enabled',
    limit: '10',
    period: 'None',
  });
  assert.equal(missingPeriod.isValid, false);

  // Disabled feature with non-zero quota rejected
  const badDisabled = validateFeatureQuotaRule({
    id: 'r_3',
    featureKey: 'multi_week_horizon',
    planCode: 'plan_free_core',
    status: 'Disabled',
    limit: '5',
    period: 'None',
  });
  assert.equal(badDisabled.isValid, false);

  // Mismatched Unlimited limit vs Monthly period rejected
  const mismatchedUnlimited = validateFeatureQuotaRule({
    id: 'r_2',
    featureKey: 'multi_week_horizon',
    planCode: 'plan_premium_monthly',
    status: 'Enabled',
    limit: 'Unlimited',
    period: 'Monthly',
  });
  assert.equal(mismatchedUnlimited.isValid, false);

  // Valid Unlimited rule serializes quota_limit as null
  const validUnlimited = validateFeatureQuotaRule({
    id: 'r_2',
    featureKey: 'multi_week_horizon',
    planCode: 'plan_premium_monthly',
    status: 'Enabled',
    limit: 'Unlimited',
    period: 'Unlimited',
  });
  assert.equal(validUnlimited.isValid, true);
  assert.equal(validUnlimited.payload.quota_limit, null);
  assert.equal(validUnlimited.payload.quota_period, 'unlimited');
});

test('diffFeatureQuotaRules & validateFeatureQuotaChanges track modified rows and require valid audit note', () => {
  const baseline = [
    {
      id: 'r_1',
      featureKey: 'ai_plan_generation',
      planCode: 'plan_free_core',
      planName: 'Free Core',
      status: 'Enabled',
      limit: '3',
      period: 'Weekly',
    },
    {
      id: 'r_2',
      featureKey: 'ai_study_assistant',
      planCode: 'plan_premium_monthly',
      planName: 'Premium',
      status: 'Enabled',
      limit: '300',
      period: 'Monthly',
    },
  ];

  const draft = [
    { ...baseline[0], limit: '5' },
    { ...baseline[1] },
  ];

  const diffs = diffFeatureQuotaRules(baseline, draft);
  assert.equal(diffs.length, 1);
  assert.equal(diffs[0].previous.limit, '3');
  assert.equal(diffs[0].next.limit, '5');

  const check = validateFeatureQuotaChanges(baseline, draft);
  assert.equal(check.isValid, true);
  assert.equal(check.changesPayload.length, 1);
  assert.equal(check.changesPayload[0].quota_limit, 5);
  assert.equal(check.changesPayload[0].quota_period, 'weekly');

  assert.equal(validateEntitlementAuditNote('   ').isValid, false);
  assert.equal(validateEntitlementAuditNote('ok').isValid, false);
  assert.equal(
    validateEntitlementAuditNote('Increased Free Core weekly AI plan quota for exam week.').isValid,
    true
  );
});

test('ADMIN_PRIMARY_NAV registers Features & Quotas route and 403 error maps cleanly', () => {
  const fqNav = ADMIN_PRIMARY_NAV.find((item) => item.key === 'features-quotas');
  assert.ok(fqNav);
  assert.equal(fqNav.to, ADMIN_ROUTES.FEATURES_QUOTAS);
  assert.equal(fqNav.label, 'Features & Quotas');

  const forbidden = normalizeApiError({ response: { status: 403, data: {} } }, 'admin');
  assert.equal(forbidden.code, 'ADMIN_ACCESS_DENIED');
});
