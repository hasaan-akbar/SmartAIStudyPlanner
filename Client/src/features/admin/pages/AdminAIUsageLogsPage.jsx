import AdminLayout from '../../../components/layout/AdminLayout';
import { AdminDashboardErrorCard } from '../components/AdminDashboardWidgets';
import {
  AILogsFilterBar,
  AILogsTableCard,
  AIRequestTracePanel,
  AITelemetrySummarySection,
  AdminAIUsageLoadingSkeleton,
} from '../components/AdminAIUsageLogsViews';
import { useAdminAIUsageLogs } from '../hooks/useAdminAIUsageLogs';

/**
 * Screen 61 — Admin AI Usage & Error Logs (`/admin/ai-usage`).
 * Protected administrative console for monitoring AI provider health, latency, token counts,
 * failure categories, and strictly redacted operational request traces.
 */
export default function AdminAIUsageLogsPage() {
  const {
    summary,
    providers,
    logs,
    pagination,
    searchInput,
    dateRange,
    statusFilter,
    categoryFilter,
    isLoading,
    isRefreshing,
    loadError,
    inspectedLog,
    isInspectLoading,
    inspectError,
    handleSearchChange,
    handleDateRangeChange,
    handleStatusFilterChange,
    handleCategoryFilterChange,
    handleResetFilters,
    setCurrentPage,
    handleInspectLog,
    handleCloseInspector,
    reloadLogs,
    refreshLogs,
  } = useAdminAIUsageLogs();

  const headerActions = (
    <div className="flex items-center gap-2.5">
      <span className="px-2.5 py-1 rounded bg-surface-subtle text-primary-navy font-label text-label-sm whitespace-nowrap shrink-0">
        PII &amp; Keys Redacted
      </span>
      <button
        type="button"
        onClick={refreshLogs}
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
      pageTitle="AI Usage & Error Logs"
      pageSubtitle="Sanitized provider telemetry, latency, token counts, and failure diagnostics"
      headerActions={headerActions}
      mainClassName="max-w-7xl px-4 sm:px-6 lg:px-8 py-6 gap-5"
    >
      {isLoading ? (
        <AdminAIUsageLoadingSkeleton />
      ) : loadError ? (
        <AdminDashboardErrorCard error={loadError} onRetry={reloadLogs} />
      ) : (
        <>
          <AITelemetrySummarySection
            summary={summary}
            providers={providers}
            dateRange={dateRange}
          />

          <AIRequestTracePanel
            log={inspectedLog}
            isInspectLoading={isInspectLoading}
            inspectError={inspectError}
            onClose={handleCloseInspector}
          />

          <AILogsFilterBar
            searchInput={searchInput}
            dateRange={dateRange}
            statusFilter={statusFilter}
            categoryFilter={categoryFilter}
            onSearchChange={handleSearchChange}
            onDateRangeChange={handleDateRangeChange}
            onStatusChange={handleStatusFilterChange}
            onCategoryChange={handleCategoryFilterChange}
            onReset={handleResetFilters}
          />

          <AILogsTableCard
            logs={logs}
            pagination={pagination}
            inspectedLogId={inspectedLog?.id ?? null}
            onInspectLog={handleInspectLog}
            onPageChange={setCurrentPage}
            onResetFilters={handleResetFilters}
          />
        </>
      )}
    </AdminLayout>
  );
}
