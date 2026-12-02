import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  BILLING_CYCLES,
  mergeBackendPlanCatalog,
} from '../../../app/constants/plans';
import { WORKSPACE_ROUTES } from '../../../app/constants/routes';
import { useAuth } from '../../auth/hooks/useAuth';
import { billingService } from '../services/billingService';

/**
 * Stateful hook for Screen 42 — Upgrade to Premium (`/billing/upgrade`).
 * Fetches authoritative current subscription + backend plan catalog, guards existing
 * Premium/Pending subscribers from duplicate checkouts, and initiates real checkout sessions.
 */
export function useUpgradeToPremium() {
  const navigate = useNavigate();
  const { user } = useAuth();

  const [subscription, setSubscription] = useState(null);
  const [planCatalog, setPlanCatalog] = useState(() => mergeBackendPlanCatalog(null));
  const [selectedCycle, setSelectedCycle] = useState(BILLING_CYCLES.MONTHLY);

  const [isLoading, setIsLoading] = useState(true);
  const [loadError, setLoadError] = useState(null);
  const [catalogNotice, setCatalogNotice] = useState('');

  const [upgradeDialogOpen, setUpgradeDialogOpen] = useState(false);
  const [isStartingCheckout, setIsStartingCheckout] = useState(false);
  const [checkoutError, setCheckoutError] = useState(null);

  const abortRef = useRef(null);

  const loadUpgradeData = useCallback(async () => {
    if (abortRef.current) abortRef.current.abort();
    const controller = new AbortController();
    abortRef.current = controller;

    setIsLoading(true);
    setLoadError(null);
    setCatalogNotice('');

    try {
      const [subResult, plansResult] = await Promise.allSettled([
        billingService.fetchCurrentSubscription({ signal: controller.signal }),
        billingService.fetchPlanCatalog({ signal: controller.signal }),
      ]);

      if (controller.signal.aborted) return;

      if (plansResult.status === 'fulfilled' && plansResult.value) {
        setPlanCatalog(plansResult.value);
      } else {
        setPlanCatalog(mergeBackendPlanCatalog(null));
        setCatalogNotice(
          'Live server pricing could not be fetched; displaying standard reference pricing from central plan configuration until checkout verifies live billing rates.'
        );
      }

      if (subResult.status === 'fulfilled' && subResult.value) {
        setSubscription(subResult.value);
        setLoadError(null);
      } else {
        const err = subResult.status === 'rejected' ? subResult.reason : null;
        if (err?.isCanceled) return;
        setSubscription(null);
        setLoadError({
          status: err?.status ?? 0,
          code: err?.code || 'SUBSCRIPTION_LOAD_FAILED',
          title: err?.title || 'Unable to verify current subscription',
          message:
            err?.message ||
            'Could not verify your current plan from the billing backend. Checkout is disabled until your account status is verified.',
          requestId: err?.requestId || null,
        });
      }
    } finally {
      if (!controller.signal.aborted) {
        setIsLoading(false);
      }
    }
  }, []);

  useEffect(() => {
    loadUpgradeData();
    return () => {
      if (abortRef.current) abortRef.current.abort();
    };
  }, [loadUpgradeData]);

  const selectedPlan = useMemo(
    () =>
      selectedCycle === BILLING_CYCLES.ANNUAL
        ? planCatalog.premium.annual
        : planCatalog.premium.monthly,
    [planCatalog, selectedCycle]
  );

  const isAlreadyPremium = Boolean(subscription?.hasActivePaidSubscription);
  const isPendingVerification = subscription?.status === 'PENDING';
  const canInitiateUpgrade = Boolean(
    !isLoading && !loadError && subscription && !isAlreadyPremium && !isPendingVerification
  );

  const openUpgradeDialog = useCallback(() => {
    if (!canInitiateUpgrade) return;
    setCheckoutError(null);
    setUpgradeDialogOpen(true);
  }, [canInitiateUpgrade]);

  const closeUpgradeDialog = useCallback(() => {
    if (isStartingCheckout) return;
    setUpgradeDialogOpen(false);
  }, [isStartingCheckout]);

  const proceedToCheckout = useCallback(async () => {
    if (!canInitiateUpgrade || isStartingCheckout) return;
    setIsStartingCheckout(true);
    setCheckoutError(null);

    try {
      const result = await billingService.createCheckoutSession({
        planCode: selectedPlan.planCode,
        billingCycle: selectedCycle,
      });

      setUpgradeDialogOpen(false);

      if (result.checkoutUrl) {
        window.location.assign(result.checkoutUrl);
        return;
      }

      const params = new URLSearchParams({
        plan: selectedPlan.planCode,
        cycle: selectedCycle,
      });
      if (result.sessionId) {
        params.set('session', result.sessionId);
      }
      navigate(`${WORKSPACE_ROUTES.BILLING_CHECKOUT}?${params.toString()}`);
    } catch (err) {
      setUpgradeDialogOpen(false);
      setCheckoutError({
        status: err?.status ?? 0,
        code: err?.code || 'CHECKOUT_START_FAILED',
        title: err?.title || 'Unable to start checkout',
        message:
          err?.message ||
          'The billing checkout service could not be reached. No charge was initiated and your plan remains unchanged.',
        requestId: err?.requestId || null,
      });
    } finally {
      setIsStartingCheckout(false);
    }
  }, [canInitiateUpgrade, isStartingCheckout, selectedPlan, selectedCycle, navigate]);

  return {
    userEmail: user?.email || '',
    subscription,
    planCatalog,
    selectedCycle,
    selectedPlan,
    isAlreadyPremium,
    isPendingVerification,
    canInitiateUpgrade,
    isLoading,
    loadError,
    catalogNotice,
    upgradeDialogOpen,
    isStartingCheckout,
    checkoutError,
    setSelectedCycle,
    openUpgradeDialog,
    closeUpgradeDialog,
    proceedToCheckout,
    reloadUpgradeData: loadUpgradeData,
  };
}
