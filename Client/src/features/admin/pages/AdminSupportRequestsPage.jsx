import AdminLayout from '../../../components/layout/AdminLayout';
import { AdminDashboardErrorCard } from '../components/AdminDashboardWidgets';
import {
  AdminSupportLoadingSkeleton,
  SupportQueueFilterBar,
  SupportQueueSummaryStrip,
  SupportQueueTableCard,
  SupportRequestDetailCard,
} from '../components/AdminSupportRequestsViews';
import { useAdminSupportRequests } from '../hooks/useAdminSupportRequests';

/**
 * Screen 63 — Admin Support Requests (`/admin/support`).
 * Protected administrative queue for triaging submitted student support requests
 * connected to the same underlying support ticket records as Screen 50.
 */
export default function AdminSupportRequestsPage() {
  const {
    canTriageTickets,
    summary,
    tickets,
    pagination,
    availableCategories,
    selectedTicket,
    isDetailLoading,
    searchInput,
    statusFilter,
    categoryFilter,
    triageNote,
    triageNoteError,
    isLoading,
    isRefreshing,
    loadError,
    isUpdating,
    statusToast,
    updateError,
    handleSearchChange,
    handleStatusFilterChange,
    handleCategoryFilterChange,
    handleResetFilters,
    setCurrentPage,
    handleSelectTicket,
    handleTriageNoteChange,
    handleStatusUpdate,
    handleAssignToSelf,
    reloadQueue,
    refreshQueue,
  } = useAdminSupportRequests();

  const headerActions = (
    <div className="flex items-center gap-2.5">
      <span className="px-2.5 py-1 rounded bg-surface-subtle text-primary-navy font-label text-label-sm whitespace-nowrap shrink-0">
        Queue Active
      </span>
      <button
        type="button"
        onClick={refreshQueue}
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
      pageTitle="Support Requests"
      pageSubtitle="Triage student inquiries, billing escalations, and technical reports"
      headerActions={headerActions}
      mainClassName="max-w-7xl px-4 sm:px-6 lg:px-8 py-6 gap-5"
    >
      {isLoading ? (
        <AdminSupportLoadingSkeleton />
      ) : loadError ? (
        <AdminDashboardErrorCard error={loadError} onRetry={reloadQueue} />
      ) : (
        <>
          <SupportQueueSummaryStrip summary={summary} />

          <SupportQueueFilterBar
            searchInput={searchInput}
            statusFilter={statusFilter}
            categoryFilter={categoryFilter}
            availableCategories={availableCategories}
            onSearchChange={handleSearchChange}
            onStatusChange={handleStatusFilterChange}
            onCategoryChange={handleCategoryFilterChange}
            onReset={handleResetFilters}
          />

          <section className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
            <SupportQueueTableCard
              tickets={tickets}
              pagination={pagination}
              selectedTicketId={selectedTicket?.id ?? null}
              onSelectTicket={handleSelectTicket}
              onPageChange={setCurrentPage}
              onResetFilters={handleResetFilters}
            />

            <SupportRequestDetailCard
              ticket={selectedTicket}
              isDetailLoading={isDetailLoading}
              canTriageTickets={canTriageTickets}
              triageNote={triageNote}
              triageNoteError={triageNoteError}
              isUpdating={isUpdating}
              statusToast={statusToast}
              updateError={updateError}
              onTriageNoteChange={handleTriageNoteChange}
              onStatusUpdate={handleStatusUpdate}
              onAssignToSelf={handleAssignToSelf}
            />
          </section>
        </>
      )}
    </AdminLayout>
  );
}
