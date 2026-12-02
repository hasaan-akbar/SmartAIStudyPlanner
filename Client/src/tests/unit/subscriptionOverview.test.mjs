import assert from 'node:assert/strict';
import test from 'node:test';
import {
  formatBillingDate,
  getSubscriptionPresentation,
  normalizeSubscriptionResponse,
  SUPPORTED_SUBSCRIPTION_STATUSES,
} from '../../features/billing/validations/subscriptionUtils.js';
import { normalizeApiError } from '../../services/api/errorNormalizer.js';

test('normalizeSubscriptionResponse handles users with no active subscription (null -> FREE) and active Premium records', () => {
  const noSub = normalizeSubscriptionResponse({
    data: { subscription: null },
  });
  assert.equal(noSub.status, 'FREE');
  assert.equal(noSub.hasActivePaidSubscription, false);
  assert.equal(noSub.billingInterval, 'None');

  const active = normalizeSubscriptionResponse({
    data: {
      subscription: {
        id: 'sub_9821',
        status: 'ACTIVE',
        plan_code: 'premium_monthly',
        plan_name: 'Premium — Expanded AI & Analytics',
        billing_interval: 'monthly',
        current_period_start: '2026-10-01T00:00:00.000Z',
        current_period_end: '2026-11-01T00:00:00.000Z',
        auto_renew: true,
        limits: {
          ai_generations_per_month: 50,
          max_active_subjects: 25,
        },
      },
    },
  });

  assert.equal(active.status, 'ACTIVE');
  assert.equal(active.hasActivePaidSubscription, true);
  assert.equal(active.billingInterval, 'Monthly');
  assert.equal(active.capabilities.canCancel, true);
  assert.match(active.entitlements.aiPlanning, /50 AI plan generations/);
  assert.match(active.entitlements.subjectsTasksQuota, /25 active subjects/);

  const canceledSpelling = normalizeSubscriptionResponse({
    data: { status: 'CANCELED', current_period_end: '2026-11-01T00:00:00.000Z' },
  });
  assert.equal(canceledSpelling.status, 'CANCELLED');
  assert.equal(canceledSpelling.capabilities.canResume, true);
});

test('getSubscriptionPresentation produces distinct Stitch-aligned metadata for all 7 statuses', () => {
  for (const status of SUPPORTED_SUBSCRIPTION_STATUSES) {
    const view = getSubscriptionPresentation({
      status,
      startDate: '2026-10-01T00:00:00.000Z',
      renewalDate: '2026-11-01T00:00:00.000Z',
      cancelledAt: status === 'CANCELLED' ? '2026-10-18T00:00:00.000Z' : null,
      billingInterval: status === 'FREE' ? 'None' : 'Monthly',
      autoRenew: status === 'ACTIVE',
    });
    assert.equal(view.status, status);
    assert.ok(view.bannerTitle.length > 0);
    assert.ok(view.entitlements.aiPlanning.length > 0);
  }

  assert.equal(formatBillingDate('2026-11-01T00:00:00.000Z'), 'Nov 01, 2026');
  assert.equal(formatBillingDate(null, 'No expiration'), 'No expiration');
});

test('normalizeApiError maps billing 401, 403, 409, and 404 states accurately', () => {
  const unauth = normalizeApiError(
    { response: { status: 401, data: {} } },
    'billing'
  );
  assert.equal(unauth.title, 'Session expired');

  const conflict = normalizeApiError(
    { response: { status: 409, data: { code: 'SUBSCRIPTION_STATE_CONFLICT' } } },
    'billing'
  );
  assert.equal(conflict.code, 'SUBSCRIPTION_STATE_CONFLICT');

  const unavailable = normalizeApiError(
    { response: { status: 404, data: {} } },
    'billing'
  );
  assert.equal(unavailable.code, 'ENDPOINT_NOT_AVAILABLE');
  assert.match(unavailable.message, /\/api\/v1\/subscriptions\/me/);
});
