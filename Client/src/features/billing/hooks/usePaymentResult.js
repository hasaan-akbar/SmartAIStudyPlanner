import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useParams, useSearchParams } from 'react-router-dom';
import { useAuth } from '../../auth/hooks/useAuth';
import { emitDashboardInvalidate } from '../../dashboard/services/dashboardService';
import { billingService, emitBillingInvalidate } from '../services/billingService';
import {
  extractTransactionId,
  isValidTransactionIdentifier,
  resolveVerifiedPaymentResult,
} from '../validations/paymentResultUtils';

/**
 * Stateful hook for Screen 45 — Payment Result States (`/billing/result`, `/billing/result/:transactionId`).
 * Always verifies transaction status server-side and synchronizes subscription state on verified success.
 * Never treats URL query flags (?status=success) as proof of payment.
 */
export function usePaymentResult() {
  const { transactionId: routeTxId } = useParams();
  const [searchParams] = useSearchParams();
  const { user, updateUser } = useAuth();

  const rawTransactionId = useMemo(
    () => extractTransactionId(routeTxId, searchParams),
    [routeTxId, searchParams]
  );
  const hasValidIdentifier = useMemo(
    () => isValidTransactionIdentifier(rawTransactionId),
    [rawTransactionId]
  );

  const [checkoutSession, setCheckoutSession] = useState(null);
  const [subscription, setSubscription] = useState(null);
  const [isLoading, setIsLoading] = useState(true);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [loadError, setLoadError] = useState(null);
  const [refreshNotice, setRefreshNotice] = useState('');

  const abortRef = useRef(null);

  const verifyPaymentResult = useCallback(
    async ({ isManualRefresh = false } = {}) => {
      if (abortRef.current) abortRef.current.abort();

      if (!hasValidIdentifier) {
        setCheckoutSession(null);
        setLoadError(null);
        setIsLoading(false);
        setIsRefreshing(false);
        return;
      }

      const controller = new AbortController();
      abortRef.current = controller;

      if (isManualRefresh) {
        setIsRefreshing(true);
        setRefreshNotice('');
      } else {
        setIsLoading(true);
      }
      setLoadError(null);

      try {
        const verifiedSession = await billingService.fetchCheckoutSessionStatus(rawTransactionId, {
          signal: controller.signal,
        });
        if (controller.signal.aborted) return;

        if (!verifiedSession) {
          setCheckoutSession(null);
          setLoadError({
            status: 404,
            code: 'TRANSACTION_NOT_FOUND',
            title: 'Transaction record not found',
            message:
              'We could not find a verified billing transaction matching this reference identifier.',
          });
          return;
        }

        setCheckoutSession(verifiedSession);

        // Fetch authoritative subscription state to synchronize entitlements & plan details
        try {
          const latestSub = await billingService.fetchCurrentSubscription({
            signal: controller.signal,
          });
          if (!controller.signal.aborted && latestSub) {
            setSubscription(latestSub);
            if (verifiedSession.status === 'verified' || latestSub.status === 'ACTIVE') {
              updateUser({
                planTier: latestSub.planName || 'Premium',
              });
              emitBillingInvalidate();
              emitDashboardInvalidate();
            }
          }
        } catch {
          // Non-fatal: still honor verified transaction response if subscription refresh failed
          if (verifiedSession.status === 'verified') {
            emitBillingInvalidate();
            emitDashboardInvalidate();
          }
        }

        if (isManualRefresh && verifiedSession.status === 'pending') {
          setRefreshNotice(
            `Checked just now: still awaiting final server webhook confirmation from ${verifiedSession.providerName}.`
          );
        }
      } catch (err) {
        if (err?.isCanceled || controller.signal.aborted) return;
        setCheckoutSession(null);
        setLoadError({
          status: err?.status ?? 0,
          code: err?.code || 'PAYMENT_RESULT_VERIFY_FAILED',
          title: err?.title || 'Unable to verify payment result',
          message:
            err?.message ||
            'Could not verify this transaction with the billing server. No subscription changes are assumed from browser parameters.',
          requestId: err?.requestId || null,
        });
      } finally {
        if (!controller.signal.aborted) {
          setIsLoading(false);
          setIsRefreshing(false);
        }
      }
    },
    [hasValidIdentifier, rawTransactionId, updateUser]
  );

  useEffect(() => {
    verifyPaymentResult({ isManualRefresh: false });
    return () => {
      if (abortRef.current) abortRef.current.abort();
    };
  }, [verifyPaymentResult]);

  const resultState = useMemo(() => {
    if (!hasValidIdentifier) return 'invalid';
    if (loadError) return 'error';
    return resolveVerifiedPaymentResult({
      transactionId: rawTransactionId,
      checkoutSession,
    });
  }, [hasValidIdentifier, loadError, rawTransactionId, checkoutSession]);

  return {
    userEmail: user?.email || '',
    transactionId: rawTransactionId,
    checkoutSession,
    subscription,
    resultState,
    isLoading,
    isRefreshing,
    loadError,
    refreshNotice,
    reverifyResult: () => verifyPaymentResult({ isManualRefresh: true }),
  };
}
