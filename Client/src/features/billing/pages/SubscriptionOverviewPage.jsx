import { Link, NavLink } from 'react-router-dom';
import { AUTH_ROUTES, WORKSPACE_ROUTES } from '../../../app/constants/routes';
import WorkspaceLayout from '../../../components/layout/WorkspaceLayout';
import {
  CancelSubscriptionModal,
  SubscriptionErrorCard,
  SubscriptionLoadingSkeleton,
  SubscriptionReferenceCard,
  SubscriptionStatusCard,
} from '../components/SubscriptionStatusCard';
import { useSubscriptionOverview } from '../hooks/useSubscriptionOverview';
import { formatBillingDate } from '../validations/subscriptionUtils';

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
 * Screen 41 — Subscription Overview (`/billing`).
 * Displays backend-verified subscription tier, status (FREE, PENDING, ACTIVE, PAST_DUE,
 * CANCELLED, EXPIRED, SUSPENDED), dates, entitlements, and upgrade/management navigation.
 */
export default function SubscriptionOverviewPage() {
  const {
    subscription,
    isLoading,
    loadError,
    cancelModalOpen,
    isMutating,
    actionBanner,
    actionError,
    openCancelModal,
    closeCancelModal,
    confirmCancelSubscription,
    resumeSubscription,
    openPaymentPortal,
    reloadSubscription,
  } = useSubscriptionOverview();

  return (
    <WorkspaceLayout
      pageTitle="Settings"
      pageSubtitle="Subscription Overview"
      hideHeaderSearch
      mainClassName="max-w-4xl px-4 sm:px-6 lg:px-8 py-6 lg:py-8 gap-6"
    >
      {/* Page Heading & Settings Sub-Nav */}
      <section className="flex flex-col gap-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex flex-col gap-1">
            <h1 className="font-headline text-headline-lg text-primary-navy">
              Subscription Overview
            </h1>
            <p className="font-body text-body-md text-text-secondary">
              View your active plan, billing dates, entitlements, and available subscription
              actions.
            </p>
          </div>
          <Link
            to={WORKSPACE_ROUTES.BILLING_HISTORY}
            className="h-9 px-3.5 inline-flex items-center justify-center gap-2 rounded border border-border bg-surface text-primary-navy hover:bg-surface-subtle font-label text-label-md self-start sm:self-center shrink-0 whitespace-nowrap transition-colors duration-state-change"
          >
            <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
              receipt_long
            </span>
            <span>Billing History</span>
          </Link>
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

      {/* Verified Billing Action Feedback Banner */}
      {actionBanner ? (
        <div
          role="status"
          aria-live="polite"
          className="p-4 rounded bg-soft-green text-on-soft-green flex items-center gap-3"
        >
          <span className="material-symbols-outlined text-[20px] shrink-0" aria-hidden="true">
            check_circle
          </span>
          <span className="font-body text-body-sm font-medium">{actionBanner}</span>
        </div>
      ) : null}

      {/* Honest Billing Action Error Banner */}
      {actionError ? (
        <div
          role="alert"
          aria-live="assertive"
          className="p-4 rounded bg-soft-red text-on-soft-red border border-error/30 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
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

          {actionError.status === 401 ? (
            <Link
              to={AUTH_ROUTES.LOGIN}
              className="h-9 px-3.5 rounded bg-primary text-on-primary hover:bg-primary-navy font-label text-label-md inline-flex items-center justify-center shrink-0"
            >
              Sign In
            </Link>
          ) : null}
        </div>
      ) : null}

      {/* Primary Subscription Status Card / Loading / Error */}
      {isLoading ? (
        <SubscriptionLoadingSkeleton />
      ) : loadError || !subscription ? (
        <SubscriptionErrorCard error={loadError} onRetry={reloadSubscription} />
      ) : (
        <SubscriptionStatusCard
          subscription={subscription}
          isMutating={isMutating}
          onOpenCancelModal={openCancelModal}
          onResumeSubscription={resumeSubscription}
          onOpenPaymentPortal={openPaymentPortal}
          onRefreshStatus={reloadSubscription}
        />
      )}

      {/* All Supported Subscription States Reference */}
      <SubscriptionReferenceCard currentStatus={subscription?.status ?? null} />

      {/* Cancellation Confirmation Modal */}
      <CancelSubscriptionModal
        open={cancelModalOpen}
        renewalDateLabel={formatBillingDate(subscription?.renewalDate, '')}
        isMutating={isMutating}
        onCancel={closeCancelModal}
        onConfirm={confirmCancelSubscription}
      />
    </WorkspaceLayout>
  );
}
