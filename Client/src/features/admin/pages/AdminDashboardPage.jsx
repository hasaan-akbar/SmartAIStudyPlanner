import AdminLayout from '../../../components/layout/AdminLayout';
import {
  AdminAiUsageCard,
  AdminApiErrorsCard,
  AdminDashboardErrorCard,
  AdminDashboardLoadingSkeleton,
  AdminKpiSummaryRow,
  AdminPaymentEventsCard,
  AdminRecentActivityCard,
} from '../components/AdminDashboardWidgets';
import { useAdminDashboard } from '../hooks/useAdminDashboard';
import { ADMIN_REPORTING_PERIODS } from '../validations/adminDashboardUtils';

/**
 * Screen 55 — Administration Dashboard (`/admin`).
 * Protected operations overview displaying aggregated platform KPIs, subscription totals,
 * AI usage summaries, API error summaries, webhook event statuses, and recent admin audit logs.
 * Never exposes student-private PII or displays hardcoded fallback metrics.
 */
export default function AdminDashboardPage() {
  const {
    selectedRange,
    overview,
    isLoading,
    isRefreshing,
    loadError,
    changeRange,
    reloadOverview,
    refreshOverview,
  } = useAdminDashboard();

  const headerActions = (
    <>
      {/* Date Range Filter */}
      <div className="flex items-center gap-1.5">
        <label
          htmlFor="date-range-filter"
          className="font-label text-label-sm text-text-secondary uppercase tracking-wider hidden sm:inline"
        >
          Period
        </label>
        <select
          id="date-range-filter"
          value={selectedRange}
          disabled={isLoading || isRefreshing}
          onChange={(event) => changeRange(event.target.value)}
          className="h-9 pl-3 pr-8 rounded border border-border bg-surface font-label text-label-md text-primary-navy focus:border-primary focus:ring-1 focus:ring-primary disabled:opacity-60"
        >
          {ADMIN_REPORTING_PERIODS.map((period) => (
            <option key={period.value} value={period.value}>
              {period.label}
            </option>
          ))}
        </select>
      </div>

      {/* Server-Reported Financial Ledger Status Indicator */}
      {overview ? (
        <span
          className={`h-9 px-3 inline-flex items-center gap-1.5 rounded border font-label text-label-md ${
            overview.revenue.ledgerVerified
              ? 'border-border bg-surface text-primary-navy'
              : 'border-warning/35 bg-soft-amber/40 text-primary-navy'
          }`}
        >
          <span
            className={`material-symbols-outlined text-[16px] ${
              overview.revenue.ledgerVerified ? 'text-success' : 'text-warning'
            }`}
            aria-hidden="true"
          >
            {overview.revenue.ledgerVerified ? 'verified' : 'sync_problem'}
          </span>
          <span>
            {overview.revenue.ledgerVerified ? 'Ledger: Verified' : 'Ledger: Pending Sync'}
          </span>
        </span>
      ) : null}

      {/* Refresh Action */}
      <button
        type="button"
        disabled={isLoading || isRefreshing}
        onClick={refreshOverview}
        className="h-9 px-3 inline-flex items-center gap-1.5 rounded border border-border bg-surface text-primary-navy hover:bg-surface-subtle font-label text-label-md transition-colors duration-state-change focus-visible:ring-2 focus-visible:ring-primary disabled:opacity-60 cursor-pointer"
      >
        <span
          className={`material-symbols-outlined text-[16px] ${isRefreshing ? 'animate-spin' : ''}`}
          aria-hidden="true"
        >
          {isRefreshing ? 'progress_activity' : 'refresh'}
        </span>
        <span>{isRefreshing ? 'Refreshing...' : 'Refresh'}</span>
      </button>
    </>
  );

  return (
    <AdminLayout
      pageTitle="Operations Overview"
      pageSubtitle={
        overview
          ? `Reporting window: ${overview.reportingWindowLabel}`
          : 'Aggregated platform metrics & system operations'
      }
      headerActions={headerActions}
      apiErrorBadgeCount={overview?.apiErrors?.totalInPeriod ?? null}
    >
      {isLoading ? (
        <AdminDashboardLoadingSkeleton />
      ) : loadError || !overview ? (
        <AdminDashboardErrorCard error={loadError} onRetry={reloadOverview} />
      ) : (
        <>
          {/* KPI Summary Row */}
          <AdminKpiSummaryRow overview={overview} />

          {/* Middle Row: AI Usage Overview + API Error Summaries */}
          <section className="grid grid-cols-1 lg:grid-cols-12 gap-6" aria-label="AI usage and API errors">
            <AdminAiUsageCard aiUsage={overview.aiUsage} />
            <AdminApiErrorsCard apiErrors={overview.apiErrors} />
          </section>

          {/* Bottom Row: Payment Event Status + Recent Administrative Activity */}
          <section
            className="grid grid-cols-1 lg:grid-cols-12 gap-6"
            aria-label="Payment webhooks and recent admin activity"
          >
            <AdminPaymentEventsCard paymentEvents={overview.paymentEvents} />
            <AdminRecentActivityCard activities={overview.recentAdminActivity} />
          </section>
        </>
      )}
    </AdminLayout>
  );
}
