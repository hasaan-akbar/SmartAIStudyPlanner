import { useCallback, useEffect, useRef, useState } from 'react';
import {
  BILLING_INVALIDATE_EVENT,
  billingService,
} from '../services/billingService';

/**
 * Stateful hook for Screen 41 — Subscription Overview (`/billing`).
 * Enforces strictly backend-verified subscription state and entitlements without
 * ever fabricating active/free statuses client-side.
 */
export function useSubscriptionOverview() {
  const [subscription, setSubscription] = useState(null);
  const [isLoading, setIsLoading] = useState(true);
  const [loadError, setLoadError] = useState(null);

  const [cancelModalOpen, setCancelModalOpen] = useState(false);
  const [isMutating, setIsMutating] = useState(false);
  const [actionBanner, setActionBanner] = useState('');
  const [actionError, setActionError] = useState(null);

  const abortRef = useRef(null);

  const loadSubscription = useCallback(async ({ silent = false } = {}) => {
    if (abortRef.current) abortRef.current.abort();
    const controller = new AbortController();
    abortRef.current = controller;

    if (!silent) setIsLoading(true);
    setLoadError(null);

    try {
      const result = await billingService.fetchCurrentSubscription({
        signal: controller.signal,
      });
      if (controller.signal.aborted) return;

      if (!result) {
        throw {
          status: 500,
          code: 'INVALID_SUBSCRIPTION_RESPONSE',
          title: 'Unexpected subscription response',
          message: 'The billing server returned an unreadable subscription payload.',
        };
      }

      setSubscription(result);
      setLoadError(null);
    } catch (err) {
      if (err?.isCanceled || controller.signal.aborted) return;
      setSubscription(null);
      setLoadError({
        status: err?.status ?? 0,
        code: err?.code || 'SUBSCRIPTION_LOAD_FAILED',
        title: err?.title || 'Unable to load subscription overview',
        message:
          err?.message ||
          'Could not retrieve your verified subscription status from the billing backend.',
        requestId: err?.requestId || null,
      });
    } finally {
      if (!controller.signal.aborted) {
        setIsLoading(false);
      }
    }
  }, []);

  useEffect(() => {
    loadSubscription();
    return () => {
      if (abortRef.current) abortRef.current.abort();
    };
  }, [loadSubscription]);

  useEffect(() => {
    const handleSync = () => loadSubscription({ silent: true });
    window.addEventListener(BILLING_INVALIDATE_EVENT, handleSync);
    return () => {
      window.removeEventListener(BILLING_INVALIDATE_EVENT, handleSync);
    };
  }, [loadSubscription]);

  const confirmCancelSubscription = useCallback(async () => {
    if (isMutating) return;
    setIsMutating(true);
    setActionError(null);
    setActionBanner('');

    try {
      const updated = await billingService.cancelSubscription();
      setCancelModalOpen(false);
      if (updated) {
        setSubscription(updated);
      } else {
        await loadSubscription({ silent: true });
      }
      setActionBanner(
        'Auto-renewal has been cancelled. Your Premium entitlements remain active until the end of your current paid period.'
      );
    } catch (err) {
      setCancelModalOpen(false);
      setActionError({
        status: err?.status ?? 0,
        title: err?.title || 'Unable to cancel subscription',
        message:
          err?.message ||
          'Your subscription could not be cancelled by the billing service. No billing changes were made.',
        requestId: err?.requestId || null,
      });
    } finally {
      setIsMutating(false);
    }
  }, [isMutating, loadSubscription]);

  const resumeSubscription = useCallback(async () => {
    if (isMutating) return;
    setIsMutating(true);
    setActionError(null);
    setActionBanner('');

    try {
      const updated = await billingService.resumeSubscription();
      if (updated) {
        setSubscription(updated);
      } else {
        await loadSubscription({ silent: true });
      }
      setActionBanner('Auto-renewal has been resumed for your Premium subscription.');
    } catch (err) {
      setActionError({
        status: err?.status ?? 0,
        title: err?.title || 'Unable to resume subscription',
        message:
          err?.message ||
          'The billing service could not resume your subscription. Please try again.',
        requestId: err?.requestId || null,
      });
    } finally {
      setIsMutating(false);
    }
  }, [isMutating, loadSubscription]);

  const openPaymentPortal = useCallback(async () => {
    if (isMutating) return;
    setIsMutating(true);
    setActionError(null);
    setActionBanner('');

    try {
      const { portalUrl } = await billingService.createBillingPortalSession();
      window.location.assign(portalUrl);
    } catch (err) {
      setActionError({
        status: err?.status ?? 0,
        title: err?.title || 'Payment portal unavailable',
        message:
          err?.message ||
          'Could not open the hosted payment portal. Please try again shortly.',
        requestId: err?.requestId || null,
      });
    } finally {
      setIsMutating(false);
    }
  }, [isMutating]);

  return {
    subscription,
    isLoading,
    loadError,
    cancelModalOpen,
    isMutating,
    actionBanner,
    actionError,
    openCancelModal: () => {
      setActionError(null);
      setCancelModalOpen(true);
    },
    closeCancelModal: () => {
      if (!isMutating) setCancelModalOpen(false);
    },
    confirmCancelSubscription,
    resumeSubscription,
    openPaymentPortal,
    reloadSubscription: () => loadSubscription({ silent: false }),
  };
}
