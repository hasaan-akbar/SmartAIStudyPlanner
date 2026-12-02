import { useCallback, useEffect, useState } from 'react';
import { Link, useLocation, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { AUTH_ROUTES, WORKSPACE_ROUTES } from '../../../app/constants/routes';
import WorkspaceLayout from '../../../components/layout/WorkspaceLayout';
import { emitDashboardInvalidate } from '../../dashboard/services/dashboardService';
import { emitSubjectsInvalidate, subjectsService } from '../../subjects/services/subjectsService';
import TaskForm from '../components/TaskForm';
import UnsavedChangesModal from '../components/UnsavedChangesModal';
import {
  emitPlannerInvalidate,
  emitTasksInvalidate,
  tasksService,
} from '../services/tasksService';

function TaskFormLoadingSkeleton() {
  return (
    <section
      className="bg-surface border border-border rounded-md p-6 sm:p-8 flex flex-col gap-6 animate-pulse"
      role="status"
      aria-live="polite"
      aria-label="Loading task details"
    >
      <div className="flex flex-col gap-2 pb-4 border-b border-border">
        <div className="h-6 w-36 rounded bg-surface-subtle" />
        <div className="h-4 w-72 max-w-full rounded bg-surface-subtle" />
      </div>
      <div className="flex flex-col gap-4">
        <div className="h-10 rounded bg-surface-subtle" />
        <div className="h-10 rounded bg-surface-subtle" />
        <div className="h-24 rounded bg-surface-subtle" />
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
 * Reusable Create / Edit Task screen mounted at:
 * - /tasks/new        (Create mode, supports ?subjectId=... pre-selection)
 * - /tasks/:id/edit   (Edit mode)
 */
export default function TaskFormPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const location = useLocation();
  const [searchParams] = useSearchParams();

  const isEditMode = Boolean(id);
  const querySubjectId = searchParams.get('subjectId') ?? '';

  const preloadedTask =
    isEditMode && location.state?.task && String(location.state.task.id) === String(id)
      ? location.state.task
      : null;

  const returnTo =
    typeof location.state?.from === 'string' && location.state.from.startsWith('/')
      ? location.state.from
      : querySubjectId
        ? `${WORKSPACE_ROUTES.SUBJECTS}/${encodeURIComponent(querySubjectId)}`
        : WORKSPACE_ROUTES.TASKS;

  const [task, setTask] = useState(preloadedTask);
  const [subjects, setSubjects] = useState(() =>
    Array.isArray(location.state?.subjects) ? location.state.subjects : []
  );
  const [existingTasks, setExistingTasks] = useState(() =>
    Array.isArray(location.state?.existingTasks) ? location.state.existingTasks : []
  );

  const [isLoading, setIsLoading] = useState(isEditMode && !preloadedTask);
  const [loadError, setLoadError] = useState(null);
  const [isDirty, setIsDirty] = useState(false);
  const [pendingLeaveTarget, setPendingLeaveTarget] = useState(null);
  const [reloadNonce, setReloadNonce] = useState(0);

  // Load authoritative task in edit mode
  useEffect(() => {
    if (!isEditMode) return undefined;
    const controller = new AbortController();

    async function fetchTask() {
      if (!preloadedTask) setIsLoading(true);
      setLoadError(null);

      try {
        const fetched = await tasksService.getTask(id, { signal: controller.signal });
        if (controller.signal.aborted) return;
        if (!fetched) {
          setLoadError({
            status: 404,
            code: 'TASK_NOT_FOUND',
            title: 'Task not found',
            message: 'The requested task could not be found or does not belong to your account.',
          });
          setTask(null);
        } else {
          setTask(fetched);
          setLoadError(null);
        }
      } catch (err) {
        if (err?.isCanceled || controller.signal.aborted) return;
        if (!preloadedTask) {
          setLoadError({
            status: err?.status ?? 0,
            code: err?.code || 'TASK_LOAD_FAILED',
            title: err?.title || 'Unable to load task',
            message:
              err?.message ||
              'We could not retrieve this task from the backend API. Please try again.',
            requestId: err?.requestId || null,
          });
        }
      } finally {
        if (!controller.signal.aborted) {
          setIsLoading(false);
        }
      }
    }

    fetchTask();
    return () => controller.abort();
  }, [id, isEditMode, preloadedTask, reloadNonce]);

  // Load available student subjects & existing tasks for subject selection and duplicate checks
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
          // Non-blocking: task can still be saved as General if subjects endpoint is offline
        });
    }

    if (existingTasks.length === 0) {
      tasksService
        .listTasks({ signal: controller.signal })
        .then((list) => {
          if (!controller.signal.aborted && Array.isArray(list)) {
            setExistingTasks(list);
          }
        })
        .catch(() => {
          // Non-blocking: backend enforces uniqueness on save
        });
    }

    return () => controller.abort();
  }, [subjects.length, existingTasks.length]);

  const attemptNavigate = useCallback(
    (targetPath) => {
      if (isDirty) {
        setPendingLeaveTarget(targetPath);
        return;
      }
      navigate(targetPath);
    },
    [isDirty, navigate]
  );

  const handleSave = useCallback(
    async (formValues) => {
      if (isEditMode) {
        const updated = await tasksService.updateTask(id, formValues);
        emitTasksInvalidate();
        emitDashboardInvalidate();
        emitPlannerInvalidate();
        emitSubjectsInvalidate();
        navigate(returnTo, {
          replace: true,
          state: {
            taskFeedback: {
              type: 'success',
              title: 'Task updated',
              message: `Saved changes to "${updated?.title || formValues.title}".`,
            },
          },
        });
        return updated;
      }

      const created = await tasksService.createTask(formValues);
      emitTasksInvalidate();
      emitDashboardInvalidate();
      emitPlannerInvalidate();
      emitSubjectsInvalidate();
      navigate(returnTo, {
        replace: true,
        state: {
          taskFeedback: {
            type: 'success',
            title: 'Task created',
            message: `"${created?.title || formValues.title}" has been added to your tasks.`,
          },
        },
      });
      return created;
    },
    [id, isEditMode, navigate, returnTo]
  );

  const pageTitle = isEditMode ? 'Edit Task' : 'Add Task';
  const breadcrumbLabel = isEditMode ? 'Edit Task' : 'New Task';
  const pageSubtitle = isEditMode
    ? 'Update assignment details, due date, estimated duration, or subtasks.'
    : 'Create a new assignment or study task linked to one of your subjects.';

  const breadcrumbNode = (
    <>
      <button
        id="breadcrumb-tasks-link"
        type="button"
        onClick={() => attemptNavigate(WORKSPACE_ROUTES.TASKS)}
        className="font-label text-label-md text-text-secondary hover:text-primary-navy whitespace-nowrap cursor-pointer focus-visible:outline focus-visible:outline-2 focus-visible:outline-primary rounded"
      >
        Tasks
      </button>
      <span className="text-border" aria-hidden="true">
        /
      </span>
      <span id="breadcrumb-current" className="font-headline text-title-sm text-primary-navy truncate">
        {breadcrumbLabel}
      </span>
    </>
  );

  const headerActions = isDirty ? (
    <span
      id="unsaved-pill"
      className="px-2.5 py-1 rounded-full bg-soft-amber text-on-soft-amber font-label text-label-md whitespace-nowrap"
    >
      Unsaved changes
    </span>
  ) : null;

  const isUnauthorized = loadError?.code === 'UNAUTHORIZED' || loadError?.status === 401;

  return (
    <WorkspaceLayout
      pageTitle={pageTitle}
      breadcrumb={breadcrumbNode}
      headerActions={headerActions}
      mainClassName="max-w-2xl px-4 sm:px-6 lg:px-8 py-8 gap-6"
    >
      {isLoading && <TaskFormLoadingSkeleton />}

      {!isLoading && loadError && (
        <section
          className="bg-surface border border-border rounded-md p-8 flex flex-col items-center text-center gap-4"
          role="alert"
          aria-label="Task load error"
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
              Back to Tasks
            </Link>
          </div>
        </section>
      )}

      {!isLoading && !loadError && (
        <section
          className="bg-surface border border-border rounded-md p-6 sm:p-8 flex flex-col gap-6"
          aria-labelledby="task-form-heading"
        >
          <header className="flex flex-col gap-1 pb-4 border-b border-border">
            <h1 id="task-form-heading" className="font-headline text-headline-md text-primary-navy">
              {pageTitle}
            </h1>
            <p id="task-form-subtitle" className="font-body text-body-sm text-text-secondary">
              {pageSubtitle}
            </p>
          </header>

          <TaskForm
            key={isEditMode ? `edit-${task?.id ?? id}-${task?.updatedAt ?? ''}` : `create-${querySubjectId}`}
            mode={isEditMode ? 'edit' : 'create'}
            initialTask={task}
            defaultSubjectId={querySubjectId}
            subjects={subjects}
            existingTasks={existingTasks}
            onDirtyChange={setIsDirty}
            onCancel={() => attemptNavigate(returnTo)}
            onSubmit={handleSave}
          />
        </section>
      )}

      {pendingLeaveTarget && (
        <UnsavedChangesModal
          onKeepEditing={() => setPendingLeaveTarget(null)}
          onDiscard={() => {
            const target = pendingLeaveTarget;
            setPendingLeaveTarget(null);
            setIsDirty(false);
            navigate(target);
          }}
        />
      )}
    </WorkspaceLayout>
  );
}
