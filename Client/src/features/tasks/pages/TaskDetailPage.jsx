import { useState } from 'react';
import { Link, useLocation, useNavigate, useParams } from 'react-router-dom';
import { WORKSPACE_ROUTES } from '../../../app/constants/routes';
import WorkspaceLayout from '../../../components/layout/WorkspaceLayout';
import DeleteTaskModal from '../components/DeleteTaskModal';
import {
  TaskDetailSidebar,
  TaskSessionsCard,
  TaskSubtasksCard,
} from '../components/TaskDetailPanels';
import { TaskDetailErrorState, TaskDetailSkeleton } from '../components/TaskDetailStates';
import { useTaskDetail } from '../hooks/useTaskDetail';
import {
  formatTaskDueDate,
  getStatusDisplayMeta,
} from '../validations/taskValidation';

export default function TaskDetailPage() {
  const { id } = useParams();
  const location = useLocation();
  const navigate = useNavigate();

  const [showDeleteModal, setShowDeleteModal] = useState(false);
  const [dismissedNavFeedback, setDismissedNavFeedback] = useState(false);

  const {
    task,
    subject,
    isLoading,
    error,
    isMutatingStatus,
    busySubtaskId,
    actionFeedback,
    clearActionFeedback,
    reload,
    updateStatus,
    toggleSubtask,
    deleteTask,
  } = useTaskDetail(id);

  const navFeedback =
    !dismissedNavFeedback && location.state?.taskFeedback
      ? location.state.taskFeedback
      : null;
  const activeFeedback = actionFeedback || navFeedback;

  const handleDismissFeedback = () => {
    clearActionFeedback();
    setDismissedNavFeedback(true);
    if (location.state?.taskFeedback) {
      navigate(location.pathname, { replace: true, state: null });
    }
  };

  const handleConfirmDelete = async () => {
    const taskTitle = task?.title || 'Task';
    await deleteTask();
    navigate(WORKSPACE_ROUTES.TASKS, {
      replace: true,
      state: {
        taskFeedback: {
          type: 'success',
          title: 'Task deleted',
          message: `"${taskTitle}" has been permanently removed from your workspace.`,
        },
      },
    });
  };

  const breadcrumbNode = (
    <>
      <Link
        to={WORKSPACE_ROUTES.TASKS}
        className="font-label text-label-md text-text-secondary hover:text-primary-navy whitespace-nowrap focus-visible:outline focus-visible:outline-2 focus-visible:outline-primary rounded"
      >
        Tasks
      </Link>
      <span className="text-border" aria-hidden="true">
        /
      </span>
      <span className="hidden sm:inline font-headline text-title-sm text-primary-navy truncate">
        {task?.title || 'Task Detail'}
      </span>
      <span className="sm:hidden font-headline text-title-sm text-primary-navy whitespace-nowrap">
        Task Detail
      </span>
    </>
  );

  const statusMeta = task ? getStatusDisplayMeta(task.status) : null;
  const isOverdue = Boolean(task && task.isOverdue && !task.isCompleted);

  const subjectPillLabel = subject
    ? subject.code
      ? `${subject.code} · ${subject.name}`
      : subject.name
    : task
      ? task.subjectCode && task.subjectName
        ? `${task.subjectCode} · ${task.subjectName}`
        : task.subjectLabel
      : '';
  const subjectDotColor = subject?.colorHex || task?.subjectColorHex || '#0F766E';

  return (
    <WorkspaceLayout
      pageTitle={task?.title || 'Task Detail'}
      breadcrumb={breadcrumbNode}
      mainClassName="max-w-[1120px] px-4 sm:px-6 lg:px-8 py-6 lg:py-8 gap-6"
    >
      {/* Feedback Banner */}
      {activeFeedback && (
        <div
          role={activeFeedback.type === 'error' ? 'alert' : 'status'}
          aria-live="polite"
          className={`rounded-md border px-4 py-3 flex items-start justify-between gap-3 ${
            activeFeedback.type === 'error'
              ? 'bg-soft-red/70 border-error/30 text-on-soft-red'
              : 'bg-soft-green/70 border-success/30 text-on-soft-green'
          }`}
        >
          <div className="flex items-start gap-2.5 min-w-0">
            <span className="material-symbols-outlined text-[18px] mt-0.5 shrink-0" aria-hidden="true">
              {activeFeedback.type === 'error' ? 'error' : 'check_circle'}
            </span>
            <div className="flex flex-col gap-0.5">
              <span className="font-label text-label-md">{activeFeedback.title}</span>
              <span className="font-body text-body-sm">{activeFeedback.message}</span>
            </div>
          </div>
          <button
            type="button"
            onClick={handleDismissFeedback}
            aria-label="Dismiss message"
            className="p-1 rounded hover:bg-primary-navy/10 cursor-pointer shrink-0"
          >
            <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
              close
            </span>
          </button>
        </div>
      )}

      {isLoading && <TaskDetailSkeleton />}

      {!isLoading && error && <TaskDetailErrorState error={error} onRetry={reload} />}

      {!isLoading && !error && task && (
        <>
          {/* Overdue Banner (SRS FR-TASK-04: flag without silently changing status) */}
          {isOverdue && (
            <div
              id="overdue-banner"
              className="p-3.5 rounded bg-soft-red text-on-soft-red flex items-center justify-between gap-3"
              role="alert"
            >
              <div className="flex items-center gap-2.5">
                <span className="material-symbols-outlined text-[18px] shrink-0" aria-hidden="true">
                  warning
                </span>
                <span className="font-body text-body-sm font-medium">
                  Overdue · Originally due {formatTaskDueDate(task.dueAt, task.dueLabel)}. Task
                  status remains {statusMeta.label} until completed.
                </span>
              </div>
            </div>
          )}

          {/* Completed Banner */}
          {task.isCompleted && (
            <div
              id="completed-banner"
              className="p-3.5 rounded bg-soft-green text-on-soft-green flex items-center justify-between gap-3"
              role="status"
            >
              <div className="flex items-center gap-2.5">
                <span className="material-symbols-outlined text-[18px] shrink-0" aria-hidden="true">
                  check_circle
                </span>
                <span className="font-body text-body-sm font-medium">
                  Completed
                  {task.completedAt
                    ? ` on ${formatTaskDueDate(task.completedAt, task.completedLabel)}`
                    : ''}
                  . You can reopen this task anytime if additional review is needed.
                </span>
              </div>
            </div>
          )}

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
            {/* Left Primary Content (8 cols) */}
            <div className="lg:col-span-8 flex flex-col gap-6">
              {/* Task Title & Description Card */}
              <section
                className="bg-surface border border-border rounded-md p-6 flex flex-col gap-4"
                aria-labelledby="task-detail-title"
              >
                <div className="flex items-center gap-2 flex-wrap">
                  {task.subjectId ? (
                    <Link
                      to={`${WORKSPACE_ROUTES.SUBJECTS}/${encodeURIComponent(task.subjectId)}`}
                      className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded bg-surface-subtle text-primary-navy hover:text-primary font-label text-label-md transition-colors duration-state-change"
                    >
                      <span
                        className="w-2 h-2 rounded-full inline-block shrink-0"
                        style={{ backgroundColor: subjectDotColor }}
                        aria-hidden="true"
                      />
                      <span>{subjectPillLabel}</span>
                    </Link>
                  ) : (
                    <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded bg-surface-subtle text-text-secondary font-label text-label-md">
                      General
                    </span>
                  )}

                  <span
                    id="header-status-pill"
                    className={`px-2.5 py-0.5 rounded-full font-label text-label-md ${statusMeta.badgeClass}`}
                  >
                    {statusMeta.label}
                  </span>

                  {isOverdue && (
                    <span
                      id="header-overdue-pill"
                      className="px-2.5 py-0.5 rounded-full bg-soft-red text-on-soft-red font-label text-label-md"
                    >
                      Overdue
                    </span>
                  )}
                </div>

                <h1
                  id="task-detail-title"
                  className={`font-headline text-headline-lg ${
                    task.isCompleted
                      ? 'line-through text-text-secondary'
                      : 'text-primary-navy'
                  }`}
                >
                  {task.title}
                </h1>

                <div className="pt-2 border-t border-border flex flex-col gap-1.5">
                  <h2 className="font-label text-label-md text-text-secondary uppercase tracking-wider">
                    Description
                  </h2>
                  {task.description ? (
                    <p className="font-body text-body-md text-on-surface text-pretty whitespace-pre-line">
                      {task.description}
                    </p>
                  ) : (
                    <p className="font-body text-body-sm text-text-muted">
                      No description provided for this task.
                    </p>
                  )}
                </div>
              </section>

              {/* Subtasks Checklist */}
              <TaskSubtasksCard
                task={task}
                busySubtaskId={busySubtaskId}
                onToggleSubtask={toggleSubtask}
              />

              {/* Related Scheduled Study Sessions */}
              <TaskSessionsCard task={task} />
            </div>

            {/* Right Contextual Information Panel (4 cols) */}
            <TaskDetailSidebar
              task={task}
              subject={subject}
              isMutatingStatus={isMutatingStatus}
              onUpdateStatus={updateStatus}
              onRequestDelete={() => setShowDeleteModal(true)}
            />
          </div>
        </>
      )}

      {/* Delete Confirmation Dialog */}
      {showDeleteModal && task && (
        <DeleteTaskModal
          task={task}
          onClose={() => setShowDeleteModal(false)}
          onConfirmDelete={handleConfirmDelete}
        />
      )}
    </WorkspaceLayout>
  );
}
