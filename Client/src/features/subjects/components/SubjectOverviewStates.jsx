import { Link } from 'react-router-dom';
import { AUTH_ROUTES, WORKSPACE_ROUTES } from '../../../app/constants/routes';

export function SubjectOverviewSkeleton() {
  return (
    <div className="flex flex-col gap-6 animate-pulse" role="status" aria-live="polite" aria-label="Loading subject overview">
      {/* Hero Skeleton */}
      <section className="bg-surface border border-border rounded-md overflow-hidden">
        <div className="h-1.5 w-full bg-surface-subtle" />
        <div className="p-6 flex flex-col lg:flex-row lg:items-start justify-between gap-6">
          <div className="flex flex-col gap-3 flex-1 max-w-2xl">
            <div className="flex items-center gap-2">
              <span className="h-5 w-16 rounded bg-surface-subtle" />
              <span className="h-5 w-20 rounded-full bg-surface-subtle" />
              <span className="h-5 w-16 rounded-full bg-surface-subtle" />
            </div>
            <div className="h-8 w-72 max-w-full rounded bg-surface-subtle" />
            <div className="h-4 w-full max-w-lg rounded bg-surface-subtle" />
          </div>
          <div className="flex flex-col items-end gap-3">
            <div className="flex items-center gap-2.5">
              <span className="h-9 w-28 rounded bg-surface-subtle" />
              <span className="h-9 w-32 rounded bg-surface-subtle" />
            </div>
            <span className="h-4 w-44 rounded bg-surface-subtle" />
          </div>
        </div>
        <div className="px-6 py-3 border-t border-border bg-background/50 flex items-center gap-4">
          <span className="h-4 w-16 rounded bg-surface-subtle" />
          <span className="h-4 w-16 rounded bg-surface-subtle" />
          <span className="h-4 w-16 rounded bg-surface-subtle" />
          <span className="h-4 w-24 rounded bg-surface-subtle" />
        </div>
      </section>

      {/* Two-column Content Skeleton */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-7 flex flex-col gap-6">
          <div className="h-64 rounded-md bg-surface border border-border" />
          <div className="h-52 rounded-md bg-surface border border-border" />
        </div>
        <div className="lg:col-span-5 flex flex-col gap-6">
          <div className="h-44 rounded-md bg-surface border border-border" />
          <div className="h-56 rounded-md bg-surface border border-border" />
          <div className="h-44 rounded-md bg-surface border border-border" />
        </div>
      </div>
    </div>
  );
}

export function SubjectOverviewErrorState({ error, onRetry }) {
  const isUnauthorized = error?.code === 'UNAUTHORIZED' || error?.status === 401;
  const isForbidden = error?.code === 'FORBIDDEN' || error?.status === 403;
  const isNotFound = error?.code === 'SUBJECT_NOT_FOUND';

  const iconName = isForbidden
    ? 'lock'
    : isNotFound
      ? 'menu_book'
      : 'cloud_off';

  const iconWrapClass = isNotFound
    ? 'bg-surface-subtle text-text-secondary'
    : 'bg-soft-red text-error';

  return (
    <section
      className="bg-surface border border-border rounded-md p-8 sm:p-10 flex flex-col items-center text-center gap-4"
      role="alert"
      aria-label="Subject overview error"
    >
      <span className={`w-12 h-12 rounded-full flex items-center justify-center ${iconWrapClass}`}>
        <span className="material-symbols-outlined text-[24px]" aria-hidden="true">
          {iconName}
        </span>
      </span>

      <div className="flex flex-col gap-1.5 max-w-md">
        <h1 className="font-headline text-headline-sm text-primary-navy">
          {error?.title || 'Unable to load subject'}
        </h1>
        <p className="font-body text-body-sm text-text-secondary text-pretty">
          {error?.message ||
            'We could not retrieve this subject from your workspace. Please try again.'}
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
          to={WORKSPACE_ROUTES.SUBJECTS}
          className="inline-flex items-center justify-center h-9 px-4 rounded bg-surface border border-border font-label text-label-md text-primary-navy hover:bg-surface-subtle transition-colors duration-state-change"
        >
          Back to My Subjects
        </Link>
      </div>
    </section>
  );
}
