import assert from 'node:assert/strict';
import test from 'node:test';
import {
  computeQuotaUsagePercent,
  formatResetDateTime,
  normalizeUsageQuota,
} from '../../features/ai-assistant/validations/assistantUtils.js';

test('normalizeUsageQuota maps Free exhausted quota with server reset timing and period bounds', () => {
  const usage = normalizeUsageQuota({
    data: {
      used: 3,
      quota_limit: 3,
      plan_name: 'Free Plan',
      feature_label: 'AI Study Plan Generation',
      unit_label: 'generations',
      reset_at: '2026-12-01T00:00:00.000Z',
      period_start: '2026-11-24T00:00:00.000Z',
      period_end: '2026-11-30T23:59:59.000Z',
    },
  });

  assert.equal(usage.used, 3);
  assert.equal(usage.limit, 3);
  assert.equal(usage.remaining, 0);
  assert.equal(usage.isExhausted, true);
  assert.equal(usage.isPremium, false);
  assert.equal(computeQuotaUsagePercent(usage), 100);

  const resetFormatted = formatResetDateTime(usage.resetAt);
  assert.equal(resetFormatted.dateLabel, 'Dec 01, 2026');
  assert.equal(resetFormatted.timeUtcLabel, '00:00 UTC');
});

test('normalizeUsageQuota handles Premium higher-quota and unlimited subscription tiers accurately', () => {
  const premiumLimited = normalizeUsageQuota({
    used: 12,
    limit: 50,
    plan_name: 'Premium Plan',
    is_premium: true,
    unit_label: 'generations',
  });
  assert.equal(premiumLimited.isPremium, true);
  assert.equal(premiumLimited.remaining, 38);
  assert.equal(premiumLimited.isExhausted, false);
  assert.equal(computeQuotaUsagePercent(premiumLimited), 24);

  const premiumUnlimited = normalizeUsageQuota({
    used: 85,
    is_unlimited: true,
    plan_name: 'Premium Plus',
  });
  assert.equal(premiumUnlimited.isPremium, true);
  assert.equal(premiumUnlimited.isUnlimited, true);
  assert.equal(premiumUnlimited.isExhausted, false);
  assert.equal(computeQuotaUsagePercent(premiumUnlimited), 0);

  assert.equal(formatResetDateTime('not-a-date'), null);
});
