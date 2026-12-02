import assert from 'node:assert/strict';
import test from 'node:test';
import {
  extractTransactionId,
  isValidTransactionIdentifier,
  resolveVerifiedPaymentResult,
} from '../../features/billing/validations/paymentResultUtils.js';

test('isValidTransactionIdentifier accepts valid server references and rejects malformed/injection inputs', () => {
  assert.equal(isValidTransactionIdentifier('TXN-2026-9041-V'), true);
  assert.equal(isValidTransactionIdentifier('cs_live_a1b2c3d4'), true);
  assert.equal(isValidTransactionIdentifier(''), false);
  assert.equal(isValidTransactionIdentifier('ab'), false);
  assert.equal(isValidTransactionIdentifier('../etc/passwd'), false);
  assert.equal(isValidTransactionIdentifier('<script>alert(1)</script>'), false);
});

test('extractTransactionId extracts session/tx identifiers and ignores spoofed status query params', () => {
  const onlyStatusParam = new URLSearchParams('status=success&paid=true');
  assert.equal(extractTransactionId(undefined, onlyStatusParam), '');

  const withSession = new URLSearchParams('status=success&session=CHK-2026-9041');
  assert.equal(extractTransactionId(undefined, withSession), 'CHK-2026-9041');
  assert.equal(extractTransactionId('TXN-ROUTE-100', withSession), 'TXN-ROUTE-100');
});

test('resolveVerifiedPaymentResult never grants success without backend serverVerified confirmation', () => {
  // Missing/invalid transaction ID -> strictly 'invalid' even if caller spoofed query params
  assert.equal(
    resolveVerifiedPaymentResult({
      transactionId: '',
      checkoutSession: { status: 'verified', serverVerified: true },
    }),
    'invalid'
  );

  // Valid ID but no verified backend record -> strictly 'invalid'
  assert.equal(
    resolveVerifiedPaymentResult({
      transactionId: 'CHK-2026-9041',
      checkoutSession: null,
    }),
    'invalid'
  );

  // Server-verified transaction -> 'success'
  assert.equal(
    resolveVerifiedPaymentResult({
      transactionId: 'TXN-2026-9041-V',
      checkoutSession: { status: 'verified', serverVerified: true },
    }),
    'success'
  );

  // Server pending -> 'pending'
  assert.equal(
    resolveVerifiedPaymentResult({
      transactionId: 'CHK-2026-9041',
      checkoutSession: { status: 'pending', serverVerified: false },
    }),
    'pending'
  );

  // Server failed / expired -> 'failed'
  assert.equal(
    resolveVerifiedPaymentResult({
      transactionId: 'CHK-2026-9041',
      checkoutSession: { status: 'failed', serverVerified: false },
    }),
    'failed'
  );

  // Server cancelled -> 'cancelled'
  assert.equal(
    resolveVerifiedPaymentResult({
      transactionId: 'CHK-2026-9041',
      checkoutSession: { status: 'cancelled', serverVerified: false },
    }),
    'cancelled'
  );
});
