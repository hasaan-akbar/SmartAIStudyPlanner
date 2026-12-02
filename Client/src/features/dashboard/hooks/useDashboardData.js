import { useCallback, useEffect, useState } from 'react';
import {
  DASHBOARD_INVALIDATE_EVENT,
  dashboardService,
} from '../services/dashboardService';

export function useDashboardData() {
  const [summary, setSummary] = useState(null);
  const [isLoading, setIsLoading] = useState(true);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [error, setError] = useState(null);
  const [recActionState, setRecActionState] = useState({
    busy: false,
    appliedMessage: '',
    errorMessage: '',
    dismissed: false,
  });

  const loadDashboard = useCallback(async ({ silent = false } = {}) => {
    if (silent) {
      setIsRefreshing(true);
    } else {
      setIsLoading(true);
    }
    setError(null);

    try {
      const data = await dashboardService.fetchSummary();
      setSummary(data);
    } catch (normalizedError) {
      setError({
        code: normalizedError?.code || 'DASHBOARD_LOAD_FAILED',
        title: normalizedError?.title || 'Unable to load dashboard',
        message:
          normalizedError?.message ||
          'We could not retrieve your latest study overview. Please try again.',
      });
    } finally {
      setIsLoading(false);
      setIsRefreshing(false);
    }
  }, []);

  useEffect(() => {
    loadDashboard();
  }, [loadDashboard]);

  // Automatically refresh dashboard summary when other workspace mutations invalidate it
  useEffect(() => {
    const handleInvalidate = () => {
      loadDashboard({ silent: true });
    };
    window.addEventListener(DASHBOARD_INVALIDATE_EVENT, handleInvalidate);
    return () => window.removeEventListener(DASHBOARD_INVALIDATE_EVENT, handleInvalidate);
  }, [loadDashboard]);

  const applyRecommendation = useCallback(
    async (recommendationId) => {
      if (!recommendationId) return;
      setRecActionState((prev) => ({ ...prev, busy: true, errorMessage: '' }));
      try {
        const result = await dashboardService.applyRecommendation(recommendationId);
        setRecActionState({
          busy: false,
          appliedMessage:
            result?.message || 'Recommendation applied. Your study plan has been updated.',
          errorMessage: '',
          dismissed: false,
        });
        await loadDashboard({ silent: true });
      } catch (normalizedError) {
        setRecActionState((prev) => ({
          ...prev,
          busy: false,
          errorMessage:
            normalizedError?.message ||
            'Could not apply this recommendation right now. Please try again.',
        }));
      }
    },
    [loadDashboard]
  );

  const dismissRecommendation = useCallback(async (recommendationId) => {
    if (!recommendationId) return;
    setRecActionState((prev) => ({ ...prev, busy: true, errorMessage: '' }));
    try {
      await dashboardService.dismissRecommendation(recommendationId);
      setRecActionState({
        busy: false,
        appliedMessage: '',
        errorMessage: '',
        dismissed: true,
      });
    } catch (normalizedError) {
      setRecActionState((prev) => ({
        ...prev,
        busy: false,
        errorMessage:
          normalizedError?.message ||
          'Could not dismiss this recommendation right now. Please try again.',
      }));
    }
  }, []);

  return {
    summary,
    isLoading,
    isRefreshing,
    error,
    recActionState,
    refresh: () => loadDashboard({ silent: Boolean(summary) }),
    applyRecommendation,
    dismissRecommendation,
  };
}
