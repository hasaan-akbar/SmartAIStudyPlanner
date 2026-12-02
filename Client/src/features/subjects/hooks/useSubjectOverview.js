import { useCallback, useEffect, useRef, useState } from 'react';
import { emitDashboardInvalidate } from '../../dashboard/services/dashboardService';
import { tasksService } from '../../tasks/services/tasksService';
import { SUBJECTS_INVALIDATE_EVENT, subjectsService } from '../services/subjectsService';

/**
 * Loads an authenticated student's subject overview via existing subjectsService and tasksService.
 * Handles missing/unauthorized subject IDs and honest task status toggles.
 */
export function useSubjectOverview(subjectId) {
  const [overview, setOverview] = useState(null);
  const [tasks, setTasks] = useState([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState(null);
  const [taskBusyId, setTaskBusyId] = useState(null);
  const [taskActionError, setTaskActionError] = useState('');

  const abortRef = useRef(null);

  const loadOverview = useCallback(
    async ({ silent = false } = {}) => {
      if (abortRef.current) {
        abortRef.current.abort();
      }

      const cleanId = String(subjectId ?? '').trim();
      if (!cleanId) {
        setOverview(null);
        setTasks([]);
        setIsLoading(false);
        setError({
          status: 404,
          code: 'SUBJECT_NOT_FOUND',
          title: 'Subject not found',
          message: 'No valid subject identifier was provided.',
          requestId: null,
        });
        return;
      }

      const controller = new AbortController();
      abortRef.current = controller;

      if (!silent) {
        setIsLoading(true);
      }
      setError(null);

      try {
        const [overviewResult, tasksResult] = await Promise.allSettled([
          subjectsService.getSubjectOverview(cleanId, { signal: controller.signal }),
          tasksService.listTasks({ subjectId: cleanId, signal: controller.signal }),
        ]);

        if (controller.signal.aborted) return;

        if (overviewResult.status === 'rejected') {
          const err = overviewResult.reason;
          if (err?.isCanceled) return;
          setOverview(null);
          setTasks([]);
          setError({
            status: err?.status ?? 0,
            code: err?.code || 'SUBJECT_LOAD_FAILED',
            title: err?.title || 'Unable to load subject',
            message:
              err?.message ||
              'We could not retrieve this subject from the backend API. Please try again.',
            requestId: err?.requestId || null,
          });
          return;
        }

        const resolvedOverview = overviewResult.value;
        if (!resolvedOverview) {
          setOverview(null);
          setTasks([]);
          setError({
            status: 404,
            code: 'SUBJECT_NOT_FOUND',
            title: 'Subject not found',
            message: 'The requested subject could not be found or is not accessible on your account.',
            requestId: null,
          });
          return;
        }

        // Prefer dedicated tasks endpoint results when available; fall back to embedded subject tasks
        const resolvedTasks =
          tasksResult.status === 'fulfilled' && Array.isArray(tasksResult.value)
            ? tasksResult.value
            : resolvedOverview.tasks;

        setOverview(resolvedOverview);
        setTasks(resolvedTasks);
        setError(null);
      } finally {
        if (!controller.signal.aborted) {
          setIsLoading(false);
        }
      }
    },
    [subjectId]
  );

  useEffect(() => {
    loadOverview();
    return () => {
      if (abortRef.current) abortRef.current.abort();
    };
  }, [loadOverview]);

  useEffect(() => {
    const handleInvalidate = () => {
      loadOverview({ silent: true });
    };
    window.addEventListener(SUBJECTS_INVALIDATE_EVENT, handleInvalidate);
    return () => window.removeEventListener(SUBJECTS_INVALIDATE_EVENT, handleInvalidate);
  }, [loadOverview]);

  const toggleTaskCompletion = useCallback(async (task) => {
    if (!task?.id) return;
    const nextStatus = task.isCompleted ? 'pending' : 'completed';
    setTaskBusyId(task.id);
    setTaskActionError('');

    try {
      const updated = await tasksService.updateTaskStatus(task.id, nextStatus);
      setTasks((prev) =>
        prev.map((item) =>
          item.id === task.id
            ? updated || {
                ...item,
                status: nextStatus,
                isCompleted: nextStatus === 'completed',
                isOverdue: false,
              }
            : item
        )
      );
      emitDashboardInvalidate();
    } catch (err) {
      setTaskActionError(
        err?.message || `Could not update "${task.title}" status right now. Please try again.`
      );
    } finally {
      setTaskBusyId(null);
    }
  }, []);

  return {
    overview,
    tasks,
    isLoading,
    error,
    taskBusyId,
    taskActionError,
    clearTaskActionError: () => setTaskActionError(''),
    reload: () => loadOverview({ silent: false }),
    toggleTaskCompletion,
  };
}
