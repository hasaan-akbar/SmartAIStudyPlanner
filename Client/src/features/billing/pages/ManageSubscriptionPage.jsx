import { Link, NavLink } from 'react-router-dom';
import { AUTH_ROUTES, WORKSPACE_ROUTES } from '../../../app/constants/routes';
import WorkspaceLayout from '../../../components/layout/WorkspaceLayout';
import { CancelRenewalDialog, ManageRenewalCard } from '../components/ManageSubscriptionViews';
import {
  SubscriptionErrorCard,
  SubscriptionLoadingSkeleton,
} from '../components/SubscriptionStatusCard';
import { useManageSubscription } from '../hooks/useManageSubscription';
import { getRenewalManagementPresentation } from '../validations/manageSubscriptionUtils';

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
 * Screen 47 — Manage Renewal / Cancel Subscription (`/billing/manage`).
 * Displays authoritative subscription renewal/expiration details, supported renewal controls,
 * cancellation confirmation workflow with optional reason, and entitlement impact details.
 */
export default function ManageSubscriptionPage() {
  const {
    userEmail,
    subscription,
    isLoading,
    loadError,
    cancelDialogOpen,
    cancelReason,
    cancelFeedback,
    formErrors,
    dialogError,
    isMutating,
    statusBanner,
    actionError,
    openCancelDialog,
    closeCancelDialog,
    handleReasonChange,
    handleFeedbackChange,
    submitCancellation,
    reactivateRenewal,
    openPaymentPortal,
    dismissStatusBanner,
    dismissActionError,
    reloadSubscription,
  } = useManageSubscription();

  const presentation = subscription ? getRenewalManagementPresentation(subscription) : null;

  return (
    <WorkspaceLayout
      pageTitle="Settings"
      pageSubtitle="Manage Renewal & Cancellation"
      hideHeaderSearch
      mainClassName="max-w-4xl px-4 sm:px-6 lg:px-8 py-6 lg:py-8 gap-6"
    >
      {/* Page Heading & Settings Sub-Nav */}
      <section className="flex flex-col gap-4">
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
          <h1 className="font-headline text-headline-lg text-primary-navy">
            Manage Renewal &amp; Cancellation
          </h1>
          <p className="font-body text-body-md text-text-secondary">
            Review your renewal schedule, turn off auto-renewal anytime, or reactivate before your
            paid period ends.
          </p>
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

      {/* Server-Confirmed Cancellation / Reactivation Banner */}
      {statusBanner ? (
        <div
          role="status"
          aria-live="polite"
          className="p-4 rounded bg-soft-green border border-success/30 text-primary-navy flex items-start justify-between gap-3"
        >
          <div className="flex items-start gap-3">
            <span
              className="material-symbols-outlined text-[20px] text-on-soft-green shrink-0 mt-0.5"
              aria-hidden="true"
            >
              check_circle
            </span>
            <div className="flex flex-col gap-0.5">
              <span className="font-label text-label-md text-primary-navy">
                {statusBanner.title}
              </span>
              <p className="font-body text-body-sm text-text-secondary">
                {statusBanner.description}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={dismissStatusBanner}
            aria-label="Dismiss status notice"
            className="inline-flex items-center justify-center w-7 h-7 rounded hover:bg-success/10 text-primary-navy focus-visible:ring-2 focus-visible:ring-primary shrink-0 cursor-pointer"
          >
            <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
              close
            </span>
          </button>
        </div>
      ) : null}

      {/* Honest Action Failure Banner (when dialog is closed) */}
      {actionError && !cancelDialogOpen ? (
        <div
          role="alert"
          aria-live="assertive"
          className="p-4 rounded bg-soft-red text-on-soft-red border border-error/30 flex flex-col sm:flex-row sm:items-start justify-between gap-3"
        >
          <div className="flex items-start gap-3">
            <span
              className="material-symbols-outlined text-[20px] text-error shrink-0 mt-0.5"
              aria-hidden="true"
            >
              error
            </span>
            <div className="flex flex-col gap-0.5">
              <span className="font-title text-title-sm">{actionError.title}</span>
              <span className="font-body text-body-sm">{actionError.message}</span>
              {actionError.requestId ? (
                <span className="font-label text-label-md opacity-80">
                  Reference ID: <span className="font-mono">{actionError.requestId}</span>
                </span>
              ) : null}
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            {actionError.status === 401 ? (
              <Link
                to={AUTH_ROUTES.LOGIN}
                className="h-9 px-3.5 rounded bg-primary text-on-primary hover:bg-primary-navy font-label text-label-md inline-flex items-center justify-center"
              >
                Sign In
              </Link>
            ) : null}
            <button
              type="button"
              onClick={dismissActionError}
              aria-label="Dismiss error"
              className="inline-flex items-center justify-center w-7 h-7 rounded hover:bg-error/10 text-on-soft-red focus-visible:ring-2 focus-visible:ring-error cursor-pointer"
            >
              <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
                close
              </span>
            </button>
          </div>
        </div>
      ) : null}

      {/* Current Subscription & Renewal Card / Loading / Honest Error */}
      {isLoading ? (
        <SubscriptionLoadingSkeleton />
      ) : loadError || !subscription ? (
        <SubscriptionErrorCard error={loadError} onRetry={reloadSubscription} />
      ) : (
        <ManageRenewalCard
          userEmail={userEmail}
          subscription={subscription}
          isMutating={isMutating}
          onOpenCancelDialog={openCancelDialog}
          onReactivateRenewal={reactivateRenewal}
          onOpenPaymentPortal={openPaymentPortal}
          onRefreshStatus={reloadSubscription}
        />
      )}

      {/* Cancellation Confirmation Dialog */}
      <CancelRenewalDialog
        open={cancelDialogOpen}
        paidThroughDate={presentation?.paidThroughDate || 'the end of your current paid period'}
        cancelReason={cancelReason}
        cancelFeedback={cancelFeedback}
        formErrors={formErrors}
        dialogError={dialogError}
        isMutating={isMutating}
        onReasonChange={handleReasonChange}
        onFeedbackChange={handleFeedbackChange}
        onClose={closeCancelDialog}
        onConfirm={submitCancellation}
      />
    </WorkspaceLayout>
  );
}
