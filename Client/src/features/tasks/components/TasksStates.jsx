import { Link } from 'react-router-dom';
import { AUTH_ROUTES } from '../../../app/constants/routes';

export function TasksLoadingSkeleton() {
  const rows = ['w-48', 'w-40', 'w-52'];
  return (
    <section
      id="tasks-loading-section"
      className="bg-surface border border-border rounded-md overflow-hidden"
      role="status"
      aria-live="polite"
      aria-label="Loading tasks"
    >
      <div className="divide-y divide-border">
        {rows.map((titleWidth, idx) => (
          <div
            key={idx}
            className="px-5 py-4 flex items-center justify-between gap-4 animate-pulse"
          >
            <div className="flex items-center gap-3 w-1/3 min-w-[160px]">
              <span className="w-4 h-4 rounded bg-surface-subtle shrink-0" />
              <span className={`h-4 ${titleWidth} max-w-full rounded bg-surface-subtle`} />
            </div>
            <span className="hidden sm:inline-block h-5 w-16 rounded bg-surface-subtle" />
            <span className="hidden md:inline-block h-4 w-24 rounded bg-surface-subtle" />
            <span className="hidden md:inline-block h-5 w-16 rounded-full bg-surface-subtle" />
            <span className="hidden lg:inline-block h-4 w-14 rounded bg-surface-subtle" />
            <span className="h-5 w-20 rounded-full bg-surface-subtle" />
          </div>
        ))}
      </div>
    </section>
  );
}

export function TasksEmptyState({ hasActiveFilters, onAddTask, onResetFilters }) {
  return (
    <section
      id="tasks-empty-section"
      className="bg-surface border border-border rounded-md p-10 flex flex-col items-center text-center gap-4"
      aria-labelledby="empty-tasks-heading"
    >
      <span className="w-12 h-12 rounded-full bg-soft-teal text-primary-navy flex items-center justify-center">
        <span className="material-symbols-outlined text-[24px]" aria-hidden="true">
          assignment_turned_in
        </span>
      </span>

      <div className="flex flex-col gap-1 max-w-md">
        <h2 id="empty-tasks-heading" className="font-headline text-title-md text-primary-navy">
          {hasActiveFilters ? 'No tasks match your current filters' : 'No tasks added yet'}
        </h2>
        <p className="font-body text-body-sm text-text-secondary">
          {hasActiveFilters
            ? 'Add a new assignment or reset your filters to view all upcoming coursework.'
            : 'Add your assignments, readings, and study milestones to track priorities and deadlines.'}
        </p>
      </div>

      <div className="flex flex-wrap items-center justify-center gap-2.5 pt-1">
        <button
          id="empty-add-task-btn"
          type="button"
          onClick={onAddTask}
          className="inline-flex items-center gap-1.5 h-9 px-4 rounded bg-primary text-on-primary font-label text-label-md hover:bg-primary-navy transition-colors duration-state-change cursor-pointer"
        >
          <span className="material-symbols-outlined text-[16px]" aria-hidden="true">
            add
          </span>
          <span>Add Task</span>
        </button>

        {hasActiveFilters && (
          <button
            id="empty-reset-btn"
            type="button"
            onClick={onResetFilters}
            className="inline-flex items-center gap-1.5 h-9 px-4 rounded bg-surface border border-border font-label text-label-md text-primary-navy hover:bg-surface-subtle transition-colors duration-state-change cursor-pointer"
          >
            <span>Reset filters</span>
          </button>
        )}
      </div>
    </section>
  );
}

export function TasksErrorState({ error, onRetry }) {
  const isUnauthorized = error?.code === 'UNAUTHORIZED' || error?.status === 401;

  return (
    <section
      id="tasks-error-section"
      className="bg-surface border border-border rounded-md p-10 flex flex-col items-center text-center gap-4"
      role="alert"
      aria-labelledby="error-tasks-heading"
    >
      <span className="w-12 h-12 rounded-full bg-soft-red text-on-soft-red flex items-center justify-center">
        <span className="material-symbols-outlined text-[24px]" aria-hidden="true">
          cloud_off
        </span>
      </span>

      <div className="flex flex-col gap-1.5 max-w-md">
        <h2 id="error-tasks-heading" className="font-headline text-title-md text-primary-navy">
          {error?.title || 'Unable to load your tasks right now'}
        </h2>
        <p className="font-body text-body-sm text-text-secondary text-pretty">
          {error?.message ||
            'There was a temporary issue syncing your task list. Please try again in a moment.'}
        </p>
        {error?.requestId && (
          <p className="font-label text-label-sm text-text-muted tabular-nums">
            Reference ID: {error.requestId}
          </p>
        )}
      </div>

      {isUnauthorized ? (
        <Link
          to={AUTH_ROUTES.LOGIN}
          className="inline-flex items-center justify-center h-9 px-4 rounded bg-primary text-on-primary font-label text-label-md hover:bg-primary-navy transition-colors duration-state-change"
        >
          Sign in again
        </Link>
      ) : (
        <button
          id="retry-load-btn"
          type="button"
          onClick={onRetry}
          className="inline-flex items-center gap-1.5 h-9 px-4 rounded bg-primary text-on-primary font-label text-label-md hover:bg-primary-navy transition-colors duration-state-change cursor-pointer"
        >
          <span className="material-symbols-outlined text-[16px]" aria-hidden="true">
            refresh
          </span>
          <span>Retry</span>
        </button>
      )}
    </section>
  );
}
