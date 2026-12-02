import { Link } from 'react-router-dom';
import { AUTH_ROUTES, WORKSPACE_ROUTES } from '../../../app/constants/routes';
import WorkspaceLayout from '../../../components/layout/WorkspaceLayout';
import {
  CheckoutLoadErrorCard,
  CheckoutLoadingSkeleton,
  CheckoutReviewView,
  PaymentActivatedView,
  PaymentFailedView,
  PaymentPendingView,
} from '../components/CheckoutViews';
import { useCheckoutPending } from '../hooks/useCheckoutPending';

/**
 * Screen 44 — Premium Checkout & Payment Pending (`/billing/checkout`, `/billing/checkout/:sessionId`).
 * Strictly relies on backend-created checkout sessions (with idempotency keys) and server-side
 * transaction verification before displaying pending or activated states.
 */
export default function CheckoutPendingPage() {
  const {
    userEmail,
    selectedCycle,
    selectedPlan,
    subscription,
    checkoutSession,
    viewState,
    isLoading,
    loadError,
    isSubmittingPayment,
    isCheckingStatus,
    lastCheckedText,
    actionError,
    setSelectedCycle,
    confirmPayment,
    checkVerificationStatus,
    resetForRetry,
    reloadCheckout,
  } = useCheckoutPending();

  return (
    <WorkspaceLayout
      pageTitle="Settings"
      pageSubtitle="Premium Checkout"
      hideHeaderSearch
      mainClassName="max-w-4xl px-4 sm:px-6 lg:px-8 py-6 lg:py-8 gap-6"
    >
      {/* Page Heading */}
      <section className="flex flex-col gap-1 pb-4 border-b border-border">
        <div className="flex items-center gap-2">
          <Link
            to={WORKSPACE_ROUTES.BILLING}
            className="inline-flex items-center gap-1 font-label text-label-md text-primary hover:text-primary-navy"
          >
            <span className="material-symbols-outlined text-[16px]" aria-hidden="true">
              arrow_back
            </span>
            <span>Back to Plan &amp; Billing</span>
          </Link>
        </div>
        <h1 className="font-headline text-headline-lg text-primary-navy">Premium Checkout</h1>
        <p className="font-body text-body-md text-text-secondary">
          Review your subscription order and complete payment through a compliant hosted provider.
        </p>
      </section>

      {/* Honest Action Error Banner */}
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

      {/* Authoritative Backend-Driven Checkout State */}
      {isLoading ? (
        <CheckoutLoadingSkeleton />
      ) : loadError ? (
        <CheckoutLoadErrorCard error={loadError} onRetry={reloadCheckout} />
      ) : viewState === 'activated' ? (
        <PaymentActivatedView checkoutSession={checkoutSession} subscription={subscription} />
      ) : viewState === 'failed' ? (
        <PaymentFailedView checkoutSession={checkoutSession} onRetryCheckout={resetForRetry} />
      ) : viewState === 'pending' || viewState === 'timeout' ? (
        <PaymentPendingView
          userEmail={userEmail}
          checkoutSession={checkoutSession}
          selectedPlan={selectedPlan}
          isTimedOut={viewState === 'timeout'}
          isCheckingStatus={isCheckingStatus}
          lastCheckedText={lastCheckedText}
          onCheckStatus={checkVerificationStatus}
        />
      ) : (
        <CheckoutReviewView
          userEmail={userEmail}
          selectedCycle={selectedCycle}
          selectedPlan={selectedPlan}
          providerName={checkoutSession?.providerName}
          isSubmitting={isSubmittingPayment}
          onSelectCycle={setSelectedCycle}
          onConfirmPayment={confirmPayment}
        />
      )}
    </WorkspaceLayout>
  );
}
