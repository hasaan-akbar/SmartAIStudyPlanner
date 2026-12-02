import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { emitDashboardInvalidate } from '../../dashboard/services/dashboardService';
import { subjectsService } from '../../subjects/services/subjectsService';
import {
  TASKS_INVALIDATE_EVENT,
  emitPlannerInvalidate,
  emitTasksInvalidate,
  tasksService,
} from '../services/tasksService';
import {
  DEFAULT_TASKS_PAGE_SIZE,
  computeTasksSummary,
  filterAndSortTasks,
  paginateTasks,
} from '../validations/taskValidation';

/**
 * Manages authenticated student task list retrieval, subject filter enrichment,
 * filtering, sorting, pagination, CRUD mutations, and Dashboard/Planner synchronization.
 */
export function useTasks() {
  const [tasks, setTasks] = useState([]);
  const [subjects, setSubjects] = useState([]);

  const [statusTab, setStatusTabState] = useState('all');
  const [searchQuery, setSearchQueryState] = useState('');
  const [subjectFilter, setSubjectFilterState] = useState('all');
  const [priorityFilter, setPriorityFilterState] = useState('all');
  const [dueFilter, setDueFilterState] = useState('all');
  const [sortBy, setSortByState] = useState('due-asc');
  const [page, setPage] = useState(1);

  const [isLoading, setIsLoading] = useState(true);
  const [loadError, setLoadError] = useState(null);
  const [actionBusyId, setActionBusyId] = useState(null);
  const [feedback, setFeedback] = useState(null);

  const abortRef = useRef(null);

  const syncWorkspaceDependents = useCallback(() => {
    emitDashboardInvalidate();
    emitPlannerInvalidate();
    emitTasksInvalidate();
  }, []);

  const loadTasks = useCallback(async ({ silent = false } = {}) => {
    if (abortRef.current) {
      abortRef.current.abort();
    }
    const controller = new AbortController();
    abortRef.current = controller;

    if (!silent) {
      setIsLoading(true);
    }
    setLoadError(null);

    try {
      const [tasksRes, subjectsRes] = await Promise.allSettled([
        tasksService.listTasks({ signal: controller.signal }),
        subjectsService.listSubjects({ signal: controller.signal }),
      ]);

      if (controller.signal.aborted) return;

      if (subjectsRes.status === 'fulfilled' && Array.isArray(subjectsRes.value?.subjects)) {
        setSubjects(subjectsRes.value.subjects);
      }

      if (tasksRes.status === 'rejected') {
        const err = tasksRes.reason;
        if (err?.isCanceled) return;
        setLoadError({
          status: err?.status ?? 0,
          code: err?.code || 'TASKS_LOAD_FAILED',
          title: err?.title || 'Unable to load your tasks right now',
          message:
            err?.message ||
            'There was a temporary issue syncing your task list. Please try again in a moment.',
          requestId: err?.requestId || null,
        });
        return;
      }

      setTasks(Array.isArray(tasksRes.value) ? tasksRes.value : []);
      setLoadError(null);
    } finally {
      if (!controller.signal.aborted) {
        setIsLoading(false);
      }
    }
  }, []);

  useEffect(() => {
    loadTasks();
    return () => {
      if (abortRef.current) abortRef.current.abort();
    };
  }, [loadTasks]);

  useEffect(() => {
    const handleInvalidate = () => {
      loadTasks({ silent: true });
    };
    window.addEventListener(TASKS_INVALIDATE_EVENT, handleInvalidate);
    return () => window.removeEventListener(TASKS_INVALIDATE_EVENT, handleInvalidate);
  }, [loadTasks]);

  // Enrich tasks with subject code/name/color from the student's loaded subjects list
  const enrichedTasks = useMemo(() => {
    if (subjects.length === 0) return tasks;
    const byId = new Map(subjects.map((s) => [s.id, s]));
    return tasks.map((task) => {
      if (!task.subjectId) return task;
      const subj = byId.get(task.subjectId);
      if (!subj) return task;
      return {
        ...task,
        subjectCode: task.subjectCode || subj.code,
        subjectName: task.subjectName || subj.name,
        subjectLabel: task.subjectCode || subj.code || task.subjectName || subj.name,
        subjectColorHex: subj.colorHex,
      };
    });
  }, [tasks, subjects]);

  const subjectFilterOptions = useMemo(() => {
    const seen = new Map();
    for (const subj of subjects) {
      seen.set(subj.id, {
        value: subj.id,
        label: subj.code ? `${subj.code} · ${subj.name}` : subj.name,
      });
    }
    for (const task of enrichedTasks) {
      if (task.subjectId && !seen.has(task.subjectId)) {
        seen.set(task.subjectId, { value: task.subjectId, label: task.subjectLabel });
      }
    }
    return Array.from(seen.values());
  }, [subjects, enrichedTasks]);

  const createTask = useCallback(
    async (formValues) => {
      const created = await tasksService.createTask(formValues);
      if (created) {
        setTasks((prev) => [created, ...prev]);
        setLoadError(null);
      }
      setFeedback({
        type: 'success',
        title: 'Task created',
        message: `"${created?.title || formValues.title}" was added to your tasks.`,
      });
      syncWorkspaceDependents();
      return created;
    },
    [syncWorkspaceDependents]
  );

  const updateTask = useCallback(
    async (taskId, formValues) => {
      const updated = await tasksService.updateTask(taskId, formValues);
      if (updated) {
        setTasks((prev) => prev.map((t) => (t.id === taskId ? updated : t)));
      }
      setFeedback({
        type: 'success',
        title: 'Task updated',
        message: `Changes to "${updated?.title || formValues.title}" have been saved.`,
      });
      syncWorkspaceDependents();
      return updated;
    },
    [syncWorkspaceDependents]
  );

  const toggleTaskCompletion = useCallback(
    async (task) => {
      if (!task?.id) return;
      const nextStatus = task.isCompleted ? 'pending' : 'completed';
      setActionBusyId(task.id);
      setFeedback(null);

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
        syncWorkspaceDependents();
      } catch (err) {
        setFeedback({
          type: 'error',
          code: err?.code || 'TASK_UPDATE_FAILED',
          title: err?.title || 'Could not update task status',
          message:
            err?.message || `Unable to update "${task.title}" right now. Please try again.`,
        });
      } finally {
        setActionBusyId(null);
      }
    },
    [syncWorkspaceDependents]
  );

  const deleteTask = useCallback(
    async (task) => {
      if (!task?.id) return false;
      setActionBusyId(task.id);
      setFeedback(null);

      try {
        await tasksService.deleteTask(task.id);
        setTasks((prev) => prev.filter((item) => item.id !== task.id));
        setFeedback({
          type: 'success',
          title: 'Task deleted',
          message: `"${task.title}" has been permanently removed.`,
        });
        syncWorkspaceDependents();
        return true;
      } catch (err) {
        setFeedback({
          type: 'error',
          code: err?.code || 'TASK_DELETE_FAILED',
          title: err?.title || 'Could not delete task',
          message: err?.message || `Unable to delete "${task.title}". Please try again.`,
        });
        throw err;
      } finally {
        setActionBusyId(null);
      }
    },
    [syncWorkspaceDependents]
  );

  const setStatusTab = useCallback((val) => {
    setStatusTabState(val);
    setPage(1);
  }, []);

  const setSearchQuery = useCallback((val) => {
    setSearchQueryState(val);
    setPage(1);
  }, []);

  const setSubjectFilter = useCallback((val) => {
    setSubjectFilterState(val);
    setPage(1);
  }, []);

  const setPriorityFilter = useCallback((val) => {
    setPriorityFilterState(val);
    setPage(1);
  }, []);

  const setDueFilter = useCallback((val) => {
    setDueFilterState(val);
    setPage(1);
  }, []);

  const setSortBy = useCallback((val) => {
    setSortByState(val);
    setPage(1);
  }, []);

  const resetFilters = useCallback(() => {
    setStatusTabState('all');
    setSearchQueryState('');
    setSubjectFilterState('all');
    setPriorityFilterState('all');
    setDueFilterState('all');
    setSortByState('due-asc');
    setPage(1);
  }, []);

  const summary = useMemo(() => computeTasksSummary(enrichedTasks), [enrichedTasks]);

  const filteredTasks = useMemo(
    () =>
      filterAndSortTasks(enrichedTasks, {
        statusTab,
        subjectFilter,
        priorityFilter,
        dueFilter,
        searchQuery,
        sortBy,
      }),
    [enrichedTasks, statusTab, subjectFilter, priorityFilter, dueFilter, searchQuery, sortBy]
  );

  const pagination = useMemo(
    () => paginateTasks(filteredTasks, page, DEFAULT_TASKS_PAGE_SIZE),
    [filteredTasks, page]
  );

  const hasActiveFilters = Boolean(
    statusTab !== 'all' ||
      searchQuery.trim() ||
      subjectFilter !== 'all' ||
      priorityFilter !== 'all' ||
      dueFilter !== 'all'
  );

  return {
    tasks: enrichedTasks,
    subjects,
    subjectFilterOptions,
    filteredTasks,
    paginatedTasks: pagination.items,
    pagination,
    summary,
    statusTab,
    searchQuery,
    subjectFilter,
    priorityFilter,
    dueFilter,
    sortBy,
    hasActiveFilters,
    isLoading,
    loadError,
    actionBusyId,
    feedback,
    setStatusTab,
    setSearchQuery,
    setSubjectFilter,
    setPriorityFilter,
    setDueFilter,
    setSortBy,
    setPage,
    resetFilters,
    clearFeedback: () => setFeedback(null),
    reloadTasks: () => loadTasks({ silent: false }),
    createTask,
    updateTask,
    toggleTaskCompletion,
    deleteTask,
  };
}
