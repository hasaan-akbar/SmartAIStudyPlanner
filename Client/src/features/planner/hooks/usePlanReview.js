import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { sessionsService } from '../../sessions/services/sessionsService';
import { plannerGenerationStorage, plannerService } from '../services/plannerService';
import {
  detectPlanReviewConflicts,
  extractReviewSubjectLegend,
  groupSessionsIntoWeeks,
  updateDraftSessionSchedule,
} from '../validations/planReviewUtils';

/**
 * Generated Study Plan Review hook (Screen 29).
 * Retrieves the actual generated plan (`GET /api/v1/plans/:id`), existing active plans
 * (for overwrite protection), and existing confirmed sessions (for conflict validation).
 * Supports inline draft editing, regeneration, approval, and guarded discard.
 */
export function usePlanReview(planId) {
  const [plan, setPlan] = useState(null);
  const [draftSessions, setDraftSessions] = useState([]);
  const [existingActivePlans, setExistingActivePlans] = useState([]);
  const [existingSessions, setExistingSessions] = useState([]);

  const [isLoading, setIsLoading] = useState(true);
  const [loadError, setLoadError] = useState(null);

  const [isEditMode, setIsEditMode] = useState(false);
  const [selectedSessionId, setSelectedSessionId] = useState(null);
  const [activeWeekIndex, setActiveWeekIndex] = useState(0);

  const [isMutating, setIsMutating] = useState(false);
  const [statusBanner, setStatusBanner] = useState(null);
  const [actionError, setActionError] = useState(null);

  const abortRef = useRef(null);

  const loadPlanReview = useCallback(async () => {
    if (!planId) {
      setIsLoading(false);
      setLoadError({
        status: 400,
        code: 'MISSING_PLAN_ID',
        title: 'No study plan selected',
        message: 'Choose or generate a study plan draft first to inspect its scheduled sessions.',
      });
      return;
    }

    if (abortRef.current) abortRef.current.abort();
    const controller = new AbortController();
    abortRef.current = controller;

    setIsLoading(true);
    setLoadError(null);

    try {
      const [planRes, plansListRes, sessionsRes] = await Promise.allSettled([
        plannerService.fetchPlanById(planId, { signal: controller.signal }),
        plannerService.listPlans({ signal: controller.signal }),
        sessionsService.listSessions({ signal: controller.signal }),
      ]);

      if (controller.signal.aborted) return;

      if (planRes.status === 'rejected') {
        const err = planRes.reason;
        if (err?.isCanceled) return;
        setPlan(null);
        setDraftSessions([]);
        setLoadError({
          status: err?.status ?? 0,
          code: err?.code || 'PLAN_LOAD_FAILED',
          title: err?.title || 'Unable to load generated study plan',
          message:
            err?.message ||
            'Could not retrieve this generated study plan draft from the backend server.',
          requestId: err?.requestId || null,
        });
        return;
      }

      const loadedPlan = planRes.value;
      if (!loadedPlan || loadedPlan.status === 'failed' || loadedPlan.status === 'error') {
        setPlan(null);
        setDraftSessions([]);
        setLoadError({
          status: 422,
          code: 'FAILED_GENERATION_RESULT',
          title: 'Generated study plan unavailable',
          message:
            'This generation attempt did not produce a reviewable study plan draft. Configure or regenerate a new draft to continue.',
        });
        return;
      }

      setPlan(loadedPlan);
      setDraftSessions(loadedPlan.sessions || []);
      setSelectedSessionId(loadedPlan.sessions?.[0]?.id || null);
      setActiveWeekIndex(0);

      if (plansListRes.status === 'fulfilled' && Array.isArray(plansListRes.value)) {
        setExistingActivePlans(
          plansListRes.value.filter((p) => p.status === 'active' && p.id !== loadedPlan.id)
        );
      }

      if (sessionsRes.status === 'fulfilled' && Array.isArray(sessionsRes.value)) {
        setExistingSessions(sessionsRes.value);
      }

      setLoadError(null);
    } finally {
      if (!controller.signal.aborted) {
        setIsLoading(false);
      }
    }
  }, [planId]);

  useEffect(() => {
    loadPlanReview();
    return () => {
      if (abortRef.current) abortRef.current.abort();
    };
  }, [loadPlanReview]);

  const conflictAnalysis = useMemo(
    () => detectPlanReviewConflicts(draftSessions, existingSessions),
    [draftSessions, existingSessions]
  );

  const weeks = useMemo(() => groupSessionsIntoWeeks(draftSessions), [draftSessions]);

  const subjectLegend = useMemo(() => extractReviewSubjectLegend(draftSessions), [draftSessions]);

  const hasUnsavedDraftEdits = useMemo(() => {
    if (!plan) return false;
    return JSON.stringify(draftSessions) !== JSON.stringify(plan.sessions || []);
  }, [plan, draftSessions]);

  const totalPlannedMinutes = useMemo(
    () => draftSessions.reduce((sum, s) => sum + (Number(s.plannedMinutes) || 0), 0),
    [draftSessions]
  );

  const selectedSession = useMemo(() => {
    if (draftSessions.length === 0) return null;
    return draftSessions.find((s) => s.id === selectedSessionId) || draftSessions[0];
  }, [draftSessions, selectedSessionId]);

  const removeSession = useCallback((sessionId) => {
    setDraftSessions((prev) => prev.filter((s) => s.id !== sessionId));
    setActionError(null);
  }, []);

  const editSessionSchedule = useCallback((sessionId, schedulePatch) => {
    setDraftSessions((prev) => {
      const next = updateDraftSessionSchedule(prev, sessionId, schedulePatch);
      return next || prev;
    });
    setActionError(null);
  }, []);

  const resetDraftEdits = useCallback(() => {
    if (!plan) return;
    setDraftSessions(plan.sessions || []);
    setActionError(null);
  }, [plan]);

  const saveDraftEdits = useCallback(async () => {
    if (!plan || !hasUnsavedDraftEdits || isMutating) return false;
    setIsMutating(true);
    setActionError(null);
    try {
      const updated = await plannerService.savePlanDraftEdits(plan.id, { sessions: draftSessions });
      if (updated) {
        setPlan(updated);
        setDraftSessions(updated.sessions || draftSessions);
      } else {
        setPlan((prev) => (prev ? { ...prev, sessions: draftSessions } : prev));
      }
      setIsEditMode(false);
      setStatusBanner({
        type: 'success',
        message: 'Draft schedule edits saved. Review and click Accept Plan when ready to publish.',
      });
      return true;
    } catch (err) {
      setActionError(err?.message || 'Unable to save draft edits right now. Please try again.');
      return false;
    } finally {
      setIsMutating(false);
    }
  }, [plan, hasUnsavedDraftEdits, isMutating, draftSessions]);

  const approvePlan = useCallback(
    async ({ preserveCompletedSessions = true } = {}) => {
      if (!plan || isMutating) return false;
      if (conflictAnalysis.hasHardOverlaps) {
        setActionError(
          'Resolve overlapping study sessions highlighted in red before approving this plan.'
        );
        return false;
      }

      setIsMutating(true);
      setActionError(null);
      try {
        const confirmed = await plannerService.acceptPlanDraft(plan.id, {
          sessions: draftSessions,
          preserveCompletedSessions,
        });
        const nextPlan = confirmed || { ...plan, status: 'active', sessions: draftSessions };
        setPlan(nextPlan);
        setDraftSessions(nextPlan.sessions || draftSessions);
        setIsEditMode(false);
        plannerGenerationStorage.save({
          ...(plannerGenerationStorage.read() || {}),
          draft: nextPlan,
          lifecycleState: 'succeeded',
        });
        setStatusBanner({
          type: 'accepted',
          message: `Plan accepted! ${draftSessions.length} study ${
            draftSessions.length === 1 ? 'session has' : 'sessions have'
          } been published to your Calendar, Dashboard, and Focus Sessions.`,
        });
        return true;
      } catch (err) {
        setActionError(
          err?.message || 'Unable to approve and save this study plan right now. Please try again.'
        );
        return false;
      } finally {
        setIsMutating(false);
      }
    },
    [plan, isMutating, conflictAnalysis.hasHardOverlaps, draftSessions]
  );

  const regeneratePlan = useCallback(
    async ({ preserveCompletedSessions = true } = {}) => {
      if (!plan || isMutating) return false;
      setIsMutating(true);
      setActionError(null);
      try {
        const regenerated = await plannerService.regeneratePlanDraft(plan.id, {
          preserveCompletedSessions,
        });
        if (regenerated) {
          setPlan(regenerated);
          setDraftSessions(regenerated.sessions || []);
          setSelectedSessionId(regenerated.sessions?.[0]?.id || null);
          setActiveWeekIndex(0);
          setIsEditMode(false);
          setStatusBanner({
            type: 'success',
            message: `Generated Draft v${regenerated.versionNo} with refreshed session spacing.`,
          });
        }
        return true;
      } catch (err) {
        setActionError(
          err?.message || 'Unable to regenerate this study plan right now. Your current draft remains intact.'
        );
        return false;
      } finally {
        setIsMutating(false);
      }
    },
    [plan, isMutating]
  );

  const discardPlan = useCallback(async () => {
    if (!plan || isMutating) return false;
    setIsMutating(true);
    setActionError(null);
    try {
      await plannerService.discardPlanDraft(plan.id);
      setPlan((prev) => (prev ? { ...prev, status: 'discarded' } : prev));
      setIsEditMode(false);
      plannerGenerationStorage.clear();
      setStatusBanner({
        type: 'discarded',
        message: 'Draft discarded. Your previously saved schedule remains unchanged.',
      });
      return true;
    } catch (err) {
      setActionError(err?.message || 'Unable to discard this draft right now. Please try again.');
      return false;
    } finally {
      setIsMutating(false);
    }
  }, [plan, isMutating]);

  const jumpToConflict = useCallback(
    (conflict) => {
      if (!conflict?.sessionId) return;
      const wkIdx = weeks.findIndex((wk) =>
        wk.days.some((d) => d.sessions.some((s) => s.id === conflict.sessionId))
      );
      if (wkIdx >= 0) setActiveWeekIndex(wkIdx);
      setSelectedSessionId(conflict.sessionId);
    },
    [weeks]
  );

  return {
    plan,
    draftSessions,
    existingActivePlans,
    weeks,
    subjectLegend,
    conflictAnalysis,
    totalPlannedMinutes,
    selectedSession,
    hasUnsavedDraftEdits,
    isLoading,
    loadError,
    isEditMode,
    activeWeekIndex,
    isMutating,
    statusBanner,
    actionError,
    setIsEditMode,
    setSelectedSessionId,
    setActiveWeekIndex,
    dismissStatusBanner: () => setStatusBanner(null),
    clearActionError: () => setActionError(null),
    removeSession,
    editSessionSchedule,
    resetDraftEdits,
    saveDraftEdits,
    approvePlan,
    regeneratePlan,
    discardPlan,
    jumpToConflict,
    reloadPlanReview: loadPlanReview,
  };
}
