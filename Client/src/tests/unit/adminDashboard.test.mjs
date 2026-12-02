import assert from 'node:assert/strict';
import test from 'node:test';
import { ADMIN_PRIMARY_NAV } from '../../app/constants/navigation.js';
import { isAuthorizedAdminUser } from '../../features/admin/services/adminAuthService.js';
import {
  normalizeAdminDashboardOverview,
  sanitizeAggregateText,
} from '../../features/admin/validations/adminDashboardUtils.js';
import { normalizeApiError } from '../../services/api/errorNormalizer.js';

test('normalizeAdminDashboardOverview parses aggregated KPIs, AI usage, errors, webhooks, and sanitized activity', () => {
  const overview = normalizeAdminDashboardOverview({
    data: {
      period_start: '2026-11-20T00:00:00Z',
      period_end: '2026-11-27T00:00:00Z',
      users: {
        total: 18420,
        period_delta: 412,
        email_verified: 17895,
        active: 17984,
        suspended: 436,
      },
      subscriptions: {
        free: 15810,
        premium: 2610,
        pending_or_past_due: 124,
      },
      revenue: {
        ledger_verified: true,
        amount_cents: 2349000,
        currency: 'USD',
      },
      ai_usage: {
        plan_generations: 42810,
        assistant_prompts: 118450,
        quota_limit_hits: 1240,
        completion_rate: 99.1,
        free_tier_share: 38.4,
        premium_tier_share: 61.6,
      },
      api_errors: {
        total_in_period: 62,
        items: [
          {
            endpoint: 'POST /v1/ai/generate-plan',
            code: '504 Timeout',
            count: 18,
            status: 'Investigating',
          },
        ],
      },
      payment_events: [
        { event_type: 'charge.succeeded', count: 2486, state: 'Verified' },
      ],
      recent_activity: [
        {
          id: 'evt_1',
          created_at: '2026-11-27T01:18:00Z',
          administrator: 'Elena Vance',
          action: 'Suspended account',
          target: 'usr_88412',
        },
      ],
    },
  });

  assert.equal(overview.reportingWindowLabel, 'Nov 20 – Nov 27, 2026 (UTC)');
  assert.equal(overview.users.total, 18420);
  assert.equal(overview.users.periodDeltaLabel, '+412');
  assert.equal(overview.users.activePercentLabel, '97.6%');
  assert.equal(overview.subscriptions.freePercentLabel, '85.8%');
  assert.equal(overview.subscriptions.premiumPercentLabel, '14.2%');
  assert.equal(overview.revenue.ledgerVerified, true);
  assert.equal(overview.revenue.formattedAmount, '$23,490.00');
  assert.equal(overview.aiUsage.completionRateLabel, '99.1%');
  assert.equal(overview.apiErrors.totalInPeriod, 62);
  assert.equal(overview.paymentEvents.length, 1);
  assert.equal(overview.recentAdminActivity[0].timestampUtc, 'Nov 27, 01:18');
  assert.equal(overview.recentAdminActivity[0].target, 'usr_88412');
});

test('revenue figure is strictly withheld when ledger_verified is false and empty payloads return null', () => {
  const unverified = normalizeAdminDashboardOverview({
    revenue: {
      ledger_verified: false,
      amount_cents: 999900,
      currency: 'USD',
    },
  });
  assert.equal(unverified.revenue.ledgerVerified, false);
  assert.equal(unverified.revenue.formattedAmount, null);

  assert.equal(normalizeAdminDashboardOverview({ data: {} }), null);
  assert.equal(normalizeAdminDashboardOverview(null), null);
});

test('sanitizeAggregateText strips student PII (emails and phone numbers) from admin widgets', () => {
  const sanitizedEmail = sanitizeAggregateText('Suspended student.private@stanford.edu');
  assert.equal(sanitizedEmail.includes('@'), false);
  assert.equal(sanitizedEmail, 'Suspended [redacted]');

  const sanitizedPhone = sanitizeAggregateText('Ticket for +1 (555) 234-5678');
  assert.equal(sanitizedPhone.includes('555'), false);

  assert.equal(sanitizeAggregateText('usr_88412'), 'usr_88412');
});

test('admin navigation, RBAC helper, and admin error normalization enforce strict access controls', () => {
  assert.equal(ADMIN_PRIMARY_NAV.length, 10);
  assert.equal(isAuthorizedAdminUser({ role: 'ADMIN' }), true);
  assert.equal(isAuthorizedAdminUser({ role: 'STUDENT' }), false);
  assert.equal(isAuthorizedAdminUser(null), false);

  const err401 = normalizeApiError({ response: { status: 401, data: {} } }, 'admin');
  assert.equal(err401.title, 'Administrator session expired');

  const err403 = normalizeApiError({ response: { status: 403, data: {} } }, 'admin');
  assert.equal(err403.code, 'ADMIN_ACCESS_DENIED');

  const err404 = normalizeApiError({ response: { status: 404, data: {} } }, 'admin');
  assert.equal(err404.code, 'ENDPOINT_NOT_AVAILABLE');

  const errNet = normalizeApiError({ message: 'Network Error' }, 'admin');
  assert.equal(errNet.title, 'Administration service unavailable');
});
