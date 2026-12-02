import { useCallback, useEffect, useState } from 'react';
import { useAuth } from '../../auth/hooks/useAuth';
import {
  calculateOnboardingProgressPercent,
  getNextOnboardingRoute,
  ONBOARDING_OVERVIEW_STEPS,
  onboardingProgressStorage,
  onboardingService,
} from '../services/onboardingService';

export function useOnboardingProgress() {
  const { isAuthenticated, accessToken } = useAuth();
  const [localProgress, setLocalProgress] = useState(() => onboardingProgressStorage.read());
  const [backendStatus, setBackendStatus] = useState(null);
  const [isCheckingStatus, setIsCheckingStatus] = useState(() =>
    Boolean(isAuthenticated && accessToken)
  );

  useEffect(() => {
    if (!isAuthenticated || !accessToken) {
      return undefined;
    }

    let active = true;

    async function loadStatus() {
      setIsCheckingStatus(true);
      try {
        const status = await onboardingService.fetchStatus();
        if (!active) return;
        setBackendStatus(status);
        if (status.completedSteps.length > 0) {
          const merged = {
            started: true,
            skipped: false,
            completedSteps: status.completedSteps,
          };
          onboardingProgressStorage.write(merged);
          setLocalProgress(merged);
        }
      } catch {
        // Gracefully preserve local progression when backend onboarding endpoint is not yet live
        if (active) setBackendStatus(null);
      } finally {
        if (active) setIsCheckingStatus(false);
      }
    }

    loadStatus();
    return () => {
      active = false;
    };
  }, [isAuthenticated, accessToken]);

  const completedSteps = backendStatus?.completedSteps?.length
    ? backendStatus.completedSteps
    : localProgress.completedSteps;

  const completedCount = ONBOARDING_OVERVIEW_STEPS.filter((step) =>
    completedSteps.includes(step.key)
  ).length;

  const startOnboarding = useCallback(async () => {
    const next = {
      ...onboardingProgressStorage.read(),
      started: true,
      skipped: false,
    };
    onboardingProgressStorage.write(next);
    setLocalProgress(next);

    if (isAuthenticated && accessToken) {
      try {
        await onboardingService.markStarted();
      } catch {
        // Non-blocking until backend /api/v1/onboarding/start is implemented
      }
    }
  }, [isAuthenticated, accessToken]);

  const skipOnboarding = useCallback(async () => {
    const next = {
      ...onboardingProgressStorage.read(),
      skipped: true,
    };
    onboardingProgressStorage.write(next);
    setLocalProgress(next);

    if (isAuthenticated && accessToken) {
      try {
        await onboardingService.markSkipped();
      } catch {
        // Non-blocking until backend /api/v1/onboarding/skip is implemented
      }
    }
  }, [isAuthenticated, accessToken]);

  return {
    backendStatus,
    completedSteps,
    completedCount,
    totalSteps: ONBOARDING_OVERVIEW_STEPS.length,
    progressPercent: calculateOnboardingProgressPercent(completedSteps),
    nextStepRoute: getNextOnboardingRoute(completedSteps),
    isCheckingStatus,
    startOnboarding,
    skipOnboarding,
  };
}
