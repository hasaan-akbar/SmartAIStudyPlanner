import { useCallback, useEffect, useRef, useState } from 'react';
import { adminDashboardService } from '../services/adminDashboardService';

/**
 * Stateful hook for Screen 55 — Administration Dashboard (`/admin`).
 * Fetches aggregated platform KPIs, AI usage, API error summaries, webhook states,
 * and recent admin audit entries strictly from protected backend endpoints.
 */
export function useAdminDashboard() {
  const [selectedRange, setSelectedRange] = useState('7d');
  const [overview, setOverview] = useState(null);
  const [isLoading, setIsLoading] = useState(true);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [loadError, setLoadError] = useState(null);

  const abortRef = useRef(null);

  const loadOverview = useCallback(
    async ({ range = selectedRange, isManualRefresh = false } = {}) => {
      if (abortRef.current) abortRef.current.abort();
      const controller = new AbortController();
      abortRef.current = controller;

      if (isManualRefresh) {
        setIsRefreshing(true);
      } else {
        setIsLoading(true);
      }
      setLoadError(null);

      try {
        const result = await adminDashboardService.fetchOverview({
          range,
          signal: controller.signal,
        });
        if (controller.signal.aborted) return;

        if (!result) {
          setOverview(null);
          setLoadError({
            status: 503,
            code: 'ADMIN_METRICS_UNAVAILABLE',
            title: 'Operations overview unavailable',
            message:
              'The administration server did not return verifiable platform metrics for this period. No placeholder data is displayed.',
          });
          return;
        }

        setOverview(result);
        setLoadError(null);
      } catch (err) {
        if (err?.isCanceled || controller.signal.aborted) return;
        setOverview(null);
        setLoadError({
          status: err?.status ?? 0,
          code: err?.code || 'ADMIN_DASHBOARD_LOAD_FAILED',
          title: err?.title || 'Unable to load operations overview',
          message:
            err?.message ||
            'Could not retrieve aggregated platform metrics from the protected administration API.',
          requestId: err?.requestId || null,
        });
      } finally {
        if (!controller.signal.aborted) {
          setIsLoading(false);
          setIsRefreshing(false);
        }
      }
    },
    [selectedRange]
  );

  useEffect(() => {
    loadOverview({ range: selectedRange, isManualRefresh: false });
    return () => {
      if (abortRef.current) abortRef.current.abort();
    };
  }, [loadOverview, selectedRange]);

  const changeRange = useCallback((nextRange) => {
    setSelectedRange(nextRange);
  }, []);

  return {
    selectedRange,
    overview,
    isLoading,
    isRefreshing,
    loadError,
    changeRange,
    reloadOverview: () => loadOverview({ range: selectedRange, isManualRefresh: false }),
    refreshOverview: () => loadOverview({ range: selectedRange, isManualRefresh: true }),
  };
}
