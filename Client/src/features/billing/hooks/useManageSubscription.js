import { useCallback, useEffect, useRef, useState } from 'react';
import { useAuth } from '../../auth/hooks/useAuth';
import { BILLING_INVALIDATE_EVENT, billingService } from '../services/billingService';
import { validateCancellationRequest } from '../validations/manageSubscriptionUtils';
import { formatBillingDate } from '../validations/subscriptionUtils';

/**
 * Stateful hook for Screen 47 — Manage Renewal & Cancel Subscription (`/billing/manage`).
 * Retrieves authoritative subscription status from GET /api/v1/subscriptions/me and
 * performs cancellation / reactivation strictly through server-confirmed endpoints.
 * Never mutates subscription state client-side if a backend request fails.
 */
export function useManageSubscription() {
  const { user } = useAuth();

  const [subscription, setSubscription] = useState(null);
  const [isLoading, setIsLoading] = useState(true);
  const [loadError, setLoadError] = useState(null);

  const [cancelDialogOpen, setCancelDialogOpen] = useState(false);
  const [cancelReason, setCancelReason] = useState('');
  const [cancelFeedback, setCancelFeedback] = useState('');
  const [formErrors, setFormErrors] = useState({});
  const [dialogError, setDialogError] = useState(null);

  const [isMutating, setIsMutating] = useState(false);
  const [statusBanner, setStatusBanner] = useState(null);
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
        title: err?.title || 'Unable to load subscription renewal details',
        message:
          err?.message ||
          'Could not retrieve your verified subscription status from the billing server.',
        requestId: err?.requestId || null,
      });
    } finally {
      if (!controller.signal.aborted) {
        setIsLoading(false);
      }
    }
  }, []);

  useEffect(() => {
    loadSubscription({ silent: false });
    return () => {
      if (abortRef.current) abortRef.current.abort();
    };
  }, [loadSubscription]);

  useEffect(() => {
    if (typeof window === 'undefined') return undefined;
    const handleSync = () => loadSubscription({ silent: true });
    window.addEventListener(BILLING_INVALIDATE_EVENT, handleSync);
    return () => {
      window.removeEventListener(BILLING_INVALIDATE_EVENT, handleSync);
    };
  }, [loadSubscription]);

  const openCancelDialog = useCallback(() => {
    setFormErrors({});
    setDialogError(null);
    setActionError(null);
    setCancelDialogOpen(true);
  }, []);

  const closeCancelDialog = useCallback(() => {
    if (isMutating) return;
    setCancelDialogOpen(false);
    setDialogError(null);
    setFormErrors({});
  }, [isMutating]);

  const handleReasonChange = useCallback((nextReason) => {
    setCancelReason(nextReason);
    if (nextReason !== 'other') {
      setCancelFeedback('');
    }
    setFormErrors((prev) => ({ ...prev, reason: undefined, feedback: undefined }));
    setDialogError(null);
  }, []);

  const handleFeedbackChange = useCallback((nextFeedback) => {
    setCancelFeedback(nextFeedback);
    setFormErrors((prev) => ({ ...prev, feedback: undefined }));
    setDialogError(null);
  }, []);

  const submitCancellation = useCallback(async () => {
    if (isMutating) return;

    const validation = validateCancellationRequest({
      reason: cancelReason,
      feedback: cancelReason === 'other' ? cancelFeedback : '',
      requireReason: false,
    });

    if (!validation.isValid) {
      setFormErrors(validation.errors);
      return;
    }

    setIsMutating(true);
    setDialogError(null);
    setActionError(null);
    setStatusBanner(null);

    try {
      const updated = await billingService.cancelSubscription(validation.payload);
      let confirmedSubscription = updated;
      if (updated) {
        setSubscription(updated);
      } else {
        await loadSubscription({ silent: true });
      }

      const effectiveDate = formatBillingDate(
        confirmedSubscription?.renewalDate ?? subscription?.renewalDate,
        'the end of your current paid period'
      );

      setCancelDialogOpen(false);
      setCancelReason('');
      setCancelFeedback('');
      setFormErrors({});
      setStatusBanner({
        title: 'Auto-renewal cancelled',
        description: `Your Premium subscription will not renew. Full Premium access remains available through ${effectiveDate}, after which your account returns to Free with all study data preserved.`,
      });
    } catch (err) {
      const normalizedErr = {
        status: err?.status ?? 0,
        title: err?.title || 'Unable to cancel auto-renewal',
        message:
          err?.message ||
          'The billing server could not process your cancellation request. Your subscription renewal status has not been changed.',
        requestId: err?.requestId || null,
      };
      setDialogError(normalizedErr);
      setActionError(normalizedErr);
    } finally {
      setIsMutating(false);
    }
  }, [isMutating, cancelReason, cancelFeedback, loadSubscription, subscription?.renewalDate]);

  const reactivateRenewal = useCallback(async () => {
    if (isMutating) return;
    setIsMutating(true);
    setActionError(null);
    setStatusBanner(null);

    try {
      const updated = await billingService.resumeSubscription();
      if (updated) {
        setSubscription(updated);
      } else {
        await loadSubscription({ silent: true });
      }

      const renewalDate = formatBillingDate(
        updated?.renewalDate ?? subscription?.renewalDate,
        'your next billing date'
      );
      setStatusBanner({
        title: 'Auto-renewal reactivated',
        description: `Your Premium subscription will renew automatically on ${renewalDate}.`,
      });
    } catch (err) {
      setActionError({
        status: err?.status ?? 0,
        title: err?.title || 'Unable to reactivate auto-renewal',
        message:
          err?.message ||
          'The billing server could not reactivate auto-renewal. Your current subscription status has not been changed.',
        requestId: err?.requestId || null,
      });
    } finally {
      setIsMutating(false);
    }
  }, [isMutating, loadSubscription, subscription?.renewalDate]);

  const openPaymentPortal = useCallback(async () => {
    if (isMutating) return;
    setIsMutating(true);
    setActionError(null);
    setStatusBanner(null);

    try {
      const { portalUrl } = await billingService.createBillingPortalSession();
      if (typeof window !== 'undefined') {
        window.location.assign(portalUrl);
      }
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
    userEmail: user?.email || '',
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
    dismissStatusBanner: () => setStatusBanner(null),
    dismissActionError: () => setActionError(null),
    reloadSubscription: () => loadSubscription({ silent: false }),
  };
}
