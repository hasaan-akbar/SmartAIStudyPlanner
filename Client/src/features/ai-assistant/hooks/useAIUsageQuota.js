import { useCallback, useEffect, useRef, useState } from 'react';
import { aiAssistantService } from '../services/aiAssistantService';

/**
 * Authoritative AI Usage & Quota loader for Screen 33 — AI Usage Limit Reached.
 * Always reads server-enforced quota state directly from GET /api/v1/ai/usage
 * and never allows frontend query/storage overrides to bypass backend quota authority.
 */
export function useAIUsageQuota() {
  const [usage, setUsage] = useState(null);
  const [isLoading, setIsLoading] = useState(true);
  const [loadError, setLoadError] = useState(null);

  const abortRef = useRef(null);

  const loadQuota = useCallback(async () => {
    if (abortRef.current) abortRef.current.abort();
    const controller = new AbortController();
    abortRef.current = controller;

    setIsLoading(true);
    setLoadError(null);

    try {
      const result = await aiAssistantService.fetchUsageQuota({ signal: controller.signal });
      if (controller.signal.aborted) return;

      if (!result) {
        setUsage(null);
        setLoadError({
          status: 500,
          code: 'EMPTY_QUOTA_RESPONSE',
          title: 'Unable to verify AI quota status',
          message:
            'The server did not return your current AI quota details. Please retry or continue using manual workspace tools below.',
        });
        return;
      }

      setUsage(result);
      setLoadError(null);
    } catch (err) {
      if (err?.isCanceled || controller.signal.aborted) return;
      setUsage(null);
      setLoadError({
        status: err?.status ?? 0,
        code: err?.code || 'QUOTA_LOAD_FAILED',
        title: err?.title || 'Unable to load AI usage quota',
        message:
          err?.message ||
          'Could not verify your current AI quota status with the backend server. Your manual study tools remain fully accessible below.',
        requestId: err?.requestId || null,
      });
    } finally {
      if (!controller.signal.aborted) {
        setIsLoading(false);
      }
    }
  }, []);

  useEffect(() => {
    loadQuota();
    return () => {
      if (abortRef.current) abortRef.current.abort();
    };
  }, [loadQuota]);

  return {
    usage,
    isLoading,
    loadError,
    refreshQuota: loadQuota,
  };
}
