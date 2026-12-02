import AdminLayout from '../../../components/layout/AdminLayout';
import { AdminDashboardErrorCard } from '../components/AdminDashboardWidgets';
import {
  AdminSubscriptionsLoadingSkeleton,
  PaymentEventsFilterBar,
  PaymentEventsTableCard,
  PaymentLifecycleInspectorPanel,
  PaymentSummaryStrip,
} from '../components/AdminSubscriptionsPaymentsViews';
import { useAdminSubscriptionsPayments } from '../hooks/useAdminSubscriptionsPayments';

/**
 * Screen 60 — Admin Subscriptions & Payment Events (`/admin/subscriptions`).
 * Protected administrative ledger for monitoring subscription statuses, payment transactions,
 * webhook processing states, sanitized lifecycle traces, and audited provider verification.
 */
export default function AdminSubscriptionsPaymentsPage() {
  const {
    summary,
    events,
    pagination,
    availableProviders,
    searchInput,
    paymentStatus,
    webhookStatus,
    providerFilter,
    isLoading,
    isRefreshing,
    loadError,
    inspectedEvent,
    isInspectLoading,
    inspectError,
    reconcileOpen,
    reconcileAuditNote,
    reconcileNoteError,
    isReconciling,
    reconcileError,
    actionToast,
    canReconcileInspected,
    handleSearchChange,
    handlePaymentStatusChange,
    handleWebhookStatusChange,
    handleProviderChange,
    handleResetFilters,
    setCurrentPage,
    handleInspectEvent,
    handleCloseInspector,
    handleOpenReconcile,
    handleCancelReconcile,
    handleReconcileNoteChange,
    handleSubmitReconcile,
    dismissToast,
    reloadEvents,
    refreshEvents,
  } = useAdminSubscriptionsPayments();

  const headerActions = (
    <div className="flex items-center gap-2.5">
      <span className="px-2.5 py-1 rounded bg-surface-subtle text-primary-navy font-label text-label-sm whitespace-nowrap">
        Secrets Redacted
      </span>
      <button
        type="button"
        onClick={refreshEvents}
        disabled={isLoading || isRefreshing}
        className="h-9 px-3 inline-flex items-center gap-1.5 rounded border border-border bg-surface text-primary-navy hover:bg-surface-subtle font-label text-label-md transition-colors duration-state-change focus-visible:ring-2 focus-visible:ring-primary disabled:opacity-50 whitespace-nowrap"
      >
        <span
          className={`material-symbols-outlined text-[18px] ${isRefreshing ? 'animate-spin' : ''}`}
          aria-hidden="true"
        >
          refresh
        </span>
        <span className="hidden sm:inline">{isRefreshing ? 'Refreshing…' : 'Refresh'}</span>
      </button>
    </div>
  );

  return (
    <AdminLayout
      pageTitle="Subscriptions & Payment Events"
      pageSubtitle="Sanitized subscription lifecycle & webhook processing ledger"
      headerActions={headerActions}
      mainClassName="max-w-7xl px-4 sm:px-6 lg:px-8 py-6 gap-5"
    >
      {/* Server-Confirmed Action Toast */}
      {actionToast ? (
        <div
          className="p-3.5 rounded bg-soft-green text-on-soft-green border border-success/30 flex items-center justify-between gap-3"
          role="status"
        >
          <div className="flex items-center gap-2 min-w-0">
            <span className="material-symbols-outlined text-[18px] shrink-0" aria-hidden="true">
              check_circle
            </span>
            <span className="font-body text-body-sm font-medium">{actionToast}</span>
          </div>
          <button
            type="button"
            onClick={dismissToast}
            className="font-label text-label-sm underline shrink-0"
          >
            Dismiss
          </button>
        </div>
      ) : null}

      {/* Loading, Error, or Live Ledger */}
      {isLoading ? (
        <AdminSubscriptionsLoadingSkeleton />
      ) : loadError ? (
        <AdminDashboardErrorCard error={loadError} onRetry={reloadEvents} />
      ) : (
        <>
          <PaymentSummaryStrip summary={summary} />

          <PaymentLifecycleInspectorPanel
            event={inspectedEvent}
            isInspectLoading={isInspectLoading}
            inspectError={inspectError}
            canReconcile={canReconcileInspected}
            reconcileOpen={reconcileOpen}
            reconcileAuditNote={reconcileAuditNote}
            reconcileNoteError={reconcileNoteError}
            isReconciling={isReconciling}
            reconcileError={reconcileError}
            onClose={handleCloseInspector}
            onOpenReconcile={handleOpenReconcile}
            onCancelReconcile={handleCancelReconcile}
            onReconcileNoteChange={handleReconcileNoteChange}
            onSubmitReconcile={handleSubmitReconcile}
          />

          <PaymentEventsFilterBar
            searchInput={searchInput}
            paymentStatus={paymentStatus}
            webhookStatus={webhookStatus}
            providerFilter={providerFilter}
            availableProviders={availableProviders}
            onSearchChange={handleSearchChange}
            onPaymentStatusChange={handlePaymentStatusChange}
            onWebhookStatusChange={handleWebhookStatusChange}
            onProviderChange={handleProviderChange}
            onReset={handleResetFilters}
          />

          <PaymentEventsTableCard
            events={events}
            pagination={pagination}
            inspectedEventId={inspectedEvent?.id ?? null}
            onInspectEvent={handleInspectEvent}
            onPageChange={setCurrentPage}
            onResetFilters={handleResetFilters}
          />
        </>
      )}
    </AdminLayout>
  );
}
