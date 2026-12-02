import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useLocation, useSearchParams } from 'react-router-dom';
import { BILLING_INVALIDATE_EVENT, billingService } from '../services/billingService';
import {
  resolveFeatureRestrictionState,
  resolveSafeInternalReturnPath,
} from '../validations/premiumLockUtils';

/**
 * Stateful hook for Screen 65 — Premium Feature Locked / Quota Exceeded.
 * Reads incoming feature/draft context from route state or query parameters, then verifies
 * actual subscription entitlements and quota limits directly against backend billing APIs.
 */
export function usePremiumFeatureRestriction({ defaultMode = 'locked' } = {}) {
  const location = useLocation();
  const [searchParams] = useSearchParams();
  const routeState = location.state && typeof location.state === 'object' ? location.state : {};

  const featureKey =
    routeState.featureKey ||
    searchParams.get('feature') ||
    (defaultMode === 'exceeded' ? 'ai_plan_generation' : 'multi_week_horizon');

  const customFeatureName = routeState.featureName || searchParams.get('featureName') || '';
  const requestedMode =
    routeState.reason ||
    searchParams.get('reason') ||
    searchParams.get('mode') ||
    defaultMode;

  const draftSummary = routeState.draftSummary || searchParams.get('draft') || '';
  const serverMessageHint = routeState.serverMessage || '';
  const fallbackQuotaHint = useMemo(
    () => ({
      used: routeState.used,
      limit: routeState.limit,
      remaining: routeState.remaining,
      unit: routeState.unit,
      resetAt: routeState.resetAt || searchParams.get('resetAt') || null,
    }),
    [
      routeState.used,
      routeState.limit,
      routeState.remaining,
      routeState.unit,
      routeState.resetAt,
      searchParams,
    ]
  );

  const [subscription, setSubscription] = useState(null);
  const [usageDetails, setUsageDetails] = useState(null);
  const [isLoading, setIsLoading] = useState(true);
  const [loadError, setLoadError] = useState(null);

  const abortRef = useRef(null);

  const verifyEntitlements = useCallback(async ({ silent = false } = {}) => {
    if (abortRef.current) abortRef.current.abort();
    const controller = new AbortController();
    abortRef.current = controller;

    if (!silent) {
      setIsLoading(true);
    }
    setLoadError(null);

    try {
      const [subResult, usageResult] = await Promise.allSettled([
        billingService.fetchCurrentSubscription({ signal: controller.signal }),
        billingService.fetchUsageQuotaDetails({ signal: controller.signal }),
      ]);

      if (controller.signal.aborted) return;

      const subOk = subResult.status === 'fulfilled' && subResult.value;
      const usageOk = usageResult.status === 'fulfilled' && usageResult.value;

      if (subOk) setSubscription(subResult.value);
      else setSubscription(null);

      if (usageOk) setUsageDetails(usageResult.value);
      else setUsageDetails(null);

      if (!subOk && !usageOk) {
        const primaryErr =
          usageResult.status === 'rejected'
            ? usageResult.reason
            : subResult.status === 'rejected'
              ? subResult.reason
              : null;

        if (primaryErr?.isCanceled) return;

        setLoadError({
          status: primaryErr?.status ?? 0,
          code: primaryErr?.code || 'ENTITLEMENT_CHECK_FAILED',
          title:
            primaryErr?.status === 401
              ? 'Session expired'
              : primaryErr?.title || 'Unable to verify plan entitlements',
          message:
            primaryErr?.status === 401
              ? 'Sign in again to verify your active subscription and quota status.'
              : primaryErr?.message ||
                'Could not confirm your active subscription tier and quota limits with the billing server.',
          requestId: primaryErr?.requestId || null,
        });
      } else {
        setLoadError(null);
      }
    } finally {
      if (!controller.signal.aborted) {
        setIsLoading(false);
      }
    }
  }, []);

  useEffect(() => {
    verifyEntitlements({ silent: false });
    return () => {
      if (abortRef.current) abortRef.current.abort();
    };
  }, [verifyEntitlements]);

  useEffect(() => {
    if (typeof window === 'undefined') return undefined;
    const handleInvalidate = () => {
      verifyEntitlements({ silent: true });
    };
    window.addEventListener(BILLING_INVALIDATE_EVENT, handleInvalidate);
    return () => window.removeEventListener(BILLING_INVALIDATE_EVENT, handleInvalidate);
  }, [verifyEntitlements]);

  const resolved = useMemo(
    () =>
      resolveFeatureRestrictionState({
        featureKey,
        customFeatureName,
        requestedMode,
        subscription,
        usageDetails,
        fallbackQuotaHint,
      }),
    [featureKey, customFeatureName, requestedMode, subscription, usageDetails, fallbackQuotaHint]
  );

  const returnPath = resolveSafeInternalReturnPath(
    routeState.returnTo || searchParams.get('returnTo'),
    resolved.featureMeta.returnTo
  );

  return {
    ...resolved,
    returnPath,
    draftSummary,
    serverMessageHint,
    isLoading,
    loadError,
    retryVerification: () => verifyEntitlements({ silent: false }),
  };
}
