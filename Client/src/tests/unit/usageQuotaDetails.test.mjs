import assert from 'node:assert/strict';
import test from 'node:test';
import {
  formatQuotaResetLabel,
  formatUsagePeriodRange,
  getSubscriptionRestrictionNotice,
  normalizeUsageQuotaDetails,
} from '../../features/billing/validations/usageQuotaUtils.js';
import { normalizeApiError } from '../../services/api/errorNormalizer.js';

test('normalizeUsageQuotaDetails parses Free standard and quota-exceeded backend payloads accurately', () => {
  const payload = normalizeUsageQuotaDetails({
    data: {
      tier_name: 'Free — Core Academic Workspace',
      subscription_status: 'FREE',
      is_premium: false,
      period_start: '2026-11-24T00:00:00Z',
      period_end: '2026-11-30T23:59:59Z',
      reset_at: '2026-12-01T00:00:00Z',
      ai_quota: {
        used: 3,
        limit: 3,
        remaining: 0,
        unlimited: false,
      },
      feature_quotas: [
        {
          key: 'active_subjects',
          name: 'Active Subjects',
          description: 'Simultaneous enrolled courses',
          used: 6,
          limit: 6,
          unit: 'subjects',
        },
        {
          key: 'plan_history',
          name: 'Plan History Retention',
          description: 'Accessible past weekly plans',
          used: 14,
          limit: 14,
          unit: 'days',
          is_window: true,
        },
      ],
    },
  });

  assert.equal(payload.tierName, 'Free — Core Academic Workspace');
  assert.equal(payload.tierBadgeLabel, 'Quota Reached');
  assert.equal(payload.showUpgradeCta, true);
  assert.equal(payload.usagePeriodLabel, 'Nov 24 – Nov 30, 2026');
  assert.equal(payload.resetDateLabel, 'Dec 01, 2026 at 00:00 UTC');
  assert.equal(payload.aiQuota.used, 3);
  assert.equal(payload.aiQuota.limit, 3);
  assert.equal(payload.aiQuota.remaining, 0);
  assert.equal(payload.aiQuota.isExceeded, true);
  assert.equal(payload.aiQuota.percent, 100);
  assert.equal(payload.featureQuotas.length, 2);
  assert.equal(payload.featureQuotas[0].isExceeded, true);
  assert.equal(payload.featureQuotas[1].isWindow, true);
  assert.equal(payload.featureQuotas[1].isExceeded, false);
});

test('normalizeUsageQuotaDetails handles Premium unlimited tiers and unavailable payloads honestly', () => {
  const premium = normalizeUsageQuotaDetails({
    tier_name: 'Premium — Expanded AI & Analytics',
    subscription_status: 'ACTIVE',
    is_premium: true,
    period_start: '2026-11-01T00:00:00Z',
    period_end: '2026-11-30T00:00:00Z',
    ai_quota: { used: 14, limit: null, unlimited: true },
    feature_quotas: [
      { key: 'subjects', name: 'Active Subjects', used: 7, limit: null, unit: 'subjects', unlimited: true },
    ],
  });

  assert.equal(premium.tierBadgeLabel, 'Active Premium');
  assert.equal(premium.showUpgradeCta, false);
  assert.equal(premium.resetDateLabel, 'Not applicable (unlimited tier)');
  assert.equal(premium.aiQuota.isUnlimited, true);
  assert.equal(premium.aiQuota.isExceeded, false);
  assert.equal(premium.featureQuotas[0].isUnlimited, true);

  // Empty / missing quota payload returns null so UI shows honest unavailable state
  assert.equal(normalizeUsageQuotaDetails({ data: {} }), null);
  assert.equal(normalizeUsageQuotaDetails(null), null);
});

test('getSubscriptionRestrictionNotice produces clear notices for restricted subscription states', () => {
  const pastDue = getSubscriptionRestrictionNotice('PAST_DUE');
  assert.equal(pastDue.severity, 'warning');
  assert.equal(pastDue.ctaType, 'manage');

  const cancelled = getSubscriptionRestrictionNotice('CANCELLED', '2026-12-01T00:00:00Z');
  assert.equal(cancelled.severity, 'info');
  assert.ok(cancelled.title.includes('Dec 01, 2026'));

  const suspended = getSubscriptionRestrictionNotice('SUSPENDED');
  assert.equal(suspended.severity, 'error');
  assert.equal(suspended.ctaType, 'support');

  assert.equal(getSubscriptionRestrictionNotice('ACTIVE'), null);
  assert.equal(getSubscriptionRestrictionNotice('FREE'), null);
});

test('date formatting helpers and billing error normalization handle edge cases', () => {
  assert.equal(formatUsagePeriodRange(null, null, 'Nov 24 – Nov 30, 2026'), 'Nov 24 – Nov 30, 2026');
  assert.equal(formatQuotaResetLabel(null, { isUnlimited: false }), 'Not scheduled');
  assert.equal(formatQuotaResetLabel('2026-12-01T00:00:00Z'), 'Dec 01, 2026 at 00:00 UTC');

  const err401 = normalizeApiError({ response: { status: 401, data: {} } }, 'billing');
  assert.equal(err401.status, 401);
  assert.equal(err401.title, 'Session expired');
});
