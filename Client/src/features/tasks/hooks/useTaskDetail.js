import { useCallback, useEffect, useRef, useState } from 'react';
import { emitDashboardInvalidate } from '../../dashboard/services/dashboardService';
import { emitSubjectsInvalidate, subjectsService } from '../../subjects/services/subjectsService';
import {
  TASKS_INVALIDATE_EVENT,
  emitPlannerInvalidate,
  emitTasksInvalidate,
  tasksService,
} from '../services/tasksService';

/**
 * Loads an authenticated student's task detail by route ID, enriches linked subject metadata,
 * handles status updates, subtask toggles, deletion, and cross-workspace synchronization.
 */
export function useTaskDetail(taskId) {
  const [task, setTask] = useState(null);
  const [subject, setSubject] = useState(null);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState(null);
  const [isMutatingStatus, setIsMutatingStatus] = useState(false);
  const [busySubtaskId, setBusySubtaskId] = useState(null);
  const [actionFeedback, setActionFeedback] = useState(null);

  const abortRef = useRef(null);

  const syncDependents = useCallback(() => {
    emitTasksInvalidate();
    emitDashboardInvalidate();
    emitPlannerInvalidate();
    emitSubjectsInvalidate();
  }, []);

  const loadTask = useCallback(
    async ({ silent = false } = {}) => {
      if (abortRef.current) {
        abortRef.current.abort();
      }

      const cleanId = String(taskId ?? '').trim();
      if (!cleanId) {
        setTask(null);
        setSubject(null);
        setIsLoading(false);
        setError({
          status: 404,
          code: 'TASK_NOT_FOUND',
          title: 'Task not found',
          message: 'No valid task identifier was provided.',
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
        const fetchedTask = await tasksService.getTask(cleanId, { signal: controller.signal });
        if (controller.signal.aborted) return;

        if (!fetchedTask) {
          setTask(null);
          setSubject(null);
          setError({
            status: 404,
            code: 'TASK_NOT_FOUND',
            title: 'Task not found',
            message: 'This task could not be found or is not accessible on your account.',
            requestId: null,
          });
          return;
        }

        setTask(fetchedTask);
        setError(null);

        // Fetch linked subject details when subjectId is present and full subject name/color isn't already embedded
        if (fetchedTask.subjectId) {
          try {
            const linkedSubject = await subjectsService.getSubject(fetchedTask.subjectId, {
              signal: controller.signal,
            });
            if (!controller.signal.aborted && linkedSubject) {
              setSubject(linkedSubject);
            }
          } catch {
            // Non-blocking: task detail still renders embedded subject code/label cleanly
          }
        } else {
          setSubject(null);
        }
      } catch (err) {
        if (err?.isCanceled || controller.signal.aborted) return;
        setTask(null);
        setSubject(null);
        setError({
          status: err?.status ?? 0,
          code: err?.code || 'TASK_LOAD_FAILED',
          title: err?.title || 'Unable to load task',
          message:
            err?.message ||
            'We could not retrieve this task from the backend API. Please try again.',
          requestId: err?.requestId || null,
        });
      } finally {
        if (!controller.signal.aborted) {
          setIsLoading(false);
        }
      }
    },
    [taskId]
  );

  useEffect(() => {
    loadTask();
    return () => {
      if (abortRef.current) abortRef.current.abort();
    };
  }, [loadTask]);

  useEffect(() => {
    const handleInvalidate = () => {
      loadTask({ silent: true });
    };
    window.addEventListener(TASKS_INVALIDATE_EVENT, handleInvalidate);
    return () => window.removeEventListener(TASKS_INVALIDATE_EVENT, handleInvalidate);
  }, [loadTask]);

  const updateStatus = useCallback(
    async (nextStatus) => {
      if (!task?.id || isMutatingStatus) return null;
      setIsMutatingStatus(true);
      setActionFeedback(null);

      try {
        const updated = await tasksService.updateTaskStatus(task.id, nextStatus);
        setTask((prev) =>
          updated
            ? { ...prev, ...updated, sessions: updated.sessions.length ? updated.sessions : prev.sessions }
            : {
                ...prev,
                status: nextStatus,
                isCompleted: nextStatus === 'completed',
                completedAt: nextStatus === 'completed' ? new Date().toISOString() : null,
              }
        );
        syncDependents();
        setActionFeedback({
          type: 'success',
          title: nextStatus === 'completed' ? 'Task marked as completed' : 'Task status updated',
          message:
            nextStatus === 'completed'
              ? `"${task.title}" has been marked complete and synced with your dashboard.`
              : `"${task.title}" status updated to ${nextStatus === 'in_progress' ? 'In Progress' : 'Pending'}.`,
        });
        return updated;
      } catch (err) {
        setActionFeedback({
          type: 'error',
          title: err?.title || 'Could not update task status',
          message: err?.message || 'Unable to update this task status right now. Please try again.',
        });
        return null;
      } finally {
        setIsMutatingStatus(false);
      }
    },
    [isMutatingStatus, syncDependents, task]
  );

  const toggleSubtask = useCallback(
    async (subtaskId) => {
      if (!task?.id || busySubtaskId) return;
      const nextSubtasks = (task.subtasks || []).map((st) =>
        st.id === subtaskId ? { ...st, isCompleted: !st.isCompleted } : st
      );

      setBusySubtaskId(subtaskId);
      setActionFeedback(null);

      try {
        const updated = await tasksService.updateTask(task.id, {
          title: task.title,
          description: task.description,
          subjectId: task.subjectId,
          priority: task.priority,
          dueAt: task.dueAt,
          estimatedMinutes: task.estimatedMinutes || 60,
          status: task.status,
          subtasks: nextSubtasks,
        });
        setTask((prev) =>
          updated
            ? { ...prev, ...updated, subtasks: updated.subtasks.length ? updated.subtasks : nextSubtasks }
            : { ...prev, subtasks: nextSubtasks }
        );
        syncDependents();
      } catch (err) {
        setActionFeedback({
          type: 'error',
          title: err?.title || 'Could not update subtask',
          message: err?.message || 'Unable to save your subtask change right now. Please try again.',
        });
      } finally {
        setBusySubtaskId(null);
      }
    },
    [busySubtaskId, syncDependents, task]
  );

  const deleteTask = useCallback(async () => {
    if (!task?.id) return false;
    await tasksService.deleteTask(task.id);
    syncDependents();
    return true;
  }, [syncDependents, task]);

  return {
    task,
    subject,
    isLoading,
    error,
    isMutatingStatus,
    busySubtaskId,
    actionFeedback,
    clearActionFeedback: () => setActionFeedback(null),
    reload: () => loadTask({ silent: false }),
    updateStatus,
    toggleSubtask,
    deleteTask,
  };
}
