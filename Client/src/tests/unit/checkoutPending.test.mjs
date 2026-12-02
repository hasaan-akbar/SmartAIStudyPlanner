import assert from 'node:assert/strict';
import test from 'node:test';
import {
  createIdempotencyKey,
  normalizeCheckoutSession,
  resolveCheckoutViewState,
} from '../../features/billing/validations/checkoutUtils.js';

test('createIdempotencyKey generates unique prefixed keys to prevent duplicate payment requests', () => {
  const k1 = createIdempotencyKey();
  const k2 = createIdempotencyKey();
  assert.match(k1, /^chk_/);
  assert.notEqual(k1, k2);
});

test('normalizeCheckoutSession strips payment secrets and maps provider statuses accurately', () => {
  const pending = normalizeCheckoutSession({
    data: {
      checkout_session: {
        session_id: 'cs_live_123',
        reference_code: 'CHK-2026-9041',
        status: 'pending_verification',
        provider_name: 'Stripe Hosted Checkout',
        plan_code: 'premium_monthly',
        billing_cycle: 'monthly',
        amount_cents: 900,
        currency: 'USD',
        checkout_url: 'https://checkout.stripe.com/pay/cs_live_123',
        client_secret: 'SECRET_MUST_NOT_EXPOSE',
        webhook_secret: 'WHSEC_MUST_NOT_EXPOSE',
        api_key: 'SK_LIVE_MUST_NOT_EXPOSE',
      },
    },
  });

  assert.equal(pending.sessionId, 'cs_live_123');
  assert.equal(pending.referenceCode, 'CHK-2026-9041');
  assert.equal(pending.status, 'pending');
  assert.equal(pending.providerName, 'Stripe Hosted Checkout');
  assert.equal('client_secret' in pending, false);
  assert.equal('webhook_secret' in pending, false);
  assert.equal('api_key' in pending, false);

  const failed = normalizeCheckoutSession({
    data: { id: 'cs_fail', status: 'declined', failure_reason: 'Insufficient funds' },
  });
  assert.equal(failed.status, 'failed');
  assert.equal(failed.failureReason, 'Insufficient funds');

  const verified = normalizeCheckoutSession({
    data: { id: 'cs_ok', status: 'paid', verified_at: '2026-11-26T15:00:00.000Z' },
  });
  assert.equal(verified.status, 'verified');
  assert.equal(verified.serverVerified, true);
});

test('resolveCheckoutViewState requires backend verification for pending and activated states', () => {
  // Unconfirmed FREE user without a pending session -> stays on checkout review
  assert.equal(
    resolveCheckoutViewState({
      checkoutSession: null,
      subscription: { status: 'FREE' },
      isTimedOut: false,
    }),
    'checkout'
  );

  // Backend confirms pending checkout session -> 'pending'
  assert.equal(
    resolveCheckoutViewState({
      checkoutSession: { status: 'pending' },
      subscription: { status: 'FREE' },
      isTimedOut: false,
    }),
    'pending'
  );

  // Bounded polling expires while still pending -> 'timeout'
  assert.equal(
    resolveCheckoutViewState({
      checkoutSession: { status: 'pending' },
      subscription: { status: 'PENDING' },
      isTimedOut: true,
    }),
    'timeout'
  );

  // Failed / cancelled / expired -> 'failed'
  assert.equal(
    resolveCheckoutViewState({
      checkoutSession: { status: 'cancelled' },
      subscription: { status: 'FREE' },
      isTimedOut: false,
    }),
    'failed'
  );

  // Only server-verified ACTIVE subscription or verified transaction -> 'activated'
  assert.equal(
    resolveCheckoutViewState({
      checkoutSession: { status: 'verified' },
      subscription: { status: 'ACTIVE' },
      isTimedOut: false,
    }),
    'activated'
  );
});
