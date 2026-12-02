import { useEffect } from 'react';
import { Link } from 'react-router-dom';
import { AUTH_ROUTES, PUBLIC_ROUTES, WORKSPACE_ROUTES } from '../../../app/constants/routes';
import {
  getSubscriptionPresentation,
  SUBSCRIPTION_STATUS_REFERENCE,
} from '../validations/subscriptionUtils';

export function SubscriptionLoadingSkeleton() {
  return (
    <section
      className="bg-surface border border-border rounded-md overflow-hidden flex flex-col animate-pulse"
      role="status"
      aria-label="Loading subscription overview"
    >
      <div className="px-6 py-4 border-b border-border flex items-center justify-between gap-3">
        <div className="flex flex-col gap-2">
          <div className="h-3 w-24 rounded bg-surface-subtle" />
          <div className="h-6 w-64 rounded bg-surface-subtle" />
        </div>
        <div className="h-7 w-24 rounded-full bg-surface-subtle" />
      </div>
      <div className="p-6 flex flex-col gap-5">
        <div className="h-20 rounded bg-surface-subtle/70" />
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {[0, 1, 2, 3].map((i) => (
            <div key={i} className="h-14 rounded bg-surface-subtle" />
          ))}
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          {[0, 1, 2, 3].map((i) => (
            <div key={i} className="h-16 rounded bg-surface-subtle" />
          ))}
        </div>
      </div>
    </section>
  );
}

/**
 * Honest Error / Unauthorized Card when GET /api/v1/subscriptions/me cannot be verified.
 * Never fabricates FREE or ACTIVE status when the backend is unreachable.
 */
export function SubscriptionErrorCard({ error, onRetry }) {
  const isAuthError = error?.status === 401;
  const isForbidden = error?.status === 403;

  return (
    <section
      role="alert"
      className="bg-surface border border-border rounded-md p-8 sm:p-10 text-center flex flex-col items-center gap-4"
    >
      <div className="w-12 h-12 rounded-full bg-soft-red text-error flex items-center justify-center">
        <span className="material-symbols-outlined text-[24px]" aria-hidden="true">
          {isAuthError || isForbidden ? 'lock' : 'cloud_off'}
        </span>
      </div>
      <div className="flex flex-col gap-1.5 max-w-lg">
        <h2 className="font-headline text-headline-sm text-primary-navy">
          {error?.title || 'Unable to verify subscription status'}
        </h2>
        <p className="font-body text-body-sm text-text-secondary text-pretty">
          {error?.message ||
            'Your subscription tier and entitlements could not be verified with the billing server. Subscription details are hidden until authoritative server data is available.'}
        </p>
        {error?.requestId ? (
          <p className="font-body text-body-sm text-text-secondary tabular-nums">
            Reference ID: {error.requestId}
          </p>
        ) : null}
      </div>
      <div className="flex flex-wrap items-center justify-center gap-3 pt-1">
        {isAuthError ? (
          <Link
            to={AUTH_ROUTES.LOGIN}
            className="h-10 px-4 rounded bg-primary text-on-primary hover:bg-primary-navy font-label text-label-lg inline-flex items-center justify-center gap-2 transition-colors duration-state-change"
          >
            <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
              login
            </span>
            <span>Sign In</span>
          </Link>
        ) : isForbidden ? (
          <Link
            to={WORKSPACE_ROUTES.DASHBOARD}
            className="h-10 px-4 rounded bg-primary text-on-primary hover:bg-primary-navy font-label text-label-lg inline-flex items-center justify-center transition-colors duration-state-change"
          >
            Return to Workspace
          </Link>
        ) : (
          <button
            type="button"
            onClick={onRetry}
            className="h-10 px-4 rounded bg-primary text-on-primary hover:bg-primary-navy font-label text-label-lg inline-flex items-center justify-center gap-2 cursor-pointer transition-colors duration-state-change"
          >
            <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
              refresh
            </span>
            <span>Retry</span>
          </button>
        )}

        <Link
          to={PUBLIC_ROUTES.PRICING}
          className="h-10 px-4 rounded border border-border bg-surface text-primary-navy hover:bg-surface-subtle font-label text-label-lg inline-flex items-center justify-center transition-colors duration-state-change"
        >
          Compare Plans
        </Link>
      </div>
    </section>
  );
}

/**
 * Stitch Primary Subscription Status Card supporting all 7 backend-verified statuses.
 */
export function SubscriptionStatusCard({
  subscription,
  isMutating = false,
  onOpenCancelModal,
  onResumeSubscription,
  onOpenPaymentPortal,
  onRefreshStatus,
}) {
  const view = getSubscriptionPresentation(subscription);
  const { status } = view;

  const secondaryBtnClass =
    'h-10 px-4 inline-flex items-center justify-center rounded border border-border bg-surface text-primary-navy hover:bg-surface-subtle font-label text-label-md transition-colors duration-state-change cursor-pointer';
  const primaryTealClass =
    'h-10 px-4 inline-flex items-center justify-center rounded bg-primary text-on-primary hover:bg-primary-navy font-label text-label-md transition-colors duration-state-change cursor-pointer disabled:opacity-60';
  const dangerOutlineClass =
    'h-10 px-4 inline-flex items-center justify-center rounded border border-error/40 bg-surface text-error hover:bg-soft-red font-label text-label-md transition-colors duration-state-change cursor-pointer disabled:opacity-60';

  const renderActions = () => {
    if (status === 'FREE') {
      return (
        <>
          <Link to={WORKSPACE_ROUTES.BILLING_COMPARE} className={secondaryBtnClass}>
            Compare Free vs. Premium
          </Link>
          <Link to={WORKSPACE_ROUTES.BILLING_UPGRADE} className={primaryTealClass}>
            Upgrade to Premium
          </Link>
        </>
      );
    }

    if (status === 'PENDING') {
      return (
        <>
          <Link to={WORKSPACE_ROUTES.DASHBOARD} className={secondaryBtnClass}>
            Return to Workspace
          </Link>
          <button
            type="button"
            disabled={isMutating}
            onClick={onRefreshStatus}
            className={primaryTealClass}
          >
            Check Verification Status
          </button>
        </>
      );
    }

    if (status === 'ACTIVE') {
      return (
        <>
          <Link to={WORKSPACE_ROUTES.BILLING_COMPARE} className={secondaryBtnClass}>
            Compare Plans
          </Link>
          <Link to={WORKSPACE_ROUTES.BILLING_MANAGE} className={secondaryBtnClass}>
            Manage Renewal
          </Link>
          {subscription?.capabilities?.canCancel ? (
            <button
              type="button"
              disabled={isMutating}
              onClick={onOpenCancelModal}
              className={dangerOutlineClass}
            >
              Cancel Subscription
            </button>
          ) : null}
        </>
      );
    }

    if (status === 'PAST_DUE') {
      return (
        <>
          <Link to={WORKSPACE_ROUTES.BILLING_MANAGE} className={secondaryBtnClass}>
            Manage Renewal
          </Link>
          {subscription?.capabilities?.canCancel ? (
            <button
              type="button"
              disabled={isMutating}
              onClick={onOpenCancelModal}
              className={secondaryBtnClass}
            >
              Cancel Subscription
            </button>
          ) : null}
          <button
            type="button"
            disabled={isMutating}
            onClick={onOpenPaymentPortal}
            className={primaryTealClass}
          >
            {isMutating ? 'Opening Portal...' : 'Update Payment Method'}
          </button>
        </>
      );
    }

    if (status === 'CANCELLED') {
      return (
        <>
          <Link to={WORKSPACE_ROUTES.BILLING_COMPARE} className={secondaryBtnClass}>
            Compare Plans
          </Link>
          <Link to={WORKSPACE_ROUTES.BILLING_MANAGE} className={secondaryBtnClass}>
            Manage Renewal
          </Link>
          {subscription?.capabilities?.canResume ? (
            <button
              type="button"
              disabled={isMutating}
              onClick={onResumeSubscription}
              className={primaryTealClass}
            >
              {isMutating ? 'Resuming...' : 'Resume Subscription'}
            </button>
          ) : null}
        </>
      );
    }

    if (status === 'EXPIRED') {
      return (
        <>
          <Link to={WORKSPACE_ROUTES.BILLING_COMPARE} className={secondaryBtnClass}>
            Compare Plans
          </Link>
          <Link to={WORKSPACE_ROUTES.BILLING_UPGRADE} className={primaryTealClass}>
            Renew Premium
          </Link>
        </>
      );
    }

    // SUSPENDED
    return (
      <>
        <Link to={WORKSPACE_ROUTES.DASHBOARD} className={secondaryBtnClass}>
          Return to Workspace
        </Link>
        <Link to={PUBLIC_ROUTES.CONTACT} className={primaryTealClass}>
          Contact Support
        </Link>
      </>
    );
  };

  return (
    <section
      className="bg-surface border border-border rounded-md overflow-hidden flex flex-col"
      aria-labelledby="sub-card-heading"
    >
      <div className="px-6 py-4 border-b border-border flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-col gap-0.5">
          <span className="font-label text-label-sm text-text-secondary uppercase tracking-wider">
            Current Plan
          </span>
          <h2 id="sub-card-heading" className="font-headline text-headline-md text-primary-navy">
            {view.planTitle}
          </h2>
        </div>

        <span
          id="sub-status-badge"
          className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full font-label text-label-sm ${view.badgeClass}`}
        >
          <span className="material-symbols-outlined text-[15px]" aria-hidden="true">
            {view.badgeIcon}
          </span>
          <span id="sub-status-label">{status}</span>
        </span>
      </div>

      <div className="p-6 flex flex-col gap-5">
        {/* State Meaning Explanation Banner */}
        <div
          id="sub-meaning-banner"
          className={`p-4 rounded border flex items-start gap-3 ${view.bannerClass}`}
        >
          <span
            className={`material-symbols-outlined text-[20px] shrink-0 mt-0.5 ${view.bannerIconClass}`}
            aria-hidden="true"
          >
            {view.bannerIcon}
          </span>
          <div className="flex flex-col gap-0.5">
            <span id="sub-meaning-title" className="font-label text-label-md text-primary-navy">
              {view.bannerTitle}
            </span>
            <p id="sub-meaning-desc" className="font-body text-body-sm text-text-secondary">
              {view.bannerDesc}
            </p>
          </div>
        </div>

        {/* Subscription Dates & Cancellation Metadata */}
        <dl className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 p-4 rounded bg-background border border-border">
          <div className="flex flex-col gap-0.5">
            <dt className="font-label text-label-sm text-text-secondary uppercase">Start Date</dt>
            <dd
              id="sub-start-date"
              className="font-body text-body-sm font-medium text-primary-navy tabular-nums"
            >
              {view.startFormatted}
            </dd>
          </div>
          <div className="flex flex-col gap-0.5">
            <dt
              id="sub-renewal-label"
              className="font-label text-label-sm text-text-secondary uppercase"
            >
              {view.renewalLabel}
            </dt>
            <dd
              id="sub-renewal-date"
              className="font-body text-body-sm font-medium text-primary-navy tabular-nums"
            >
              {view.renewalFormatted}
            </dd>
          </div>
          <div className="flex flex-col gap-0.5">
            <dt className="font-label text-label-sm text-text-secondary uppercase">
              Cancellation Status
            </dt>
            <dd
              id="sub-cancel-status"
              className="font-body text-body-sm font-medium text-primary-navy"
            >
              {view.cancelStatusText}
            </dd>
          </div>
          <div className="flex flex-col gap-0.5">
            <dt className="font-label text-label-sm text-text-secondary uppercase">
              Billing Interval
            </dt>
            <dd id="sub-interval" className="font-body text-body-sm font-medium text-primary-navy">
              {view.intervalText}
            </dd>
          </div>
        </dl>

        {/* Current Entitlement Summary */}
        <div className="flex flex-col gap-3">
          <h3 className="font-headline text-title-sm text-primary-navy">
            Current entitlement summary
          </h3>
          <div id="entitlement-grid" className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="p-3.5 rounded bg-background border border-border flex items-start gap-2.5">
              <span
                className="material-symbols-outlined text-[18px] text-primary shrink-0 mt-0.5"
                aria-hidden="true"
              >
                auto_awesome
              </span>
              <div className="flex flex-col gap-0.5">
                <span className="font-label text-label-md text-primary-navy">
                  AI Study Planning
                </span>
                <span id="ent-ai" className="font-body text-body-sm text-text-secondary">
                  {view.entitlements.aiPlanning}
                </span>
              </div>
            </div>

            <div className="p-3.5 rounded bg-background border border-border flex items-start gap-2.5">
              <span
                className="material-symbols-outlined text-[18px] text-primary shrink-0 mt-0.5"
                aria-hidden="true"
              >
                menu_book
              </span>
              <div className="flex flex-col gap-0.5">
                <span className="font-label text-label-md text-primary-navy">
                  Subjects &amp; Tasks Quota
                </span>
                <span id="ent-quota" className="font-body text-body-sm text-text-secondary">
                  {view.entitlements.subjectsTasksQuota}
                </span>
              </div>
            </div>

            <div className="p-3.5 rounded bg-background border border-border flex items-start gap-2.5">
              <span
                className="material-symbols-outlined text-[18px] text-primary shrink-0 mt-0.5"
                aria-hidden="true"
              >
                history
              </span>
              <div className="flex flex-col gap-0.5">
                <span className="font-label text-label-md text-primary-navy">
                  Plan &amp; Session History
                </span>
                <span id="ent-history" className="font-body text-body-sm text-text-secondary">
                  {view.entitlements.historyWindow}
                </span>
              </div>
            </div>

            <div className="p-3.5 rounded bg-background border border-border flex items-start gap-2.5">
              <span
                className="material-symbols-outlined text-[18px] text-primary shrink-0 mt-0.5"
                aria-hidden="true"
              >
                analytics
              </span>
              <div className="flex flex-col gap-0.5">
                <span className="font-label text-label-md text-primary-navy">
                  Analytics &amp; Exports
                </span>
                <span id="ent-analytics" className="font-body text-body-sm text-text-secondary">
                  {view.entitlements.analyticsExports}
                </span>
              </div>
            </div>
          </div>
        </div>

        {/* Available Plan Actions & Billing Shortcuts */}
        <div className="pt-4 border-t border-border flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-4">
            <Link
              to={WORKSPACE_ROUTES.BILLING_HISTORY}
              className="font-label text-label-md text-primary hover:text-primary-navy inline-flex items-center gap-1.5"
            >
              <span className="material-symbols-outlined text-[16px]" aria-hidden="true">
                receipt_long
              </span>
              <span>View Billing History &amp; Invoices</span>
            </Link>
            <Link
              to={WORKSPACE_ROUTES.BILLING_USAGE}
              className="font-label text-label-md text-primary hover:text-primary-navy inline-flex items-center gap-1.5"
            >
              <span className="material-symbols-outlined text-[16px]" aria-hidden="true">
                data_usage
              </span>
              <span>Usage &amp; Quota Details</span>
            </Link>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">{renderActions()}</div>
        </div>
      </div>
    </section>
  );
}

/**
 * Stitch Reference Card explaining all 7 supported subscription statuses.
 */
export function SubscriptionReferenceCard({ currentStatus = null }) {
  return (
    <section
      className="bg-surface border border-border rounded-md p-6 flex flex-col gap-4"
      aria-labelledby="states-ref-heading"
    >
      <div className="flex flex-col gap-0.5 pb-3 border-b border-border">
        <h2 id="states-ref-heading" className="font-headline text-title-md text-primary-navy">
          Subscription status reference
        </h2>
        <p className="font-body text-body-sm text-text-secondary">
          How each subscription status affects your study workspace access.
        </p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-body-sm">
        {SUBSCRIPTION_STATUS_REFERENCE.map((item) => {
          const isCurrent = currentStatus === item.status;
          return (
            <div
              key={item.status}
              className={`p-3 rounded border flex items-start gap-2.5 ${
                item.fullSpan ? 'md:col-span-2' : ''
              } ${
                isCurrent ? 'bg-soft-teal/20 border-primary/40' : 'bg-background border-border'
              }`}
            >
              <span
                className={`px-2 py-0.5 rounded-full font-label text-label-sm shrink-0 ${item.badgeClass}`}
              >
                {item.status}
              </span>
              <span className="text-text-secondary">{item.description}</span>
            </div>
          );
        })}
      </div>
    </section>
  );
}

/**
 * Accessible confirmation modal before cancelling auto-renewal.
 */
export function CancelSubscriptionModal({
  open,
  renewalDateLabel,
  isMutating = false,
  onCancel,
  onConfirm,
}) {
  useEffect(() => {
    if (!open) return undefined;
    const handleKeyDown = (event) => {
      if (event.key === 'Escape' && !isMutating) {
        onCancel();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [open, isMutating, onCancel]);

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-primary-navy/50"
      role="dialog"
      aria-modal="true"
      aria-labelledby="cancel-sub-title"
    >
      <div className="bg-surface border border-border rounded-md max-w-md w-full p-6 flex flex-col gap-4 shadow-lg">
        <h2 id="cancel-sub-title" className="font-headline text-title-md text-primary-navy">
          Cancel Premium auto-renewal?
        </h2>
        <p className="font-body text-body-sm text-text-secondary text-pretty">
          Your subscription will not renew automatically. You will retain Premium entitlements
          through{' '}
          <strong className="font-medium text-primary-navy">
            {renewalDateLabel || 'the end of your current billing period'}
          </strong>
          , after which your account will revert to Free with all study data preserved.
        </p>
        <div className="flex items-center justify-end gap-2.5 pt-2 border-t border-border">
          <button
            type="button"
            disabled={isMutating}
            onClick={onCancel}
            className="h-9 px-3.5 rounded border border-border bg-surface text-primary-navy hover:bg-surface-subtle font-label text-label-md cursor-pointer disabled:opacity-50"
          >
            Keep Subscription
          </button>
          <button
            type="button"
            disabled={isMutating}
            onClick={onConfirm}
            className="h-9 px-3.5 rounded bg-error text-on-error hover:bg-error/90 font-label text-label-md cursor-pointer disabled:opacity-60"
          >
            {isMutating ? 'Cancelling...' : 'Confirm Cancellation'}
          </button>
        </div>
      </div>
    </div>
  );
}
