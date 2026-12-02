import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { BILLING_CYCLES, mergeBackendPlanCatalog } from '../../../app/constants/plans';
import { useAuth } from '../../auth/hooks/useAuth';
import { billingService } from '../../billing/services/billingService';
import {
  buildPublicPricingComparisonRows,
  resolvePricingCtaConfig,
} from '../validations/pricingHelpers';

/**
 * Stateful hook for Screen 53 — Public Pricing Page (`/pricing`).
 * Retrieves live plan pricing & limits from GET /api/v1/plans (falling back cleanly to
 * CENTRAL_PLAN_CATALOG so pricing always stays consistent with checkout & admin config)
 * and loads authenticated user subscription tier only when signed in.
 */
export function usePublicPricing() {
  const { isAuthenticated } = useAuth();

  const [planCatalog, setPlanCatalog] = useState(() => mergeBackendPlanCatalog(null));
  const [subscription, setSubscription] = useState(null);
  const [selectedCycle, setSelectedCycle] = useState(BILLING_CYCLES.MONTHLY);
  const [isLoading, setIsLoading] = useState(true);
  const [catalogNotice, setCatalogNotice] = useState('');

  const abortRef = useRef(null);

  const loadPricingData = useCallback(async () => {
    if (abortRef.current) abortRef.current.abort();
    const controller = new AbortController();
    abortRef.current = controller;

    setIsLoading(true);
    setCatalogNotice('');

    try {
      const requests = [billingService.fetchPlanCatalog({ signal: controller.signal })];
      if (isAuthenticated) {
        requests.push(billingService.fetchCurrentSubscription({ signal: controller.signal }));
      }

      const [plansRes, subRes] = await Promise.allSettled(requests);
      if (controller.signal.aborted) return;

      if (plansRes.status === 'fulfilled' && plansRes.value) {
        setPlanCatalog(plansRes.value);
        setCatalogNotice('');
      } else {
        setPlanCatalog(mergeBackendPlanCatalog(null));
        setCatalogNotice(
          'Showing standard reference rates from central plan configuration. Live pricing and billing terms are confirmed prior to checkout.'
        );
      }

      if (isAuthenticated && subRes && subRes.status === 'fulfilled' && subRes.value) {
        setSubscription(subRes.value);
      } else {
        setSubscription(null);
      }
    } finally {
      if (!controller.signal.aborted) {
        setIsLoading(false);
      }
    }
  }, [isAuthenticated]);

  useEffect(() => {
    loadPricingData();
    return () => {
      if (abortRef.current) abortRef.current.abort();
    };
  }, [loadPricingData]);

  const comparisonRows = useMemo(
    () => buildPublicPricingComparisonRows(planCatalog),
    [planCatalog]
  );

  const ctaConfig = useMemo(
    () =>
      resolvePricingCtaConfig({
        isAuthenticated,
        subscription,
        selectedCycle,
        planCatalog,
      }),
    [isAuthenticated, subscription, selectedCycle, planCatalog]
  );

  return {
    isAuthenticated,
    planCatalog,
    subscription,
    selectedCycle,
    setSelectedCycle,
    isLoading,
    catalogNotice,
    comparisonRows,
    ctaConfig,
  };
}
