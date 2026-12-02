import { Link } from 'react-router-dom';
import { WORKSPACE_ROUTES } from '../../../app/constants/routes';
import {
  formatTaskDueDate,
  formatTaskDuration,
  getPriorityMeta,
  getStatusDisplayMeta,
} from '../validations/taskValidation';

/**
 * Reusable Structured Tasks Table matching Stitch tasks_management/code.html,
 * with inline completion checkbox, detail navigation, edit/delete actions, and pagination footer.
 */
export default function TasksTable({
  tasks,
  pagination,
  actionBusyId,
  onToggleComplete,
  onEdit,
  onRequestDelete,
  onPageChange,
}) {
  return (
    <section
      id="tasks-table-section"
      className="bg-surface border border-border rounded-md overflow-hidden"
      aria-label="Tasks list"
    >
      <div className="overflow-x-auto">
        <table className="w-full text-left border-collapse">
          <thead className="bg-surface-subtle border-b border-border">
            <tr>
              <th
                scope="col"
                className="px-5 py-3 font-label text-label-md text-text-secondary whitespace-nowrap"
              >
                Task
              </th>
              <th
                scope="col"
                className="px-4 py-3 font-label text-label-md text-text-secondary whitespace-nowrap"
              >
                Subject
              </th>
              <th
                scope="col"
                className="px-4 py-3 font-label text-label-md text-text-secondary whitespace-nowrap"
              >
                Due Date
              </th>
              <th
                scope="col"
                className="px-4 py-3 font-label text-label-md text-text-secondary whitespace-nowrap"
              >
                Priority
              </th>
              <th
                scope="col"
                className="px-4 py-3 font-label text-label-md text-text-secondary whitespace-nowrap"
              >
                Duration
              </th>
              <th
                scope="col"
                className="px-4 py-3 font-label text-label-md text-text-secondary whitespace-nowrap"
              >
                Status
              </th>
              <th
                scope="col"
                className="px-5 py-3 font-label text-label-md text-text-secondary text-right whitespace-nowrap"
              >
                Actions
              </th>
            </tr>
          </thead>

          <tbody id="tasks-tbody" className="divide-y divide-border">
            {tasks.map((task) => {
              const isBusy = actionBusyId === task.id;
              const isDone = task.isCompleted;
              const isOverdue = task.isOverdue && !isDone;
              const priorityMeta = getPriorityMeta(task.priority);
              const statusMeta = getStatusDisplayMeta(task.status);
              const rowBg = isOverdue
                ? 'bg-soft-red/20'
                : isDone
                  ? 'bg-background/40'
                  : 'bg-surface';

              return (
                <tr
                  key={task.id}
                  className={`${rowBg} hover:bg-background/70 transition-colors duration-state-change`}
                >
                  <td className="px-5 py-3.5">
                    <div className="flex items-center gap-3 min-w-0">
                      <input
                        type="checkbox"
                        checked={isDone}
                        disabled={isBusy}
                        onChange={() => onToggleComplete(task)}
                        aria-label={`Mark ${task.title} ${isDone ? 'pending' : 'completed'}`}
                        className="rounded border-border text-primary focus:ring-primary cursor-pointer disabled:opacity-50 shrink-0"
                      />
                      <Link
                        to={`${WORKSPACE_ROUTES.TASKS}/${encodeURIComponent(task.id)}`}
                        className={`font-body text-body-md hover:underline truncate ${
                          isDone
                            ? 'text-text-secondary line-through'
                            : 'text-primary-navy hover:text-primary'
                        }`}
                      >
                        {task.title}
                      </Link>
                      {isOverdue && (
                        <span className="px-2 py-0.5 rounded-full bg-soft-red text-on-soft-red font-label text-label-md shrink-0">
                          Overdue
                        </span>
                      )}
                    </div>
                  </td>

                  <td className="px-4 py-3.5 whitespace-nowrap">
                    {task.subjectId ? (
                      <Link
                        to={`${WORKSPACE_ROUTES.SUBJECTS}/${encodeURIComponent(task.subjectId)}`}
                        className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded bg-surface-subtle text-primary-navy hover:text-primary font-label text-label-md transition-colors duration-state-change"
                      >
                        <span
                          className="w-2 h-2 rounded-full inline-block shrink-0"
                          style={{ backgroundColor: task.subjectColorHex }}
                          aria-hidden="true"
                        />
                        <span>{task.subjectLabel}</span>
                      </Link>
                    ) : (
                      <span className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded bg-surface-subtle text-text-secondary font-label text-label-md">
                        General
                      </span>
                    )}
                  </td>

                  <td
                    className={`px-4 py-3.5 whitespace-nowrap font-body text-body-sm tabular-nums ${
                      isOverdue ? 'text-error font-medium' : 'text-text-secondary'
                    }`}
                  >
                    {formatTaskDueDate(task.dueAt, task.dueLabel)}
                  </td>

                  <td className="px-4 py-3.5 whitespace-nowrap">
                    <span
                      className={`inline-flex items-center px-2.5 py-0.5 rounded-full font-label text-label-md ${priorityMeta.badgeClass}`}
                    >
                      {priorityMeta.label}
                    </span>
                  </td>

                  <td className="px-4 py-3.5 whitespace-nowrap font-body text-body-sm text-text-secondary tabular-nums">
                    {formatTaskDuration(task.estimatedMinutes)}
                  </td>

                  <td className="px-4 py-3.5 whitespace-nowrap">
                    <span
                      className={`inline-flex items-center px-2.5 py-0.5 rounded-full font-label text-label-md ${statusMeta.badgeClass}`}
                    >
                      {statusMeta.label}
                    </span>
                  </td>

                  <td className="px-5 py-3.5 text-right whitespace-nowrap">
                    <div className="inline-flex items-center gap-1">
                      <button
                        type="button"
                        disabled={isBusy}
                        onClick={() => onEdit(task)}
                        aria-label={`Edit ${task.title}`}
                        title="Edit task"
                        className="p-1.5 rounded text-text-secondary hover:text-primary-navy hover:bg-surface-subtle transition-colors duration-state-change cursor-pointer disabled:opacity-50"
                      >
                        <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
                          edit
                        </span>
                      </button>

                      <button
                        type="button"
                        disabled={isBusy}
                        onClick={() => onRequestDelete(task)}
                        aria-label={`Delete ${task.title}`}
                        title="Delete task"
                        className="p-1.5 rounded text-text-secondary hover:text-error hover:bg-soft-red/50 transition-colors duration-state-change cursor-pointer disabled:opacity-50"
                      >
                        <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
                          delete
                        </span>
                      </button>
                    </div>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      {/* Pagination Footer (Shown when multiple pages exist) */}
      {pagination && pagination.totalPages > 1 && (
        <div
          className="px-5 py-3 bg-surface-subtle/60 border-t border-border flex flex-wrap items-center justify-between gap-3"
          aria-label="Tasks pagination"
        >
          <span className="font-body text-body-sm text-text-secondary tabular-nums">
            Showing {pagination.startItem}–{pagination.endItem} of {pagination.totalItems} tasks
          </span>
          <div className="flex items-center gap-2">
            <button
              type="button"
              disabled={pagination.currentPage <= 1}
              onClick={() => onPageChange(pagination.currentPage - 1)}
              className="h-8 px-3 rounded border border-border bg-surface font-label text-label-md text-primary-navy hover:bg-surface-subtle cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
            >
              Previous
            </button>
            <span className="font-label text-label-md text-text-secondary tabular-nums px-1">
              Page {pagination.currentPage} of {pagination.totalPages}
            </span>
            <button
              type="button"
              disabled={pagination.currentPage >= pagination.totalPages}
              onClick={() => onPageChange(pagination.currentPage + 1)}
              className="h-8 px-3 rounded border border-border bg-surface font-label text-label-md text-primary-navy hover:bg-surface-subtle cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
            >
              Next
            </button>
          </div>
        </div>
      )}
    </section>
  );
}
