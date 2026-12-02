import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  buildDetailedComparisonSections,
  mergeBackendPlanCatalog,
} from '../../../app/constants/plans';
import { billingService } from '../services/billingService';

/**
 * Stateful hook for Screen 43 — Free vs. Premium Comparison (`/billing/compare`).
 * Loads centralized/backend plan catalog (GET /api/v1/plans) and authoritative subscription
 * tier (GET /api/v1/subscriptions/me) to highlight current tier & restrictions accurately.
 */
export function usePlanComparison() {
  const [planCatalog, setPlanCatalog] = useState(() => mergeBackendPlanCatalog(null));
  const [subscription, setSubscription] = useState(null);
  const [selectedCategory, setSelectedCategory] = useState('all');
  const [isLoading, setIsLoading] = useState(true);
  const [catalogFallbackNotice, setCatalogFallbackNotice] = useState('');

  const abortRef = useRef(null);

  const loadComparisonData = useCallback(async () => {
    if (abortRef.current) abortRef.current.abort();
    const controller = new AbortController();
    abortRef.current = controller;

    setIsLoading(true);
    setCatalogFallbackNotice('');

    try {
      const [plansRes, subRes] = await Promise.allSettled([
        billingService.fetchPlanCatalog({ signal: controller.signal }),
        billingService.fetchCurrentSubscription({ signal: controller.signal }),
      ]);

      if (controller.signal.aborted) return;

      if (plansRes.status === 'fulfilled' && plansRes.value) {
        setPlanCatalog(plansRes.value);
      } else {
        setPlanCatalog(mergeBackendPlanCatalog(null));
        setCatalogFallbackNotice(
          'Live server plan catalog could not be reached; displaying reference tiers from central plan configuration. Applicable rates and quotas are confirmed before checkout.'
        );
      }

      if (subRes.status === 'fulfilled' && subRes.value) {
        setSubscription(subRes.value);
      } else {
        setSubscription(null);
      }
    } finally {
      if (!controller.signal.aborted) {
        setIsLoading(false);
      }
    }
  }, []);

  useEffect(() => {
    loadComparisonData();
    return () => {
      if (abortRef.current) abortRef.current.abort();
    };
  }, [loadComparisonData]);

  const allSections = useMemo(
    () => buildDetailedComparisonSections(planCatalog),
    [planCatalog]
  );

  const visibleSections = useMemo(() => {
    if (selectedCategory === 'all') return allSections;
    return allSections.filter((section) => section.category === selectedCategory);
  }, [allSections, selectedCategory]);

  const isAlreadyPremium = Boolean(subscription?.hasActivePaidSubscription);

  return {
    planCatalog,
    subscription,
    isAlreadyPremium,
    selectedCategory,
    visibleSections,
    isLoading,
    catalogFallbackNotice,
    setSelectedCategory,
  };
}
