import { Link } from 'react-router-dom';
import {
  BILLING_CYCLES,
  formatCurrencyAmount,
} from '../../../app/constants/plans';
import { AUTH_ROUTES, PUBLIC_ROUTES, WORKSPACE_ROUTES } from '../../../app/constants/routes';
import { DEFAULT_PROVIDER_DISPLAY_NAME } from '../validations/checkoutUtils';

function formatTransactionRate(checkoutSession, subscription) {
  if (
    checkoutSession &&
    checkoutSession.amountCents !== null &&
    checkoutSession.amountCents !== undefined
  ) {
    const amount = formatCurrencyAmount(checkoutSession.amountCents, checkoutSession.currency);
    const interval =
      checkoutSession.billingCycle === BILLING_CYCLES.ANNUAL ? 'Annual' : 'Monthly';
    return `${amount} / ${interval}`;
  }
  if (subscription?.billingInterval && subscription.billingInterval !== 'Not specified') {
    return subscription.billingInterval;
  }
  return 'Confirmed on receipt';
}

export function PaymentResultLoadingSkeleton() {
  return (
    <section
      className="bg-surface border border-border rounded-md overflow-hidden flex flex-col animate-pulse"
      role="status"
      aria-label="Verifying payment outcome with server"
    >
      <div className="h-14 bg-surface-subtle border-b border-border" />
      <div className="p-6 flex flex-col gap-5">
        <div className="h-5 w-3/4 rounded bg-surface-subtle" />
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          {[0, 1, 2, 3].map((i) => (
            <div key={i} className="h-14 rounded bg-surface-subtle" />
          ))}
        </div>
        <div className="h-16 rounded bg-surface-subtle/70" />
      </div>
    </section>
  );
}

/**
 * Stitch STATE 1: Server-Verified Payment Successful (#state-success).
 */
export function PaymentResultSuccessCard({ userEmail, checkoutSession, subscription }) {
  const providerName = checkoutSession?.providerName || DEFAULT_PROVIDER_DISPLAY_NAME;
  const planDisplay =
    subscription?.planName ||
    (checkoutSession?.planName
      ? `${checkoutSession.planName} — Expanded AI & Analytics`
      : 'Premium — Expanded AI & Analytics');
  const reference = checkoutSession?.referenceCode || checkoutSession?.sessionId || 'Verified';

  return (
    <section
      id="state-success"
      className="bg-surface border border-success/40 rounded-md overflow-hidden flex flex-col"
      aria-labelledby="success-heading"
    >
      <div className="px-6 py-4 bg-soft-green text-primary-navy border-b border-success/25 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2.5">
          <span
            className="material-symbols-outlined text-[22px] text-on-soft-green shrink-0"
            aria-hidden="true"
          >
            check_circle
          </span>
          <h2 id="success-heading" className="font-headline text-title-md text-primary-navy">
            Payment verified &amp; Premium active
          </h2>
        </div>
        <span className="px-2.5 py-0.5 rounded-full bg-surface text-on-soft-green border border-success/30 font-label text-label-sm">
          Verified Server-Side
        </span>
      </div>

      <div className="p-6 flex flex-col gap-5">
        <p className="font-body text-body-md text-primary-navy">
          Your payment has been confirmed by our billing server. Premium capabilities are now
          unlocked
          {userEmail ? (
            <>
              {' '}
              on <span className="font-medium">{userEmail}</span>
            </>
          ) : (
            ' on your account'
          )}
          .
        </p>

        <div className="p-4 rounded bg-background border border-border grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div className="flex flex-col gap-0.5">
            <span className="font-label text-label-sm text-text-secondary uppercase">
              Subscription Status
            </span>
            <span className="font-body text-body-sm font-medium text-on-soft-green">
              {subscription?.status === 'ACTIVE'
                ? 'Active (Server-Verified)'
                : 'Verified (Activating)'}
            </span>
          </div>
          <div className="flex flex-col gap-0.5">
            <span className="font-label text-label-sm text-text-secondary uppercase">Plan</span>
            <span className="font-body text-body-sm font-medium text-primary-navy">
              {planDisplay}
            </span>
          </div>
          <div className="flex flex-col gap-0.5">
            <span className="font-label text-label-sm text-text-secondary uppercase">
              Rate &amp; Interval
            </span>
            <span className="font-body text-body-sm font-medium text-primary-navy tabular-nums">
              {formatTransactionRate(checkoutSession, subscription)}
            </span>
          </div>
          <div className="flex flex-col gap-0.5">
            <span className="font-label text-label-sm text-text-secondary uppercase">
              Verification Reference
            </span>
            <span className="font-body text-body-sm font-medium text-primary-navy tabular-nums">
              {reference}
            </span>
          </div>
        </div>

        <div className="p-3.5 rounded bg-soft-teal/40 border border-primary/25 flex items-start gap-2.5">
          <span
            className="material-symbols-outlined text-[18px] text-primary shrink-0 mt-0.5"
            aria-hidden="true"
          >
            verified_user
          </span>
          <p className="font-body text-body-sm text-text-secondary">
            Activation was granted after receiving a signed server-side confirmation from{' '}
            {providerName}, not from browser redirect parameters alone. A receipt has been sent to
            your verified email.
          </p>
        </div>

        <div className="pt-2 border-t border-border flex flex-wrap items-center justify-between gap-3">
          <Link
            to={WORKSPACE_ROUTES.BILLING}
            className="h-10 px-4 inline-flex items-center justify-center rounded border border-border bg-surface text-primary-navy hover:bg-surface-subtle font-label text-label-md transition-colors duration-state-change"
          >
            View Plan &amp; Billing
          </Link>
          <Link
            to={WORKSPACE_ROUTES.DASHBOARD}
            className="h-10 px-5 inline-flex items-center justify-center gap-2 rounded bg-primary text-on-primary hover:bg-primary-navy font-label text-label-lg transition-colors duration-state-change"
          >
            <span>Continue to Workspace</span>
            <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
              arrow_forward
            </span>
          </Link>
        </div>
      </div>
    </section>
  );
}

/**
 * Pending Verification Result Card (prevents duplicate checkout while awaiting webhook).
 */
export function PaymentResultPendingCard({
  userEmail,
  checkoutSession,
  subscription,
  isRefreshing,
  refreshNotice,
  onReverify,
}) {
  const providerName = checkoutSession?.providerName || DEFAULT_PROVIDER_DISPLAY_NAME;
  const reference = checkoutSession?.referenceCode || checkoutSession?.sessionId || '—';

  return (
    <section
      id="state-pending"
      className="bg-surface border border-warning/40 rounded-md overflow-hidden flex flex-col"
      aria-labelledby="pending-result-heading"
    >
      <div className="px-6 py-4 bg-soft-amber text-on-soft-amber border-b border-warning/25 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2.5">
          <span
            className="material-symbols-outlined text-[22px] text-warning shrink-0"
            aria-hidden="true"
          >
            hourglass_top
          </span>
          <h2 id="pending-result-heading" className="font-headline text-title-md text-on-soft-amber">
            Payment verification still pending
          </h2>
        </div>
        <span className="px-2.5 py-0.5 rounded-full bg-surface text-primary-navy border border-warning/30 font-label text-label-sm">
          Pending Verification
        </span>
      </div>

      <div className="p-6 flex flex-col gap-5">
        <p className="font-body text-body-md text-primary-navy">
          Our billing server has recorded your checkout attempt and is still waiting for final
          confirmation from <span className="font-medium">{providerName}</span>. Please do not
          submit another payment while verification is in progress.
        </p>

        <div className="p-4 rounded bg-background border border-border grid grid-cols-1 sm:grid-cols-3 gap-4">
          <div className="flex flex-col gap-0.5">
            <span className="font-label text-label-sm text-text-secondary uppercase">
              Transaction Reference
            </span>
            <span className="font-body text-body-sm font-medium text-primary-navy tabular-nums">
              {reference}
            </span>
          </div>
          <div className="flex flex-col gap-0.5">
            <span className="font-label text-label-sm text-text-secondary uppercase">
              Current Plan
            </span>
            <span className="font-body text-body-sm font-medium text-primary-navy">
              {subscription?.status || 'FREE'} (Awaiting confirmation)
            </span>
          </div>
          <div className="flex flex-col gap-0.5">
            <span className="font-label text-label-sm text-text-secondary uppercase">Account</span>
            <span className="font-body text-body-sm font-medium text-primary-navy truncate">
              {userEmail || 'Authenticated account'}
            </span>
          </div>
        </div>

        {refreshNotice ? (
          <div
            role="status"
            aria-live="polite"
            className="p-3 rounded bg-surface-subtle border border-border font-body text-body-sm text-primary-navy"
          >
            {refreshNotice}
          </div>
        ) : null}

        <div className="pt-2 border-t border-border flex flex-wrap items-center justify-between gap-3">
          <Link
            to={WORKSPACE_ROUTES.DASHBOARD}
            className="h-10 px-4 inline-flex items-center justify-center rounded border border-border bg-surface text-primary-navy hover:bg-surface-subtle font-label text-label-md"
          >
            Return to Workspace
          </Link>
          <div className="flex flex-wrap items-center gap-2.5">
            <Link
              to={WORKSPACE_ROUTES.BILLING}
              className="h-10 px-4 inline-flex items-center justify-center rounded border border-border bg-surface text-primary-navy hover:bg-surface-subtle font-label text-label-md"
            >
              View Plan &amp; Billing
            </Link>
            <button
              type="button"
              disabled={isRefreshing}
              onClick={onReverify}
              className="h-10 px-4 inline-flex items-center justify-center gap-2 rounded bg-primary text-on-primary hover:bg-primary-navy font-label text-label-md cursor-pointer disabled:opacity-60"
            >
              <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
                refresh
              </span>
              <span>{isRefreshing ? 'Checking...' : 'Check Verification Status'}</span>
            </button>
          </div>
        </div>
      </div>
    </section>
  );
}

/**
 * Stitch STATE 2: Payment Failed / Expired (#state-failed).
 */
export function PaymentResultFailedCard({ checkoutSession, subscription }) {
  const providerName = checkoutSession?.providerName || DEFAULT_PROVIDER_DISPLAY_NAME;
  const reference = checkoutSession?.referenceCode || checkoutSession?.sessionId || '—';
  const currentPlanLabel =
    subscription?.status === 'ACTIVE' ? 'Premium (Active)' : 'Free (Unchanged)';

  return (
    <section
      id="state-failed"
      role="alert"
      className="bg-surface border border-error/40 rounded-md overflow-hidden flex flex-col"
      aria-labelledby="failed-heading"
    >
      <div className="px-6 py-4 bg-soft-red text-on-soft-red border-b border-error/25 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2.5">
          <span className="material-symbols-outlined text-[22px] text-error shrink-0" aria-hidden="true">
            error
          </span>
          <h2 id="failed-heading" className="font-headline text-title-md text-on-soft-red">
            Payment could not be confirmed
          </h2>
        </div>
        <span className="px-2.5 py-0.5 rounded-full bg-surface text-error border border-error/30 font-label text-label-sm">
          Not Confirmed
        </span>
      </div>

      <div className="p-6 flex flex-col gap-5">
        <p className="font-body text-body-md text-primary-navy">
          {checkoutSession?.failureReason ? (
            <>
              {checkoutSession.failureReason}. Your account remains unchanged and no Premium
              subscription was activated.
            </>
          ) : (
            <>
              Your payment attempt was declined or could not be verified by{' '}
              <span className="font-medium">{providerName}</span>. Your account remains on the Free
              plan and no Premium subscription was activated.
            </>
          )}
        </p>

        <div className="p-4 rounded bg-background border border-border grid grid-cols-1 sm:grid-cols-3 gap-4">
          <div className="flex flex-col gap-0.5">
            <span className="font-label text-label-sm text-text-secondary uppercase">
              Attempt Reference
            </span>
            <span className="font-body text-body-sm font-medium text-primary-navy tabular-nums">
              {reference}
            </span>
          </div>
          <div className="flex flex-col gap-0.5">
            <span className="font-label text-label-sm text-text-secondary uppercase">
              Current Plan
            </span>
            <span className="font-body text-body-sm font-medium text-primary-navy">
              {currentPlanLabel}
            </span>
          </div>
          <div className="flex flex-col gap-0.5">
            <span className="font-label text-label-sm text-text-secondary uppercase">
              Verification Status
            </span>
            <span className="font-body text-body-sm font-medium text-error">
              Failed / Unverified
            </span>
          </div>
        </div>

        <div className="p-3.5 rounded bg-background border border-border flex items-start gap-2.5">
          <span
            className="material-symbols-outlined text-[18px] text-text-secondary shrink-0 mt-0.5"
            aria-hidden="true"
          >
            info
          </span>
          <p className="font-body text-body-sm text-text-secondary">
            If your payment provider shows a temporary authorization hold, it will release
            automatically. You can safely start a fresh checkout session below without risking
            duplicate activation.
          </p>
        </div>

        <div className="pt-2 border-t border-border flex flex-wrap items-center justify-between gap-3">
          <Link
            to={WORKSPACE_ROUTES.DASHBOARD}
            className="h-10 px-4 inline-flex items-center justify-center rounded border border-border bg-surface text-primary-navy hover:bg-surface-subtle font-label text-label-md"
          >
            Return to Workspace
          </Link>
          <div className="flex flex-wrap items-center gap-2.5">
            <Link
              to={PUBLIC_ROUTES.CONTACT}
              className="h-10 px-4 inline-flex items-center justify-center rounded border border-border bg-surface text-primary-navy hover:bg-surface-subtle font-label text-label-md"
            >
              Contact Support
            </Link>
            <Link
              to={WORKSPACE_ROUTES.BILLING_CHECKOUT}
              className="h-10 px-5 inline-flex items-center justify-center gap-2 rounded bg-primary text-on-primary hover:bg-primary-navy font-label text-label-lg transition-colors duration-state-change"
            >
              <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
                refresh
              </span>
              <span>Retry Checkout Safely</span>
            </Link>
          </div>
        </div>
      </div>
    </section>
  );
}

/**
 * Stitch STATE 3: Checkout Cancelled (#state-cancelled).
 */
export function PaymentResultCancelledCard({ userEmail, subscription }) {
  const currentPlanLabel =
    subscription?.status === 'ACTIVE'
      ? subscription.planName || 'Premium'
      : 'Free — Core Academic Workspace';

  return (
    <section
      id="state-cancelled"
      className="bg-surface border border-border rounded-md overflow-hidden flex flex-col"
      aria-labelledby="cancelled-heading"
    >
      <div className="px-6 py-4 bg-surface-subtle text-primary-navy border-b border-border flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2.5">
          <span
            className="material-symbols-outlined text-[22px] text-text-secondary shrink-0"
            aria-hidden="true"
          >
            cancel
          </span>
          <h2 id="cancelled-heading" className="font-headline text-title-md text-primary-navy">
            Checkout cancelled
          </h2>
        </div>
        <span className="px-2.5 py-0.5 rounded-full bg-surface text-text-secondary border border-border font-label text-label-sm">
          No Charge Made
        </span>
      </div>

      <div className="p-6 flex flex-col gap-5">
        <p className="font-body text-body-md text-primary-navy">
          You cancelled the checkout session before payment was authorized. Your existing
          subscription state (<span className="font-medium">{currentPlanLabel}</span>) remains
          completely unchanged.
        </p>

        <div className="p-4 rounded bg-background border border-border grid grid-cols-1 sm:grid-cols-3 gap-4">
          <div className="flex flex-col gap-0.5">
            <span className="font-label text-label-sm text-text-secondary uppercase">Account</span>
            <span className="font-body text-body-sm font-medium text-primary-navy truncate">
              {userEmail || 'Authenticated account'}
            </span>
          </div>
          <div className="flex flex-col gap-0.5">
            <span className="font-label text-label-sm text-text-secondary uppercase">
              Subscription Status
            </span>
            <span className="font-body text-body-sm font-medium text-primary-navy">
              {subscription?.status || 'Free'} (Unchanged)
            </span>
          </div>
          <div className="flex flex-col gap-0.5">
            <span className="font-label text-label-sm text-text-secondary uppercase">
              Checkout Status
            </span>
            <span className="font-body text-body-sm font-medium text-text-secondary">
              Cancelled by user
            </span>
          </div>
        </div>

        <p className="font-body text-body-sm text-text-secondary">
          All of your subjects, tasks, exams, and study plans remain available on your workspace.
          You can revisit Premium whenever you are ready.
        </p>

        <div className="pt-2 border-t border-border flex flex-wrap items-center justify-between gap-3">
          <Link
            to={WORKSPACE_ROUTES.BILLING_UPGRADE}
            className="h-10 px-4 inline-flex items-center justify-center rounded border border-border bg-surface text-primary-navy hover:bg-surface-subtle font-label text-label-md"
          >
            Review Upgrade Options
          </Link>
          <Link
            to={WORKSPACE_ROUTES.DASHBOARD}
            className="h-10 px-5 inline-flex items-center justify-center gap-2 rounded bg-primary text-on-primary hover:bg-primary-navy font-label text-label-lg transition-colors duration-state-change"
          >
            <span>Return to Workspace</span>
            <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
              arrow_forward
            </span>
          </Link>
        </div>
      </div>
    </section>
  );
}

/**
 * Honest Invalid Transaction Identifier or Backend Verification Failure Card.
 */
export function PaymentResultInvalidOrErrorCard({
  isInvalidId = false,
  error = null,
  onRetry,
}) {
  const isAuthError = error?.status === 401;

  return (
    <section
      role="alert"
      className="bg-surface border border-border rounded-md p-8 sm:p-10 text-center flex flex-col items-center gap-4"
    >
      <div className="w-12 h-12 rounded-full bg-soft-amber text-warning flex items-center justify-center">
        <span className="material-symbols-outlined text-[24px]" aria-hidden="true">
          {isAuthError ? 'lock' : isInvalidId ? 'receipt_long' : 'cloud_off'}
        </span>
      </div>
      <div className="flex flex-col gap-1.5 max-w-lg">
        <h2 className="font-headline text-headline-sm text-primary-navy">
          {isInvalidId
            ? 'Invalid or missing transaction reference'
            : error?.title || 'Unable to verify payment outcome'}
        </h2>
        <p className="font-body text-body-sm text-text-secondary text-pretty">
          {isInvalidId
            ? 'No valid checkout transaction identifier was found in this link. Payment results can only be displayed after server-side verification of a real transaction reference.'
            : error?.message ||
              'The billing server could not verify this transaction right now. Check Subscription Overview to confirm your current plan status.'}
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
            className="h-10 px-4 rounded bg-primary text-on-primary hover:bg-primary-navy font-label text-label-lg inline-flex items-center justify-center gap-2"
          >
            <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
              login
            </span>
            <span>Sign In</span>
          </Link>
        ) : !isInvalidId && typeof onRetry === 'function' ? (
          <button
            type="button"
            onClick={onRetry}
            className="h-10 px-4 rounded bg-primary text-on-primary hover:bg-primary-navy font-label text-label-lg inline-flex items-center justify-center gap-2 cursor-pointer"
          >
            <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
              refresh
            </span>
            <span>Retry Verification</span>
          </button>
        ) : null}

        <Link
          to={WORKSPACE_ROUTES.BILLING}
          className="h-10 px-4 rounded border border-border bg-surface text-primary-navy hover:bg-surface-subtle font-label text-label-lg inline-flex items-center justify-center"
        >
          View Plan &amp; Billing
        </Link>
        <Link
          to={WORKSPACE_ROUTES.DASHBOARD}
          className="h-10 px-4 rounded border border-border bg-surface text-primary-navy hover:bg-surface-subtle font-label text-label-lg inline-flex items-center justify-center"
        >
          Return to Workspace
        </Link>
      </div>
    </section>
  );
}
