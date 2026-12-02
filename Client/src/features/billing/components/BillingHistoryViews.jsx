import { Link } from 'react-router-dom';
import { AUTH_ROUTES, WORKSPACE_ROUTES } from '../../../app/constants/routes';
import {
  BILLING_TRANSACTION_FILTERS,
  buildVisiblePageNumbers,
  getTransactionStatusPresentation,
} from '../validations/billingHistoryUtils';

/**
 * Filter pills & security notice bar matching Stitch Screen 46.
 */
export function BillingHistoryFilterBar({ statusFilter, disabled, onSelectFilter }) {
  return (
    <section
      className="flex flex-col sm:flex-row sm:items-center justify-between gap-3"
      aria-label="Filter billing transactions"
    >
      <div className="flex flex-wrap items-center gap-1.5" role="group" aria-label="Transaction status filter">
        {BILLING_TRANSACTION_FILTERS.map((filter) => {
          const isActive = statusFilter === filter.key;
          return (
            <button
              key={filter.key}
              type="button"
              disabled={disabled}
              aria-pressed={isActive}
              onClick={() => onSelectFilter(filter.key)}
              className={
                isActive
                  ? 'h-8 px-3 rounded-full bg-primary text-on-primary font-label text-label-md transition-colors duration-state-change focus-visible:ring-2 focus-visible:ring-primary disabled:opacity-60'
                  : 'h-8 px-3 rounded-full bg-surface border border-border text-text-secondary hover:text-primary-navy font-label text-label-md transition-colors duration-state-change focus-visible:ring-2 focus-visible:ring-primary disabled:opacity-60'
              }
            >
              {filter.label}
            </button>
          );
        })}
      </div>

      <div className="inline-flex items-center gap-1.5 font-body text-body-sm text-text-secondary">
        <span className="material-symbols-outlined text-[16px] text-primary shrink-0" aria-hidden="true">
          lock
        </span>
        <span>Full payment card details are never stored or displayed.</span>
      </div>
    </section>
  );
}

/**
 * Loading skeleton matching the Invoices & transactions table card geometry.
 */
export function BillingHistoryLoadingSkeleton() {
  return (
    <section
      className="bg-surface border border-border rounded-md overflow-hidden flex flex-col animate-pulse"
      aria-busy="true"
      aria-label="Loading billing history"
    >
      <div className="px-5 py-3.5 border-b border-border flex items-center justify-between gap-2">
        <div className="h-5 w-44 rounded bg-surface-subtle" />
        <div className="h-4 w-20 rounded bg-surface-subtle" />
      </div>

      <div className="divide-y divide-border">
        {[0, 1, 2, 3, 4].map((row) => (
          <div
            key={row}
            className="px-5 py-4 grid grid-cols-2 sm:grid-cols-7 gap-3 items-center"
          >
            <div className="h-4 w-28 rounded bg-surface-subtle" />
            <div className="h-4 w-24 rounded bg-surface-subtle" />
            <div className="h-4 w-16 rounded bg-surface-subtle" />
            <div className="h-4 w-12 rounded bg-surface-subtle hidden sm:block" />
            <div className="h-4 w-28 rounded bg-surface-subtle hidden sm:block" />
            <div className="h-5 w-16 rounded-full bg-surface-subtle hidden sm:block" />
            <div className="h-8 w-20 rounded bg-surface-subtle ml-auto hidden sm:block" />
          </div>
        ))}
      </div>

      <div className="px-5 py-3.5 bg-surface-subtle border-t border-border flex items-center justify-between gap-3">
        <div className="h-4 w-44 rounded bg-border/60" />
        <div className="flex items-center gap-1.5">
          <div className="h-8 w-20 rounded bg-border/60" />
          <div className="h-8 w-8 rounded bg-border/60" />
          <div className="h-8 w-16 rounded bg-border/60" />
        </div>
      </div>
    </section>
  );
}

/**
 * Honest Error / Unauthorized (401) / Forbidden (403) state card.
 */
export function BillingHistoryErrorCard({ error, onRetry }) {
  const isUnauthorized = error?.status === 401;
  const isForbidden = error?.status === 403;

  const heading = isUnauthorized
    ? 'Sign in required'
    : isForbidden
      ? 'Access restricted'
      : error?.title || 'Unable to load billing history';

  const message = isUnauthorized
    ? 'Your session has expired or you are not signed in. Sign in to view your account invoices and receipts.'
    : isForbidden
      ? 'Billing history is restricted to the authenticated account owner. Cross-user billing access is not permitted.'
      : error?.message ||
        'We could not retrieve your billing transactions right now. No placeholder invoices are displayed.';

  return (
    <section
      role="alert"
      className="bg-surface border border-border rounded-md p-8 text-center flex flex-col items-center gap-3"
    >
      <span
        className={`inline-flex items-center justify-center w-12 h-12 rounded-full ${
          isForbidden || isUnauthorized ? 'bg-soft-amber text-on-soft-amber' : 'bg-soft-red text-error'
        }`}
      >
        <span className="material-symbols-outlined text-[24px]" aria-hidden="true">
          {isUnauthorized ? 'lock' : isForbidden ? 'gpp_bad' : 'cloud_off'}
        </span>
      </span>

      <h2 className="font-headline text-title-md text-primary-navy">{heading}</h2>
      <p className="font-body text-body-sm text-text-secondary max-w-md text-pretty">{message}</p>

      {error?.requestId ? (
        <p className="font-label text-label-md text-text-muted">
          Reference ID: <span className="font-mono">{error.requestId}</span>
        </p>
      ) : null}

      <div className="mt-1 flex flex-wrap items-center justify-center gap-2.5">
        {isUnauthorized ? (
          <Link
            to={AUTH_ROUTES.LOGIN}
            className="h-9 px-4 inline-flex items-center justify-center rounded bg-primary text-on-primary hover:bg-primary-navy font-label text-label-md transition-colors duration-state-change focus-visible:ring-2 focus-visible:ring-primary"
          >
            Sign In
          </Link>
        ) : (
          <button
            type="button"
            onClick={onRetry}
            className="h-9 px-4 inline-flex items-center justify-center gap-1.5 rounded bg-primary text-on-primary hover:bg-primary-navy font-label text-label-md transition-colors duration-state-change focus-visible:ring-2 focus-visible:ring-primary"
          >
            <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
              refresh
            </span>
            <span>Try Again</span>
          </button>
        )}

        <Link
          to={WORKSPACE_ROUTES.BILLING}
          className="h-9 px-4 inline-flex items-center justify-center rounded border border-border bg-surface text-primary-navy hover:bg-surface-subtle font-label text-label-md transition-colors duration-state-change focus-visible:ring-2 focus-visible:ring-primary"
        >
          Back to Subscription Overview
        </Link>
      </div>
    </section>
  );
}

function ReceiptActionCell({ transaction, activeReceiptId, onOpenReceipt }) {
  if (transaction.status === 'PENDING') {
    return <span className="font-body text-body-sm text-text-secondary">Verifying</span>;
  }

  if (!transaction.receiptAvailable) {
    return <span className="font-body text-body-sm text-text-secondary">Unavailable</span>;
  }

  const isOpening = activeReceiptId === transaction.id;

  return (
    <button
      type="button"
      disabled={isOpening}
      onClick={() => onOpenReceipt(transaction)}
      aria-label={`Open invoice ${transaction.invoiceNumber}`}
      className="inline-flex items-center gap-1.5 h-8 px-3 rounded border border-border bg-surface text-primary-navy hover:bg-surface-subtle font-label text-label-sm transition-colors duration-state-change focus-visible:ring-2 focus-visible:ring-primary disabled:opacity-60 disabled:cursor-not-allowed"
    >
      <span
        className={`material-symbols-outlined text-[16px] ${isOpening ? 'animate-spin' : ''}`}
        aria-hidden="true"
      >
        {isOpening ? 'progress_activity' : 'description'}
      </span>
      <span>{isOpening ? 'Opening...' : 'Invoice'}</span>
    </button>
  );
}

/**
 * Main Invoices & Transactions card with Stitch table, empty state, and pagination footer.
 */
export function BillingHistoryTableCard({
  transactions,
  pagination,
  statusFilter,
  activeReceiptId,
  onOpenReceipt,
  onResetFilter,
  onPageChange,
}) {
  const totalItems = pagination?.totalItems ?? transactions.length;
  const currentPage = pagination?.page ?? 1;
  const pageSize = pagination?.pageSize ?? 5;
  const totalPages = pagination?.totalPages ?? 1;

  const isEmpty = transactions.length === 0;
  const isFilteredEmpty = isEmpty && statusFilter !== 'ALL';

  const startIndex = totalItems === 0 ? 0 : (currentPage - 1) * pageSize + 1;
  const endIndex = totalItems === 0 ? 0 : Math.min(totalItems, startIndex + transactions.length - 1);
  const pageTokens = buildVisiblePageNumbers(currentPage, totalPages);

  return (
    <section
      className="bg-surface border border-border rounded-md overflow-hidden flex flex-col"
      aria-labelledby="tx-table-heading"
    >
      <div className="px-5 py-3.5 border-b border-border flex items-center justify-between gap-2">
        <h2 id="tx-table-heading" className="font-headline text-title-md text-primary-navy">
          Invoices &amp; transactions
        </h2>
        <span className="font-body text-body-sm text-text-secondary tabular-nums">
          {totalItems} {totalItems === 1 ? 'record' : 'records'}
        </span>
      </div>

      {isEmpty ? (
        <div className="p-10 text-center flex flex-col items-center gap-3">
          <span className="inline-flex items-center justify-center w-12 h-12 rounded-full bg-surface-subtle text-text-secondary">
            <span className="material-symbols-outlined text-[24px]" aria-hidden="true">
              receipt_long
            </span>
          </span>
          <h3 className="font-headline text-title-md text-primary-navy">
            {isFilteredEmpty ? 'No matching transactions' : 'No billing transactions yet'}
          </h3>
          <p className="font-body text-body-sm text-text-secondary max-w-md text-pretty">
            {isFilteredEmpty
              ? `No invoices or payment records match the "${statusFilter.toLowerCase()}" status filter.`
              : 'Your invoices and payment receipts will appear here once a Premium subscription charge is processed.'}
          </p>
          {isFilteredEmpty ? (
            <button
              type="button"
              onClick={onResetFilter}
              className="mt-1 h-9 px-4 inline-flex items-center justify-center rounded border border-border bg-surface text-primary-navy hover:bg-surface-subtle font-label text-label-md transition-colors duration-state-change focus-visible:ring-2 focus-visible:ring-primary"
            >
              Show All Transactions
            </button>
          ) : (
            <Link
              to={WORKSPACE_ROUTES.BILLING_UPGRADE}
              className="mt-1 h-9 px-4 inline-flex items-center justify-center rounded bg-primary text-on-primary hover:bg-primary-navy font-label text-label-md transition-colors duration-state-change focus-visible:ring-2 focus-visible:ring-primary"
            >
              View Upgrade Options
            </Link>
          )}
        </div>
      ) : (
        <>
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead className="bg-surface-subtle border-b border-border">
                <tr>
                  <th
                    scope="col"
                    className="px-5 py-3 font-label text-label-md text-text-secondary whitespace-nowrap"
                  >
                    Invoice #
                  </th>
                  <th
                    scope="col"
                    className="px-5 py-3 font-label text-label-md text-text-secondary whitespace-nowrap"
                  >
                    Billing Date
                  </th>
                  <th
                    scope="col"
                    className="px-5 py-3 font-label text-label-md text-text-secondary whitespace-nowrap"
                  >
                    Amount
                  </th>
                  <th
                    scope="col"
                    className="px-5 py-3 font-label text-label-md text-text-secondary whitespace-nowrap"
                  >
                    Currency
                  </th>
                  <th
                    scope="col"
                    className="px-5 py-3 font-label text-label-md text-text-secondary whitespace-nowrap"
                  >
                    Payment Provider
                  </th>
                  <th
                    scope="col"
                    className="px-5 py-3 font-label text-label-md text-text-secondary whitespace-nowrap"
                  >
                    Status
                  </th>
                  <th
                    scope="col"
                    className="px-5 py-3 font-label text-label-md text-text-secondary text-right whitespace-nowrap"
                  >
                    Receipt / Invoice
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border bg-surface">
                {transactions.map((tx) => {
                  const statusMeta = getTransactionStatusPresentation(tx.status);
                  return (
                    <tr key={tx.id} className="hover:bg-background/40 transition-colors">
                      <td className="px-5 py-3.5 whitespace-nowrap">
                        <div className="flex flex-col">
                          <span className="font-label text-label-md text-primary-navy tabular-nums">
                            {tx.invoiceNumber}
                          </span>
                          {tx.planName ? (
                            <span className="font-body text-[12px] leading-4 text-text-muted">
                              {tx.planName}
                            </span>
                          ) : null}
                        </div>
                      </td>
                      <td className="px-5 py-3.5 font-body text-body-sm text-text-secondary tabular-nums whitespace-nowrap">
                        {tx.billingDateLabel}
                      </td>
                      <td className="px-5 py-3.5 font-body text-body-sm font-medium text-primary-navy tabular-nums whitespace-nowrap">
                        {tx.amountFormatted}
                      </td>
                      <td className="px-5 py-3.5 font-body text-body-sm text-text-secondary whitespace-nowrap">
                        {tx.currency}
                      </td>
                      <td className="px-5 py-3.5 whitespace-nowrap">
                        <div className="flex flex-col">
                          <span className="font-body text-body-sm text-text-secondary">
                            {tx.providerLabel}
                          </span>
                          {tx.methodDetail ? (
                            <span className="font-body text-[12px] leading-4 text-text-muted tabular-nums">
                              {tx.methodDetail}
                            </span>
                          ) : null}
                        </div>
                      </td>
                      <td className="px-5 py-3.5 whitespace-nowrap">
                        <span
                          className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full font-label text-label-sm ${statusMeta.badgeClass}`}
                        >
                          {statusMeta.label}
                        </span>
                      </td>
                      <td className="px-5 py-3.5 text-right whitespace-nowrap">
                        <ReceiptActionCell
                          transaction={tx}
                          activeReceiptId={activeReceiptId}
                          onOpenReceipt={onOpenReceipt}
                        />
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>

          {/* Pagination Footer */}
          <div className="px-5 py-3.5 bg-surface-subtle border-t border-border flex flex-wrap items-center justify-between gap-3">
            <span className="font-body text-body-sm text-text-secondary tabular-nums">
              Showing {startIndex}–{endIndex} of {totalItems}{' '}
              {totalItems === 1 ? 'invoice' : 'invoices'}
            </span>

            <nav aria-label="Billing history pagination" className="inline-flex items-center gap-1.5">
              <button
                type="button"
                disabled={currentPage <= 1}
                onClick={() => onPageChange(currentPage - 1)}
                className="h-8 px-3 rounded border border-border bg-surface text-primary-navy hover:bg-background font-label text-label-md disabled:bg-surface-subtle disabled:text-text-secondary disabled:cursor-not-allowed focus-visible:ring-2 focus-visible:ring-primary"
              >
                Previous
              </button>

              {pageTokens.map((token) => {
                if (typeof token !== 'number') {
                  return (
                    <span
                      key={token}
                      aria-hidden="true"
                      className="px-1.5 font-label text-label-md text-text-secondary"
                    >
                      …
                    </span>
                  );
                }

                const isCurrent = token === currentPage;
                return (
                  <button
                    key={token}
                    type="button"
                    aria-current={isCurrent ? 'page' : undefined}
                    onClick={() => onPageChange(token)}
                    className={
                      isCurrent
                        ? 'h-8 min-w-8 px-2 rounded bg-primary text-on-primary font-label text-label-md tabular-nums focus-visible:ring-2 focus-visible:ring-primary'
                        : 'h-8 min-w-8 px-2 rounded border border-border bg-surface text-primary-navy hover:bg-background font-label text-label-md tabular-nums focus-visible:ring-2 focus-visible:ring-primary'
                    }
                  >
                    {token}
                  </button>
                );
              })}

              <button
                type="button"
                disabled={currentPage >= totalPages}
                onClick={() => onPageChange(currentPage + 1)}
                className="h-8 px-3 rounded border border-border bg-surface text-primary-navy hover:bg-background font-label text-label-md disabled:bg-surface-subtle disabled:text-text-secondary disabled:cursor-not-allowed focus-visible:ring-2 focus-visible:ring-primary"
              >
                Next
              </button>
            </nav>
          </div>
        </>
      )}
    </section>
  );
}
