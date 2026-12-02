import { Link } from 'react-router-dom';
import { ADMIN_ROUTES } from '../../../app/constants/routes';
import { buildVisiblePageNumbers } from '../../billing/validations/billingHistoryUtils';
import { formatAdminCount } from '../validations/adminDashboardUtils';
import {
  ADMIN_ACCOUNT_STATUS_FILTERS,
  ADMIN_SUBSCRIPTION_FILTERS,
  MAX_AUDIT_REASON_LENGTH,
  getAccountStatusBadge,
  getSubscriptionStateBadge,
} from '../validations/adminUsersUtils';

/**
 * In-Flow Suspend / Reactivate Confirmation Panel matching Stitch Screen 56.
 * Enforces explicit administrator confirmation and captures an audit log reason
 * before calling the protected backend mutation endpoint.
 */
export function AdminUserConfirmPanel({
  pendingAction,
  auditReason,
  reasonError,
  actionError,
  isMutating = false,
  onReasonChange,
  onCancel,
  onConfirm,
}) {
  if (!pendingAction) return null;

  const { user, actionType } = pendingAction;
  const isSuspend = actionType === 'suspend';

  return (
    <section
      className="bg-surface border border-border rounded-md p-4 sm:p-5 flex flex-col gap-4 shadow-sm"
      role="region"
      aria-labelledby="confirm-title"
    >
      <div className="flex items-start justify-between gap-3">
        <div className="flex items-start gap-3">
          <span
            className={`inline-flex items-center justify-center w-9 h-9 rounded shrink-0 ${
              isSuspend
                ? 'bg-soft-amber text-on-soft-amber'
                : 'bg-soft-teal text-primary'
            }`}
          >
            <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
              {isSuspend ? 'warning' : 'verified_user'}
            </span>
          </span>
          <div className="flex flex-col gap-0.5">
            <h2 id="confirm-title" className="font-headline text-title-md text-primary-navy">
              {isSuspend ? `Suspend ${user.name}?` : `Reactivate ${user.name}?`}
            </h2>
            <p className="font-body text-body-sm text-text-secondary text-pretty">
              {isSuspend
                ? `Suspending ${user.email} (${user.id}) will immediately revoke active sessions while keeping academic records intact. This action is recorded in the administrative audit log.`
                : `Reactivating ${user.email} (${user.id}) will restore student sign-in access immediately. This action is recorded in the administrative audit log.`}
            </p>
          </div>
        </div>
        <button
          type="button"
          disabled={isMutating}
          onClick={onCancel}
          aria-label="Dismiss confirmation"
          className="text-text-secondary hover:text-primary-navy p-1 rounded disabled:opacity-50 cursor-pointer"
        >
          <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
            close
          </span>
        </button>
      </div>

      {/* Audit Log Reason Input */}
      <div className="flex flex-col gap-1.5">
        <div className="flex items-center justify-between gap-2">
          <label htmlFor="admin-audit-reason" className="font-label text-label-md text-primary-navy">
            Audit log reason{' '}
            {isSuspend ? (
              <span className="text-error" aria-hidden="true">
                *
              </span>
            ) : (
              <span className="font-normal text-text-secondary">(optional)</span>
            )}
          </label>
          <span className="font-label text-label-sm text-text-muted tabular-nums">
            {auditReason.length}/{MAX_AUDIT_REASON_LENGTH}
          </span>
        </div>
        <input
          id="admin-audit-reason"
          type="text"
          disabled={isMutating}
          maxLength={MAX_AUDIT_REASON_LENGTH}
          value={auditReason}
          onChange={(event) => onReasonChange(event.target.value)}
          aria-invalid={reasonError ? 'true' : undefined}
          aria-describedby={reasonError ? 'admin-audit-reason-error' : undefined}
          placeholder={
            isSuspend
              ? 'Enter policy violation, abuse ticket ID, or compliance reason...'
              : 'Optional note for audit trail (e.g., review resolved)...'
          }
          className={`w-full px-3 py-2 rounded border bg-surface font-body text-body-sm text-on-surface placeholder:text-text-muted focus:border-primary focus:ring-1 focus:ring-primary focus:outline-none disabled:opacity-60 ${
            reasonError ? 'border-error' : 'border-border'
          }`}
        />
        {reasonError ? (
          <p id="admin-audit-reason-error" role="alert" className="font-body text-body-sm text-error">
            {reasonError}
          </p>
        ) : null}
      </div>

      {actionError ? (
        <div
          role="alert"
          className="p-3 rounded bg-soft-red border border-error/30 text-on-soft-red flex items-start gap-2.5"
        >
          <span
            className="material-symbols-outlined text-[18px] text-error shrink-0 mt-0.5"
            aria-hidden="true"
          >
            error
          </span>
          <div className="flex flex-col gap-0.5">
            <span className="font-title text-title-sm">{actionError.title}</span>
            <span className="font-body text-body-sm">{actionError.message}</span>
          </div>
        </div>
      ) : null}

      <div className="flex flex-wrap items-center justify-end gap-2.5 pt-2 border-t border-border">
        <button
          type="button"
          disabled={isMutating}
          onClick={onCancel}
          className="h-9 px-3.5 rounded border border-border bg-surface text-primary-navy hover:bg-surface-subtle font-label text-label-md disabled:opacity-50 cursor-pointer"
        >
          Cancel
        </button>
        <button
          type="button"
          disabled={isMutating}
          onClick={onConfirm}
          className={`h-9 px-4 inline-flex items-center justify-center gap-1.5 rounded font-label text-label-md transition-colors disabled:opacity-60 cursor-pointer ${
            isSuspend
              ? 'bg-error text-on-error hover:bg-primary-navy'
              : 'bg-primary text-on-primary hover:bg-primary-navy'
          }`}
        >
          {isMutating ? (
            <span className="material-symbols-outlined text-[16px] animate-spin" aria-hidden="true">
              progress_activity
            </span>
          ) : null}
          <span>
            {isMutating
              ? isSuspend
                ? 'Suspending...'
                : 'Reactivating...'
              : isSuspend
                ? 'Confirm Suspend'
                : 'Confirm Reactivate'}
          </span>
        </button>
      </div>
    </section>
  );
}

/**
 * Search & Filter Bar matching Stitch Screen 56.
 */
export function AdminUsersFilterBar({
  searchInput,
  statusFilter,
  subscriptionFilter,
  disabled = false,
  onSearchChange,
  onStatusChange,
  onSubscriptionChange,
  onReset,
}) {
  return (
    <section
      className="bg-surface border border-border rounded-md p-4 flex flex-col md:flex-row items-stretch md:items-end gap-3"
      aria-label="Search and filter users"
    >
      <div className="flex-1 flex flex-col gap-1">
        <label
          htmlFor="user-search"
          className="font-label text-label-sm text-text-secondary uppercase tracking-wider"
        >
          Search Users
        </label>
        <div className="relative">
          <span
            className="material-symbols-outlined text-[18px] text-text-secondary absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
            aria-hidden="true"
          >
            search
          </span>
          <input
            id="user-search"
            type="search"
            value={searchInput}
            disabled={disabled}
            onChange={(event) => onSearchChange(event.target.value)}
            placeholder="Search by name, email, or user ID..."
            className="w-full pl-9 pr-3 py-2 rounded border border-border bg-surface font-body text-body-md text-on-surface placeholder:text-text-muted focus:border-primary focus:ring-1 focus:ring-primary focus:outline-none disabled:opacity-60"
          />
        </div>
      </div>

      <div className="flex flex-col sm:flex-row gap-3">
        <div className="flex flex-col gap-1 min-w-[160px]">
          <label
            htmlFor="status-filter"
            className="font-label text-label-sm text-text-secondary uppercase tracking-wider"
          >
            Account Status
          </label>
          <select
            id="status-filter"
            value={statusFilter}
            disabled={disabled}
            onChange={(event) => onStatusChange(event.target.value)}
            className="h-10 pl-3 pr-8 rounded border border-border bg-surface font-body text-body-sm text-primary-navy focus:border-primary focus:ring-1 focus:ring-primary disabled:opacity-60"
          >
            {ADMIN_ACCOUNT_STATUS_FILTERS.map((opt) => (
              <option key={opt.value} value={opt.value}>
                {opt.label}
              </option>
            ))}
          </select>
        </div>

        <div className="flex flex-col gap-1 min-w-[180px]">
          <label
            htmlFor="sub-filter"
            className="font-label text-label-sm text-text-secondary uppercase tracking-wider"
          >
            Subscription State
          </label>
          <select
            id="sub-filter"
            value={subscriptionFilter}
            disabled={disabled}
            onChange={(event) => onSubscriptionChange(event.target.value)}
            className="h-10 pl-3 pr-8 rounded border border-border bg-surface font-body text-body-sm text-primary-navy focus:border-primary focus:ring-1 focus:ring-primary disabled:opacity-60"
          >
            {ADMIN_SUBSCRIPTION_FILTERS.map((opt) => (
              <option key={opt.value} value={opt.value}>
                {opt.label}
              </option>
            ))}
          </select>
        </div>

        <button
          type="button"
          disabled={disabled}
          onClick={onReset}
          className="h-10 px-3.5 rounded border border-border bg-surface text-primary-navy hover:bg-surface-subtle font-label text-label-md self-end disabled:opacity-60 cursor-pointer"
        >
          Reset
        </button>
      </div>
    </section>
  );
}

/**
 * Users Directory Table Card with loading, empty, populated, and pagination states.
 */
export function AdminUsersTableCard({
  users,
  pagination,
  currentAdminId,
  isLoading,
  hasActiveFilters,
  isMutating,
  onTriggerStatusAction,
  onResetFilters,
  onPageChange,
}) {
  const totalItems = pagination?.totalItems ?? users.length;
  const currentPage = pagination?.page ?? 1;
  const pageSize = pagination?.pageSize ?? 10;
  const totalPages = pagination?.totalPages ?? 1;

  const startIdx = totalItems === 0 ? 0 : (currentPage - 1) * pageSize + 1;
  const endIdx = totalItems === 0 ? 0 : Math.min(totalItems, startIdx + users.length - 1);
  const pageTokens = buildVisiblePageNumbers(currentPage, totalPages);

  const countLabel = isLoading
    ? 'Loading user directory...'
    : totalItems === 0
      ? '0 matching accounts'
      : `Showing ${formatAdminCount(startIdx)}–${formatAdminCount(endIdx)} of ${formatAdminCount(
          totalItems
        )} ${totalItems === 1 ? 'account' : 'accounts'}`;

  return (
    <section
      className="bg-surface border border-border rounded-md overflow-hidden flex flex-col"
      aria-label="Registered users table"
    >
      <div className="px-5 py-3 bg-surface-subtle border-b border-border flex flex-wrap items-center justify-between gap-2">
        <span className="font-label text-label-md text-primary-navy tabular-nums">{countLabel}</span>
        <span className="font-body text-body-sm text-text-secondary">
          Credentials &amp; auth tokens are redacted
        </span>
      </div>

      {isLoading ? (
        <div
          className="p-6 flex flex-col gap-4"
          role="status"
          aria-label="Loading user accounts"
        >
          <div className="flex items-center gap-2.5 text-primary-navy">
            <span
              className="material-symbols-outlined text-[20px] animate-spin text-primary"
              aria-hidden="true"
            >
              progress_activity
            </span>
            <span className="font-label text-label-md">Loading user directory...</span>
          </div>
          <div className="flex flex-col gap-2.5 animate-pulse">
            {[0, 1, 2, 3].map((row) => (
              <div key={row} className="h-10 rounded bg-surface-subtle w-full" />
            ))}
          </div>
        </div>
      ) : users.length === 0 ? (
        <div className="p-10 flex flex-col items-center text-center gap-3">
          <span className="inline-flex items-center justify-center w-11 h-11 rounded-full bg-surface-subtle text-text-secondary">
            <span className="material-symbols-outlined text-[22px]" aria-hidden="true">
              person_search
            </span>
          </span>
          <div className="flex flex-col gap-1 max-w-sm">
            <h2 className="font-headline text-title-md text-primary-navy">
              {hasActiveFilters ? 'No matching user accounts' : 'No user accounts found'}
            </h2>
            <p className="font-body text-body-sm text-text-secondary text-pretty">
              {hasActiveFilters
                ? 'No accounts matched your current search query or status filters. Adjust your criteria or reset filters to view all users.'
                : 'No registered user accounts were returned by the administration directory.'}
            </p>
          </div>
          {hasActiveFilters ? (
            <button
              type="button"
              onClick={onResetFilters}
              className="mt-1 h-9 px-4 rounded bg-primary text-on-primary hover:bg-primary-navy font-label text-label-md cursor-pointer"
            >
              Reset Filters
            </button>
          ) : null}
        </div>
      ) : (
        <>
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-border bg-background">
                  <th
                    scope="col"
                    className="px-4 py-3 font-label text-label-sm text-text-secondary uppercase tracking-wider"
                  >
                    Name
                  </th>
                  <th
                    scope="col"
                    className="px-4 py-3 font-label text-label-sm text-text-secondary uppercase tracking-wider"
                  >
                    Email
                  </th>
                  <th
                    scope="col"
                    className="px-4 py-3 font-label text-label-sm text-text-secondary uppercase tracking-wider"
                  >
                    Registered
                  </th>
                  <th
                    scope="col"
                    className="px-4 py-3 font-label text-label-sm text-text-secondary uppercase tracking-wider"
                  >
                    Account Status
                  </th>
                  <th
                    scope="col"
                    className="px-4 py-3 font-label text-label-sm text-text-secondary uppercase tracking-wider"
                  >
                    Subscription
                  </th>
                  <th
                    scope="col"
                    className="px-4 py-3 font-label text-label-sm text-text-secondary uppercase tracking-wider text-right"
                  >
                    Actions
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border font-body text-body-sm">
                {users.map((user) => {
                  const statusBadge = getAccountStatusBadge(user.accountStatus);
                  const subBadge = getSubscriptionStateBadge(user.subscriptionState);
                  const isSuspended = user.accountStatus === 'SUSPENDED';
                  const isSelf = Boolean(currentAdminId && String(user.id) === currentAdminId);

                  return (
                    <tr key={user.id} className="hover:bg-background/60 transition-colors">
                      <td className="px-4 py-3 whitespace-nowrap">
                        <div className="flex flex-col">
                          <span className="font-medium text-primary-navy">{user.name}</span>
                          <span className="font-label text-label-sm text-text-secondary font-mono">
                            {user.id}
                          </span>
                        </div>
                      </td>
                      <td className="px-4 py-3 text-text-secondary whitespace-nowrap">
                        {user.email}
                      </td>
                      <td className="px-4 py-3 text-text-secondary whitespace-nowrap tabular-nums">
                        {user.registeredLabel}
                      </td>
                      <td className="px-4 py-3 whitespace-nowrap">
                        <span
                          className={`px-2 py-0.5 rounded-full font-label text-label-sm ${statusBadge.badgeClass}`}
                        >
                          {statusBadge.label}
                        </span>
                      </td>
                      <td className="px-4 py-3 whitespace-nowrap">
                        <span
                          className={`px-2 py-0.5 rounded-full font-label text-label-sm ${subBadge.badgeClass}`}
                        >
                          {subBadge.label}
                        </span>
                      </td>
                      <td className="px-4 py-3 whitespace-nowrap text-right">
                        <div className="inline-flex items-center gap-3">
                          <Link
                            to={`${ADMIN_ROUTES.USERS}/${encodeURIComponent(user.id)}`}
                            className="font-label text-label-sm text-primary hover:underline"
                          >
                            Details
                          </Link>
                          {isSelf ? (
                            <span className="font-label text-label-sm text-text-muted">
                              Current Admin
                            </span>
                          ) : (
                            <button
                              type="button"
                              disabled={isMutating}
                              onClick={() => onTriggerStatusAction(user)}
                              className={`font-label text-label-sm hover:underline disabled:opacity-50 cursor-pointer ${
                                isSuspended ? 'text-primary' : 'text-error'
                              }`}
                            >
                              {isSuspended ? 'Reactivate' : 'Suspend'}
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>

          {/* Pagination Footer */}
          <div className="px-5 py-3 bg-surface-subtle border-t border-border flex flex-wrap items-center justify-between gap-3">
            <span className="font-body text-body-sm text-text-secondary tabular-nums">
              Page {formatAdminCount(currentPage)} of {formatAdminCount(totalPages)}
            </span>

            <nav aria-label="User table pagination" className="inline-flex items-center gap-1.5">
              <button
                type="button"
                disabled={currentPage <= 1}
                onClick={() => onPageChange(currentPage - 1)}
                className="h-8 px-3 rounded border border-border bg-surface text-primary-navy hover:bg-background disabled:bg-surface-subtle disabled:text-text-secondary disabled:cursor-not-allowed font-label text-label-sm cursor-pointer"
              >
                Previous
              </button>

              {pageTokens.map((token) => {
                if (typeof token !== 'number') {
                  return (
                    <span
                      key={token}
                      aria-hidden="true"
                      className="px-1.5 font-label text-label-sm text-text-secondary"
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
                        ? 'h-8 min-w-[32px] px-2.5 rounded bg-primary text-on-primary font-label text-label-sm tabular-nums cursor-pointer'
                        : 'h-8 min-w-[32px] px-2.5 rounded border border-border bg-surface text-primary-navy hover:bg-background font-label text-label-sm tabular-nums cursor-pointer'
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
                className="h-8 px-3 rounded border border-border bg-surface text-primary-navy hover:bg-background disabled:bg-surface-subtle disabled:text-text-secondary disabled:cursor-not-allowed font-label text-label-sm cursor-pointer"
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
