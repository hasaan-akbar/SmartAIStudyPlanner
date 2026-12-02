import WorkspaceLayout from '../../../components/layout/WorkspaceLayout';
import {
  PaymentResultCancelledCard,
  PaymentResultFailedCard,
  PaymentResultInvalidOrErrorCard,
  PaymentResultLoadingSkeleton,
  PaymentResultPendingCard,
  PaymentResultSuccessCard,
} from '../components/PaymentResultViews';
import { usePaymentResult } from '../hooks/usePaymentResult';

/**
 * Screen 45 — Payment Result States (`/billing/result`, `/billing/result/:transactionId`).
 * Displays server-verified payment outcomes (success, pending, failed, cancelled) and
 * rejects unverified query parameters or invalid transaction identifiers.
 */
export default function PaymentResultPage() {
  const {
    userEmail,
    checkoutSession,
    subscription,
    resultState,
    isLoading,
    isRefreshing,
    loadError,
    refreshNotice,
    reverifyResult,
  } = usePaymentResult();

  return (
    <WorkspaceLayout
      pageTitle="Settings"
      pageSubtitle="Payment Result"
      hideHeaderSearch
      mainClassName="max-w-3xl px-4 sm:px-6 lg:px-8 py-6 lg:py-8 gap-6"
    >
      {/* Page Heading */}
      <section className="flex flex-col gap-1 pb-4 border-b border-border">
        <h1 className="font-headline text-headline-lg text-primary-navy">Checkout Result</h1>
        <p className="font-body text-body-md text-text-secondary">
          Server-verified payment outcome for your Smart AI Study Planner subscription.
        </p>
      </section>

      {/* Authoritative Server-Verified Result Panel */}
      {isLoading ? (
        <PaymentResultLoadingSkeleton />
      ) : resultState === 'invalid' ? (
        <PaymentResultInvalidOrErrorCard isInvalidId />
      ) : resultState === 'error' ? (
        <PaymentResultInvalidOrErrorCard error={loadError} onRetry={reverifyResult} />
      ) : resultState === 'success' ? (
        <PaymentResultSuccessCard
          userEmail={userEmail}
          checkoutSession={checkoutSession}
          subscription={subscription}
        />
      ) : resultState === 'pending' ? (
        <PaymentResultPendingCard
          userEmail={userEmail}
          checkoutSession={checkoutSession}
          subscription={subscription}
          isRefreshing={isRefreshing}
          refreshNotice={refreshNotice}
          onReverify={reverifyResult}
        />
      ) : resultState === 'cancelled' ? (
        <PaymentResultCancelledCard userEmail={userEmail} subscription={subscription} />
      ) : (
        <PaymentResultFailedCard checkoutSession={checkoutSession} subscription={subscription} />
      )}
    </WorkspaceLayout>
  );
}
