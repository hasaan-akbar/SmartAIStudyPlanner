import { Link } from 'react-router-dom';
import { AUTH_ROUTES, WORKSPACE_ROUTES } from '../../../app/constants/routes';

export function SearchLoadingSkeleton() {
  return (
    <section
      className="bg-surface border border-border rounded-md overflow-hidden flex flex-col"
      role="status"
      aria-live="polite"
      aria-label="Searching your workspace"
    >
      {[0, 1].map((groupIdx) => (
        <div
          key={groupIdx}
          className={groupIdx === 0 ? 'border-b border-border' : ''}
        >
          <div className="px-4 py-2.5 bg-surface-subtle/60 border-b border-border flex items-center justify-between">
            <div className="h-3.5 w-20 rounded bg-border/80 animate-pulse" />
            <div className="h-3.5 w-6 rounded bg-border/70 animate-pulse" />
          </div>
          <div className="divide-y divide-border">
            {[0, 1].map((rowIdx) => (
              <div
                key={rowIdx}
                className="px-4 py-3.5 flex items-center justify-between gap-3"
              >
                <div className="flex items-center gap-3 flex-1 min-w-0">
                  <div className="w-4 h-4 rounded-full bg-surface-subtle animate-pulse shrink-0" />
                  <div className="flex flex-col gap-1.5 flex-1 max-w-md">
                    <div className="h-4 w-3/4 rounded bg-surface-subtle animate-pulse" />
                    <div className="h-3 w-1/2 rounded bg-surface-subtle/80 animate-pulse" />
                  </div>
                </div>
                <div className="h-5 w-16 rounded-full bg-surface-subtle animate-pulse shrink-0" />
              </div>
            ))}
          </div>
        </div>
      ))}
      <div className="px-4 py-2.5 bg-surface-subtle/60 border-t border-border flex items-center justify-between font-label text-label-sm text-text-secondary">
        <span>Searching your workspace...</span>
        <span className="tabular-nums">Loading</span>
      </div>
    </section>
  );
}

export function SearchInitialState({ onShowAll }) {
  const quickDestinations = [
    {
      label: 'Subjects',
      description: 'Courses & weekly targets',
      icon: 'menu_book',
      to: WORKSPACE_ROUTES.SUBJECTS,
    },
    {
      label: 'Tasks',
      description: 'Assignments & priorities',
      icon: 'assignment',
      to: WORKSPACE_ROUTES.TASKS,
    },
    {
      label: 'Exams',
      description: 'Upcoming tests & dates',
      icon: 'school',
      to: WORKSPACE_ROUTES.EXAMS,
    },
    {
      label: 'Study Planner',
      description: 'Scheduled study sessions',
      icon: 'timer',
      to: WORKSPACE_ROUTES.PLANNER,
    },
  ];

  return (
    <section
      className="bg-surface border border-border rounded-md p-6 sm:p-8 flex flex-col gap-5"
      aria-label="Workspace search guide"
    >
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-start gap-3">
          <div className="w-10 h-10 rounded-full bg-soft-teal text-primary flex items-center justify-center shrink-0">
            <span className="material-symbols-outlined text-[20px]" aria-hidden="true">
              manage_search
            </span>
          </div>
          <div className="flex flex-col gap-1">
            <h2 className="font-headline text-headline-sm text-primary-navy">
              Find anything across your study plan
            </h2>
            <p className="font-body text-body-sm text-text-secondary">
              Search your own subjects, tasks, exams, and scheduled sessions by title, course code,
              status, or deadline.
            </p>
          </div>
        </div>
        <button
          type="button"
          onClick={onShowAll}
          className="h-9 px-3.5 rounded border border-border bg-surface text-primary-navy hover:bg-surface-subtle font-label text-label-md shrink-0 cursor-pointer transition-colors duration-state-change"
        >
          Browse all items
        </button>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-2 border-t border-border">
        {quickDestinations.map((dest) => (
          <Link
            key={dest.label}
            to={dest.to}
            className="flex items-center gap-3 p-3 rounded border border-border bg-background/60 hover:bg-surface-subtle transition-colors duration-state-change focus-visible:outline focus-visible:outline-2 focus-visible:outline-primary"
          >
            <span className="w-8 h-8 rounded bg-surface border border-border text-primary-navy inline-flex items-center justify-center shrink-0">
              <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
                {dest.icon}
              </span>
            </span>
            <div className="min-w-0 flex flex-col">
              <span className="font-label text-label-lg text-primary-navy">{dest.label}</span>
              <span className="font-body text-body-sm text-text-secondary truncate">
                {dest.description}
              </span>
            </div>
          </Link>
        ))}
      </div>
    </section>
  );
}

export function SearchEmptyState({
  query,
  category,
  categoryLabel,
  onClearSearch,
  onResetCategory,
}) {
  const hasCategoryFilter = category && category !== 'all';

  return (
    <section
      id="empty-search-state"
      className="bg-surface border border-border rounded-md p-10 text-center flex flex-col items-center gap-4"
      aria-label="No search results"
    >
      <div className="w-12 h-12 rounded-full bg-surface-subtle text-text-secondary flex items-center justify-center">
        <span className="material-symbols-outlined text-[24px]" aria-hidden="true">
          search_off
        </span>
      </div>

      <div className="flex flex-col gap-1 max-w-sm">
        <h2 className="font-headline text-headline-sm text-primary-navy">No matching results</h2>
        <p className="font-body text-body-sm text-text-secondary text-pretty">
          {query ? (
            <>
              We couldn&apos;t find any{' '}
              {hasCategoryFilter
                ? categoryLabel.toLowerCase()
                : 'subjects, tasks, exams, or study sessions'}{' '}
              matching &ldquo;
              <span id="empty-query-label" className="font-medium text-primary-navy">
                {query}
              </span>
              &rdquo;.
            </>
          ) : (
            <>
              There are currently no{' '}
              {hasCategoryFilter
                ? categoryLabel.toLowerCase()
                : 'subjects, tasks, exams, or study sessions'}{' '}
              in your workspace.
            </>
          )}
        </p>
      </div>

      <div className="flex flex-wrap items-center justify-center gap-2.5">
        {hasCategoryFilter && (
          <button
            type="button"
            onClick={onResetCategory}
            className="h-9 px-4 rounded border border-border bg-surface text-primary-navy hover:bg-surface-subtle font-label text-label-md cursor-pointer"
          >
            Search all categories
          </button>
        )}
        <button
          id="empty-clear-btn"
          type="button"
          onClick={onClearSearch}
          className="h-9 px-4 rounded border border-border bg-surface text-primary-navy hover:bg-surface-subtle font-label text-label-md cursor-pointer"
        >
          Clear search
        </button>
      </div>
    </section>
  );
}

export function SearchErrorState({ error, onRetry, onClearSearch }) {
  const isUnauthorized = error?.code === 'UNAUTHORIZED' || error?.status === 401;

  return (
    <section
      className="bg-surface border border-border rounded-md p-8 flex flex-col items-center text-center gap-4"
      role="alert"
      aria-label="Search error"
    >
      <div className="w-12 h-12 rounded-full bg-soft-red text-error flex items-center justify-center">
        <span className="material-symbols-outlined text-[24px]" aria-hidden="true">
          cloud_off
        </span>
      </div>

      <div className="flex flex-col gap-1.5 max-w-md">
        <h2 className="font-headline text-headline-sm text-primary-navy">
          {error?.title || 'Unable to complete search'}
        </h2>
        <p className="font-body text-body-sm text-text-secondary text-pretty">
          {error?.message ||
            'The search service could not be reached. Please verify the backend API server is running and try again.'}
        </p>
        {error?.requestId && (
          <p className="font-label text-label-sm text-text-muted tabular-nums">
            Reference ID: {error.requestId}
          </p>
        )}
      </div>

      <div className="flex flex-wrap items-center justify-center gap-2.5">
        {isUnauthorized ? (
          <Link
            to={AUTH_ROUTES.LOGIN}
            className="h-9 px-4 rounded bg-primary text-on-primary hover:bg-primary/90 font-label text-label-md inline-flex items-center justify-center transition-colors duration-state-change"
          >
            Sign in again
          </Link>
        ) : (
          <button
            type="button"
            onClick={onRetry}
            className="h-9 px-4 rounded bg-primary text-on-primary hover:bg-primary/90 font-label text-label-md inline-flex items-center gap-1.5 cursor-pointer transition-colors duration-state-change"
          >
            <span className="material-symbols-outlined text-[16px]" aria-hidden="true">
              refresh
            </span>
            Retry search
          </button>
        )}
        <button
          type="button"
          onClick={onClearSearch}
          className="h-9 px-4 rounded border border-border bg-surface text-primary-navy hover:bg-surface-subtle font-label text-label-md cursor-pointer transition-colors duration-state-change"
        >
          Clear search
        </button>
      </div>
    </section>
  );
}
