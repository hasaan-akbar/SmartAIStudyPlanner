import { Link } from 'react-router-dom';
import { WORKSPACE_ROUTES } from '../../../app/constants/routes';
import {
  formatTaskDueDate,
  formatTaskDuration,
  getPriorityMeta,
  getStatusDisplayMeta,
} from '../validations/taskValidation';

export function TaskSubtasksCard({ task, busySubtaskId, onToggleSubtask }) {
  const subtasks = Array.isArray(task.subtasks) ? task.subtasks : [];
  const totalCount = subtasks.length;
  const doneCount = subtasks.filter((st) => st.isCompleted).length;
  const pct = totalCount > 0 ? Math.round((doneCount / totalCount) * 100) : 0;

  return (
    <section
      className="bg-surface border border-border rounded-md p-6 flex flex-col gap-4"
      aria-labelledby="subtasks-heading"
    >
      <header className="flex items-center justify-between gap-2 flex-wrap">
        <div className="flex items-center gap-2">
          <h2 id="subtasks-heading" className="font-headline text-title-md text-primary-navy">
            Subtasks checklist
          </h2>
          {totalCount > 0 && (
            <span
              id="subtask-progress-pill"
              className="px-2.5 py-0.5 rounded-full bg-surface-subtle text-primary-navy font-label text-label-md tabular-nums"
            >
              {doneCount} / {totalCount}
            </span>
          )}
        </div>
        {totalCount > 0 && (
          <span
            id="subtask-pct-label"
            className="font-label text-label-md text-text-secondary tabular-nums"
          >
            {pct}% complete
          </span>
        )}
      </header>

      {totalCount > 0 ? (
        <>
          <div
            className="w-full h-1.5 rounded-full bg-surface-subtle overflow-hidden"
            role="progressbar"
            aria-valuenow={pct}
            aria-valuemin={0}
            aria-valuemax={100}
            aria-label="Subtask completion"
          >
            <div
              id="subtask-progress-bar"
              className="h-full bg-primary rounded-full transition-all duration-state-change"
              style={{ width: `${pct}%` }}
            />
          </div>

          <ul id="subtasks-list" className="divide-y divide-border">
            {subtasks.map((subtask) => {
              const isBusy = busySubtaskId === subtask.id;
              return (
                <li key={subtask.id} className="py-3 flex items-center gap-3">
                  <label className="flex items-center gap-3 cursor-pointer flex-1 min-w-0">
                    <input
                      type="checkbox"
                      checked={subtask.isCompleted}
                      disabled={Boolean(busySubtaskId)}
                      onChange={() => onToggleSubtask(subtask.id)}
                      className="st-check rounded border-border text-primary focus:ring-primary cursor-pointer disabled:opacity-50"
                    />
                    <span
                      className={`st-text font-body text-body-md ${
                        subtask.isCompleted
                          ? 'text-text-secondary line-through'
                          : 'text-primary-navy'
                      } ${isBusy ? 'opacity-60' : ''}`}
                    >
                      {subtask.title}
                    </span>
                  </label>
                </li>
              );
            })}
          </ul>
        </>
      ) : (
        <div className="py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <p className="font-body text-body-sm text-text-secondary">
            No subtasks have been added for this task yet.
          </p>
          <Link
            to={`${WORKSPACE_ROUTES.TASKS}/${encodeURIComponent(task.id)}/edit`}
            state={{ task, from: `${WORKSPACE_ROUTES.TASKS}/${encodeURIComponent(task.id)}` }}
            className="font-label text-label-md text-primary hover:underline whitespace-nowrap"
          >
            Add subtasks
          </Link>
        </div>
      )}
    </section>
  );
}

export function TaskSessionsCard({ task }) {
  const sessions = Array.isArray(task.sessions) ? task.sessions : [];

  const getSessionStatusBadge = (session) => {
    if (session.status === 'completed') {
      return { label: 'Completed', className: 'bg-soft-green text-on-soft-green' };
    }
    if (session.isUpNext) {
      return { label: 'Up next', className: 'bg-soft-teal text-primary-navy' };
    }
    return { label: 'Scheduled', className: 'bg-surface-subtle text-text-secondary' };
  };

  return (
    <section
      className="bg-surface border border-border rounded-md p-6 flex flex-col gap-4"
      aria-labelledby="related-sessions-heading"
    >
      <header className="flex items-center justify-between gap-2 pb-3 border-b border-border flex-wrap">
        <h2 id="related-sessions-heading" className="font-headline text-title-md text-primary-navy">
          Related scheduled study sessions
        </h2>
        <Link
          to={`${WORKSPACE_ROUTES.PLANNER}?taskId=${encodeURIComponent(task.id)}`}
          className="inline-flex items-center gap-1 font-label text-label-md text-primary hover:text-primary-navy transition-colors duration-state-change"
        >
          <span className="material-symbols-outlined text-[16px]" aria-hidden="true">
            add
          </span>
          <span>Schedule session</span>
        </Link>
      </header>

      {sessions.length === 0 ? (
        <p className="font-body text-body-sm text-text-secondary py-2">
          No study sessions are scheduled for this task yet. Use the Study Planner to allocate focus
          blocks before the deadline.
        </p>
      ) : (
        <ul className="divide-y divide-border">
          {sessions.map((session) => {
            const badge = getSessionStatusBadge(session);
            const scheduleText =
              session.scheduleLabel || formatTaskDueDate(session.startsAt) || 'Scheduled session';
            return (
              <li
                key={session.id}
                className="py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
              >
                <div className="flex flex-col gap-0.5 min-w-0">
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="font-headline text-title-sm text-primary-navy tabular-nums">
                      {scheduleText}
                    </span>
                    <span
                      className={`px-2 py-0.5 rounded-full font-label text-label-md ${badge.className}`}
                    >
                      {badge.label}
                    </span>
                  </div>
                  <span className="font-body text-body-sm text-text-secondary truncate">
                    {session.title} · {session.durationLabel}
                  </span>
                </div>

                {session.status !== 'completed' && (
                  <Link
                    to={`/sessions/${encodeURIComponent(session.id)}/focus`}
                    className="inline-flex items-center justify-center gap-1.5 h-9 px-3.5 rounded bg-primary text-on-primary font-label text-label-md hover:bg-primary-navy transition-colors duration-state-change shrink-0"
                  >
                    <span className="material-symbols-outlined text-[16px]" aria-hidden="true">
                      play_arrow
                    </span>
                    <span>Start session</span>
                  </Link>
                )}
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}

export function TaskDetailSidebar({
  task,
  subject,
  isMutatingStatus,
  onUpdateStatus,
  onRequestDelete,
}) {
  const priorityMeta = getPriorityMeta(task.priority);
  const statusMeta = getStatusDisplayMeta(task.status);
  const isOverdue = task.isOverdue && !task.isCompleted;

  const subjectDisplay = subject
    ? subject.code
      ? `${subject.code} · ${subject.name}`
      : subject.name
    : task.subjectCode && task.subjectName
      ? `${task.subjectCode} · ${task.subjectName}`
      : task.subjectLabel;

  const sessions = Array.isArray(task.sessions) ? task.sessions : [];
  const totalScheduledMinutes = sessions.reduce(
    (sum, s) => sum + (Number(s.durationMinutes) || 0),
    0
  );

  const dueDateClass = isOverdue
    ? 'text-error'
    : task.isCompleted
      ? 'text-text-secondary'
      : 'text-primary-navy';

  return (
    <aside className="lg:col-span-4 flex flex-col gap-5">
      {/* Actions Card */}
      <section
        className="bg-surface border border-border rounded-md p-5 flex flex-col gap-3"
        aria-label="Task actions"
      >
        <button
          id="primary-complete-btn"
          type="button"
          disabled={isMutatingStatus}
          onClick={() => onUpdateStatus(task.isCompleted ? 'pending' : 'completed')}
          className="w-full inline-flex items-center justify-center gap-2 h-10 px-4 rounded bg-primary text-on-primary font-label text-label-lg hover:bg-primary-navy transition-colors duration-state-change cursor-pointer disabled:opacity-60"
        >
          <span
            id="primary-complete-icon"
            className="material-symbols-outlined text-[18px]"
            aria-hidden="true"
          >
            {task.isCompleted ? 'replay' : 'check_circle'}
          </span>
          <span id="primary-complete-label">
            {isMutatingStatus
              ? 'Updating...'
              : task.isCompleted
                ? 'Reopen Task'
                : 'Mark as Completed'}
          </span>
        </button>

        {/* Quick Status Selector */}
        <div className="flex flex-col gap-1">
          <label htmlFor="detail-status-select" className="font-label text-label-sm text-text-secondary">
            Change status
          </label>
          <select
            id="detail-status-select"
            disabled={isMutatingStatus}
            value={task.status}
            onChange={(event) => onUpdateStatus(event.target.value)}
            className="w-full h-9 px-3 rounded border border-border bg-background font-body text-body-sm text-on-surface focus:outline-none focus:border-primary focus:ring-1 focus:ring-primary disabled:opacity-60"
          >
            <option value="pending">Pending</option>
            <option value="in_progress">In Progress</option>
            <option value="completed">Completed</option>
          </select>
        </div>

        <div className="grid grid-cols-2 gap-2.5 pt-1">
          <Link
            to={`${WORKSPACE_ROUTES.TASKS}/${encodeURIComponent(task.id)}/edit`}
            state={{ task, from: `${WORKSPACE_ROUTES.TASKS}/${encodeURIComponent(task.id)}` }}
            className="inline-flex items-center justify-center gap-1.5 h-9 px-3 rounded bg-surface border border-border font-label text-label-md text-primary-navy hover:bg-surface-subtle transition-colors duration-state-change"
          >
            <span className="material-symbols-outlined text-[16px]" aria-hidden="true">
              edit
            </span>
            <span>Edit</span>
          </Link>
          <button
            id="delete-task-btn"
            type="button"
            disabled={isMutatingStatus}
            onClick={onRequestDelete}
            className="inline-flex items-center justify-center gap-1.5 h-9 px-3 rounded bg-surface border border-border font-label text-label-md text-error hover:bg-soft-red/50 transition-colors duration-state-change cursor-pointer disabled:opacity-50"
          >
            <span className="material-symbols-outlined text-[16px]" aria-hidden="true">
              delete
            </span>
            <span>Delete</span>
          </button>
        </div>
      </section>

      {/* Contextual Metadata Panel */}
      <section
        className="bg-surface border border-border rounded-md p-5 flex flex-col gap-4"
        aria-labelledby="meta-heading"
      >
        <h2
          id="meta-heading"
          className="font-headline text-title-sm text-primary-navy pb-2 border-b border-border"
        >
          Task details
        </h2>

        <dl className="flex flex-col gap-3.5">
          <div className="flex items-center justify-between gap-2">
            <dt className="font-body text-body-sm text-text-secondary">Subject</dt>
            <dd className="text-right min-w-0">
              {task.subjectId ? (
                <Link
                  to={`${WORKSPACE_ROUTES.SUBJECTS}/${encodeURIComponent(task.subjectId)}`}
                  className="font-label text-label-md text-primary hover:underline truncate block"
                >
                  {subjectDisplay}
                </Link>
              ) : (
                <span className="font-label text-label-md text-text-secondary">General</span>
              )}
            </dd>
          </div>

          <div className="flex items-center justify-between gap-2">
            <dt className="font-body text-body-sm text-text-secondary">Due date</dt>
            <dd
              id="meta-due-date"
              className={`font-label text-label-md tabular-nums ${dueDateClass}`}
            >
              {formatTaskDueDate(task.dueAt, task.dueLabel)}
            </dd>
          </div>

          <div className="flex items-center justify-between gap-2">
            <dt className="font-body text-body-sm text-text-secondary">Priority</dt>
            <dd>
              <span
                className={`px-2.5 py-0.5 rounded-full font-label text-label-md ${priorityMeta.badgeClass}`}
              >
                {priorityMeta.label}
              </span>
            </dd>
          </div>

          <div className="flex items-center justify-between gap-2">
            <dt className="font-body text-body-sm text-text-secondary">Status</dt>
            <dd>
              <span
                id="meta-status-pill"
                className={`px-2.5 py-0.5 rounded-full font-label text-label-md ${statusMeta.badgeClass}`}
              >
                {statusMeta.label}
              </span>
            </dd>
          </div>

          <div className="flex items-center justify-between gap-2">
            <dt className="font-body text-body-sm text-text-secondary">Est. duration</dt>
            <dd className="font-label text-label-md text-primary-navy tabular-nums">
              {formatTaskDuration(task.estimatedMinutes)}
            </dd>
          </div>

          <div className="flex items-center justify-between gap-2">
            <dt className="font-body text-body-sm text-text-secondary">Scheduled time</dt>
            <dd className="font-label text-label-md text-primary-navy tabular-nums">
              {sessions.length > 0
                ? `${formatTaskDuration(totalScheduledMinutes)} (${sessions.length} ${
                    sessions.length === 1 ? 'session' : 'sessions'
                  })`
                : 'Not scheduled yet'}
            </dd>
          </div>
        </dl>
      </section>
    </aside>
  );
}
