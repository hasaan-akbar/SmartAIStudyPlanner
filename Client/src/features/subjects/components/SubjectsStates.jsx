import { Link } from 'react-router-dom';
import { AUTH_ROUTES } from '../../../app/constants/routes';

export function SubjectsLoadingSkeleton() {
  const skeletonRows = [
    { nameWidth: 'w-40', codeWidth: 'w-20', diffWidth: 'w-20' },
    { nameWidth: 'w-48', codeWidth: 'w-16', diffWidth: 'w-24' },
    { nameWidth: 'w-36', codeWidth: 'w-24', diffWidth: 'w-20' },
  ];

  return (
    <section
      id="subjects-loading-section"
      className="bg-surface border border-border rounded-md overflow-hidden"
      role="status"
      aria-live="polite"
      aria-label="Loading subjects"
    >
      <div className="divide-y divide-border">
        {skeletonRows.map((row, idx) => (
          <div
            key={idx}
            className="px-5 py-4 flex items-center justify-between gap-4 animate-pulse"
          >
            <div className="flex items-center gap-3 w-1/3 min-w-[160px]">
              <span className="w-1.5 h-8 rounded-full bg-surface-subtle shrink-0" />
              <div className="flex flex-col gap-1.5 flex-1">
                <span className={`h-4 ${row.nameWidth} max-w-full rounded bg-surface-subtle`} />
                <span className={`h-3 ${row.codeWidth} rounded bg-surface-subtle`} />
              </div>
            </div>
            <span className={`hidden sm:inline-block h-5 ${row.diffWidth} rounded-full bg-surface-subtle`} />
            <span className="hidden md:inline-block h-4 w-16 rounded bg-surface-subtle" />
            <span className="hidden lg:inline-block h-2.5 w-32 rounded-full bg-surface-subtle" />
            <span className="h-7 w-24 rounded bg-surface-subtle" />
          </div>
        ))}
      </div>
    </section>
  );
}

export function SubjectsEmptyState({
  hasAnySubjects,
  searchQuery,
  statusFilter,
  onAddSubject,
  onClearFilters,
}) {
  const isFilteredEmpty = Boolean(searchQuery.trim() || (hasAnySubjects && statusFilter !== 'all'));

  return (
    <section
      id="subjects-empty-section"
      className="bg-surface border border-border rounded-md p-10 flex flex-col items-center text-center gap-4"
      aria-labelledby="empty-subjects-heading"
    >
      <span className="w-12 h-12 rounded-full bg-soft-teal text-primary-navy flex items-center justify-center">
        <span className="material-symbols-outlined text-[24px]" aria-hidden="true">
          menu_book
        </span>
      </span>

      <div className="flex flex-col gap-1 max-w-md">
        <h2 id="empty-subjects-heading" className="font-headline text-title-md text-primary-navy">
          {isFilteredEmpty ? 'No subjects match this view' : 'No subjects added yet'}
        </h2>
        <p id="empty-subjects-desc" className="font-body text-body-sm text-text-secondary">
          {isFilteredEmpty
            ? 'No courses match your current search or status filter. Clear your filters or add a new subject.'
            : 'Add your first course to set weekly target study hours, track topic progress, and generate balanced study plans.'}
        </p>
      </div>

      <div className="flex flex-wrap items-center justify-center gap-2.5 pt-1">
        <button
          id="empty-add-btn"
          type="button"
          onClick={onAddSubject}
          className="inline-flex items-center gap-1.5 h-9 px-4 rounded bg-primary text-on-primary font-label text-label-md hover:bg-primary-navy transition-colors duration-state-change cursor-pointer"
        >
          <span className="material-symbols-outlined text-[16px]" aria-hidden="true">
            add
          </span>
          <span>Add Subject</span>
        </button>

        {isFilteredEmpty && (
          <button
            type="button"
            onClick={onClearFilters}
            className="inline-flex items-center gap-1.5 h-9 px-4 rounded bg-surface border border-border font-label text-label-md text-primary-navy hover:bg-surface-subtle transition-colors duration-state-change cursor-pointer"
          >
            <span>Clear filters</span>
          </button>
        )}
      </div>
    </section>
  );
}

export function SubjectsErrorState({ error, onRetry }) {
  const isUnauthorized = error?.code === 'UNAUTHORIZED' || error?.status === 401;

  return (
    <section
      className="bg-surface border border-border rounded-md p-8 sm:p-10 flex flex-col items-center text-center gap-4"
      role="alert"
      aria-label="Subjects load error"
    >
      <span className="w-12 h-12 rounded-full bg-soft-red text-error flex items-center justify-center">
        <span className="material-symbols-outlined text-[24px]" aria-hidden="true">
          cloud_off
        </span>
      </span>

      <div className="flex flex-col gap-1.5 max-w-md">
        <h2 className="font-headline text-title-md text-primary-navy">
          {error?.title || 'Unable to load subjects'}
        </h2>
        <p className="font-body text-body-sm text-text-secondary text-pretty">
          {error?.message ||
            'Could not retrieve your subjects from the Smart AI Study Planner backend API.'}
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
        )}
      </div>
    </section>
  );
}
