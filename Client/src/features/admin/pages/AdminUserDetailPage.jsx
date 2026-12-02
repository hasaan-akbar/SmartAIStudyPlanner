import { Link } from 'react-router-dom';
import { ADMIN_ROUTES } from '../../../app/constants/routes';
import AdminLayout from '../../../components/layout/AdminLayout';
import {
  AdminUserAuditHistoryCard,
  AdminUserDetailErrorCard,
  AdminUserDetailLoadingSkeleton,
  AdminUserIdentityCard,
  AdminUserMetadataGrid,
  SensitiveActionReasonPanel,
} from '../components/AdminUserDetailViews';
import { useAdminUserDetail } from '../hooks/useAdminUserDetail';

/**
 * Screen 57 — Admin User Detail (`/admin/users/:userId`).
 * Least-privilege administrative view displaying permitted account, subscription,
 * aggregate usage, and immutable audit trail metadata with audited status actions.
 * Never exposes passwords, auth tokens, or private student study notes.
 */
export default function AdminUserDetailPage() {
  const {
    userId,
    detail,
    isSelfAccount,
    isSuspended,
    isLoading,
    isRefreshing,
    loadError,
    reasonPanelOpen,
    reasonCategory,
    ticketRef,
    reasonNote,
    formErrors,
    isMutating,
    actionBanner,
    actionError,
    setReasonCategory,
    setTicketRef,
    setReasonNote,
    openReasonPanel,
    closeReasonPanel,
    submitStatusAction,
    dismissBanner,
    reloadDetail,
    refreshDetail,
  } = useAdminUserDetail();

  const headerLeft = (
    <div className="flex items-center gap-2.5 min-w-0">
      <Link
        to={ADMIN_ROUTES.USERS}
        className="inline-flex items-center gap-1.5 text-text-secondary hover:text-primary-navy font-label text-label-md whitespace-nowrap transition-colors"
      >
        <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
          arrow_back
        </span>
        <span>User Directory</span>
      </Link>
      <span className="text-border" aria-hidden="true">
        /
      </span>
      <span className="font-headline text-title-sm text-primary-navy truncate font-mono">
        {detail?.id || userId || 'User'}
      </span>
    </div>
  );

  const headerActions = (
    <>
      <span className="px-2.5 py-1 rounded bg-surface-subtle text-primary-navy font-label text-label-sm whitespace-nowrap">
        Least-Privilege View
      </span>
      {detail ? (
        <button
          type="button"
          disabled={isRefreshing || isMutating}
          onClick={refreshDetail}
          className="h-8 px-2.5 inline-flex items-center gap-1 rounded border border-border bg-surface text-primary-navy hover:bg-surface-subtle font-label text-label-sm disabled:opacity-60 cursor-pointer"
        >
          <span
            className={`material-symbols-outlined text-[16px] ${isRefreshing ? 'animate-spin' : ''}`}
            aria-hidden="true"
          >
            {isRefreshing ? 'progress_activity' : 'refresh'}
          </span>
          <span>{isRefreshing ? 'Refreshing...' : 'Refresh'}</span>
        </button>
      ) : null}
    </>
  );

  return (
    <AdminLayout
      headerLeft={headerLeft}
      headerActions={headerActions}
      mainClassName="max-w-6xl px-4 sm:px-6 lg:px-8 py-6 gap-6"
    >
      {/* Privacy & Least-Privilege Notice */}
      <section
        className="bg-surface border border-border rounded-md p-3.5 flex items-center gap-2.5"
        aria-label="Privacy policy notice"
      >
        <span
          className="material-symbols-outlined text-[18px] text-primary shrink-0"
          aria-hidden="true"
        >
          privacy_tip
        </span>
        <p className="font-body text-body-sm text-text-secondary">
          Least-privilege administrative view: passwords, private session tokens, and personal
          academic coursework or study notes are withheld.
        </p>
      </section>

      {/* Server-Confirmed Action Banner */}
      {actionBanner ? (
        <div
          role="status"
          aria-live="polite"
          className="p-3.5 rounded bg-soft-green text-on-soft-green border border-success/30 flex items-center justify-between gap-3"
        >
          <div className="flex items-center gap-2">
            <span className="material-symbols-outlined text-[18px] shrink-0" aria-hidden="true">
              check_circle
            </span>
            <span className="font-body text-body-sm font-medium">{actionBanner}</span>
          </div>
          <button
            type="button"
            onClick={dismissBanner}
            className="font-label text-label-sm underline shrink-0 cursor-pointer"
          >
            Dismiss
          </button>
        </div>
      ) : null}

      {/* Main Content States */}
      {isLoading ? (
        <AdminUserDetailLoadingSkeleton />
      ) : loadError || !detail ? (
        <AdminUserDetailErrorCard error={loadError} onRetry={reloadDetail} />
      ) : (
        <>
          <AdminUserIdentityCard
            detail={detail}
            isSelfAccount={isSelfAccount}
            isMutating={isMutating}
            onOpenReasonPanel={openReasonPanel}
          />

          <SensitiveActionReasonPanel
            open={reasonPanelOpen}
            isSuspended={isSuspended}
            reasonCategory={reasonCategory}
            ticketRef={ticketRef}
            reasonNote={reasonNote}
            formErrors={formErrors}
            actionError={actionError}
            isMutating={isMutating}
            onCategoryChange={setReasonCategory}
            onTicketRefChange={setTicketRef}
            onNoteChange={setReasonNote}
            onClose={closeReasonPanel}
            onSubmit={submitStatusAction}
          />

          <AdminUserMetadataGrid detail={detail} />

          <AdminUserAuditHistoryCard auditHistory={detail.auditHistory} />
        </>
      )}
    </AdminLayout>
  );
}
