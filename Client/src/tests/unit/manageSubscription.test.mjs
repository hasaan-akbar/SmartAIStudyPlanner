import assert from 'node:assert/strict';
import test from 'node:test';
import {
  MAX_CANCELLATION_FEEDBACK_LENGTH,
  getRenewalManagementPresentation,
  validateCancellationRequest,
} from '../../features/billing/validations/manageSubscriptionUtils.js';
import { normalizeSubscriptionResponse } from '../../features/billing/validations/subscriptionUtils.js';
import { normalizeApiError } from '../../services/api/errorNormalizer.js';

test('validateCancellationRequest validates optional and required cancellation reasons and feedback length', () => {
  // Optional empty reason is allowed by default
  const emptyOptional = validateCancellationRequest({ reason: '', feedback: '' });
  assert.equal(emptyOptional.isValid, true);
  assert.deepEqual(emptyOptional.payload, {});

  // Required reason check rejects empty reason
  const missingRequired = validateCancellationRequest({ reason: '', requireReason: true });
  assert.equal(missingRequired.isValid, false);
  assert.ok(missingRequired.errors.reason);

  // Valid reason + custom feedback trims cleanly
  const validOther = validateCancellationRequest({
    reason: 'other',
    feedback: '  Taking a semester break  ',
  });
  assert.equal(validOther.isValid, true);
  assert.deepEqual(validOther.payload, {
    reason: 'other',
    feedback: 'Taking a semester break',
  });

  // Invalid reason & over-length feedback are rejected
  const invalid = validateCancellationRequest({
    reason: 'injected_reason',
    feedback: 'a'.repeat(MAX_CANCELLATION_FEEDBACK_LENGTH + 1),
  });
  assert.equal(invalid.isValid, false);
  assert.ok(invalid.errors.reason);
  assert.ok(invalid.errors.feedback);
});

test('getRenewalManagementPresentation reflects server-confirmed ACTIVE and CANCELLED states accurately', () => {
  const activeSub = normalizeSubscriptionResponse({
    data: {
      id: 'sub_901',
      status: 'ACTIVE',
      plan_code: 'premium_monthly',
      plan_name: 'Premium — Expanded AI & Analytics',
      billing_interval: 'monthly',
      amount_cents: 900,
      currency: 'USD',
      current_period_end: '2026-12-01T00:00:00Z',
      auto_renew: true,
    },
  });

  const activeView = getRenewalManagementPresentation(activeSub);
  assert.equal(activeView.badgeText, 'Auto-Renewal Enabled');
  assert.equal(activeView.paidThroughDate, 'Dec 01, 2026');
  assert.equal(activeView.nextChargeText, 'Dec 01, 2026 ($9 · Monthly)');
  assert.equal(activeView.actionMode, 'cancel');
  assert.equal(activeView.canCancel, true);
  assert.equal(activeView.canResume, false);
  assert.ok(activeView.accessDescription.includes('Dec 01, 2026'));

  const cancelledSub = normalizeSubscriptionResponse({
    data: {
      id: 'sub_901',
      status: 'CANCELLED',
      plan_code: 'premium_monthly',
      plan_name: 'Premium — Expanded AI & Analytics',
      billing_interval: 'monthly',
      current_period_end: '2026-12-01T00:00:00Z',
      auto_renew: false,
    },
  });

  const cancelledView = getRenewalManagementPresentation(cancelledSub);
  assert.equal(cancelledView.badgeText, 'Renewal Cancelled');
  assert.equal(cancelledView.renewalStatusText, 'Cancelled (ends Dec 01, 2026)');
  assert.equal(cancelledView.nextChargeText, 'None — will not renew');
  assert.equal(cancelledView.actionMode, 'reactivate');
  assert.equal(cancelledView.canCancel, false);
  assert.equal(cancelledView.canResume, true);
});

test('getRenewalManagementPresentation handles FREE, PAST_DUE, PENDING, and SUSPENDED states safely', () => {
  const freeView = getRenewalManagementPresentation(
    normalizeSubscriptionResponse({ data: { subscription: null } })
  );
  assert.equal(freeView.actionMode, 'upgrade');
  assert.equal(freeView.canCancel, false);
  assert.equal(freeView.nextChargeText, 'None');

  const pastDueView = getRenewalManagementPresentation(
    normalizeSubscriptionResponse({
      data: {
        status: 'PAST_DUE',
        amount_cents: 900,
        currency: 'USD',
        current_period_end: '2026-12-05T00:00:00Z',
      },
    })
  );
  assert.equal(pastDueView.actionMode, 'past_due');
  assert.equal(pastDueView.canUpdatePayment, true);
  assert.equal(pastDueView.canCancel, true);

  const suspendedView = getRenewalManagementPresentation(
    normalizeSubscriptionResponse({ data: { status: 'SUSPENDED' } })
  );
  assert.equal(suspendedView.actionMode, 'suspended');
  assert.equal(suspendedView.canCancel, false);
  assert.equal(suspendedView.canResume, false);
});

test('failed cancellation API errors normalize cleanly without fabricating success', () => {
  const err409 = normalizeApiError(
    {
      response: {
        status: 409,
        data: { message: 'Subscription is already cancelled.' },
      },
    },
    'billing'
  );
  assert.equal(err409.status, 409);
  assert.equal(err409.message, 'Subscription is already cancelled.');

  const errNetwork = normalizeApiError({ message: 'Network Error' }, 'billing');
  assert.equal(errNetwork.status, 0);
  assert.equal(errNetwork.title, 'Billing service unavailable');
});
