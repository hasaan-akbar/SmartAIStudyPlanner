import { Link } from 'react-router-dom';
import { AUTH_ROUTES, WORKSPACE_ROUTES } from '../../../app/constants/routes';

export function CalendarLoadingSkeleton() {
  return (
    <div
      className="grid grid-cols-1 lg:grid-cols-12 gap-5 animate-pulse"
      role="status"
      aria-label="Loading calendar and timetable"
    >
      <div className="lg:col-span-8 bg-surface rounded-md border border-border overflow-hidden">
        <div className="h-14 bg-surface-subtle border-b border-border" />
        <div className="h-10 bg-surface border-b border-border" />
        <div className="p-4 flex flex-col gap-4">
          {Array.from({ length: 6 }).map((_, idx) => (
            <div key={idx} className="h-16 rounded bg-surface-subtle" />
          ))}
        </div>
      </div>
      <div className="lg:col-span-4 flex flex-col gap-5">
        <div className="bg-surface rounded-md border border-border p-5 flex flex-col gap-4">
          <div className="h-5 w-32 rounded bg-surface-subtle" />
          <div className="h-6 w-3/4 rounded bg-surface-subtle" />
          <div className="grid grid-cols-2 gap-3">
            <div className="h-10 rounded bg-surface-subtle" />
            <div className="h-10 rounded bg-surface-subtle" />
            <div className="h-10 rounded bg-surface-subtle" />
            <div className="h-10 rounded bg-surface-subtle" />
          </div>
          <div className="h-10 rounded bg-surface-subtle" />
        </div>
        <div className="bg-surface rounded-md border border-border p-5 flex flex-col gap-3">
          <div className="h-5 w-40 rounded bg-surface-subtle" />
          <div className="h-12 rounded bg-surface-subtle" />
        </div>
      </div>
    </div>
  );
}

export function CalendarEmptyBanner({ hasActiveFilters, onResetFilters }) {
  return (
    <div className="rounded-md border border-border bg-surface p-5 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
      <div className="flex items-start gap-3">
        <span className="w-10 h-10 rounded-full bg-soft-teal text-primary inline-flex items-center justify-center shrink-0">
          <span className="material-symbols-outlined text-[20px]" aria-hidden="true">
            calendar_month
          </span>
        </span>
        <div>
          <h2 className="font-title text-title-sm text-primary-navy">
            {hasActiveFilters
              ? 'No events match your current filters'
              : 'No events scheduled for this week'}
          </h2>
          <p className="font-body text-body-sm text-text-secondary mt-0.5">
            {hasActiveFilters
              ? 'Try clearing your event type or subject filter to inspect the rest of your timetable.'
              : 'Your study sessions, exams, and task deadlines for this week will automatically appear on the timetable once added.'}
          </p>
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-2 shrink-0">
        {hasActiveFilters ? (
          <button
            type="button"
            onClick={onResetFilters}
            className="h-9 px-3.5 rounded bg-primary text-on-primary font-label text-label-md hover:opacity-95 cursor-pointer"
          >
            Reset Filters
          </button>
        ) : (
          <>
            <Link
              to={WORKSPACE_ROUTES.TASKS_NEW}
              className="h-9 px-3 rounded border border-border bg-surface text-primary-navy font-label text-label-md inline-flex items-center gap-1.5 hover:bg-surface-subtle"
            >
              <span className="material-symbols-outlined text-[16px]" aria-hidden="true">
                add_task
              </span>
              Add Task
            </Link>
            <Link
              to={WORKSPACE_ROUTES.EXAMS_NEW}
              className="h-9 px-3 rounded border border-border bg-surface text-primary-navy font-label text-label-md inline-flex items-center gap-1.5 hover:bg-surface-subtle"
            >
              <span className="material-symbols-outlined text-[16px]" aria-hidden="true">
                school
              </span>
              Add Exam
            </Link>
            <Link
              to={WORKSPACE_ROUTES.PLANNER}
              className="h-9 px-3.5 rounded bg-primary text-on-primary font-label text-label-md inline-flex items-center gap-1.5 hover:opacity-95"
            >
              <span className="material-symbols-outlined text-[16px]" aria-hidden="true">
                auto_awesome
              </span>
              Study Planner
            </Link>
          </>
        )}
      </div>
    </div>
  );
}

export function CalendarErrorState({ error, onRetry }) {
  const isAuthError = error?.status === 401;

  return (
    <div
      role="alert"
      className="bg-surface rounded-md border border-error/30 p-6 sm:p-8 flex flex-col items-center text-center gap-4 max-w-xl mx-auto my-6"
    >
      <span className="w-12 h-12 rounded-full bg-soft-red text-error inline-flex items-center justify-center">
        <span className="material-symbols-outlined text-[24px]" aria-hidden="true">
          {isAuthError ? 'lock' : 'cloud_off'}
        </span>
      </span>

      <div className="flex flex-col gap-1.5">
        <h2 className="font-headline text-title-md text-primary-navy">
          {error?.title || 'Unable to load calendar & timetable'}
        </h2>
        <p className="font-body text-body-md text-text-secondary leading-relaxed">
          {error?.message ||
            'Could not retrieve your study sessions, tasks, or exams from the backend service.'}
        </p>
        {error?.requestId && (
          <p className="font-label text-label-md text-text-secondary mt-1">
            Reference ID: <span className="font-mono">{error.requestId}</span>
          </p>
        )}
      </div>

      <div className="flex flex-wrap items-center justify-center gap-3 mt-1">
        {isAuthError ? (
          <Link
            to={AUTH_ROUTES.LOGIN}
            className="h-10 px-5 rounded bg-primary text-on-primary font-label text-label-lg inline-flex items-center gap-2 hover:opacity-95"
          >
            Sign In Again
          </Link>
        ) : (
          <button
            type="button"
            onClick={onRetry}
            className="h-10 px-5 rounded bg-primary text-on-primary font-label text-label-lg inline-flex items-center gap-2 hover:opacity-95 cursor-pointer"
          >
            <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
              refresh
            </span>
            Retry Loading Timetable
          </button>
        )}
        <Link
          to={WORKSPACE_ROUTES.DASHBOARD}
          className="h-10 px-4 rounded border border-border bg-surface text-primary-navy font-label text-label-lg inline-flex items-center hover:bg-surface-subtle"
        >
          Back to Dashboard
        </Link>
      </div>
    </div>
  );
}
