import { Link } from 'react-router-dom';
import { AUTH_ROUTES } from '../../../app/constants/routes';

export function ExamsLoadingSkeleton() {
  return (
    <div className="flex flex-col gap-6 animate-pulse" role="status" aria-live="polite" aria-label="Loading examinations">
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        {[0, 1, 2].map((idx) => (
          <div
            key={idx}
            className="bg-surface border border-border rounded-md p-4 flex items-center justify-between gap-3"
          >
            <div className="flex flex-col gap-2 flex-1">
              <span className="h-3 w-24 rounded bg-surface-subtle" />
              <span className="h-5 w-36 rounded bg-surface-subtle" />
              <span className="h-3 w-32 rounded bg-surface-subtle" />
            </div>
            <span className="w-9 h-9 rounded-full bg-surface-subtle shrink-0" />
          </div>
        ))}
      </div>

      <section className="bg-surface border border-border rounded-md overflow-hidden">
        <div className="divide-y divide-border">
          {[0, 1, 2].map((idx) => (
            <div key={idx} className="px-5 py-4 flex items-center justify-between gap-4">
              <div className="flex flex-col gap-1.5 w-1/3 min-w-[160px]">
                <span className="h-4 w-48 max-w-full rounded bg-surface-subtle" />
                <span className="h-3 w-20 rounded bg-surface-subtle" />
              </div>
              <span className="hidden sm:inline-block h-4 w-28 rounded bg-surface-subtle" />
              <span className="hidden md:inline-block h-5 w-24 rounded bg-surface-subtle" />
              <span className="hidden md:inline-block h-5 w-20 rounded-full bg-surface-subtle" />
              <span className="h-4 w-24 rounded bg-surface-subtle" />
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}

export function ExamsEmptyState({ hasAnyExams, hasActiveFilters, onAddExam, onResetFilters }) {
  const isFiltered = hasAnyExams && hasActiveFilters;
  return (
    <section
      id="empty-exams-view"
      className="bg-surface border border-border rounded-md p-10 flex flex-col items-center text-center gap-4"
      aria-labelledby="empty-exams-heading"
    >
      <span className="w-12 h-12 rounded-full bg-soft-teal text-primary-navy flex items-center justify-center">
        <span className="material-symbols-outlined text-[24px]" aria-hidden="true">
          event_available
        </span>
      </span>

      <div className="flex flex-col gap-1 max-w-md">
        <h2 id="empty-exams-heading" className="font-headline text-title-md text-primary-navy">
          {isFiltered ? 'No examinations match your filters' : 'No examinations added yet'}
        </h2>
        <p className="font-body text-body-sm text-text-secondary text-pretty">
          {isFiltered
            ? 'Adjust your subject, search keyword, or date range filter—or add a new examination.'
            : 'Add your midterms, quizzes, and final exams so the planner can highlight upcoming dates and prioritize review sessions ahead of time.'}
        </p>
      </div>

      <div className="flex flex-wrap items-center justify-center gap-2.5 pt-1">
        <button
          id="empty-add-exam-btn"
          type="button"
          onClick={onAddExam}
          className="inline-flex items-center gap-1.5 h-9 px-4 rounded bg-primary text-on-primary font-label text-label-md hover:bg-primary-navy transition-colors duration-state-change cursor-pointer"
        >
          <span className="material-symbols-outlined text-[16px]" aria-hidden="true">
            add
          </span>
          <span>Add Exam</span>
        </button>

        {isFiltered && (
          <button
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

export function ExamsErrorState({ error, onRetry }) {
  const isUnauthorized = error?.code === 'UNAUTHORIZED' || error?.status === 401;

  return (
    <section
      className="bg-surface border border-border rounded-md p-10 flex flex-col items-center text-center gap-4"
      role="alert"
      aria-label="Exams load error"
    >
      <span className="w-12 h-12 rounded-full bg-soft-red text-error flex items-center justify-center">
        <span className="material-symbols-outlined text-[24px]" aria-hidden="true">
          cloud_off
        </span>
      </span>

      <div className="flex flex-col gap-1.5 max-w-md">
        <h2 className="font-headline text-title-md text-primary-navy">
          {error?.title || 'Unable to load examinations'}
        </h2>
        <p className="font-body text-body-sm text-text-secondary text-pretty">
          {error?.message ||
            'Could not retrieve your examinations from the backend API. Please try again.'}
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
