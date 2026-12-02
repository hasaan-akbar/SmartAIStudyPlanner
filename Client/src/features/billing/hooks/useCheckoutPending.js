import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useParams, useSearchParams } from 'react-router-dom';
import {
  BILLING_CYCLES,
  mergeBackendPlanCatalog,
} from '../../../app/constants/plans';
import { useAuth } from '../../auth/hooks/useAuth';
import { billingService, emitBillingInvalidate } from '../services/billingService';
import {
  CHECKOUT_MAX_POLL_ATTEMPTS,
  CHECKOUT_POLL_INTERVAL_MS,
  createIdempotencyKey,
  resolveCheckoutViewState,
  resolveSelectedPlanFromCatalog,
} from '../validations/checkoutUtils';

/**
 * Stateful hook for Screen 44 — Premium Checkout & Payment Pending (`/billing/checkout`).
 * - Creates checkout sessions strictly via backend with idempotency keys to prevent duplicate charges.
 * - Verifies transaction status server-side via GET /api/v1/billing/checkout-sessions/:id.
 * - Never grants Premium access from frontend redirect parameters alone.
 * - Handles processing, bounded polling timeout, and failure/cancellation states honestly.
 */
export function useCheckoutPending() {
  const { sessionId: routeSessionId } = useParams();
  const [searchParams, setSearchParams] = useSearchParams();
  const { user } = useAuth();

  const initialSessionId = routeSessionId || searchParams.get('session') || null;
  const initialCycleParam = String(searchParams.get('cycle') || '').toLowerCase();
  const initialPlanParam = String(searchParams.get('plan') || '').toLowerCase();

  const [selectedCycle, setSelectedCycle] = useState(() =>
    initialCycleParam === BILLING_CYCLES.ANNUAL || initialPlanParam.includes('annual')
      ? BILLING_CYCLES.ANNUAL
      : BILLING_CYCLES.MONTHLY
  );
  const [planCatalog, setPlanCatalog] = useState(() => mergeBackendPlanCatalog(null));
  const [subscription, setSubscription] = useState(null);
  const [checkoutSession, setCheckoutSession] = useState(null);
  const [activeSessionId, setActiveSessionId] = useState(initialSessionId);

  const [isLoading, setIsLoading] = useState(true);
  const [loadError, setLoadError] = useState(null);

  const [isSubmittingPayment, setIsSubmittingPayment] = useState(false);
  const [isCheckingStatus, setIsCheckingStatus] = useState(false);
  const [pollAttempts, setPollAttempts] = useState(0);
  const [isTimedOut, setIsTimedOut] = useState(false);
  const [lastCheckedText, setLastCheckedText] = useState('');
  const [actionError, setActionError] = useState(null);

  const idempotencyKeyRef = useRef(createIdempotencyKey());
  const abortRef = useRef(null);

  const loadCheckoutContext = useCallback(
    async ({ silent = false, sessionToVerify = activeSessionId } = {}) => {
      if (abortRef.current) abortRef.current.abort();
      const controller = new AbortController();
      abortRef.current = controller;

      if (!silent) setIsLoading(true);
      setLoadError(null);

      try {
        const tasks = [
          billingService.fetchCurrentSubscription({ signal: controller.signal }),
          billingService.fetchPlanCatalog({ signal: controller.signal }),
        ];
        if (sessionToVerify) {
          tasks.push(
            billingService.fetchCheckoutSessionStatus(sessionToVerify, {
              signal: controller.signal,
            })
          );
        }

        const results = await Promise.allSettled(tasks);
        if (controller.signal.aborted) return;

        const [subRes, plansRes, sessionRes] = results;

        if (plansRes.status === 'fulfilled' && plansRes.value) {
          setPlanCatalog(plansRes.value);
        }

        if (subRes.status === 'fulfilled' && subRes.value) {
          setSubscription(subRes.value);
          if (subRes.value.status === 'ACTIVE') {
            emitBillingInvalidate();
          }
        } else if (subRes.status === 'rejected') {
          const err = subRes.reason;
          if (err?.isCanceled) return;
          setLoadError({
            status: err?.status ?? 0,
            code: err?.code || 'CHECKOUT_CONTEXT_FAILED',
            title: err?.title || 'Unable to verify billing status',
            message:
              err?.message ||
              'Could not verify your subscription and checkout state with the billing server.',
            requestId: err?.requestId || null,
          });
        }

        if (sessionRes) {
          if (sessionRes.status === 'fulfilled' && sessionRes.value) {
            setCheckoutSession(sessionRes.value);
            if (sessionRes.value.billingCycle) {
              setSelectedCycle(sessionRes.value.billingCycle);
            }
            if (sessionRes.value.status === 'verified') {
              emitBillingInvalidate();
            }
          } else if (sessionRes.status === 'rejected') {
            const err = sessionRes.reason;
            if (!err?.isCanceled) {
              setActionError({
                status: err?.status ?? 0,
                code: err?.code || 'SESSION_VERIFY_FAILED',
                title: err?.title || 'Unable to verify checkout session',
                message:
                  err?.message ||
                  'Could not verify this checkout transaction with the server. Do not submit a duplicate payment until verified.',
                requestId: err?.requestId || null,
              });
            }
          }
        }
      } finally {
        if (!controller.signal.aborted) {
          setIsLoading(false);
        }
      }
    },
    [activeSessionId]
  );

  useEffect(() => {
    loadCheckoutContext();
    return () => {
      if (abortRef.current) abortRef.current.abort();
    };
  }, [loadCheckoutContext]);

  const viewState = useMemo(
    () =>
      resolveCheckoutViewState({
        checkoutSession,
        subscription,
        isTimedOut,
      }),
    [checkoutSession, subscription, isTimedOut]
  );

  // Bounded server verification polling while backend confirms payment is pending
  useEffect(() => {
    if (viewState !== 'pending' || isLoading || isCheckingStatus) return undefined;
    if (pollAttempts >= CHECKOUT_MAX_POLL_ATTEMPTS) return undefined;

    const timer = window.setTimeout(async () => {
      setIsCheckingStatus(true);
      try {
        const nextAttempt = pollAttempts + 1;
        setPollAttempts(nextAttempt);

        if (activeSessionId) {
          const updatedSession = await billingService.fetchCheckoutSessionStatus(activeSessionId);
          if (updatedSession) {
            setCheckoutSession(updatedSession);
            if (updatedSession.status === 'verified') {
              const updatedSub = await billingService.fetchCurrentSubscription();
              if (updatedSub) setSubscription(updatedSub);
              emitBillingInvalidate();
              return;
            }
            if (
              updatedSession.status === 'failed' ||
              updatedSession.status === 'cancelled' ||
              updatedSession.status === 'expired'
            ) {
              return;
            }
          }
        } else {
          const updatedSub = await billingService.fetchCurrentSubscription();
          if (updatedSub) {
            setSubscription(updatedSub);
            if (updatedSub.status === 'ACTIVE') {
              emitBillingInvalidate();
              return;
            }
          }
        }

        if (nextAttempt >= CHECKOUT_MAX_POLL_ATTEMPTS) {
          setIsTimedOut(true);
        }
      } catch (err) {
        if (err?.code === 'REQUEST_TIMEOUT') {
          setIsTimedOut(true);
        }
      } finally {
        setIsCheckingStatus(false);
      }
    }, CHECKOUT_POLL_INTERVAL_MS);

    return () => window.clearTimeout(timer);
  }, [viewState, isLoading, isCheckingStatus, pollAttempts, activeSessionId]);

  const selectedPlan = useMemo(
    () => resolveSelectedPlanFromCatalog(planCatalog, selectedCycle),
    [planCatalog, selectedCycle]
  );

  const confirmPayment = useCallback(async () => {
    if (isSubmittingPayment || loadError || viewState !== 'checkout') return;
    setActionError(null);
    setLastCheckedText('');
    setIsSubmittingPayment(true);

    try {
      const result = await billingService.createCheckoutSession({
        planCode: selectedPlan.planCode,
        billingCycle: selectedCycle,
        idempotencyKey: idempotencyKeyRef.current,
      });

      if (result.sessionId) {
        setActiveSessionId(result.sessionId);
        const nextParams = new URLSearchParams(searchParams);
        nextParams.set('session', result.sessionId);
        nextParams.set('plan', selectedPlan.planCode);
        nextParams.set('cycle', selectedCycle);
        setSearchParams(nextParams, { replace: true });
      }

      if (result.checkoutUrl) {
        window.location.assign(result.checkoutUrl);
        return;
      }

      if (result.session) {
        setCheckoutSession(result.session);
        setPollAttempts(0);
        setIsTimedOut(false);
      } else {
        setActionError({
          title: 'Incomplete checkout response',
          message:
            'The billing server did not return a hosted checkout URL or pending transaction confirmation.',
        });
      }
    } catch (err) {
      setActionError({
        status: err?.status ?? 0,
        code: err?.code || 'CHECKOUT_SUBMIT_FAILED',
        title: err?.title || 'Unable to initiate payment',
        message:
          err?.message ||
          'The checkout request could not be created by the billing backend. No charge was initiated.',
        requestId: err?.requestId || null,
      });
    } finally {
      setIsSubmittingPayment(false);
    }
  }, [
    isSubmittingPayment,
    loadError,
    viewState,
    selectedPlan,
    selectedCycle,
    searchParams,
    setSearchParams,
  ]);

  const checkVerificationStatus = useCallback(async () => {
    if (isCheckingStatus) return;
    setIsCheckingStatus(true);
    setActionError(null);
    setIsTimedOut(false);
    setPollAttempts(0);

    try {
      let stillPending = true;

      if (activeSessionId) {
        const updatedSession = await billingService.fetchCheckoutSessionStatus(activeSessionId);
        if (updatedSession) {
          setCheckoutSession(updatedSession);
          if (updatedSession.status === 'verified') {
            stillPending = false;
            emitBillingInvalidate();
          } else if (
            updatedSession.status === 'failed' ||
            updatedSession.status === 'cancelled' ||
            updatedSession.status === 'expired'
          ) {
            stillPending = false;
          }
        }
      }

      const updatedSub = await billingService.fetchCurrentSubscription();
      if (updatedSub) {
        setSubscription(updatedSub);
        if (updatedSub.status === 'ACTIVE') {
          stillPending = false;
          emitBillingInvalidate();
        }
      }

      if (stillPending) {
        const provider = checkoutSession?.providerName || 'our payment provider';
        setLastCheckedText(
          `Checked just now: still awaiting signed webhook confirmation from ${provider}.`
        );
      } else {
        setLastCheckedText('');
      }
    } catch (err) {
      setActionError({
        status: err?.status ?? 0,
        code: err?.code || 'STATUS_CHECK_FAILED',
        title: err?.title || 'Unable to check verification status',
        message:
          err?.message ||
          'Could not contact the billing verification endpoint. Please try again shortly.',
        requestId: err?.requestId || null,
      });
    } finally {
      setIsCheckingStatus(false);
    }
  }, [isCheckingStatus, activeSessionId, checkoutSession?.providerName]);

  const resetForRetry = useCallback(() => {
    idempotencyKeyRef.current = createIdempotencyKey();
    setCheckoutSession(null);
    setActiveSessionId(null);
    setActionError(null);
    setLastCheckedText('');
    setPollAttempts(0);
    setIsTimedOut(false);
    const cleaned = new URLSearchParams(searchParams);
    cleaned.delete('session');
    setSearchParams(cleaned, { replace: true });
  }, [searchParams, setSearchParams]);

  return {
    userEmail: user?.email || '',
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
    reloadCheckout: () => loadCheckoutContext({ silent: false }),
  };
}
