import { Link } from 'react-router-dom';
import {
  BILLING_CYCLES,
  formatCurrencyAmount,
  formatPlanPricing,
} from '../../../app/constants/plans';
import { AUTH_ROUTES, WORKSPACE_ROUTES } from '../../../app/constants/routes';
import { DEFAULT_PROVIDER_DISPLAY_NAME } from '../validations/checkoutUtils';

export function CheckoutLoadingSkeleton() {
  return (
    <div
      className="grid grid-cols-1 lg:grid-cols-12 gap-6 animate-pulse"
      role="status"
      aria-label="Verifying checkout status"
    >
      <div className="lg:col-span-7 flex flex-col gap-5">
        <div className="h-36 rounded-md bg-surface border border-border" />
        <div className="h-56 rounded-md bg-surface border border-border" />
      </div>
      <div className="lg:col-span-5 h-80 rounded-md bg-surface border border-border" />
    </div>
  );
}

export function CheckoutLoadErrorCard({ error, onRetry }) {
  const isAuthError = error?.status === 401;

  return (
    <section
      role="alert"
      className="bg-surface border border-border rounded-md p-8 sm:p-10 text-center flex flex-col items-center gap-4"
    >
      <div className="w-12 h-12 rounded-full bg-soft-red text-error flex items-center justify-center">
        <span className="material-symbols-outlined text-[24px]" aria-hidden="true">
          {isAuthError ? 'lock' : 'cloud_off'}
        </span>
      </div>
      <div className="flex flex-col gap-1.5 max-w-lg">
        <h2 className="font-headline text-headline-sm text-primary-navy">
          {error?.title || 'Unable to prepare checkout'}
        </h2>
        <p className="font-body text-body-sm text-text-secondary text-pretty">
          {error?.message ||
            'Your subscription status could not be verified with the billing server. Checkout is disabled until authoritative server verification succeeds.'}
        </p>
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
        ) : (
          <button
            type="button"
            onClick={onRetry}
            className="h-10 px-4 rounded bg-primary text-on-primary hover:bg-primary-navy font-label text-label-lg inline-flex items-center justify-center gap-2 cursor-pointer"
          >
            <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
              refresh
            </span>
            <span>Retry</span>
          </button>
        )}
        <Link
          to={WORKSPACE_ROUTES.BILLING}
          className="h-10 px-4 rounded border border-border bg-surface text-primary-navy hover:bg-surface-subtle font-label text-label-lg inline-flex items-center justify-center"
        >
          Back to Plan &amp; Billing
        </Link>
      </div>
    </section>
  );
}

/**
 * Stitch STATE 1: Checkout Review (no raw card inputs; server-mediated hosted payment).
 */
export function CheckoutReviewView({
  userEmail,
  selectedCycle,
  selectedPlan,
  providerName = DEFAULT_PROVIDER_DISPLAY_NAME,
  isSubmitting = false,
  onSelectCycle,
  onConfirmPayment,
}) {
  const pricing = formatPlanPricing(selectedPlan);
  const intervalLabel = selectedCycle === BILLING_CYCLES.ANNUAL ? 'Annual' : 'Monthly';

  return (
    <div id="checkout-view" className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
      {/* Left Column: Plan & Hosted Provider Policy */}
      <div className="lg:col-span-7 flex flex-col gap-5">
        <section
          className="bg-surface border border-border rounded-md p-6 flex flex-col gap-4"
          aria-labelledby="selected-plan-heading"
        >
          <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-border">
            <h2 id="selected-plan-heading" className="font-headline text-title-md text-primary-navy">
              Selected subscription plan
            </h2>
            <div
              className="inline-flex items-center p-0.5 rounded bg-surface-subtle border border-border"
              role="group"
              aria-label="Billing interval"
            >
              <button
                type="button"
                disabled={isSubmitting}
                aria-pressed={selectedCycle === BILLING_CYCLES.MONTHLY}
                onClick={() => onSelectCycle(BILLING_CYCLES.MONTHLY)}
                className={
                  selectedCycle === BILLING_CYCLES.MONTHLY
                    ? 'px-2.5 py-1 rounded bg-primary text-on-primary font-label text-label-sm cursor-pointer'
                    : 'px-2.5 py-1 rounded text-text-secondary hover:text-primary-navy font-label text-label-sm cursor-pointer'
                }
              >
                Monthly
              </button>
              <button
                type="button"
                disabled={isSubmitting}
                aria-pressed={selectedCycle === BILLING_CYCLES.ANNUAL}
                onClick={() => onSelectCycle(BILLING_CYCLES.ANNUAL)}
                className={
                  selectedCycle === BILLING_CYCLES.ANNUAL
                    ? 'px-2.5 py-1 rounded bg-primary text-on-primary font-label text-label-sm cursor-pointer'
                    : 'px-2.5 py-1 rounded text-text-secondary hover:text-primary-navy font-label text-label-sm cursor-pointer'
                }
              >
                Annual
              </button>
            </div>
          </div>

          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="flex flex-col gap-0.5">
              <span className="font-headline text-title-sm text-primary-navy">
                {selectedPlan?.tagline || 'Expanded AI & Analytics'}
              </span>
              <span className="font-body text-body-sm text-text-secondary">
                Upgrading account:{' '}
                <span className="font-medium text-primary-navy">
                  {userEmail || 'Authenticated student account'}
                </span>
              </span>
            </div>
            <div className="flex flex-col sm:items-end">
              <span className="font-headline text-title-md text-primary-navy tabular-nums">
                {pricing.amountText}
              </span>
              <span className="font-body text-body-sm text-text-secondary">
                {intervalLabel} ({pricing.periodText})
              </span>
            </div>
          </div>
        </section>

        {/* Hosted Payment Provider Card (No raw card inputs) */}
        <section
          className="bg-surface border border-border rounded-md p-6 flex flex-col gap-4"
          aria-labelledby="provider-heading"
        >
          <div className="flex items-center justify-between gap-3 pb-3 border-b border-border">
            <div className="flex items-center gap-2">
              <span className="material-symbols-outlined text-[20px] text-primary" aria-hidden="true">
                lock
              </span>
              <h2 id="provider-heading" className="font-headline text-title-md text-primary-navy">
                Hosted payment method
              </h2>
            </div>
            <span className="px-2.5 py-0.5 rounded-full bg-surface-subtle text-text-secondary font-label text-label-sm">
              Hosted Flow
            </span>
          </div>

          <div className="p-4 rounded bg-background border border-border flex flex-col gap-2">
            <div className="flex items-center justify-between gap-2">
              <span className="font-label text-label-lg text-primary-navy">{providerName}</span>
              <span
                className="material-symbols-outlined text-[20px] text-primary"
                aria-hidden="true"
              >
                verified_user
              </span>
            </div>
            <p className="font-body text-body-sm text-text-secondary">
              Payment credentials are collected exclusively inside the compliant payment
              provider&apos;s hosted checkout session. Smart AI Study Planner does not collect,
              process, or store raw card numbers or security codes.
            </p>
          </div>

          <div className="p-4 rounded bg-soft-teal/40 border border-primary/25 flex items-start gap-3">
            <span
              className="material-symbols-outlined text-[20px] text-primary shrink-0 mt-0.5"
              aria-hidden="true"
            >
              shield
            </span>
            <div className="flex flex-col gap-1">
              <span className="font-label text-label-md text-primary-navy">
                Server-side verification required
              </span>
              <p className="font-body text-body-sm text-text-secondary">
                Premium access is granted only after server-side payment verification is confirmed
                by our billing backend. Returning from the provider without confirmed verification
                will keep your account in a pending state.
              </p>
            </div>
          </div>
        </section>
      </div>

      {/* Right Column: Order Summary & Confirm Payment CTA */}
      <aside
        className="lg:col-span-5 bg-surface border border-border rounded-md p-6 flex flex-col gap-5"
        aria-labelledby="order-summary-heading"
      >
        <div className="flex items-center justify-between gap-2 pb-3 border-b border-border">
          <h2 id="order-summary-heading" className="font-headline text-title-md text-primary-navy">
            Order summary
          </h2>
          <span className="px-2.5 py-0.5 rounded-full bg-surface-subtle text-primary-navy font-label text-label-sm">
            Unpaid
          </span>
        </div>

        <dl className="flex flex-col gap-3 font-body text-body-sm">
          <div className="flex items-center justify-between gap-2">
            <dt className="text-text-secondary">Subscription plan</dt>
            <dd className="font-medium text-primary-navy text-right">
              {selectedPlan?.name || 'Premium'}
            </dd>
          </div>
          <div className="flex items-center justify-between gap-2">
            <dt className="text-text-secondary">Billing interval</dt>
            <dd className="font-medium text-primary-navy text-right">{intervalLabel}</dd>
          </div>
          <div className="flex items-center justify-between gap-2">
            <dt className="text-text-secondary">Plan rate</dt>
            <dd className="font-medium text-primary-navy text-right tabular-nums">
              {pricing.shortSummary}
            </dd>
          </div>
          <div className="flex items-center justify-between gap-2">
            <dt className="text-text-secondary">Applicable taxes</dt>
            <dd className="text-text-secondary text-right">Calculated at provider</dd>
          </div>
          <div className="flex items-center justify-between gap-2 pt-3 border-t border-border">
            <dt className="font-headline text-title-sm text-primary-navy">Payment status</dt>
            <dd className="font-label text-label-md text-primary-navy">Awaiting confirmation</dd>
          </div>
        </dl>

        <div className="flex flex-col gap-2.5 pt-1">
          <button
            id="confirm-payment-btn"
            type="button"
            disabled={isSubmitting}
            onClick={onConfirmPayment}
            className="w-full h-11 px-4 inline-flex items-center justify-center gap-2 rounded bg-primary text-on-primary hover:bg-primary-navy font-label text-label-lg transition-colors duration-state-change cursor-pointer disabled:opacity-60 disabled:cursor-not-allowed focus-visible:outline focus-visible:outline-2 focus-visible:outline-primary"
          >
            <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
              lock
            </span>
            <span>{isSubmitting ? 'Creating Secure Checkout...' : 'Confirm Payment'}</span>
          </button>
          <Link
            to={WORKSPACE_ROUTES.BILLING_COMPARE}
            className="w-full h-10 px-4 inline-flex items-center justify-center rounded border border-border bg-surface text-primary-navy hover:bg-surface-subtle font-label text-label-md transition-colors duration-state-change"
          >
            Cancel &amp; Return
          </Link>
        </div>

        <p className="font-body text-body-sm text-text-secondary text-center">
          You will be redirected to {providerName} to authorize payment.
        </p>
      </aside>
    </div>
  );
}

/**
 * Stitch STATE 2: Backend-Confirmed Payment Pending Verification View.
 */
export function PaymentPendingView({
  userEmail,
  checkoutSession,
  selectedPlan,
  isTimedOut = false,
  isCheckingStatus = false,
  lastCheckedText = '',
  onCheckStatus,
}) {
  const providerName = checkoutSession?.providerName || DEFAULT_PROVIDER_DISPLAY_NAME;
  const reference = checkoutSession?.referenceCode || checkoutSession?.sessionId || 'Pending assignment';
  const rateText =
    checkoutSession?.amountCents !== null && checkoutSession?.amountCents !== undefined
      ? `${formatCurrencyAmount(checkoutSession.amountCents, checkoutSession.currency)} / ${
          checkoutSession.billingCycle === BILLING_CYCLES.ANNUAL ? 'yr' : 'mo'
        }`
      : formatPlanPricing(selectedPlan).shortSummary;

  return (
    <section id="pending-view" className="flex flex-col gap-5" aria-labelledby="pending-heading">
      <div className="bg-surface border border-warning/40 rounded-md overflow-hidden flex flex-col">
        <div className="px-6 py-4 bg-soft-amber text-on-soft-amber border-b border-warning/25 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <span
              className="material-symbols-outlined text-[22px] text-warning shrink-0"
              aria-hidden="true"
            >
              {isTimedOut ? 'schedule' : 'hourglass_top'}
            </span>
            <h2 id="pending-heading" className="font-headline text-title-md text-on-soft-amber">
              {isTimedOut
                ? 'Verification is taking longer than expected'
                : 'Payment verification in progress'}
            </h2>
          </div>
          <span className="px-2.5 py-0.5 rounded-full bg-surface text-primary-navy border border-warning/30 font-label text-label-sm">
            {isTimedOut ? 'Status: Awaiting Webhook' : 'Status: Pending Verification'}
          </span>
        </div>

        <div className="p-6 flex flex-col gap-5">
          <p className="font-body text-body-md text-primary-navy">
            {isTimedOut ? (
              <>
                Your checkout submission is still awaiting signed webhook confirmation from{' '}
                <span className="font-medium">{providerName}</span>. Please do not submit another
                payment to avoid duplicate charges.
              </>
            ) : (
              <>
                We have received your checkout submission and are awaiting server-side confirmation
                from <span className="font-medium">{providerName}</span>.
              </>
            )}
          </p>

          <div className="p-4 rounded bg-background border border-border grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <div className="flex flex-col gap-0.5">
              <span className="font-label text-label-sm text-text-secondary uppercase">
                Checkout Reference
              </span>
              <span className="font-body text-body-sm font-medium text-primary-navy tabular-nums">
                {reference}
              </span>
            </div>
            <div className="flex flex-col gap-0.5">
              <span className="font-label text-label-sm text-text-secondary uppercase">
                Selected Plan
              </span>
              <span className="font-body text-body-sm font-medium text-primary-navy">
                {checkoutSession?.planName || selectedPlan?.name || 'Premium'}
              </span>
            </div>
            <div className="flex flex-col gap-0.5">
              <span className="font-label text-label-sm text-text-secondary uppercase">
                Rate &amp; Interval
              </span>
              <span className="font-body text-body-sm font-medium text-primary-navy tabular-nums">
                {rateText}
              </span>
            </div>
            <div className="flex flex-col gap-0.5">
              <span className="font-label text-label-sm text-text-secondary uppercase">
                Payment Status
              </span>
              <span className="font-body text-body-sm font-medium text-primary-navy">
                Verifying server-side
              </span>
            </div>
          </div>

          <div className="p-4 rounded bg-soft-teal/40 border border-primary/25 flex items-start gap-3">
            <span
              className="material-symbols-outlined text-[20px] text-primary shrink-0 mt-0.5"
              aria-hidden="true"
            >
              verified_user
            </span>
            <div className="flex flex-col gap-1">
              <span className="font-label text-label-md text-primary-navy">
                Access granted only after server-side verification
              </span>
              <p className="font-body text-body-sm text-text-secondary">
                Your account{userEmail ? ` (${userEmail})` : ''} remains on the Free plan while
                verification completes. Once our server confirms the signed payment webhook, Premium
                features will activate automatically and a receipt will be emailed to you.
              </p>
            </div>
          </div>

          {lastCheckedText ? (
            <div
              id="pending-refresh-status"
              className="p-3 rounded bg-surface-subtle border border-border font-body text-body-sm text-primary-navy"
              role="status"
              aria-live="polite"
            >
              {lastCheckedText}
            </div>
          ) : null}

          <div className="pt-2 border-t border-border flex flex-wrap items-center justify-between gap-3">
            <Link
              to={WORKSPACE_ROUTES.BILLING}
              className="h-10 px-4 inline-flex items-center justify-center rounded border border-border bg-surface text-primary-navy hover:bg-surface-subtle font-label text-label-md"
            >
              View Subscription Overview
            </Link>
            <div className="flex flex-wrap items-center gap-3">
              <Link
                to={WORKSPACE_ROUTES.DASHBOARD}
                className="h-10 px-4 inline-flex items-center justify-center rounded border border-border bg-surface text-primary-navy hover:bg-surface-subtle font-label text-label-md"
              >
                Return to Dashboard
              </Link>
              <button
                id="check-status-btn"
                type="button"
                disabled={isCheckingStatus}
                onClick={onCheckStatus}
                className="h-10 px-4 inline-flex items-center justify-center gap-2 rounded bg-primary text-on-primary hover:bg-primary-navy font-label text-label-md transition-colors duration-state-change cursor-pointer disabled:opacity-60"
              >
                <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
                  refresh
                </span>
                <span>{isCheckingStatus ? 'Checking...' : 'Check Verification Status'}</span>
              </button>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}

/**
 * Payment Failed / Cancelled / Expired state.
 */
export function PaymentFailedView({ checkoutSession, onRetryCheckout }) {
  const status = checkoutSession?.status || 'failed';
  const heading =
    status === 'cancelled'
      ? 'Checkout was cancelled'
      : status === 'expired'
        ? 'Checkout session expired'
        : 'Payment could not be verified';
  const defaultMsg =
    status === 'cancelled'
      ? 'You returned before authorizing payment. No charge was made and your plan remains unchanged.'
      : status === 'expired'
        ? 'This hosted checkout session expired before completion. Start a fresh checkout session to upgrade.'
        : 'The payment provider declined or could not complete this transaction. Your account remains on its current plan.';

  return (
    <section
      role="alert"
      className="bg-surface border border-error/40 rounded-md overflow-hidden flex flex-col"
    >
      <div className="px-6 py-4 bg-soft-red text-on-soft-red border-b border-error/25 flex items-center justify-between gap-3">
        <div className="flex items-center gap-2.5">
          <span className="material-symbols-outlined text-[22px] text-error shrink-0" aria-hidden="true">
            error
          </span>
          <h2 className="font-headline text-title-md text-on-soft-red">{heading}</h2>
        </div>
        <span className="px-2.5 py-0.5 rounded-full bg-surface text-error border border-error/30 font-label text-label-sm uppercase">
          {status}
        </span>
      </div>

      <div className="p-6 flex flex-col gap-4">
        <p className="font-body text-body-md text-primary-navy">
          {checkoutSession?.failureReason || defaultMsg}
        </p>
        {checkoutSession?.referenceCode ? (
          <p className="font-body text-body-sm text-text-secondary tabular-nums">
            Checkout Reference: {checkoutSession.referenceCode}
          </p>
        ) : null}

        <div className="pt-2 border-t border-border flex flex-wrap items-center justify-end gap-3">
          <Link
            to={WORKSPACE_ROUTES.BILLING}
            className="h-10 px-4 inline-flex items-center justify-center rounded border border-border bg-surface text-primary-navy hover:bg-surface-subtle font-label text-label-md"
          >
            Back to Plan &amp; Billing
          </Link>
          <button
            type="button"
            onClick={onRetryCheckout}
            className="h-10 px-4 inline-flex items-center justify-center gap-2 rounded bg-primary text-on-primary hover:bg-primary-navy font-label text-label-md cursor-pointer"
          >
            <span>Try Checkout Again</span>
          </button>
        </div>
      </div>
    </section>
  );
}

/**
 * Server-Verified Activation View (rendered ONLY after backend confirms ACTIVE / verified).
 */
export function PaymentActivatedView({ checkoutSession, subscription }) {
  return (
    <section
      role="status"
      aria-live="polite"
      className="bg-surface border border-success/35 rounded-md overflow-hidden flex flex-col"
    >
      <div className="px-6 py-4 bg-soft-green text-on-soft-green border-b border-success/25 flex items-center justify-between gap-3">
        <div className="flex items-center gap-2.5">
          <span className="material-symbols-outlined text-[22px] shrink-0" aria-hidden="true">
            verified
          </span>
          <h2 className="font-headline text-title-md">Premium subscription verified and active</h2>
        </div>
        <span className="px-2.5 py-0.5 rounded-full bg-surface text-on-soft-green border border-success/30 font-label text-label-sm">
          ACTIVE
        </span>
      </div>

      <div className="p-6 flex flex-col gap-4">
        <p className="font-body text-body-md text-primary-navy">
          Server-side payment verification succeeded. Expanded AI study planning, higher subject &amp;
          task quotas, and full analytics are now active on your account
          {subscription?.planName ? ` (${subscription.planName})` : ''}.
        </p>
        {checkoutSession?.referenceCode ? (
          <p className="font-body text-body-sm text-text-secondary tabular-nums">
            Verified Checkout Reference: {checkoutSession.referenceCode}
          </p>
        ) : null}

        <div className="pt-2 border-t border-border flex flex-wrap items-center justify-end gap-3">
          <Link
            to={WORKSPACE_ROUTES.DASHBOARD}
            className="h-10 px-4 inline-flex items-center justify-center rounded border border-border bg-surface text-primary-navy hover:bg-surface-subtle font-label text-label-md"
          >
            Return to Dashboard
          </Link>
          <Link
            to={WORKSPACE_ROUTES.BILLING}
            className="h-10 px-4 inline-flex items-center justify-center rounded bg-primary text-on-primary hover:bg-primary-navy font-label text-label-md"
          >
            Open Subscription Overview
          </Link>
        </div>
      </div>
    </section>
  );
}
