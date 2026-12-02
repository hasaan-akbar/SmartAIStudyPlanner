import { useCallback, useEffect, useRef, useState } from 'react';
import { BILLING_INVALIDATE_EVENT, billingService } from '../services/billingService';

/**
 * Stateful hook for Screen 48 — Usage Quota Details (`/billing/usage`).
 * Retrieves authoritative usage counts, remaining quotas, maximum limits,
 * reset dates, and subscription restrictions from GET /api/v1/billing/usage.
 * Never invents or calculates fallback quota data when backend data is unavailable.
 */
export function useUsageQuotaDetails() {
  const [quotaDetails, setQuotaDetails] = useState(null);
  const [isLoading, setIsLoading] = useState(true);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [loadError, setLoadError] = useState(null);

  const abortRef = useRef(null);

  const loadQuotas = useCallback(async ({ isManualRefresh = false, silent = false } = {}) => {
    if (abortRef.current) abortRef.current.abort();
    const controller = new AbortController();
    abortRef.current = controller;

    if (isManualRefresh) {
      setIsRefreshing(true);
    } else if (!silent) {
      setIsLoading(true);
    }
    setLoadError(null);

    try {
      const normalized = await billingService.fetchUsageQuotaDetails({
        signal: controller.signal,
      });
      if (controller.signal.aborted) return;

      if (!normalized) {
        setQuotaDetails(null);
        setLoadError({
          status: 503,
          code: 'QUOTA_DATA_UNAVAILABLE',
          title: 'Usage and quota information unavailable',
          message:
            'The server did not return verifiable quota calculations for your account. No estimated numbers are shown.',
        });
        return;
      }

      setQuotaDetails(normalized);
      setLoadError(null);
    } catch (err) {
      if (err?.isCanceled || controller.signal.aborted) return;
      setQuotaDetails(null);
      setLoadError({
        status: err?.status ?? 0,
        code: err?.code || 'USAGE_QUOTA_LOAD_FAILED',
        title: err?.title || 'Unable to load usage & quota details',
        message:
          err?.message ||
          'Authoritative usage and quota information could not be retrieved from the backend.',
        requestId: err?.requestId || null,
      });
    } finally {
      if (!controller.signal.aborted) {
        setIsLoading(false);
        setIsRefreshing(false);
      }
    }
  }, []);

  useEffect(() => {
    loadQuotas({ isManualRefresh: false, silent: false });
    return () => {
      if (abortRef.current) abortRef.current.abort();
    };
  }, [loadQuotas]);

  useEffect(() => {
    if (typeof window === 'undefined') return undefined;
    const handleInvalidate = () => {
      loadQuotas({ isManualRefresh: false, silent: true });
    };
    window.addEventListener(BILLING_INVALIDATE_EVENT, handleInvalidate);
    return () => {
      window.removeEventListener(BILLING_INVALIDATE_EVENT, handleInvalidate);
    };
  }, [loadQuotas]);

  return {
    quotaDetails,
    isLoading,
    isRefreshing,
    loadError,
    reloadQuotas: () => loadQuotas({ isManualRefresh: false, silent: false }),
    refreshQuotas: () => loadQuotas({ isManualRefresh: true, silent: true }),
  };
}
