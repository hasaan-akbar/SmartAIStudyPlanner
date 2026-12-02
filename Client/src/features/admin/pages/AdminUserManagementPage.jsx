import AdminLayout from '../../../components/layout/AdminLayout';
import { AdminDashboardErrorCard } from '../components/AdminDashboardWidgets';
import {
  AdminUserConfirmPanel,
  AdminUsersFilterBar,
  AdminUsersTableCard,
} from '../components/AdminUsersViews';
import { useAdminUsers } from '../hooks/useAdminUsers';

/**
 * Screen 56 — Admin User Management (`/admin/users`).
 * Protected directory of registered accounts with debounced search, status and subscription
 * filtering, pagination, audited suspend/reactivate confirmation workflow, and credential redaction.
 */
export default function AdminUserManagementPage() {
  const {
    currentAdminId,
    searchInput,
    statusFilter,
    subscriptionFilter,
    hasActiveFilters,
    users,
    pagination,
    isLoading,
    isRefreshing,
    loadError,
    pendingAction,
    auditReason,
    reasonError,
    isMutating,
    actionToast,
    actionError,
    handleSearchChange,
    handleStatusFilterChange,
    handleSubscriptionFilterChange,
    resetFilters,
    goToPage,
    openConfirmAction,
    cancelConfirmAction,
    handleAuditReasonChange,
    confirmAccountAction,
    dismissToast,
    dismissActionError,
    reloadUsers,
    refreshUsers,
  } = useAdminUsers();

  const headerActions = (
    <button
      type="button"
      disabled={isLoading || isRefreshing}
      onClick={refreshUsers}
      className="h-9 px-3 inline-flex items-center gap-1.5 rounded border border-border bg-surface text-primary-navy hover:bg-surface-subtle font-label text-label-md transition-colors duration-state-change focus-visible:ring-2 focus-visible:ring-primary disabled:opacity-60 cursor-pointer"
    >
      <span
        className={`material-symbols-outlined text-[16px] ${isRefreshing ? 'animate-spin' : ''}`}
        aria-hidden="true"
      >
        {isRefreshing ? 'progress_activity' : 'refresh'}
      </span>
      <span>{isRefreshing ? 'Refreshing...' : 'Refresh Directory'}</span>
    </button>
  );

  return (
    <AdminLayout
      pageTitle="User Management"
      pageSubtitle="Directory of registered student accounts and subscription states"
      headerActions={headerActions}
      mainClassName="max-w-7xl px-4 sm:px-6 lg:px-8 py-6 gap-5"
    >
      {/* In-Flow Audited Suspend / Reactivate Confirmation Panel */}
      <AdminUserConfirmPanel
        pendingAction={pendingAction}
        auditReason={auditReason}
        reasonError={reasonError}
        actionError={actionError}
        isMutating={isMutating}
        onReasonChange={handleAuditReasonChange}
        onCancel={cancelConfirmAction}
        onConfirm={confirmAccountAction}
      />

      {/* Server-Confirmed Action Feedback Banner */}
      {actionToast ? (
        <div
          role="status"
          aria-live="polite"
          className="p-3.5 rounded bg-soft-green text-on-soft-green border border-success/30 flex items-center justify-between gap-3"
        >
          <div className="flex items-center gap-2">
            <span className="material-symbols-outlined text-[18px] shrink-0" aria-hidden="true">
              check_circle
            </span>
            <span className="font-body text-body-sm font-medium">{actionToast}</span>
          </div>
          <button
            type="button"
            onClick={dismissToast}
            className="font-label text-label-sm underline shrink-0 cursor-pointer"
          >
            Dismiss
          </button>
        </div>
      ) : null}

      {/* Page-Level Error Alert (when confirm panel is closed) */}
      {actionError && !pendingAction ? (
        <div
          role="alert"
          aria-live="assertive"
          className="p-3.5 rounded bg-soft-red text-on-soft-red border border-error/30 flex items-center justify-between gap-3"
        >
          <div className="flex items-center gap-2">
            <span
              className="material-symbols-outlined text-[18px] text-error shrink-0"
              aria-hidden="true"
            >
              error
            </span>
            <span className="font-body text-body-sm">
              <strong className="font-medium">{actionError.title}:</strong> {actionError.message}
            </span>
          </div>
          <button
            type="button"
            onClick={dismissActionError}
            className="font-label text-label-sm underline shrink-0 cursor-pointer"
          >
            Dismiss
          </button>
        </div>
      ) : null}

      {/* Search & Filter Bar */}
      <AdminUsersFilterBar
        searchInput={searchInput}
        statusFilter={statusFilter}
        subscriptionFilter={subscriptionFilter}
        disabled={isLoading && !users.length}
        onSearchChange={handleSearchChange}
        onStatusChange={handleStatusFilterChange}
        onSubscriptionChange={handleSubscriptionFilterChange}
        onReset={resetFilters}
      />

      {/* Users Directory Table or Honest Error State */}
      {loadError && !isLoading ? (
        <AdminDashboardErrorCard error={loadError} onRetry={reloadUsers} />
      ) : (
        <AdminUsersTableCard
          users={users}
          pagination={pagination}
          currentAdminId={currentAdminId}
          isLoading={isLoading}
          hasActiveFilters={hasActiveFilters}
          isMutating={isMutating}
          onTriggerStatusAction={openConfirmAction}
          onResetFilters={resetFilters}
          onPageChange={goToPage}
        />
      )}
    </AdminLayout>
  );
}
