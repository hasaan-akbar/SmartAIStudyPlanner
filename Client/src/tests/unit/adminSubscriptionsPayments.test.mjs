import assert from 'node:assert/strict';
import test from 'node:test';
import {
  applyClientEventsFilterAndPagination,
  isEligibleForProviderReconciliation,
  normalizeSubscriptionsEventsResponse,
  sanitizePaymentTrace,
  validateReconcileAuditNote,
} from '../../features/admin/validations/adminSubscriptionsUtils.js';
import { normalizeApiError } from '../../services/api/errorNormalizer.js';

test('normalizeSubscriptionsEventsResponse parses KPIs, payment/webhook statuses, currency formatting, and pagination', () => {
  const result = normalizeSubscriptionsEventsResponse({
    data: {
      summary: {
        active_subscriptions: 2610,
        failed_payments_7d: 48,
        duplicate_webhooks: 19,
        webhook_failures: 4,
      },
      events: [
        {
          id: 'evt_1',
          subscription_id: 'sub_88412',
          subscription_status: 'ACTIVE',
          user_id: 'usr_90214',
          plan_name: 'Premium Monthly',
          transaction_ref: 'txn_9f82a10c',
          provider: 'Stripe',
          amount_cents: 900,
          currency: 'USD',
          payment_status: 'succeeded',
          webhook_status: 'processed',
          webhook_http_status: '200 OK',
          created_at: '2026-11-27T01:14:08Z',
          lifecycle_trace: '1. Checkout completed -> 2. Signature verified -> 3. Activated.',
        },
        {
          id: 'evt_2',
          subscription_id: 'sub_88310',
          subscription_status: 'PAST_DUE',
          user_id: 'usr_85901',
          plan_name: 'Premium Monthly',
          transaction_ref: 'txn_2a66d91e',
          provider: 'Apple Pay',
          amount_cents: 900,
          currency: 'USD',
          payment_status: 'pending',
          webhook_status: 'failed',
          created_at: '2026-11-26T21:05:17Z',
        },
      ],
      pagination: {
        page: 1,
        pageSize: 10,
        totalItems: 2734,
        totalPages: 274,
      },
    },
  });

  assert.equal(result.summary.activeSubscriptions, 2610);
  assert.equal(result.summary.failedPayments7d, 48);
  assert.equal(result.summary.duplicateWebhooks, 19);
  assert.equal(result.summary.webhookFailures, 4);
  assert.equal(result.isServerPaginated, true);
  assert.equal(result.pagination.totalItems, 2734);
  assert.equal(result.events.length, 2);
  assert.equal(result.events[0].amountLabel, '$9.00 USD');
  assert.equal(result.events[0].paymentStatus, 'Succeeded');
  assert.equal(result.events[0].webhookStatus, 'Processed');
  assert.equal(result.events[0].timestampUtc, 'Nov 27, 01:14:08');
  assert.equal(result.events[1].paymentStatus, 'Pending');
  assert.equal(result.events[1].webhookStatus, 'Failed');

  assert.equal(normalizeSubscriptionsEventsResponse({ data: {} }), null);
  assert.equal(normalizeSubscriptionsEventsResponse(null), null);
});

test('sanitizePaymentTrace defensively redacts provider API keys, webhook secrets, bearer tokens, and PANs', () => {
  const dirty =
    'Webhook whsec_abc123XYZ used key sk_live_99887766 on card 4242 4242 4242 4242 with Bearer eyJhbGci.token';
  const clean = sanitizePaymentTrace(dirty);

  assert.equal(clean.includes('whsec_'), false);
  assert.equal(clean.includes('sk_live_'), false);
  assert.equal(clean.includes('4242 4242'), false);
  assert.equal(clean.includes('eyJhbGci'), false);
  assert.ok(clean.includes('[redacted-secret]'));
  assert.ok(clean.includes('[redacted-pan]'));
});

test('applyClientEventsFilterAndPagination filters by search ref, payment status, webhook status, and provider', () => {
  const events = [
    {
      id: '1',
      transactionRef: 'txn_alpha',
      subscriptionId: 'sub_1',
      userId: 'usr_10',
      provider: 'Stripe',
      paymentStatus: 'Succeeded',
      webhookStatus: 'Processed',
    },
    {
      id: '2',
      transactionRef: 'txn_beta',
      subscriptionId: 'sub_2',
      userId: 'usr_20',
      provider: 'PayPal',
      paymentStatus: 'Failed',
      webhookStatus: 'Processed',
    },
    {
      id: '3',
      transactionRef: 'txn_gamma',
      subscriptionId: 'sub_3',
      userId: 'usr_30',
      provider: 'PayPal',
      paymentStatus: 'Pending',
      webhookStatus: 'Retrying',
    },
  ];

  const byRef = applyClientEventsFilterAndPagination(events, { search: 'usr_20' });
  assert.equal(byRef.events.length, 1);
  assert.equal(byRef.events[0].transactionRef, 'txn_beta');

  const byFilters = applyClientEventsFilterAndPagination(events, {
    paymentStatus: 'Pending',
    webhookStatus: 'Retrying',
    provider: 'PayPal',
  });
  assert.equal(byFilters.events.length, 1);
  assert.equal(byFilters.events[0].transactionRef, 'txn_gamma');
});

test('provider reconciliation eligibility and mandatory audit note enforce strict operational safeguards', () => {
  assert.equal(
    isEligibleForProviderReconciliation({ paymentStatus: 'Succeeded', webhookStatus: 'Processed' }),
    false
  );
  assert.equal(
    isEligibleForProviderReconciliation({ paymentStatus: 'Pending', webhookStatus: 'Processed' }),
    true
  );
  assert.equal(
    isEligibleForProviderReconciliation({ paymentStatus: 'Failed', webhookStatus: 'Failed' }),
    true
  );

  assert.equal(validateReconcileAuditNote('').isValid, false);
  assert.equal(validateReconcileAuditNote('abc').isValid, false);
  assert.equal(
    validateReconcileAuditNote('Support ticket #4192 — confirm settlement status with Stripe.').isValid,
    true
  );

  const err403 = normalizeApiError({ response: { status: 403, data: {} } }, 'admin');
  assert.equal(err403.code, 'ADMIN_ACCESS_DENIED');
});
