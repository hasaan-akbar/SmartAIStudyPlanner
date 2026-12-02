import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { examsService } from '../../exams/services/examsService';
import { subjectsService } from '../../subjects/services/subjectsService';
import { tasksService } from '../../tasks/services/tasksService';
import { recommendationsService } from '../services/recommendationsService';
import { enrichRelatedItemsWithActivity } from '../validations/recommendationUtils';

/**
 * State & backend integration hook for Screen 30 — AI Recommendation Detail.
 * Loads actual recommendation details from the secure backend AI service alongside
 * live student subjects/tasks/exams context, and persists explicit accept/dismiss decisions.
 */
export function useRecommendationDetail(recommendationId) {
  const [recommendation, setRecommendation] = useState(null);
  const [activityContext, setActivityContext] = useState({
    subjects: [],
    tasks: [],
    exams: [],
  });

  const [adjustments, setAdjustments] = useState({});
  const [adjustmentNote, setAdjustmentNote] = useState('');
  const [isEditing, setIsEditing] = useState(false);

  const [isLoading, setIsLoading] = useState(true);
  const [loadError, setLoadError] = useState(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [feedback, setFeedback] = useState(null);
  const [actionError, setActionError] = useState(null);

  const abortRef = useRef(null);

  const loadRecommendation = useCallback(async () => {
    if (!recommendationId) {
      setIsLoading(false);
      setLoadError({
        status: 400,
        code: 'MISSING_RECOMMENDATION_ID',
        title: 'No recommendation selected',
        message: 'Select a recommendation from your AI Study Assistant or Dashboard to inspect its details.',
      });
      return;
    }

    if (abortRef.current) abortRef.current.abort();
    const controller = new AbortController();
    abortRef.current = controller;

    setIsLoading(true);
    setLoadError(null);

    try {
      const [recRes, subjectsRes, tasksRes, examsRes] = await Promise.allSettled([
        recommendationsService.fetchRecommendationById(recommendationId, {
          signal: controller.signal,
        }),
        subjectsService.listSubjects({ signal: controller.signal }),
        tasksService.listTasks({ signal: controller.signal }),
        examsService.listExams({ signal: controller.signal }),
      ]);

      if (controller.signal.aborted) return;

      if (recRes.status === 'rejected') {
        const err = recRes.reason;
        if (err?.isCanceled) return;
        setRecommendation(null);
        setLoadError({
          status: err?.status ?? 0,
          code: err?.code || 'RECOMMENDATION_LOAD_FAILED',
          title: err?.title || 'Unable to load AI recommendation',
          message:
            err?.message ||
            'Could not retrieve this AI recommendation from the secure backend service.',
          requestId: err?.requestId || null,
        });
        return;
      }

      const loaded = recRes.value;
      if (!loaded) {
        setRecommendation(null);
        setLoadError({
          status: 404,
          code: 'RECOMMENDATION_NOT_FOUND',
          title: 'Recommendation not found',
          message: 'This AI recommendation could not be found or has expired.',
        });
        return;
      }

      setRecommendation(loaded);
      const defaults = {};
      for (const field of loaded.editableFields || []) {
        defaults[field.key] = field.defaultValue;
      }
      setAdjustments(defaults);

      setActivityContext({
        subjects:
          subjectsRes.status === 'fulfilled' && Array.isArray(subjectsRes.value?.subjects)
            ? subjectsRes.value.subjects
            : [],
        tasks: tasksRes.status === 'fulfilled' && Array.isArray(tasksRes.value) ? tasksRes.value : [],
        exams: examsRes.status === 'fulfilled' && Array.isArray(examsRes.value) ? examsRes.value : [],
      });

      setLoadError(null);
    } finally {
      if (!controller.signal.aborted) {
        setIsLoading(false);
      }
    }
  }, [recommendationId]);

  useEffect(() => {
    loadRecommendation();
    return () => {
      if (abortRef.current) abortRef.current.abort();
    };
  }, [loadRecommendation]);

  const enrichedRelatedItems = useMemo(
    () => enrichRelatedItemsWithActivity(recommendation?.relatedItems || [], activityContext),
    [recommendation, activityContext]
  );

  const updateAdjustment = useCallback((key, value) => {
    setAdjustments((prev) => ({ ...prev, [key]: value }));
    setActionError(null);
  }, []);

  const acceptRecommendation = useCallback(async () => {
    if (!recommendation || isSubmitting || recommendation.status !== 'pending') return false;
    setIsSubmitting(true);
    setActionError(null);
    setFeedback(null);

    try {
      const updated = await recommendationsService.submitDecision(recommendation.id, {
        decision: 'accepted',
        adjustments,
        note: adjustmentNote,
      });
      setRecommendation(updated || { ...recommendation, status: 'accepted' });
      setIsEditing(false);
      setFeedback({
        type: 'accepted',
        message: 'Confirmed: Your weekly study schedule has been updated with the approved changes.',
      });
      return true;
    } catch (err) {
      setActionError(
        err?.message || 'Unable to apply this recommendation right now. Your schedule remains unchanged.'
      );
      return false;
    } finally {
      setIsSubmitting(false);
    }
  }, [recommendation, isSubmitting, adjustments, adjustmentNote]);

  const dismissRecommendation = useCallback(async () => {
    if (!recommendation || isSubmitting || recommendation.status !== 'pending') return false;
    setIsSubmitting(true);
    setActionError(null);
    setFeedback(null);

    try {
      const updated = await recommendationsService.submitDecision(recommendation.id, {
        decision: 'dismissed',
        note: adjustmentNote,
      });
      setRecommendation(updated || { ...recommendation, status: 'dismissed' });
      setIsEditing(false);
      setFeedback({
        type: 'dismissed',
        message: 'Recommendation dismissed. Your saved study schedule remains unchanged.',
      });
      return true;
    } catch (err) {
      setActionError(
        err?.message || 'Unable to dismiss this recommendation right now. Please try again.'
      );
      return false;
    } finally {
      setIsSubmitting(false);
    }
  }, [recommendation, isSubmitting, adjustmentNote]);

  return {
    recommendation,
    enrichedRelatedItems,
    adjustments,
    adjustmentNote,
    isEditing,
    isLoading,
    loadError,
    isSubmitting,
    feedback,
    actionError,
    setIsEditing,
    setAdjustmentNote,
    updateAdjustment,
    clearActionError: () => setActionError(null),
    acceptRecommendation,
    dismissRecommendation,
    reloadRecommendation: loadRecommendation,
  };
}
