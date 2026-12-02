import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { emitDashboardInvalidate } from '../../dashboard/services/dashboardService';
import { SUBJECTS_INVALIDATE_EVENT, subjectsService } from '../services/subjectsService';
import {
  computeSubjectsSummary,
  filterSubjects,
} from '../validations/subjectValidation';

export function useSubjects() {
  const [subjects, setSubjects] = useState([]);
  const [quota, setQuota] = useState(null);
  const [statusFilter, setStatusFilter] = useState('active');
  const [searchQuery, setSearchQuery] = useState('');

  const [isLoading, setIsLoading] = useState(true);
  const [loadError, setLoadError] = useState(null);
  const [actionBusyId, setActionBusyId] = useState(null);
  const [feedback, setFeedback] = useState(null); // { type: 'success' | 'error', title, message, code }

  const abortRef = useRef(null);

  const loadSubjects = useCallback(async ({ silent = false } = {}) => {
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
      const result = await subjectsService.listSubjects({ signal: controller.signal });
      if (controller.signal.aborted) return;
      setSubjects(result.subjects);
      setQuota(result.quota);
      setLoadError(null);
    } catch (err) {
      if (err?.isCanceled || controller.signal.aborted) return;
      setLoadError({
        status: err?.status ?? 0,
        code: err?.code || 'SUBJECTS_LOAD_FAILED',
        title: err?.title || 'Unable to load subjects',
        message:
          err?.message ||
          'We could not retrieve your subjects right now. Please verify the backend server and try again.',
        requestId: err?.requestId || null,
      });
    } finally {
      if (!controller.signal.aborted) {
        setIsLoading(false);
      }
    }
  }, []);

  useEffect(() => {
    loadSubjects();
    return () => {
      if (abortRef.current) abortRef.current.abort();
    };
  }, [loadSubjects]);

  // Refresh subjects list automatically when another screen (e.g., SubjectFormPage) mutates subjects
  useEffect(() => {
    const handleInvalidate = () => {
      loadSubjects({ silent: true });
    };
    window.addEventListener(SUBJECTS_INVALIDATE_EVENT, handleInvalidate);
    return () => window.removeEventListener(SUBJECTS_INVALIDATE_EVENT, handleInvalidate);
  }, [loadSubjects]);

  const createSubject = useCallback(async (formValues) => {
    const created = await subjectsService.createSubject(formValues);
    if (created) {
      setSubjects((prev) => [created, ...prev]);
      setLoadError(null);
    }
    setStatusFilter('active');
    setFeedback({
      type: 'success',
      title: 'Subject added',
      message: `${created?.name || formValues.name} has been added to your active courses.`,
    });
    emitDashboardInvalidate();
    return created;
  }, []);

  const updateSubject = useCallback(async (subjectId, formValues) => {
    const updated = await subjectsService.updateSubject(subjectId, formValues);
    if (updated) {
      setSubjects((prev) => prev.map((item) => (item.id === subjectId ? updated : item)));
    }
    setFeedback({
      type: 'success',
      title: 'Subject updated',
      message: `${updated?.name || formValues.name} changes have been saved.`,
    });
    emitDashboardInvalidate();
    return updated;
  }, []);

  const toggleArchiveSubject = useCallback(async (subject) => {
    if (!subject?.id) return null;
    const nextArchived = !subject.archived;
    setActionBusyId(subject.id);
    setFeedback(null);

    try {
      const updated = await subjectsService.toggleArchiveSubject(subject.id, nextArchived);
      setSubjects((prev) =>
        prev.map((item) =>
          item.id === subject.id
            ? updated || { ...item, archived: nextArchived, status: nextArchived ? 'archived' : 'active' }
            : item
        )
      );
      setFeedback({
        type: 'success',
        title: nextArchived ? 'Subject archived' : 'Subject restored',
        message: nextArchived
          ? `${subject.name} was moved to Archived subjects.`
          : `${subject.name} was restored to Active subjects.`,
      });
      emitDashboardInvalidate();
      return updated;
    } catch (err) {
      setFeedback({
        type: 'error',
        code: err?.code || 'SUBJECT_UPDATE_FAILED',
        title: err?.title || 'Could not update subject status',
        message:
          err?.message ||
          `Unable to ${nextArchived ? 'archive' : 'restore'} ${subject.name}. Please try again.`,
      });
      return null;
    } finally {
      setActionBusyId(null);
    }
  }, []);

  const deleteSubject = useCallback(async (subject) => {
    if (!subject?.id) return false;
    setActionBusyId(subject.id);
    setFeedback(null);

    try {
      await subjectsService.deleteSubject(subject.id);
      setSubjects((prev) => prev.filter((item) => item.id !== subject.id));
      setFeedback({
        type: 'success',
        title: 'Subject deleted',
        message: `${subject.name} has been permanently removed.`,
      });
      emitDashboardInvalidate();
      return true;
    } catch (err) {
      setFeedback({
        type: 'error',
        code: err?.code || 'SUBJECT_DELETE_FAILED',
        title: err?.title || 'Could not delete subject',
        message:
          err?.message || `Unable to delete ${subject.name}. Please try again.`,
      });
      throw err;
    } finally {
      setActionBusyId(null);
    }
  }, []);

  const summary = useMemo(() => computeSubjectsSummary(subjects), [subjects]);

  const filteredSubjects = useMemo(
    () => filterSubjects(subjects, { statusFilter, searchQuery }),
    [subjects, statusFilter, searchQuery]
  );

  return {
    subjects,
    filteredSubjects,
    summary,
    quota,
    statusFilter,
    searchQuery,
    isLoading,
    loadError,
    actionBusyId,
    feedback,
    setStatusFilter,
    setSearchQuery,
    clearFeedback: () => setFeedback(null),
    reloadSubjects: () => loadSubjects({ silent: false }),
    createSubject,
    updateSubject,
    toggleArchiveSubject,
    deleteSubject,
  };
}
