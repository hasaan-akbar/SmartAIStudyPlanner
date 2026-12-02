import assert from 'node:assert/strict';
import test from 'node:test';
import {
  applyClientFilterAndPagination,
  buildVisiblePageNumbers,
  filterOwnedTransactions,
  normalizeBillingHistoryResponse,
  normalizeBillingTransaction,
} from '../../features/billing/validations/billingHistoryUtils.js';
import { normalizeApiError } from '../../services/api/errorNormalizer.js';

test('normalizeBillingTransaction sanitizes payment details, validates HTTPS receipt URLs, and formats currency', () => {
  const tx = normalizeBillingTransaction({
    id: 'tx_1001',
    user_id: 'usr_42',
    invoice_number: 'INV-2026-1029',
    billing_date: '2026-10-01T00:00:00Z',
    amount_cents: 900,
    currency: 'usd',
    payment_provider: 'Stripe 4111 1111 1111 4242',
    card_brand: 'Visa',
    card_last4: '4242',
    card_number: '4111111111114242',
    cvv: '123',
    status: 'succeeded',
    receipt_url: 'https://billing.stripe.com/receipts/inv_1029',
  });

  assert.equal(tx.id, 'tx_1001');
  assert.equal(tx.invoiceNumber, 'INV-2026-1029');
  assert.equal(tx.billingDateLabel, 'Oct 01, 2026');
  assert.equal(tx.amountFormatted, '$9.00');
  assert.equal(tx.currency, 'USD');
  assert.equal(tx.status, 'PAID');
  assert.equal(tx.providerLabel.includes('4111'), false);
  assert.equal(tx.methodDetail, 'Visa •••• 4242');
  assert.equal(tx.receiptUrl, 'https://billing.stripe.com/receipts/inv_1029');
  assert.equal(tx.receiptAvailable, true);

  // Unsafe receipt URLs (javascript:, non-HTTPS) must be rejected
  const unsafeTx = normalizeBillingTransaction({
    id: 'tx_1002',
    invoice_number: 'INV-2026-1030',
    amount_cents: 900,
    currency: 'USD',
    status: 'failed',
    receipt_url: 'javascript:alert(1)',
  });
  assert.equal(unsafeTx.status, 'FAILED');
  assert.equal(unsafeTx.receiptUrl, null);
  assert.equal(unsafeTx.receiptAvailable, false);
});

test('filterOwnedTransactions defensively strips any cross-user transaction records', () => {
  const items = [
    normalizeBillingTransaction({ id: 'tx_1', user_id: 'user_A', amount_cents: 900, status: 'paid' }),
    normalizeBillingTransaction({ id: 'tx_2', user_id: 'user_B', amount_cents: 7900, status: 'paid' }),
    normalizeBillingTransaction({ id: 'tx_3', amount_cents: 900, status: 'pending' }),
  ];

  const { ownedTransactions, excludedCrossUserCount } = filterOwnedTransactions(items, 'user_A');
  assert.equal(excludedCrossUserCount, 1);
  assert.deepEqual(
    ownedTransactions.map((t) => t.id),
    ['tx_1', 'tx_3']
  );
});

test('normalizeBillingHistoryResponse handles server-paginated envelopes and client fallback pagination', () => {
  const serverPaginated = normalizeBillingHistoryResponse({
    data: {
      transactions: [
        { id: 'tx_1', invoice_number: 'INV-1', amount_cents: 900, currency: 'USD', status: 'paid' },
        { id: 'tx_2', invoice_number: 'INV-2', amount_cents: 900, currency: 'USD', status: 'pending' },
      ],
      pagination: {
        page: 2,
        page_size: 5,
        total_items: 12,
        total_pages: 3,
      },
    },
  });

  assert.equal(serverPaginated.isServerPaginated, true);
  assert.equal(serverPaginated.transactions.length, 2);
  assert.deepEqual(serverPaginated.pagination, {
    page: 2,
    pageSize: 5,
    totalItems: 12,
    totalPages: 3,
  });

  // Unpaginated array response triggers client-side filtering & pagination
  const unpaginated = normalizeBillingHistoryResponse([
    { id: 'tx_1', status: 'paid', amount_cents: 900 },
    { id: 'tx_2', status: 'failed', amount_cents: 900 },
    { id: 'tx_3', status: 'paid', amount_cents: 900 },
    { id: 'tx_4', status: 'paid', amount_cents: 900 },
    { id: 'tx_5', status: 'paid', amount_cents: 900 },
    { id: 'tx_6', status: 'paid', amount_cents: 900 },
    { id: 'tx_7', status: 'paid', amount_cents: 900 },
  ]);
  assert.equal(unpaginated.isServerPaginated, false);

  const page2Paid = applyClientFilterAndPagination(unpaginated.transactions, {
    statusFilter: 'PAID',
    page: 2,
    pageSize: 5,
  });
  assert.equal(page2Paid.pagination.totalItems, 6);
  assert.equal(page2Paid.pagination.totalPages, 2);
  assert.equal(page2Paid.items.length, 1);
  assert.equal(page2Paid.items[0].id, 'tx_7');

  assert.deepEqual(buildVisiblePageNumbers(1, 2), [1, 2]);
  assert.deepEqual(buildVisiblePageNumbers(5, 10), [1, 'ellipsis-left', 4, 5, 6, 'ellipsis-right', 10]);
});

test('billing error normalization maps 401/403 and network errors honestly', () => {
  const err401 = normalizeApiError({ response: { status: 401, data: {} } }, 'billing');
  assert.equal(err401.status, 401);
  assert.equal(err401.title, 'Session expired');

  const err403 = normalizeApiError(
    { response: { status: 403, data: { message: 'Cross-user billing access denied' } } },
    'billing'
  );
  assert.equal(err403.status, 403);
  assert.equal(err403.message, 'Cross-user billing access denied');

  const errNet = normalizeApiError({ message: 'Network Error' }, 'billing');
  assert.equal(errNet.status, 0);
  assert.equal(errNet.title, 'Billing service unavailable');
});
