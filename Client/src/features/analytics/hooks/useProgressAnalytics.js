import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ANALYTICS_INVALIDATE_EVENT,
  SESSIONS_INVALIDATE_EVENT,
} from '../../sessions/services/sessionsService';
import { SUBJECTS_INVALIDATE_EVENT } from '../../subjects/services/subjectsService';
import { TASKS_INVALIDATE_EVENT } from '../../tasks/services/tasksService';
import { analyticsService } from '../services/analyticsService';
import {
  computeAnalyticsDateRange,
  hasSufficientAnalyticsHistory,
} from '../validations/analyticsUtils';

/**
 * Synchronized Progress & Study Analytics hook (Screen 34).
 * Fetches authoritative study progress analytics for the selected date range and automatically
 * refreshes when focus sessions, tasks, or subjects change elsewhere in the workspace.
 */
export function useProgressAnalytics() {
  const [rangeKey, setRangeKey] = useState('30d');
  const [analytics, setAnalytics] = useState(null);
  const [isLoading, setIsLoading] = useState(true);
  const [loadError, setLoadError] = useState(null);

  const abortRef = useRef(null);

  const rangeBounds = useMemo(() => computeAnalyticsDateRange(rangeKey), [rangeKey]);

  const loadAnalytics = useCallback(
    async ({ silent = false } = {}) => {
      if (abortRef.current) abortRef.current.abort();
      const controller = new AbortController();
      abortRef.current = controller;

      if (!silent) setIsLoading(true);
      setLoadError(null);

      try {
        const result = await analyticsService.fetchProgressAnalytics({
          rangeKey,
          signal: controller.signal,
        });
        if (controller.signal.aborted) return;

        setAnalytics(result);
        setLoadError(null);
      } catch (err) {
        if (err?.isCanceled || controller.signal.aborted) return;
        setAnalytics(null);
        setLoadError({
          status: err?.status ?? 0,
          code: err?.code || 'ANALYTICS_LOAD_FAILED',
          title: err?.title || 'Unable to load study analytics',
          message:
            err?.message ||
            'Could not retrieve your recorded study history from the analytics backend service.',
          requestId: err?.requestId || null,
        });
      } finally {
        if (!controller.signal.aborted) {
          setIsLoading(false);
        }
      }
    },
    [rangeKey]
  );

  useEffect(() => {
    loadAnalytics();
    return () => {
      if (abortRef.current) abortRef.current.abort();
    };
  }, [loadAnalytics]);

  useEffect(() => {
    const handleSync = () => loadAnalytics({ silent: true });
    const events = [
      ANALYTICS_INVALIDATE_EVENT,
      SESSIONS_INVALIDATE_EVENT,
      TASKS_INVALIDATE_EVENT,
      SUBJECTS_INVALIDATE_EVENT,
    ];
    events.forEach((evt) => window.addEventListener(evt, handleSync));
    return () => {
      events.forEach((evt) => window.removeEventListener(evt, handleSync));
    };
  }, [loadAnalytics]);

  const hasSufficientHistory = useMemo(
    () => hasSufficientAnalyticsHistory(analytics),
    [analytics]
  );

  return {
    rangeKey,
    rangeBounds,
    analytics,
    hasSufficientHistory,
    isLoading,
    loadError,
    setRangeKey,
    reloadAnalytics: () => loadAnalytics({ silent: false }),
  };
}
