import { Link, NavLink } from 'react-router-dom';
import { AUTH_ROUTES, WORKSPACE_ROUTES } from '../../../app/constants/routes';
import WorkspaceLayout from '../../../components/layout/WorkspaceLayout';
import {
  BillingHistoryErrorCard,
  BillingHistoryFilterBar,
  BillingHistoryLoadingSkeleton,
  BillingHistoryTableCard,
} from '../components/BillingHistoryViews';
import { useBillingHistory } from '../hooks/useBillingHistory';

const SETTINGS_TABS = [
  { key: 'profile', label: 'Profile', to: WORKSPACE_ROUTES.SETTINGS },
  { key: 'academic', label: 'Academic Preferences', to: WORKSPACE_ROUTES.SETTINGS_ACADEMIC },
  { key: 'schedule', label: 'Schedule Preferences', to: WORKSPACE_ROUTES.SETTINGS_SCHEDULE },
  { key: 'notifications', label: 'Notifications', to: WORKSPACE_ROUTES.SETTINGS_NOTIFICATIONS },
  { key: 'security', label: 'Security', to: WORKSPACE_ROUTES.SETTINGS_SECURITY },
  { key: 'connected', label: 'Connected Services', to: WORKSPACE_ROUTES.SETTINGS_CONNECTED },
  { key: 'data-privacy', label: 'Data & Privacy', to: WORKSPACE_ROUTES.SETTINGS_DATA_PRIVACY },
  { key: 'plan-billing', label: 'Plan & Billing', to: WORKSPACE_ROUTES.BILLING },
];

/**
 * Screen 46 — Billing History (`/billing/history`).
 * Displays the authenticated user's past subscription invoices, payment verification statuses,
 * server/client pagination, status filtering, and verified receipt/invoice access.
 */
export default function BillingHistoryPage() {
  const {
    statusFilter,
    transactions,
    pagination,
    isLoading,
    loadError,
    activeReceiptId,
    receiptBanner,
    receiptError,
    changeStatusFilter,
    goToPage,
    openReceipt,
    dismissReceiptBanner,
    dismissReceiptError,
    reloadHistory,
  } = useBillingHistory();

  return (
    <WorkspaceLayout
      pageTitle="Settings"
      pageSubtitle="Billing History"
      hideHeaderSearch
      mainClassName="max-w-5xl px-4 sm:px-6 lg:px-8 py-6 lg:py-8 gap-6"
    >
      {/* Page Heading & Settings Sub-Nav */}
      <section className="flex flex-col gap-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex flex-col gap-1">
            <div className="flex items-center gap-2">
              <Link
                to={WORKSPACE_ROUTES.BILLING}
                className="inline-flex items-center gap-1 font-label text-label-md text-primary hover:text-primary-navy transition-colors"
              >
                <span className="material-symbols-outlined text-[16px]" aria-hidden="true">
                  arrow_back
                </span>
                <span>Back to Subscription Overview</span>
              </Link>
            </div>
            <h1 className="font-headline text-headline-lg text-primary-navy">Billing History</h1>
            <p className="font-body text-body-md text-text-secondary">
              Review past subscription invoices, payment verification statuses, and available
              receipts.
            </p>
          </div>
        </div>

        <nav
          aria-label="Settings sections"
          className="flex items-center gap-1 border-b border-border overflow-x-auto"
        >
          {SETTINGS_TABS.map((tab) => (
            <NavLink
              key={tab.key}
              to={tab.to}
              className={({ isActive }) =>
                `px-3.5 py-2.5 border-b-2 font-label text-label-md whitespace-nowrap transition-colors ${
                  isActive
                    ? 'border-primary text-primary-navy'
                    : 'border-transparent text-text-secondary hover:text-primary-navy'
                }`
              }
            >
              {tab.label}
            </NavLink>
          ))}
        </nav>
      </section>

      {/* Verified Receipt Action Feedback Banner */}
      {receiptBanner ? (
        <div
          role="status"
          aria-live="polite"
          className="p-4 rounded bg-soft-teal text-primary-navy flex items-center justify-between gap-3"
        >
          <div className="flex items-center gap-2.5">
            <span
              className="material-symbols-outlined text-[20px] text-primary shrink-0"
              aria-hidden="true"
            >
              receipt_long
            </span>
            <span className="font-body text-body-sm font-medium">{receiptBanner}</span>
          </div>
          <button
            type="button"
            onClick={dismissReceiptBanner}
            aria-label="Dismiss notice"
            className="inline-flex items-center justify-center w-7 h-7 rounded hover:bg-primary/10 text-primary-navy focus-visible:ring-2 focus-visible:ring-primary shrink-0"
          >
            <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
              close
            </span>
          </button>
        </div>
      ) : null}

      {/* Honest Receipt Access Error Banner */}
      {receiptError ? (
        <div
          role="alert"
          aria-live="assertive"
          className="p-4 rounded bg-soft-red text-on-soft-red border border-error/30 flex items-start justify-between gap-3"
        >
          <div className="flex items-start gap-2.5">
            <span
              className="material-symbols-outlined text-[20px] text-error shrink-0 mt-0.5"
              aria-hidden="true"
            >
              error
            </span>
            <div className="flex flex-col gap-0.5">
              <span className="font-title text-title-sm">{receiptError.title}</span>
              <span className="font-body text-body-sm">{receiptError.message}</span>
              {receiptError.requestId ? (
                <span className="font-label text-label-md opacity-80">
                  Reference ID: <span className="font-mono">{receiptError.requestId}</span>
                </span>
              ) : null}
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            {receiptError.status === 401 ? (
              <Link
                to={AUTH_ROUTES.LOGIN}
                className="h-8 px-3 rounded bg-primary text-on-primary hover:bg-primary-navy font-label text-label-sm inline-flex items-center justify-center"
              >
                Sign In
              </Link>
            ) : null}
            <button
              type="button"
              onClick={dismissReceiptError}
              aria-label="Dismiss receipt error"
              className="inline-flex items-center justify-center w-7 h-7 rounded hover:bg-error/10 text-on-soft-red focus-visible:ring-2 focus-visible:ring-error"
            >
              <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
                close
              </span>
            </button>
          </div>
        </div>
      ) : null}

      {/* Filter & Security Note Bar */}
      <BillingHistoryFilterBar
        statusFilter={statusFilter}
        disabled={isLoading}
        onSelectFilter={changeStatusFilter}
      />

      {/* Transaction Table Card / Loading / Error */}
      {isLoading ? (
        <BillingHistoryLoadingSkeleton />
      ) : loadError ? (
        <BillingHistoryErrorCard error={loadError} onRetry={reloadHistory} />
      ) : (
        <BillingHistoryTableCard
          transactions={transactions}
          pagination={pagination}
          statusFilter={statusFilter}
          activeReceiptId={activeReceiptId}
          onOpenReceipt={openReceipt}
          onResetFilter={() => changeStatusFilter('ALL')}
          onPageChange={goToPage}
        />
      )}
    </WorkspaceLayout>
  );
}
