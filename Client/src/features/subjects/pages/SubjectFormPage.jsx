import { useCallback, useEffect, useState } from 'react';
import { Link, useLocation, useNavigate, useParams } from 'react-router-dom';
import { AUTH_ROUTES, WORKSPACE_ROUTES } from '../../../app/constants/routes';
import WorkspaceLayout from '../../../components/layout/WorkspaceLayout';
import { emitDashboardInvalidate } from '../../dashboard/services/dashboardService';
import SubjectActionConfirmModal from '../components/SubjectActionConfirmModal';
import SubjectForm from '../components/SubjectForm';
import { emitSubjectsInvalidate, subjectsService } from '../services/subjectsService';
import { formatLinkedRecordsSummary } from '../validations/subjectValidation';

function SubjectFormLoadingSkeleton() {
  return (
    <section
      className="bg-surface border border-border rounded-md p-6 sm:p-8 flex flex-col gap-6 animate-pulse"
      role="status"
      aria-live="polite"
      aria-label="Loading subject details"
    >
      <div className="flex items-start justify-between gap-4 pb-4 border-b border-border">
        <div className="flex flex-col gap-2 w-2/3">
          <div className="h-6 w-40 rounded bg-surface-subtle" />
          <div className="h-4 w-64 max-w-full rounded bg-surface-subtle" />
        </div>
        <div className="h-6 w-32 rounded-full bg-surface-subtle" />
      </div>
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="sm:col-span-2 h-10 rounded bg-surface-subtle" />
        <div className="h-10 rounded bg-surface-subtle" />
      </div>
      <div className="grid grid-cols-1 sm:grid-cols-12 gap-4">
        <div className="sm:col-span-7 h-10 rounded bg-surface-subtle" />
        <div className="sm:col-span-5 h-10 rounded bg-surface-subtle" />
      </div>
      <div className="h-24 rounded bg-surface-subtle" />
      <div className="flex justify-end gap-2.5 pt-4 border-t border-border">
        <div className="h-10 w-24 rounded bg-surface-subtle" />
        <div className="h-10 w-36 rounded bg-surface-subtle" />
      </div>
    </section>
  );
}

/**
 * Reusable Create / Edit Subject screen mounted at:
 * - /subjects/new        (Create mode)
 * - /subjects/:id/edit   (Edit mode)
 */
export default function SubjectFormPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const location = useLocation();

  const isEditMode = Boolean(id);
  const preloadedSubject =
    isEditMode && location.state?.subject && String(location.state.subject.id) === String(id)
      ? location.state.subject
      : null;
  const returnTo =
    typeof location.state?.from === 'string' && location.state.from.startsWith('/')
      ? location.state.from
      : WORKSPACE_ROUTES.SUBJECTS;

  const [subject, setSubject] = useState(preloadedSubject);
  const [existingSubjects, setExistingSubjects] = useState(() =>
    Array.isArray(location.state?.existingSubjects) ? location.state.existingSubjects : []
  );
  const [isLoading, setIsLoading] = useState(isEditMode && !preloadedSubject);
  const [loadError, setLoadError] = useState(null);
  const [confirmAction, setConfirmAction] = useState(null); // 'archive' | 'restore' | 'delete' | null
  const [reloadNonce, setReloadNonce] = useState(0);

  // Fetch authoritative subject details in Edit mode
  useEffect(() => {
    if (!isEditMode) return undefined;

    const controller = new AbortController();

    async function fetchSubject() {
      if (!preloadedSubject) {
        setIsLoading(true);
      }
      setLoadError(null);

      try {
        const fetched = await subjectsService.getSubject(id, { signal: controller.signal });
        if (controller.signal.aborted) return;
        if (!fetched) {
          setLoadError({
            status: 404,
            code: 'SUBJECT_NOT_FOUND',
            title: 'Subject not found',
            message: 'The requested subject could not be found or you do not have access to it.',
          });
          setSubject(null);
        } else {
          setSubject(fetched);
          setLoadError(null);
        }
      } catch (err) {
        if (err?.isCanceled || controller.signal.aborted) return;
        // If we already have preloaded subject state from MySubjectsPage and backend is offline,
        // keep showing the form honestly while surfacing errors on save; otherwise show load error.
        if (!preloadedSubject) {
          setLoadError({
            status: err?.status ?? 0,
            code: err?.code || 'SUBJECT_LOAD_FAILED',
            title: err?.title || 'Unable to load subject',
            message:
              err?.message ||
              'We could not retrieve this subject from the backend API. Please try again.',
            requestId: err?.requestId || null,
          });
        }
      } finally {
        if (!controller.signal.aborted) {
          setIsLoading(false);
        }
      }
    }

    fetchSubject();
    return () => controller.abort();
  }, [id, isEditMode, preloadedSubject, reloadNonce]);

  // Background fetch of existing subjects for proactive client-side duplicate detection
  useEffect(() => {
    if (existingSubjects.length > 0) return undefined;
    const controller = new AbortController();

    subjectsService
      .listSubjects({ signal: controller.signal })
      .then((res) => {
        if (!controller.signal.aborted && Array.isArray(res?.subjects)) {
          setExistingSubjects(res.subjects);
        }
      })
      .catch(() => {
        // Non-blocking: backend enforces uniqueness on save even if preload is unavailable
      });

    return () => controller.abort();
  }, [existingSubjects.length]);

  const handleSave = useCallback(
    async (formValues) => {
      if (isEditMode) {
        const updated = await subjectsService.updateSubject(id, formValues);
        emitSubjectsInvalidate();
        emitDashboardInvalidate();
        navigate(returnTo, {
          replace: true,
          state: {
            subjectFeedback: {
              type: 'success',
              title: 'Subject updated',
              message: `Saved "${updated?.name || formValues.name}" (${Number(
                updated?.targetHours ?? formValues.targetHours
              ).toFixed(1)} hrs/week).`,
            },
          },
        });
        return updated;
      }

      const created = await subjectsService.createSubject(formValues);
      emitSubjectsInvalidate();
      emitDashboardInvalidate();
      navigate(returnTo, {
        replace: true,
        state: {
          subjectFeedback: {
            type: 'success',
            title: 'Subject created',
            message: `Added "${created?.name || formValues.name}" (${Number(
              created?.targetHours ?? formValues.targetHours
            ).toFixed(1)} hrs/week) to your active courses.`,
          },
        },
      });
      return created;
    },
    [id, isEditMode, navigate, returnTo]
  );

  const handleConfirmLifecycleAction = useCallback(async () => {
    if (!subject || !confirmAction) return;

    if (confirmAction === 'delete') {
      await subjectsService.deleteSubject(subject.id);
      emitSubjectsInvalidate();
      emitDashboardInvalidate();
      navigate(WORKSPACE_ROUTES.SUBJECTS, {
        replace: true,
        state: {
          subjectFeedback: {
            type: 'success',
            title: 'Subject deleted',
            message: `"${subject.name}" has been permanently removed from your workspace.`,
          },
        },
      });
      return;
    }

    const nextArchived = confirmAction === 'archive';
    await subjectsService.toggleArchiveSubject(subject.id, nextArchived);
    emitSubjectsInvalidate();
    emitDashboardInvalidate();
    navigate(WORKSPACE_ROUTES.SUBJECTS, {
      replace: true,
      state: {
        subjectFeedback: {
          type: 'success',
          title: nextArchived ? 'Subject archived' : 'Subject restored',
          message: nextArchived
            ? `"${subject.name}" was archived. Linked history has been preserved.`
            : `"${subject.name}" was restored to your active subjects.`,
        },
      },
    });
  }, [confirmAction, navigate, subject]);

  const linkedRecords = formatLinkedRecordsSummary(subject);
  const pageTitle = isEditMode ? 'Edit Subject' : 'Add Subject';
  const pageSubtitle = isEditMode
    ? 'Update course details, weekly target hours, or archive status.'
    : 'Add a new course to track weekly target hours, tasks, and exams.';

  const breadcrumbNode = (
    <>
      <Link
        to={WORKSPACE_ROUTES.SUBJECTS}
        className="font-label text-label-md text-text-secondary hover:text-primary-navy whitespace-nowrap focus-visible:outline focus-visible:outline-2 focus-visible:outline-primary rounded"
      >
        My Subjects
      </Link>
      <span className="text-border" aria-hidden="true">
        /
      </span>
      <span
        id="breadcrumb-current"
        className="font-headline text-title-sm text-primary-navy truncate"
      >
        {pageTitle}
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
      {isLoading && <SubjectFormLoadingSkeleton />}

      {!isLoading && loadError && (
        <section
          className="bg-surface border border-border rounded-md p-8 flex flex-col items-center text-center gap-4"
          role="alert"
          aria-label="Subject load error"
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
              Back to My Subjects
            </Link>
          </div>
        </section>
      )}

      {!isLoading && !loadError && (
        <section
          className="bg-surface border border-border rounded-md p-6 sm:p-8 flex flex-col gap-6"
          aria-labelledby="form-page-title"
        >
          <header className="flex items-start justify-between gap-4 pb-4 border-b border-border flex-wrap">
            <div className="flex flex-col gap-1">
              <h1 id="form-page-title" className="font-headline text-headline-md text-primary-navy">
                {pageTitle}
              </h1>
              <p id="form-page-subtitle" className="font-body text-body-sm text-text-secondary">
                {pageSubtitle}
              </p>
            </div>
            {isEditMode && linkedRecords.compactPill && (
              <span
                id="linked-records-pill"
                className="px-2.5 py-1 rounded-full bg-soft-teal text-primary-navy font-label text-label-md whitespace-nowrap"
              >
                {linkedRecords.compactPill}
              </span>
            )}
          </header>

          <SubjectForm
            key={isEditMode ? `edit-${subject?.id ?? id}-${subject?.updatedAt ?? ''}` : 'create-new'}
            mode={isEditMode ? 'edit' : 'create'}
            initialSubject={subject}
            existingSubjects={existingSubjects}
            cancelTo={returnTo}
            onSubmit={handleSave}
            onRequestArchive={
              isEditMode && subject
                ? () => setConfirmAction(subject.archived ? 'restore' : 'archive')
                : null
            }
            onRequestDelete={isEditMode && subject ? () => setConfirmAction('delete') : null}
          />
        </section>
      )}

      {confirmAction && subject && (
        <SubjectActionConfirmModal
          key={`${confirmAction}-${subject.id}`}
          actionType={confirmAction}
          subject={subject}
          onClose={() => setConfirmAction(null)}
          onConfirm={handleConfirmLifecycleAction}
        />
      )}
    </WorkspaceLayout>
  );
}
