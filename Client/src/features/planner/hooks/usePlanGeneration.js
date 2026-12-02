import { useCallback, useEffect, useRef, useState } from 'react';
import {
  plannerGenerationStorage,
  plannerService,
} from '../services/plannerService';
import { createGenerationIdempotencyKey } from '../validations/plannerConfigValidation';

const POLL_INTERVAL_MS = 2500;
const MAX_POLL_ATTEMPTS = 24; // 60 seconds upper bound before honest timeout

/**
 * State machine & backend orchestration hook for Screen 28 — AI Study Plan Generation States.
 *
 * Lifecycle states:
 * - 'idle'       : No generation config or active job found yet
 * - 'pending'    : Generation request queued / awaiting backend acknowledgement
 * - 'processing' : Backend actively generating schedule (with real stage/progress if provided)
 * - 'succeeded'  : Real backend draft returned and ready for review/acceptance
 * - 'failed'     : Backend error, timeout, quota limit, or unavailable endpoint (no fake success)
 * - 'canceled'   : User explicitly aborted generation request
 */
export function usePlanGeneration({ initialConfig = null, autoStart = false, routeJobId = null }) {
  const initialStored = plannerGenerationStorage.read();

  const resolvedConfig = initialConfig || initialStored?.config || null;
  const resolvedJobId = routeJobId || initialStored?.jobId || null;

  const [config, setConfig] = useState(resolvedConfig);
  const [lifecycleState, setLifecycleState] = useState(() => {
    if (autoStart && resolvedConfig) return 'pending';
    if (initialStored?.draft && initialStored?.lifecycleState === 'succeeded') return 'succeeded';
    if (resolvedJobId) return 'processing';
    return resolvedConfig ? 'idle' : 'idle';
  });

  const [idempotencyKey, setIdempotencyKey] = useState(
    () => initialConfig?.idempotencyKey || initialStored?.idempotencyKey || null
  );
  const [jobId, setJobId] = useState(resolvedJobId);
  const [requestId, setRequestId] = useState(initialStored?.requestId || null);
  const [backendStage, setBackendStage] = useState(initialStored?.backendStage || '');
  const [stageMessage, setStageMessage] = useState(initialStored?.stageMessage || '');
  const [progressPercent, setProgressPercent] = useState(
    typeof initialStored?.progressPercent === 'number' ? initialStored.progressPercent : null
  );
  const [draft, setDraft] = useState(initialStored?.draft || null);
  const [error, setError] = useState(null);

  const [isAccepting, setIsAccepting] = useState(false);
  const [isDiscarding, setIsDiscarding] = useState(false);
  const [isAccepted, setIsAccepted] = useState(
    Boolean(initialStored?.draft?.status === 'active')
  );
  const [actionError, setActionError] = useState(null);

  const inFlightRef = useRef(false);
  const abortRef = useRef(null);
  const pollTimerRef = useRef(null);
  const hasAutoStartedRef = useRef(false);

  const clearPollTimer = useCallback(() => {
    if (pollTimerRef.current) {
      window.clearTimeout(pollTimerRef.current);
      pollTimerRef.current = null;
    }
  }, []);

  const persistState = useCallback((patch) => {
    const current = plannerGenerationStorage.read() || {};
    plannerGenerationStorage.save({ ...current, ...patch });
  }, []);

  const pollAsyncJob = useCallback(
    async (activeJobId, attempt = 0) => {
      if (attempt >= MAX_POLL_ATTEMPTS) {
        inFlightRef.current = false;
        setLifecycleState('failed');
        setError({
          status: 408,
          code: 'REQUEST_TIMEOUT',
          title: 'Generation request timed out',
          message:
            'The study plan generator did not complete within the expected window. Your entered inputs and job reference are preserved—retry safely when ready.',
          requestId: activeJobId,
        });
        persistState({ lifecycleState: 'failed', jobId: activeJobId });
        return;
      }

      const controller = new AbortController();
      abortRef.current = controller;

      try {
        const result = await plannerService.fetchGenerationStatus(activeJobId, {
          signal: controller.signal,
        });
        if (controller.signal.aborted) return;

        if (!result) {
          throw {
            status: 500,
            code: 'EMPTY_RESPONSE',
            title: 'Unexpected generation response',
            message: 'The server returned an empty status payload. Please retry generation.',
          };
        }

        if (result.requestId) setRequestId(result.requestId);
        if (result.stage) setBackendStage(result.stage);
        if (result.stageMessage) setStageMessage(result.stageMessage);
        if (typeof result.progressPercent === 'number') setProgressPercent(result.progressPercent);

        if (result.status === 'failed' || result.status === 'error') {
          inFlightRef.current = false;
          setLifecycleState('failed');
          setError({
            status: 500,
            code: 'GENERATION_FAILED',
            title: 'Unable to generate study plan',
            message:
              result.stageMessage ||
              'The study plan generator could not produce a valid schedule right now. All of your entered planning inputs remain intact.',
            requestId: result.requestId || activeJobId,
          });
          persistState({ lifecycleState: 'failed', jobId: activeJobId });
          return;
        }

        if (result.isAsyncInProgress) {
          setLifecycleState(result.status === 'pending' || result.status === 'queued' ? 'pending' : 'processing');
          persistState({
            lifecycleState: result.status === 'pending' ? 'pending' : 'processing',
            jobId: activeJobId,
            backendStage: result.stage,
            stageMessage: result.stageMessage,
            progressPercent: result.progressPercent,
          });
          pollTimerRef.current = window.setTimeout(() => {
            pollAsyncJob(activeJobId, attempt + 1);
          }, POLL_INTERVAL_MS);
          return;
        }

        // Real backend draft completed
        inFlightRef.current = false;
        setDraft(result);
        setLifecycleState('succeeded');
        setIsAccepted(result.status === 'active');
        persistState({
          lifecycleState: 'succeeded',
          jobId: result.jobId || activeJobId,
          planId: result.id,
          requestId: result.requestId || requestId,
          draft: result,
        });
      } catch (err) {
        if (err?.isCanceled || controller.signal.aborted) return;
        inFlightRef.current = false;
        setLifecycleState('failed');
        setError({
          status: err?.status ?? 0,
          code: err?.code || 'POLL_FAILED',
          title: err?.title || 'Unable to check generation progress',
          message:
            err?.message ||
            'Could not verify generation status with the server. Your inputs remain preserved.',
          requestId: err?.requestId || activeJobId,
        });
        persistState({ lifecycleState: 'failed', jobId: activeJobId });
      }
    },
    [persistState, requestId]
  );

  const startGeneration = useCallback(
    async ({ forceNewKey = false, overrideConfig = null } = {}) => {
      const targetConfig = overrideConfig || config;
      if (!targetConfig || inFlightRef.current) return null;

      clearPollTimer();
      if (abortRef.current) abortRef.current.abort();

      const controller = new AbortController();
      abortRef.current = controller;
      inFlightRef.current = true;

      const nextKey =
        forceNewKey || !idempotencyKey ? createGenerationIdempotencyKey() : idempotencyKey;

      setConfig(targetConfig);
      setIdempotencyKey(nextKey);
      setLifecycleState('pending');
      setBackendStage('');
      setStageMessage('');
      setProgressPercent(null);
      setError(null);
      setActionError(null);
      setDraft(null);
      setIsAccepted(false);

      persistState({
        config: targetConfig,
        idempotencyKey: nextKey,
        lifecycleState: 'pending',
        draft: null,
      });

      try {
        setLifecycleState('processing');
        const result = await plannerService.generatePlan(targetConfig, {
          signal: controller.signal,
          idempotencyKey: nextKey,
        });

        if (controller.signal.aborted) return null;

        if (!result) {
          throw {
            status: 500,
            code: 'INVALID_PLAN_RESPONSE',
            title: 'Unable to generate study plan',
            message: 'The server returned an unexpected empty draft response. Please try again.',
          };
        }

        if (result.jobId) setJobId(result.jobId);
        if (result.requestId) setRequestId(result.requestId);
        if (result.stage) setBackendStage(result.stage);
        if (result.stageMessage) setStageMessage(result.stageMessage);
        if (typeof result.progressPercent === 'number') setProgressPercent(result.progressPercent);

        // If backend returned an async job, poll real status endpoint
        if (result.isAsyncInProgress && result.jobId) {
          setLifecycleState(
            result.status === 'pending' || result.status === 'queued' ? 'pending' : 'processing'
          );
          persistState({
            config: targetConfig,
            idempotencyKey: nextKey,
            jobId: result.jobId,
            requestId: result.requestId,
            lifecycleState: 'processing',
            backendStage: result.stage,
            stageMessage: result.stageMessage,
            progressPercent: result.progressPercent,
          });
          pollTimerRef.current = window.setTimeout(() => {
            pollAsyncJob(result.jobId, 0);
          }, POLL_INTERVAL_MS);
          return result;
        }

        // Synchronous backend completion with real draft plan
        inFlightRef.current = false;
        setDraft(result);
        setLifecycleState('succeeded');
        setIsAccepted(result.status === 'active');
        persistState({
          config: targetConfig,
          idempotencyKey: nextKey,
          jobId: result.jobId,
          planId: result.id,
          requestId: result.requestId,
          lifecycleState: 'succeeded',
          draft: result,
        });
        return result;
      } catch (err) {
        if (err?.isCanceled || controller.signal.aborted) return null;
        inFlightRef.current = false;
        setLifecycleState('failed');
        setError({
          status: err?.status ?? 0,
          code: err?.code || 'PLAN_GENERATION_FAILED',
          title: err?.title || 'Unable to generate study plan',
          message:
            err?.message ||
            'The study plan generator could not produce a valid schedule right now. All of your entered planning inputs remain intact.',
          requestId: err?.requestId || null,
        });
        persistState({
          config: targetConfig,
          idempotencyKey: nextKey,
          lifecycleState: 'failed',
          requestId: err?.requestId || null,
        });
        return null;
      }
    },
    [config, idempotencyKey, clearPollTimer, persistState, pollAsyncJob]
  );

  // Auto-initiate once when routed from Screen 27 (preventing duplicate concurrent calls)
  useEffect(() => {
    if (hasAutoStartedRef.current) return;
    if (autoStart && resolvedConfig) {
      hasAutoStartedRef.current = true;
      startGeneration({ overrideConfig: resolvedConfig });
    } else if (routeJobId && !initialStored?.draft) {
      hasAutoStartedRef.current = true;
      inFlightRef.current = true;
      pollAsyncJob(routeJobId, 0);
    }
  }, [autoStart, resolvedConfig, routeJobId, initialStored?.draft, startGeneration, pollAsyncJob]);

  useEffect(() => {
    return () => {
      clearPollTimer();
      if (abortRef.current) abortRef.current.abort();
      inFlightRef.current = false;
    };
  }, [clearPollTimer]);

  const cancelGeneration = useCallback(() => {
    clearPollTimer();
    if (abortRef.current) {
      abortRef.current.abort();
      abortRef.current = null;
    }
    inFlightRef.current = false;
    setLifecycleState('canceled');
    setError({
      status: 0,
      code: 'GENERATION_CANCELED',
      title: 'Generation canceled',
      message:
        'You canceled this study plan generation request. All of your entered planning inputs, subjects, tasks, and existing timetable blocks remain completely intact.',
      requestId: requestId || jobId || null,
    });
    persistState({ lifecycleState: 'canceled' });
  }, [clearPollTimer, persistState, requestId, jobId]);

  const retryGeneration = useCallback(() => {
    return startGeneration({ forceNewKey: true });
  }, [startGeneration]);

  const acceptDraft = useCallback(async () => {
    if (!draft?.id || isAccepting || isAccepted) return false;
    setIsAccepting(true);
    setActionError(null);
    try {
      const confirmed = await plannerService.acceptPlanDraft(draft.id);
      const nextDraft = confirmed || { ...draft, status: 'active' };
      setDraft(nextDraft);
      setIsAccepted(true);
      persistState({ draft: nextDraft, lifecycleState: 'succeeded' });
      return true;
    } catch (err) {
      setActionError(
        err?.message || 'Unable to save this draft to your timetable right now. Please try again.'
      );
      return false;
    } finally {
      setIsAccepting(false);
    }
  }, [draft, isAccepting, isAccepted, persistState]);

  const discardDraft = useCallback(async () => {
    if (!draft?.id || isDiscarding) return false;
    setIsDiscarding(true);
    setActionError(null);
    try {
      await plannerService.discardPlanDraft(draft.id);
      setDraft(null);
      setLifecycleState('idle');
      setIsAccepted(false);
      persistState({ draft: null, lifecycleState: 'idle', planId: null });
      return true;
    } catch (err) {
      setActionError(
        err?.message || 'Unable to discard this draft right now. Please try again.'
      );
      return false;
    } finally {
      setIsDiscarding(false);
    }
  }, [draft, isDiscarding, persistState]);

  return {
    config,
    lifecycleState,
    idempotencyKey,
    jobId,
    requestId,
    backendStage,
    stageMessage,
    progressPercent,
    draft,
    error,
    isAccepting,
    isDiscarding,
    isAccepted,
    actionError,
    startGeneration,
    cancelGeneration,
    retryGeneration,
    acceptDraft,
    discardDraft,
  };
}
