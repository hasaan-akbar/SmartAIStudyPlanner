import { useCallback, useEffect, useState } from 'react';
import { Link, useLocation, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { AUTH_ROUTES, WORKSPACE_ROUTES } from '../../../app/constants/routes';
import WorkspaceLayout from '../../../components/layout/WorkspaceLayout';
import { emitDashboardInvalidate } from '../../dashboard/services/dashboardService';
import { emitSubjectsInvalidate, subjectsService } from '../../subjects/services/subjectsService';
import { emitPlannerInvalidate } from '../../tasks/services/tasksService';
import ExamForm from '../components/ExamForm';
import {
  emitCalendarInvalidate,
  emitExamsInvalidate,
  examsService,
} from '../services/examsService';

function ExamFormLoadingSkeleton() {
  return (
    <section
      className="bg-surface border border-border rounded-md p-6 sm:p-8 flex flex-col gap-6 animate-pulse"
      role="status"
      aria-live="polite"
      aria-label="Loading examination details"
    >
      <div className="flex flex-col gap-2 pb-4 border-b border-border">
        <div className="h-6 w-44 rounded bg-surface-subtle" />
        <div className="h-4 w-72 max-w-full rounded bg-surface-subtle" />
      </div>
      <div className="flex flex-col gap-4">
        <div className="h-10 rounded bg-surface-subtle" />
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div className="h-10 rounded bg-surface-subtle" />
          <div className="h-10 rounded bg-surface-subtle" />
        </div>
      </div>
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-4 border-t border-border">
        <div className="h-10 rounded bg-surface-subtle" />
        <div className="h-10 rounded bg-surface-subtle" />
      </div>
      <div className="flex justify-end gap-3 pt-4 border-t border-border">
        <div className="h-10 w-24 rounded bg-surface-subtle" />
        <div className="h-10 w-32 rounded bg-surface-subtle" />
      </div>
    </section>
  );
}

/**
 * Reusable Create / Edit Examination screen mounted at:
 * - /exams/new        (Create mode, supports ?subjectId=... pre-selection)
 * - /exams/:id/edit   (Edit mode)
 */
export default function ExamFormPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const location = useLocation();
  const [searchParams] = useSearchParams();

  const isEditMode = Boolean(id);
  const querySubjectId = searchParams.get('subjectId') ?? '';

  const preloadedExam =
    isEditMode && location.state?.exam && String(location.state.exam.id) === String(id)
      ? location.state.exam
      : null;

  const returnTo =
    typeof location.state?.from === 'string' && location.state.from.startsWith('/')
      ? location.state.from
      : querySubjectId
        ? `${WORKSPACE_ROUTES.SUBJECTS}/${encodeURIComponent(querySubjectId)}`
        : WORKSPACE_ROUTES.EXAMS;

  const [exam, setExam] = useState(preloadedExam);
  const [subjects, setSubjects] = useState(() =>
    Array.isArray(location.state?.subjects) ? location.state.subjects : []
  );
  const [existingExams, setExistingExams] = useState(() =>
    Array.isArray(location.state?.existingExams) ? location.state.existingExams : []
  );
  const [isLoading, setIsLoading] = useState(isEditMode && !preloadedExam);
  const [loadError, setLoadError] = useState(null);
  const [reloadNonce, setReloadNonce] = useState(0);

  // Hydrate authoritative exam in Edit mode
  useEffect(() => {
    if (!isEditMode) return undefined;
    const controller = new AbortController();

    async function fetchExam() {
      if (!preloadedExam) setIsLoading(true);
      setLoadError(null);

      try {
        const fetched = await examsService.getExam(id, { signal: controller.signal });
        if (controller.signal.aborted) return;
        if (!fetched) {
          setLoadError({
            status: 404,
            code: 'EXAM_NOT_FOUND',
            title: 'Examination not found',
            message:
              'The requested examination could not be found or does not belong to your account.',
          });
          setExam(null);
        } else {
          setExam(fetched);
          setLoadError(null);
        }
      } catch (err) {
        if (err?.isCanceled || controller.signal.aborted) return;
        if (!preloadedExam) {
          setLoadError({
            status: err?.status ?? 0,
            code: err?.code || 'EXAM_LOAD_FAILED',
            title: err?.title || 'Unable to load examination',
            message:
              err?.message ||
              'We could not retrieve this examination from the backend API. Please try again.',
            requestId: err?.requestId || null,
          });
        }
      } finally {
        if (!controller.signal.aborted) {
          setIsLoading(false);
        }
      }
    }

    fetchExam();
    return () => controller.abort();
  }, [id, isEditMode, preloadedExam, reloadNonce]);

  // Background preload of available student subjects and existing exams for duplicate prevention
  useEffect(() => {
    const controller = new AbortController();

    if (subjects.length === 0) {
      subjectsService
        .listSubjects({ signal: controller.signal })
        .then((res) => {
          if (!controller.signal.aborted && Array.isArray(res?.subjects)) {
            setSubjects(res.subjects.filter((s) => !s.archived));
          }
        })
        .catch(() => {
          // Non-blocking: exam can still be created if subjects endpoint is offline
        });
    }

    if (existingExams.length === 0) {
      examsService
        .listExams({ signal: controller.signal })
        .then((list) => {
          if (!controller.signal.aborted && Array.isArray(list)) {
            setExistingExams(list);
          }
        })
        .catch(() => {
          // Non-blocking: backend enforces uniqueness on save
        });
    }

    return () => controller.abort();
  }, [subjects.length, existingExams.length]);

  const handleSave = useCallback(
    async (formValues) => {
      if (isEditMode) {
        const updated = await examsService.updateExam(id, formValues);
        emitExamsInvalidate();
        emitDashboardInvalidate();
        emitCalendarInvalidate();
        emitPlannerInvalidate();
        emitSubjectsInvalidate();
        navigate(returnTo, {
          replace: true,
          state: {
            examFeedback: {
              type: 'success',
              title: 'Examination updated',
              message: `Saved changes to "${updated?.title || formValues.title}".`,
            },
          },
        });
        return updated;
      }

      const created = await examsService.createExam(formValues);
      emitExamsInvalidate();
      emitDashboardInvalidate();
      emitCalendarInvalidate();
      emitPlannerInvalidate();
      emitSubjectsInvalidate();
      navigate(returnTo, {
        replace: true,
        state: {
          examFeedback: {
            type: 'success',
            title: 'Examination scheduled',
            message: `"${created?.title || formValues.title}" has been added and synced across your dashboard and calendar.`,
          },
        },
      });
      return created;
    },
    [id, isEditMode, navigate, returnTo]
  );

  const pageTitle = isEditMode ? 'Edit Examination' : 'Add Examination';
  const breadcrumbLabel = isEditMode ? 'Edit Exam' : 'New Exam';
  const pageSubtitle = isEditMode
    ? 'Update examination schedule, location, importance, and syllabus topics.'
    : 'Schedule an upcoming midterm, quiz, or final exam—or log a past exam record.';

  const breadcrumbNode = (
    <>
      <Link
        to={WORKSPACE_ROUTES.EXAMS}
        className="font-label text-label-md text-text-secondary hover:text-primary-navy whitespace-nowrap focus-visible:outline focus-visible:outline-2 focus-visible:outline-primary rounded"
      >
        Exams
      </Link>
      <span className="text-border" aria-hidden="true">
        /
      </span>
      <span id="breadcrumb-current" className="font-headline text-title-sm text-primary-navy truncate">
        {breadcrumbLabel}
      </span>
    </>
  );

  const isUnauthorized = loadError?.code === 'UNAUTHORIZED' || loadError?.status === 401;

  return (
    <WorkspaceLayout
      pageTitle={pageTitle}
      breadcrumb={breadcrumbNode}
      mainClassName="max-w-2xl px-4 sm:px-6 lg:px-8 py-8 gap-6"
    >
      {isLoading && <ExamFormLoadingSkeleton />}

      {!isLoading && loadError && (
        <section
          className="bg-surface border border-border rounded-md p-8 flex flex-col items-center text-center gap-4"
          role="alert"
          aria-label="Exam load error"
        >
          <span className="w-12 h-12 rounded-full bg-soft-red text-error flex items-center justify-center">
            <span className="material-symbols-outlined text-[24px]" aria-hidden="true">
              cloud_off
            </span>
          </span>
          <div className="flex flex-col gap-1.5 max-w-md">
            <h1 className="font-headline text-headline-sm text-primary-navy">
              {loadError.title}
            </h1>
            <p className="font-body text-body-sm text-text-secondary text-pretty">
              {loadError.message}
            </p>
            {loadError.requestId && (
              <p className="font-label text-label-sm text-text-muted tabular-nums">
                Reference ID: {loadError.requestId}
              </p>
            )}
          </div>
          <div className="flex flex-wrap items-center justify-center gap-2.5 pt-1">
            {isUnauthorized ? (
              <Link
                to={AUTH_ROUTES.LOGIN}
                className="h-9 px-4 rounded bg-primary text-on-primary hover:bg-primary-navy font-label text-label-md inline-flex items-center"
              >
                Sign in again
              </Link>
            ) : (
              <button
                type="button"
                onClick={() => setReloadNonce((n) => n + 1)}
                className="h-9 px-4 rounded bg-primary text-on-primary hover:bg-primary-navy font-label text-label-md inline-flex items-center gap-1.5 cursor-pointer"
              >
                <span className="material-symbols-outlined text-[16px]" aria-hidden="true">
                  refresh
                </span>
                <span>Retry</span>
              </button>
            )}
            <Link
              to={returnTo}
              className="h-9 px-4 rounded bg-surface border border-border text-primary-navy hover:bg-surface-subtle font-label text-label-md inline-flex items-center"
            >
              Back to Exams
            </Link>
          </div>
        </section>
      )}

      {!isLoading && !loadError && (
        <section
          className="bg-surface border border-border rounded-md p-6 sm:p-8 flex flex-col gap-6"
          aria-labelledby="exam-form-heading"
        >
          <header className="flex flex-col gap-1 pb-4 border-b border-border">
            <h1 id="exam-form-heading" className="font-headline text-headline-md text-primary-navy">
              {pageTitle}
            </h1>
            <p id="exam-form-subtitle" className="font-body text-body-sm text-text-secondary">
              {pageSubtitle}
            </p>
          </header>

          <ExamForm
            key={isEditMode ? `edit-${exam?.id ?? id}-${exam?.updatedAt ?? ''}` : `create-${querySubjectId}`}
            mode={isEditMode ? 'edit' : 'create'}
            initialExam={exam}
            defaultSubjectId={querySubjectId}
            subjects={subjects}
            existingExams={existingExams}
            cancelTo={returnTo}
            onSubmit={handleSave}
          />
        </section>
      )}
    </WorkspaceLayout>
  );
}
