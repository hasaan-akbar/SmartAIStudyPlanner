import { Link } from 'react-router-dom';
import { AUTH_ROUTES, WORKSPACE_ROUTES } from '../../../app/constants/routes';

export function TaskDetailSkeleton() {
  return (
    <div
      className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start animate-pulse"
      role="status"
      aria-live="polite"
      aria-label="Loading task details"
    >
      <div className="lg:col-span-8 flex flex-col gap-6">
        <div className="bg-surface border border-border rounded-md p-6 flex flex-col gap-4">
          <div className="flex items-center gap-2">
            <span className="h-5 w-40 rounded bg-surface-subtle" />
            <span className="h-5 w-24 rounded-full bg-surface-subtle" />
          </div>
          <div className="h-8 w-3/4 rounded bg-surface-subtle" />
          <div className="pt-2 border-t border-border flex flex-col gap-2">
            <div className="h-3.5 w-24 rounded bg-surface-subtle" />
            <div className="h-4 w-full rounded bg-surface-subtle" />
            <div className="h-4 w-5/6 rounded bg-surface-subtle" />
          </div>
        </div>
        <div className="h-52 rounded-md bg-surface border border-border" />
        <div className="h-44 rounded-md bg-surface border border-border" />
      </div>

      <div className="lg:col-span-4 flex flex-col gap-5">
        <div className="bg-surface border border-border rounded-md p-5 flex flex-col gap-3">
          <div className="h-10 w-full rounded bg-surface-subtle" />
          <div className="grid grid-cols-2 gap-2.5">
            <div className="h-9 rounded bg-surface-subtle" />
            <div className="h-9 rounded bg-surface-subtle" />
          </div>
        </div>
        <div className="h-60 rounded-md bg-surface border border-border" />
      </div>
    </div>
  );
}

export function TaskDetailErrorState({ error, onRetry }) {
  const isUnauthorized = error?.code === 'UNAUTHORIZED' || error?.status === 401;
  const isForbidden = error?.code === 'FORBIDDEN' || error?.status === 403;
  const isDeleted = error?.code === 'TASK_DELETED' || error?.status === 410;
  const isNotFound = error?.code === 'TASK_NOT_FOUND';

  const iconName = isForbidden
    ? 'lock'
    : isDeleted
      ? 'delete_outline'
      : isNotFound
        ? 'assignment'
        : 'cloud_off';

  const iconWrapClass =
    isNotFound || isDeleted
      ? 'bg-surface-subtle text-text-secondary'
      : 'bg-soft-red text-error';

  return (
    <section
      className="bg-surface border border-border rounded-md p-8 sm:p-10 flex flex-col items-center text-center gap-4"
      role="alert"
      aria-label="Task detail error"
    >
      <span className={`w-12 h-12 rounded-full flex items-center justify-center ${iconWrapClass}`}>
        <span className="material-symbols-outlined text-[24px]" aria-hidden="true">
          {iconName}
        </span>
      </span>

      <div className="flex flex-col gap-1.5 max-w-md">
        <h1 className="font-headline text-headline-sm text-primary-navy">
          {error?.title || 'Unable to load task'}
        </h1>
        <p className="font-body text-body-sm text-text-secondary text-pretty">
          {error?.message ||
            'We could not retrieve this task from your workspace. Please try again.'}
        </p>
        {error?.requestId && (
          <p className="font-label text-label-sm text-text-muted tabular-nums">
            Reference ID: {error.requestId}
          </p>
        )}
      </div>

      <div className="flex flex-wrap items-center justify-center gap-2.5 pt-1">
        {isUnauthorized ? (
          <Link
            to={AUTH_ROUTES.LOGIN}
            className="inline-flex items-center justify-center h-9 px-4 rounded bg-primary text-on-primary font-label text-label-md hover:bg-primary-navy transition-colors duration-state-change"
          >
            Sign in again
          </Link>
        ) : (
          !isNotFound &&
          !isDeleted &&
          !isForbidden && (
            <button
              type="button"
              onClick={onRetry}
              className="inline-flex items-center gap-1.5 h-9 px-4 rounded bg-primary text-on-primary font-label text-label-md hover:bg-primary-navy transition-colors duration-state-change cursor-pointer"
            >
              <span className="material-symbols-outlined text-[16px]" aria-hidden="true">
                refresh
              </span>
              <span>Retry</span>
            </button>
          )
        )}

        <Link
          to={WORKSPACE_ROUTES.TASKS}
          className="inline-flex items-center justify-center h-9 px-4 rounded bg-surface border border-border font-label text-label-md text-primary-navy hover:bg-surface-subtle transition-colors duration-state-change"
        >
          Back to Tasks
        </Link>
      </div>
    </section>
  );
}
