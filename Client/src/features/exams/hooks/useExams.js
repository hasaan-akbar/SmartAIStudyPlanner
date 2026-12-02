import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { emitDashboardInvalidate } from '../../dashboard/services/dashboardService';
import { emitSubjectsInvalidate, subjectsService } from '../../subjects/services/subjectsService';
import { emitPlannerInvalidate } from '../../tasks/services/tasksService';
import {
  EXAMS_INVALIDATE_EVENT,
  emitCalendarInvalidate,
  emitExamsInvalidate,
  examsService,
} from '../services/examsService';
import {
  computeExamsOverview,
  filterAndSortExams,
} from '../validations/examValidation';

/**
 * Manages authenticated student exams retrieval, subject enrichment, filtering,
 * CRUD actions, and synchronization with Dashboard, Calendar, Subjects, and AI Planner.
 */
export function useExams() {
  const [exams, setExams] = useState([]);
  const [subjects, setSubjects] = useState([]);

  const [subjectFilter, setSubjectFilter] = useState('all');
  const [rangeFilter, setRangeFilter] = useState('upcoming');
  const [searchQuery, setSearchQuery] = useState('');
  const [viewMode, setViewMode] = useState('list');

  const [isLoading, setIsLoading] = useState(true);
  const [loadError, setLoadError] = useState(null);
  const [actionBusyId, setActionBusyId] = useState(null);
  const [feedback, setFeedback] = useState(null);

  const abortRef = useRef(null);

  const syncWorkspaceDependents = useCallback(() => {
    emitExamsInvalidate();
    emitDashboardInvalidate();
    emitCalendarInvalidate();
    emitPlannerInvalidate();
    emitSubjectsInvalidate();
  }, []);

  const loadExams = useCallback(async ({ silent = false } = {}) => {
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
      const [examsRes, subjectsRes] = await Promise.allSettled([
        examsService.listExams({ signal: controller.signal }),
        subjectsService.listSubjects({ signal: controller.signal }),
      ]);

      if (controller.signal.aborted) return;

      if (subjectsRes.status === 'fulfilled' && Array.isArray(subjectsRes.value?.subjects)) {
        setSubjects(subjectsRes.value.subjects);
      }

      if (examsRes.status === 'rejected') {
        const err = examsRes.reason;
        if (err?.isCanceled) return;
        setLoadError({
          status: err?.status ?? 0,
          code: err?.code || 'EXAMS_LOAD_FAILED',
          title: err?.title || 'Unable to load examinations',
          message:
            err?.message ||
            'We could not retrieve your examinations from the backend API. Please try again.',
          requestId: err?.requestId || null,
        });
        return;
      }

      setExams(Array.isArray(examsRes.value) ? examsRes.value : []);
      setLoadError(null);
    } finally {
      if (!controller.signal.aborted) {
        setIsLoading(false);
      }
    }
  }, []);

  useEffect(() => {
    loadExams();
    return () => {
      if (abortRef.current) abortRef.current.abort();
    };
  }, [loadExams]);

  useEffect(() => {
    const handleInvalidate = () => {
      loadExams({ silent: true });
    };
    window.addEventListener(EXAMS_INVALIDATE_EVENT, handleInvalidate);
    return () => window.removeEventListener(EXAMS_INVALIDATE_EVENT, handleInvalidate);
  }, [loadExams]);

  const enrichedExams = useMemo(() => {
    if (subjects.length === 0) return exams;
    const byId = new Map(subjects.map((s) => [s.id, s]));
    return exams.map((exam) => {
      if (!exam.subjectId) return exam;
      const subj = byId.get(exam.subjectId);
      if (!subj) return exam;
      return {
        ...exam,
        subjectCode: exam.subjectCode || subj.code,
        subjectName: exam.subjectName || subj.name,
        subjectLabel: exam.subjectCode || subj.code || exam.subjectName || subj.name,
        subjectColorHex: subj.colorHex,
        prepDone: exam.prepDone !== null ? exam.prepDone : subj.topicsTotal > 0 ? subj.topicsDone : null,
        prepTotal:
          exam.prepTotal !== null ? exam.prepTotal : subj.topicsTotal > 0 ? subj.topicsTotal : null,
      };
    });
  }, [exams, subjects]);

  const subjectFilterOptions = useMemo(() => {
    const seen = new Map();
    for (const subj of subjects) {
      seen.set(subj.id, {
        value: subj.id,
        label: subj.code ? `${subj.code} · ${subj.name}` : subj.name,
      });
    }
    for (const ex of enrichedExams) {
      if (ex.subjectId && !seen.has(ex.subjectId)) {
        seen.set(ex.subjectId, { value: ex.subjectId, label: ex.subjectLabel });
      }
    }
    return Array.from(seen.values());
  }, [subjects, enrichedExams]);

  const createExam = useCallback(
    async (formValues) => {
      const created = await examsService.createExam(formValues);
      if (created) {
        setExams((prev) => [created, ...prev]);
        setLoadError(null);
      }
      setFeedback({
        type: 'success',
        title: 'Examination added',
        message: `"${created?.title || formValues.title}" has been added and synced with your planner.`,
      });
      syncWorkspaceDependents();
      return created;
    },
    [syncWorkspaceDependents]
  );

  const updateExam = useCallback(
    async (examId, formValues) => {
      const updated = await examsService.updateExam(examId, formValues);
      if (updated) {
        setExams((prev) => prev.map((ex) => (ex.id === examId ? updated : ex)));
      }
      setFeedback({
        type: 'success',
        title: 'Examination updated',
        message: `Changes to "${updated?.title || formValues.title}" have been saved.`,
      });
      syncWorkspaceDependents();
      return updated;
    },
    [syncWorkspaceDependents]
  );

  const deleteExam = useCallback(
    async (exam) => {
      if (!exam?.id) return false;
      setActionBusyId(exam.id);
      setFeedback(null);

      try {
        await examsService.deleteExam(exam.id);
        setExams((prev) => prev.filter((item) => item.id !== exam.id));
        setFeedback({
          type: 'success',
          title: 'Examination deleted',
          message: `"${exam.title}" has been removed from your calendar and planner.`,
        });
        syncWorkspaceDependents();
        return true;
      } catch (err) {
        setFeedback({
          type: 'error',
          title: err?.title || 'Could not delete examination',
          message: err?.message || `Unable to delete "${exam.title}". Please try again.`,
        });
        throw err;
      } finally {
        setActionBusyId(null);
      }
    },
    [syncWorkspaceDependents]
  );

  const overview = useMemo(() => computeExamsOverview(enrichedExams), [enrichedExams]);

  const filteredExams = useMemo(
    () => filterAndSortExams(enrichedExams, { subjectFilter, rangeFilter, searchQuery }),
    [enrichedExams, subjectFilter, rangeFilter, searchQuery]
  );

  const hasActiveFilters = Boolean(
    subjectFilter !== 'all' || rangeFilter !== 'upcoming' || searchQuery.trim()
  );

  const resetFilters = useCallback(() => {
    setSubjectFilter('all');
    setRangeFilter('upcoming');
    setSearchQuery('');
  }, []);

  return {
    exams: enrichedExams,
    filteredExams,
    subjects,
    subjectFilterOptions,
    overview,
    subjectFilter,
    rangeFilter,
    searchQuery,
    viewMode,
    hasActiveFilters,
    isLoading,
    loadError,
    actionBusyId,
    feedback,
    setSubjectFilter,
    setRangeFilter,
    setSearchQuery,
    setViewMode,
    resetFilters,
    clearFeedback: () => setFeedback(null),
    reloadExams: () => loadExams({ silent: false }),
    createExam,
    updateExam,
    deleteExam,
  };
}
