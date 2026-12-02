import { Link } from 'react-router-dom';
import { ADMIN_ROUTES } from '../../../app/constants/routes';
import {
  SUPPORTED_PAYMENT_STATUSES,
  SUPPORTED_WEBHOOK_STATUSES,
} from '../validations/adminSubscriptionsUtils';

function formatMetricCount(value) {
  if (value === null || value === undefined || !Number.isFinite(Number(value))) return '—';
  return Number(value).toLocaleString('en-US');
}

function getVisiblePageNumbers(currentPage, totalPages) {
  if (totalPages <= 5) {
    return Array.from({ length: totalPages }, (_, i) => i + 1);
  }
  const start = Math.max(1, Math.min(currentPage - 1, totalPages - 2));
  return [start, start + 1, start + 2].filter((p) => p <= totalPages);
}

function PaymentStatusBadge({ status }) {
  if (status === 'Succeeded') {
    return (
      <span className="px-2 py-0.5 rounded-full bg-soft-green text-on-soft-green font-label text-label-sm">
        Succeeded
      </span>
    );
  }
  if (status === 'Failed') {
    return (
      <span className="px-2 py-0.5 rounded-full bg-soft-red text-on-soft-red font-label text-label-sm">
        Failed
      </span>
    );
  }
  return (
    <span className="px-2 py-0.5 rounded-full bg-soft-amber text-on-soft-amber font-label text-label-sm">
      Pending
    </span>
  );
}

function WebhookStatusBadge({ status }) {
  if (status === 'Processed') {
    return (
      <span className="px-2 py-0.5 rounded-full bg-soft-teal text-primary-navy font-label text-label-sm">
        Processed
      </span>
    );
  }
  if (status === 'Failed') {
    return (
      <span className="px-2 py-0.5 rounded-full bg-soft-red text-on-soft-red font-label text-label-sm">
        Failed
      </span>
    );
  }
  if (status === 'Duplicate') {
    return (
      <span className="px-2 py-0.5 rounded-full bg-surface-subtle text-primary-navy font-label text-label-sm">
        Duplicate
      </span>
    );
  }
  return (
    <span className="px-2 py-0.5 rounded-full bg-soft-amber text-on-soft-amber font-label text-label-sm">
      Retrying
    </span>
  );
}

/**
 * Loading skeleton matching the Operational Status Strip and Payment Events Table.
 */
export function AdminSubscriptionsLoadingSkeleton() {
  return (
    <div className="flex flex-col gap-5" aria-busy="true" aria-label="Loading subscriptions and payment events">
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        {[0, 1, 2, 3].map((idx) => (
          <div key={idx} className="bg-surface border border-border rounded-md p-4 flex flex-col gap-2">
            <div className="h-3 w-32 bg-border/60 rounded animate-pulse" />
            <div className="h-7 w-20 bg-border/70 rounded animate-pulse" />
            <div className="h-3.5 w-28 bg-border/40 rounded animate-pulse" />
          </div>
        ))}
      </div>

      <div className="bg-surface border border-border rounded-md overflow-hidden">
        <div className="px-5 py-3 bg-surface-subtle border-b border-border flex items-center justify-between">
          <div className="h-4 w-44 bg-border/60 rounded animate-pulse" />
          <div className="h-3.5 w-48 bg-border/40 rounded animate-pulse" />
        </div>
        <div className="p-4 flex flex-col gap-3">
          {[0, 1, 2, 3, 4, 5].map((row) => (
            <div key={row} className="grid grid-cols-8 gap-3 py-2 border-b border-border/60 last:border-0">
              <div className="h-4 bg-border/60 rounded animate-pulse col-span-2" />
              <div className="h-4 bg-border/50 rounded animate-pulse" />
              <div className="h-4 bg-border/50 rounded animate-pulse" />
              <div className="h-4 bg-border/50 rounded animate-pulse" />
              <div className="h-4 bg-border/40 rounded animate-pulse" />
              <div className="h-4 bg-border/40 rounded animate-pulse" />
              <div className="h-4 bg-border/40 rounded animate-pulse" />
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

/**
 * Operational Status Strip (4 KPI Cards matching Stitch reference).
 */
export function PaymentSummaryStrip({ summary }) {
  return (
    <section className="grid grid-cols-2 lg:grid-cols-4 gap-4" aria-label="Payment event summary">
      <div className="bg-surface border border-border rounded-md p-4 flex flex-col gap-1">
        <span className="font-label text-label-sm text-text-secondary uppercase tracking-wider">
          Active Subscriptions
        </span>
        <span className="font-headline text-headline-md text-primary-navy tabular-nums">
          {formatMetricCount(summary?.activeSubscriptions)}
        </span>
        <span className="font-body text-body-sm text-on-soft-green">Ledger reconciled</span>
      </div>

      <div className="bg-surface border border-border rounded-md p-4 flex flex-col gap-1">
        <span className="font-label text-label-sm text-text-secondary uppercase tracking-wider">
          Failed Payments (7d)
        </span>
        <span className="font-headline text-headline-md text-error tabular-nums">
          {formatMetricCount(summary?.failedPayments7d)}
        </span>
        <span className="font-body text-body-sm text-text-secondary">Retry schedule active</span>
      </div>

      <div className="bg-surface border border-border rounded-md p-4 flex flex-col gap-1">
        <span className="font-label text-label-sm text-text-secondary uppercase tracking-wider">
          Duplicate Webhooks
        </span>
        <span className="font-headline text-headline-md text-primary-navy tabular-nums">
          {formatMetricCount(summary?.duplicateWebhooks)}
        </span>
        <span className="font-body text-body-sm text-text-secondary">Safely deduplicated</span>
      </div>

      <div className="bg-surface border border-border rounded-md p-4 flex flex-col gap-1">
        <span className="font-label text-label-sm text-text-secondary uppercase tracking-wider">
          Webhook Failures
        </span>
        <span className="font-headline text-headline-md text-warning tabular-nums">
          {formatMetricCount(summary?.webhookFailures)}
        </span>
        <span className="font-body text-body-sm text-text-secondary">Queued for replay</span>
      </div>
    </section>
  );
}

/**
 * In-Flow Payment Lifecycle Event Inspector with audited provider reconciliation / webhook replay.
 * Explicitly prohibits manual status overrides to Succeeded without provider confirmation.
 */
export function PaymentLifecycleInspectorPanel({
  event,
  isInspectLoading,
  inspectError,
  canReconcile,
  reconcileOpen,
  reconcileAuditNote,
  reconcileNoteError,
  isReconciling,
  reconcileError,
  onClose,
  onOpenReconcile,
  onCancelReconcile,
  onReconcileNoteChange,
  onSubmitReconcile,
}) {
  if (!event) return null;

  const isWebhookIssue = event.webhookStatus === 'Failed' || event.webhookStatus === 'Retrying';

  return (
    <section
      id="inspector-panel"
      className="bg-surface border border-border rounded-md overflow-hidden flex flex-col shadow-sm"
      role="region"
      aria-labelledby="inspector-title"
    >
      <div className="px-5 py-3.5 bg-surface-subtle border-b border-border flex items-center justify-between gap-2">
        <div className="flex items-center gap-2 min-w-0">
          <span className="material-symbols-outlined text-[18px] text-primary shrink-0" aria-hidden="true">
            receipt_long
          </span>
          <h2 id="inspector-title" className="font-headline text-title-sm text-primary-navy truncate">
            Payment Lifecycle Inspection
          </h2>
          {isInspectLoading ? (
            <span className="font-label text-label-sm text-text-secondary">Loading trace…</span>
          ) : null}
        </div>
        <button
          type="button"
          onClick={onClose}
          disabled={isReconciling}
          aria-label="Close lifecycle inspector"
          className="text-text-secondary hover:text-primary-navy p-1 rounded disabled:opacity-50"
        >
          <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
            close
          </span>
        </button>
      </div>

      <div className="p-5 flex flex-col gap-4">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 font-body text-body-sm">
          <div className="p-3 rounded bg-background border border-border flex flex-col gap-0.5">
            <span className="font-label text-label-sm text-text-secondary">Transaction Ref</span>
            <span className="font-medium text-primary-navy tabular-nums break-all">
              {event.transactionRef}
            </span>
          </div>

          <div className="p-3 rounded bg-background border border-border flex flex-col gap-0.5">
            <span className="font-label text-label-sm text-text-secondary">Subscription ID</span>
            <span className="font-medium text-primary-navy tabular-nums break-all">
              {event.subscriptionId}
              {event.userId ? (
                <>
                  {' '}
                  (
                  <Link
                    to={`${ADMIN_ROUTES.USERS}/${encodeURIComponent(event.userId)}`}
                    className="text-primary hover:underline"
                  >
                    {event.userId}
                  </Link>
                  )
                </>
              ) : null}
            </span>
          </div>

          <div className="p-3 rounded bg-background border border-border flex flex-col gap-0.5">
            <span className="font-label text-label-sm text-text-secondary">
              Provider &amp; Amount
            </span>
            <span className="font-medium text-primary-navy tabular-nums">
              {event.provider} · {event.amountLabel}
            </span>
          </div>

          <div className="p-3 rounded bg-background border border-border flex flex-col gap-0.5">
            <span className="font-label text-label-sm text-text-secondary">Webhook Status</span>
            <span className="font-medium text-primary-navy">
              {event.webhookStatus}
              {event.webhookHttpStatus ? ` (${event.webhookHttpStatus})` : ''}
            </span>
          </div>
        </div>

        {inspectError ? (
          <div
            role="alert"
            className="p-3 rounded bg-soft-amber border border-border text-on-soft-amber font-body text-body-sm flex items-start gap-2"
          >
            <span className="material-symbols-outlined text-[18px] shrink-0 mt-0.5" aria-hidden="true">
              info
            </span>
            <span>
              <strong>{inspectError.title}:</strong> {inspectError.message}
            </span>
          </div>
        ) : null}

        <div className="p-3.5 rounded bg-background border border-border flex flex-col gap-1.5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="font-label text-label-sm text-text-secondary uppercase tracking-wider">
              Sanitized Lifecycle Trace
            </span>
            {event.idempotencyKey ? (
              <span className="font-label text-label-sm text-text-secondary tabular-nums">
                Idempotency: {event.idempotencyKey}
              </span>
            ) : null}
          </div>
          <p className="font-body text-body-sm text-primary-navy">
            {event.trace ||
              'No detailed lifecycle trace steps were returned by the payment ledger for this event.'}
          </p>
          <span className="font-body text-body-sm text-text-secondary">
            Security note: Raw card details, provider API keys, and signing secrets are never stored
            or displayed in administrative logs.
          </span>
        </div>

        {/* Audited Provider Verification / Webhook Replay (Never manual override to Succeeded) */}
        {canReconcile ? (
          <div className="pt-2 border-t border-border flex flex-col gap-3">
            {!reconcileOpen ? (
              <div className="flex flex-wrap items-center justify-between gap-3">
                <p className="font-body text-body-sm text-text-secondary">
                  Transactions cannot be manually marked Succeeded. You may trigger an audited
                  backend verification against {event.provider}.
                </p>
                <button
                  type="button"
                  onClick={onOpenReconcile}
                  className="h-9 px-3.5 rounded border border-border bg-surface text-primary-navy hover:bg-surface-subtle font-label text-label-md inline-flex items-center gap-1.5 whitespace-nowrap"
                >
                  <span className="material-symbols-outlined text-[16px]" aria-hidden="true">
                    sync
                  </span>
                  <span>
                    {isWebhookIssue
                      ? 'Queue Audited Webhook Replay'
                      : 'Request Provider Verification'}
                  </span>
                </button>
              </div>
            ) : (
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  onSubmitReconcile();
                }}
                className="p-4 rounded bg-soft-amber/40 border border-border flex flex-col gap-3"
                noValidate
              >
                <div className="flex flex-col gap-1">
                  <span className="font-title text-title-sm text-primary-navy">
                    {isWebhookIssue
                      ? 'Confirm Audited Webhook Replay'
                      : 'Confirm Audited Provider Verification'}
                  </span>
                  <p className="font-body text-body-sm text-text-secondary">
                    The backend will re-check this transaction directly with {event.provider}. Status
                    updates only occur upon verified provider confirmation and this request will be
                    written to the audit log.
                  </p>
                </div>

                {reconcileError ? (
                  <div
                    role="alert"
                    className="p-3 rounded bg-soft-red border border-error/30 text-on-soft-red font-body text-body-sm"
                  >
                    <strong>{reconcileError.title}:</strong> {reconcileError.message}
                  </div>
                ) : null}

                <div className="flex flex-col gap-1.5">
                  <label
                    htmlFor="reconcile-audit-note"
                    className="font-label text-label-md text-primary-navy"
                  >
                    Audit Note <span className="text-error" aria-hidden="true">*</span>
                  </label>
                  <input
                    id="reconcile-audit-note"
                    type="text"
                    maxLength={300}
                    disabled={isReconciling}
                    value={reconcileAuditNote}
                    onChange={(e) => onReconcileNoteChange(e.target.value)}
                    placeholder="e.g. Support ticket #4192 — re-verify settlement with payment provider"
                    aria-invalid={Boolean(reconcileNoteError)}
                    className="h-9 px-3 rounded border border-border bg-surface font-body text-body-sm text-primary-navy focus:border-primary focus:ring-1 focus:ring-primary disabled:opacity-60"
                  />
                  {reconcileNoteError ? (
                    <p role="alert" className="font-body text-body-sm text-error">
                      {reconcileNoteError}
                    </p>
                  ) : null}
                </div>

                <div className="flex flex-wrap items-center justify-end gap-2">
                  <button
                    type="button"
                    onClick={onCancelReconcile}
                    disabled={isReconciling}
                    className="h-9 px-3.5 rounded border border-border bg-surface text-primary-navy hover:bg-surface-subtle font-label text-label-md disabled:opacity-50"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={isReconciling}
                    className="h-9 px-4 rounded bg-primary text-on-primary hover:bg-primary-navy font-label text-label-md disabled:opacity-50"
                  >
                    {isReconciling ? 'Requesting…' : 'Confirm Audited Request'}
                  </button>
                </div>
              </form>
            )}
          </div>
        ) : null}
      </div>
    </section>
  );
}

/**
 * Search & Filter Bar matching the Stitch reference controls.
 */
export function PaymentEventsFilterBar({
  searchInput,
  paymentStatus,
  webhookStatus,
  providerFilter,
  availableProviders,
  onSearchChange,
  onPaymentStatusChange,
  onWebhookStatusChange,
  onProviderChange,
  onReset,
}) {
  return (
    <section
      className="bg-surface border border-border rounded-md p-4 flex flex-col lg:flex-row items-stretch lg:items-end gap-3"
      aria-label="Filter payment events"
    >
      <div className="flex-1 flex flex-col gap-1">
        <label
          htmlFor="tx-search"
          className="font-label text-label-sm text-text-secondary uppercase tracking-wider"
        >
          Search Reference or ID
        </label>
        <div className="relative">
          <span
            className="material-symbols-outlined text-[18px] text-text-secondary absolute left-3 top-1/2 -translate-y-1/2"
            aria-hidden="true"
          >
            search
          </span>
          <input
            id="tx-search"
            type="search"
            value={searchInput}
            onChange={(e) => onSearchChange(e.target.value)}
            placeholder="Search txn_..., sub_..., or usr_..."
            className="w-full pl-9 pr-3 py-2 rounded border border-border bg-surface font-body text-body-md text-on-surface placeholder:text-text-muted focus:border-primary focus:ring-1 focus:ring-primary"
          />
        </div>
      </div>

      <div className="flex flex-wrap gap-3">
        <div className="flex flex-col gap-1 min-w-[150px]">
          <label
            htmlFor="pay-status-filter"
            className="font-label text-label-sm text-text-secondary uppercase tracking-wider"
          >
            Payment Status
          </label>
          <select
            id="pay-status-filter"
            value={paymentStatus}
            onChange={(e) => onPaymentStatusChange(e.target.value)}
            className="h-10 pl-3 pr-8 rounded border border-border bg-surface font-body text-body-sm text-primary-navy focus:border-primary focus:ring-1 focus:ring-primary"
          >
            <option value="all">All Payments</option>
            {SUPPORTED_PAYMENT_STATUSES.map((statusOption) => (
              <option key={statusOption} value={statusOption}>
                {statusOption}
              </option>
            ))}
          </select>
        </div>

        <div className="flex flex-col gap-1 min-w-[170px]">
          <label
            htmlFor="webhook-filter"
            className="font-label text-label-sm text-text-secondary uppercase tracking-wider"
          >
            Webhook Status
          </label>
          <select
            id="webhook-filter"
            value={webhookStatus}
            onChange={(e) => onWebhookStatusChange(e.target.value)}
            className="h-10 pl-3 pr-8 rounded border border-border bg-surface font-body text-body-sm text-primary-navy focus:border-primary focus:ring-1 focus:ring-primary"
          >
            <option value="all">All Webhooks</option>
            {SUPPORTED_WEBHOOK_STATUSES.map((webhookOption) => (
              <option key={webhookOption} value={webhookOption}>
                {webhookOption}
              </option>
            ))}
          </select>
        </div>

        <div className="flex flex-col gap-1 min-w-[140px]">
          <label
            htmlFor="provider-filter"
            className="font-label text-label-sm text-text-secondary uppercase tracking-wider"
          >
            Provider
          </label>
          <select
            id="provider-filter"
            value={providerFilter}
            onChange={(e) => onProviderChange(e.target.value)}
            className="h-10 pl-3 pr-8 rounded border border-border bg-surface font-body text-body-sm text-primary-navy focus:border-primary focus:ring-1 focus:ring-primary"
          >
            <option value="all">All Providers</option>
            {availableProviders.map((prov) => (
              <option key={prov} value={prov}>
                {prov}
              </option>
            ))}
          </select>
        </div>

        <button
          type="button"
          onClick={onReset}
          className="h-10 px-3.5 rounded border border-border bg-surface text-primary-navy hover:bg-surface-subtle font-label text-label-md self-end"
        >
          Reset
        </button>
      </div>
    </section>
  );
}

/**
 * Subscription & Payment Events Table Card with empty state and accessible pagination.
 */
export function PaymentEventsTableCard({
  events,
  pagination,
  inspectedEventId,
  onInspectEvent,
  onPageChange,
  onResetFilters,
}) {
  const { page, pageSize, totalItems, totalPages } = pagination;
  const startItem = totalItems === 0 ? 0 : (page - 1) * pageSize + 1;
  const endItem = Math.min(totalItems, page * pageSize);
  const visiblePages = getVisiblePageNumbers(page, totalPages);

  return (
    <section
      className="bg-surface border border-border rounded-md overflow-hidden flex flex-col"
      aria-label="Subscription and payment events table"
    >
      <div className="px-5 py-3 bg-surface-subtle border-b border-border flex flex-wrap items-center justify-between gap-2">
        <span className="font-label text-label-md text-primary-navy tabular-nums">
          {totalItems === 0
            ? '0 matching events'
            : `Showing ${startItem.toLocaleString('en-US')}–${endItem.toLocaleString('en-US')} of ${totalItems.toLocaleString('en-US')} events`}
        </span>
        <span className="font-body text-body-sm text-text-secondary">
          UTC timestamps · Idempotency tracked
        </span>
      </div>

      <div className="overflow-x-auto">
        <table className="w-full text-left border-collapse">
          <thead>
            <tr className="border-b border-border bg-background">
              <th
                scope="col"
                className="px-4 py-3 font-label text-label-sm text-text-secondary uppercase tracking-wider"
              >
                Subscription
              </th>
              <th
                scope="col"
                className="px-4 py-3 font-label text-label-sm text-text-secondary uppercase tracking-wider"
              >
                Transaction Ref
              </th>
              <th
                scope="col"
                className="px-4 py-3 font-label text-label-sm text-text-secondary uppercase tracking-wider"
              >
                Provider
              </th>
              <th
                scope="col"
                className="px-4 py-3 font-label text-label-sm text-text-secondary uppercase tracking-wider text-right"
              >
                Amount
              </th>
              <th
                scope="col"
                className="px-4 py-3 font-label text-label-sm text-text-secondary uppercase tracking-wider"
              >
                Payment
              </th>
              <th
                scope="col"
                className="px-4 py-3 font-label text-label-sm text-text-secondary uppercase tracking-wider"
              >
                Webhook
              </th>
              <th
                scope="col"
                className="px-4 py-3 font-label text-label-sm text-text-secondary uppercase tracking-wider"
              >
                Timestamp (UTC)
              </th>
              <th
                scope="col"
                className="px-4 py-3 font-label text-label-sm text-text-secondary uppercase tracking-wider text-right"
              >
                Inspect
              </th>
            </tr>
          </thead>

          {events.length > 0 ? (
            <tbody className="divide-y divide-border font-body text-body-sm">
              {events.map((ev) => {
                const isSelected = inspectedEventId === ev.id;
                return (
                  <tr
                    key={ev.id}
                    className={`hover:bg-background/60 ${isSelected ? 'bg-soft-teal/25' : ''}`}
                  >
                    <td className="px-4 py-3 whitespace-nowrap">
                      <div className="flex flex-col">
                        <div className="flex items-center gap-1.5">
                          <span className="font-medium text-primary-navy">{ev.subscriptionId}</span>
                          {ev.subscriptionStatus && ev.subscriptionStatus !== 'ACTIVE' ? (
                            <span className="px-1.5 py-0.5 rounded bg-surface-subtle text-text-secondary font-label text-label-sm">
                              {ev.subscriptionStatus}
                            </span>
                          ) : null}
                        </div>
                        <span className="font-label text-label-sm text-text-secondary">
                          {ev.userId ? (
                            <Link
                              to={`${ADMIN_ROUTES.USERS}/${encodeURIComponent(ev.userId)}`}
                              className="hover:text-primary hover:underline"
                            >
                              {ev.userId}
                            </Link>
                          ) : (
                            '—'
                          )}{' '}
                          · {ev.planTier}
                        </span>
                      </div>
                    </td>
                    <td className="px-4 py-3 font-medium text-primary-navy whitespace-nowrap tabular-nums">
                      {ev.transactionRef}
                    </td>
                    <td className="px-4 py-3 text-text-secondary whitespace-nowrap">
                      {ev.provider}
                    </td>
                    <td className="px-4 py-3 text-right font-medium text-primary-navy whitespace-nowrap tabular-nums">
                      {ev.amountLabel}
                    </td>
                    <td className="px-4 py-3 whitespace-nowrap">
                      <PaymentStatusBadge status={ev.paymentStatus} />
                    </td>
                    <td className="px-4 py-3 whitespace-nowrap">
                      <WebhookStatusBadge status={ev.webhookStatus} />
                    </td>
                    <td className="px-4 py-3 text-text-secondary whitespace-nowrap tabular-nums">
                      {ev.timestampUtc}
                    </td>
                    <td className="px-4 py-3 text-right whitespace-nowrap">
                      <button
                        type="button"
                        onClick={() => onInspectEvent(ev)}
                        aria-expanded={isSelected}
                        className="font-label text-label-sm text-primary hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary rounded px-1"
                      >
                        Inspect
                      </button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          ) : null}
        </table>
      </div>

      {events.length === 0 ? (
        <div className="p-8 flex flex-col items-center text-center gap-2">
          <span className="font-headline text-title-md text-primary-navy">
            No matching payment events
          </span>
          <p className="font-body text-body-sm text-text-secondary">
            Try clearing your search reference or adjusting provider and status filters.
          </p>
          <button
            type="button"
            onClick={onResetFilters}
            className="mt-1 h-9 px-3.5 rounded border border-border bg-surface text-primary-navy hover:bg-surface-subtle font-label text-label-md"
          >
            Reset Filters
          </button>
        </div>
      ) : null}

      {/* Pagination Footer */}
      <div className="px-5 py-3 bg-surface-subtle border-t border-border flex flex-wrap items-center justify-between gap-3">
        <span className="font-body text-body-sm text-text-secondary tabular-nums">
          Page {page} of {totalPages}
        </span>
        <nav aria-label="Payment events pagination" className="inline-flex items-center gap-1.5">
          <button
            type="button"
            disabled={page <= 1}
            onClick={() => onPageChange(page - 1)}
            className="h-8 px-3 rounded border border-border bg-surface text-primary-navy hover:bg-background disabled:bg-surface-subtle disabled:text-text-secondary disabled:cursor-not-allowed font-label text-label-sm"
          >
            Previous
          </button>
          {visiblePages.map((pageNum) => (
            <button
              key={pageNum}
              type="button"
              onClick={() => onPageChange(pageNum)}
              aria-current={pageNum === page ? 'page' : undefined}
              className={
                pageNum === page
                  ? 'h-8 min-w-[32px] px-2.5 rounded bg-primary text-on-primary font-label text-label-sm tabular-nums'
                  : 'h-8 min-w-[32px] px-2.5 rounded border border-border bg-surface text-primary-navy hover:bg-background font-label text-label-sm tabular-nums'
              }
            >
              {pageNum}
            </button>
          ))}
          <button
            type="button"
            disabled={page >= totalPages}
            onClick={() => onPageChange(page + 1)}
            className="h-8 px-3 rounded border border-border bg-surface text-primary-navy hover:bg-background disabled:bg-surface-subtle disabled:text-text-secondary disabled:cursor-not-allowed font-label text-label-sm"
          >
            Next
          </button>
        </nav>
      </div>
    </section>
  );
}
