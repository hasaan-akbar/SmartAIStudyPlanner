import { Link } from 'react-router-dom';
import { AUTH_ROUTES, WORKSPACE_ROUTES } from '../../../app/constants/routes';

export function AnalyticsLoadingSkeleton() {
  return (
    <div className="flex flex-col gap-6 animate-pulse" aria-busy="true" aria-label="Loading analytics">
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        {[0, 1, 2].map((i) => (
          <div
            key={i}
            className="bg-surface border border-border rounded-md p-5 flex flex-col gap-2.5"
          >
            <div className="h-3.5 w-32 rounded bg-surface-subtle" />
            <div className="h-8 w-28 rounded bg-surface-subtle" />
            <div className="h-3 w-44 rounded bg-surface-subtle" />
          </div>
        ))}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-7 bg-surface border border-border rounded-md p-6 h-[310px] flex flex-col justify-between">
          <div className="flex flex-col gap-2">
            <div className="h-4 w-48 rounded bg-surface-subtle" />
            <div className="h-3 w-56 rounded bg-surface-subtle" />
          </div>
          <div className="h-[200px] w-full rounded bg-surface-subtle/70" />
        </div>
        <div className="lg:col-span-5 bg-surface border border-border rounded-md p-6 h-[310px] flex flex-col justify-between">
          <div className="flex flex-col gap-2">
            <div className="h-4 w-52 rounded bg-surface-subtle" />
            <div className="h-3 w-40 rounded bg-surface-subtle" />
          </div>
          <div className="flex flex-col gap-4">
            {[0, 1, 2, 3].map((row) => (
              <div key={row} className="flex flex-col gap-1.5">
                <div className="h-3 w-full rounded bg-surface-subtle" />
                <div className="h-3 w-3/4 rounded-full bg-surface-subtle" />
              </div>
            ))}
          </div>
        </div>
      </div>

      <div className="bg-surface border border-border rounded-md p-6 h-[220px] flex flex-col gap-4">
        <div className="h-4 w-48 rounded bg-surface-subtle" />
        <div className="h-full w-full rounded bg-surface-subtle/60" />
      </div>
    </div>
  );
}

/**
 * Exact Stitch Insufficient History Empty State (#empty-analytics).
 */
export function AnalyticsInsufficientHistoryState({
  completedSessions = 0,
  rangeKey = '30d',
  rangeLabel = '',
  onSelectSemester,
}) {
  return (
    <section
      id="empty-analytics"
      className="bg-surface border border-border rounded-md p-10 text-center flex flex-col items-center gap-4"
      aria-label="Insufficient study history"
    >
      <div className="w-12 h-12 rounded-full bg-soft-teal text-primary-navy flex items-center justify-center">
        <span className="material-symbols-outlined text-[24px]" aria-hidden="true">
          bar_chart
        </span>
      </div>
      <div className="flex flex-col gap-1.5 max-w-md">
        <h2 className="font-headline text-headline-sm text-primary-navy">
          Not enough study history yet
        </h2>
        <p className="font-body text-body-sm text-text-secondary text-pretty">
          Complete at least two focus study sessions in this date range to see weekly hours trends,
          subject breakdowns, and planned-versus-actual comparisons.
        </p>
        {completedSessions === 1 ? (
          <p className="font-label text-label-md text-primary-navy pt-1">
            1 completed focus session recorded for {rangeLabel || 'this range'} — complete 1 more to
            unlock trend charts.
          </p>
        ) : null}
      </div>
      <div className="flex flex-wrap items-center justify-center gap-3 pt-1">
        <Link
          to={WORKSPACE_ROUTES.FOCUS}
          className="h-10 px-4 rounded bg-primary text-on-primary hover:bg-primary-navy font-label text-label-lg inline-flex items-center justify-center gap-2 transition-colors duration-state-change"
        >
          <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
            play_arrow
          </span>
          <span>Start Focus Session</span>
        </Link>

        {rangeKey !== 'sem' && typeof onSelectSemester === 'function' ? (
          <button
            type="button"
            onClick={onSelectSemester}
            className="h-10 px-4 rounded border border-border bg-surface text-primary-navy hover:bg-surface-subtle font-label text-label-lg transition-colors duration-state-change"
          >
            Check Semester Range
          </button>
        ) : (
          <Link
            to={WORKSPACE_ROUTES.CALENDAR}
            className="h-10 px-4 rounded border border-border bg-surface text-primary-navy hover:bg-surface-subtle font-label text-label-lg inline-flex items-center justify-center transition-colors duration-state-change"
          >
            Open Calendar
          </Link>
        )}
      </div>
    </section>
  );
}

/**
 * Honest API Error / Auth State when GET /api/v1/analytics/progress fails.
 */
export function AnalyticsErrorState({ error, onRetry }) {
  const isAuthError = error?.status === 401;

  return (
    <section
      role="alert"
      className="bg-surface border border-border rounded-md p-8 sm:p-10 text-center flex flex-col items-center gap-4"
    >
      <div className="w-12 h-12 rounded-full bg-danger-soft text-danger flex items-center justify-center">
        <span className="material-symbols-outlined text-[24px]" aria-hidden="true">
          {isAuthError ? 'lock' : 'cloud_off'}
        </span>
      </div>
      <div className="flex flex-col gap-1.5 max-w-lg">
        <h2 className="font-headline text-headline-sm text-primary-navy">
          {error?.title || 'Unable to load study analytics'}
        </h2>
        <p className="font-body text-body-sm text-text-secondary text-pretty">
          {error?.message ||
            'The analytics backend service could not be reached. Please try again shortly.'}
        </p>
        {error?.requestId ? (
          <p className="font-body text-body-sm text-text-secondary tabular-nums">
            Reference ID: {error.requestId}
          </p>
        ) : null}
      </div>
      <div className="flex flex-wrap items-center justify-center gap-3 pt-1">
        {isAuthError ? (
          <Link
            to={AUTH_ROUTES.LOGIN}
            className="h-10 px-4 rounded bg-primary text-on-primary hover:bg-primary-navy font-label text-label-lg inline-flex items-center justify-center gap-2 transition-colors duration-state-change"
          >
            <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
              login
            </span>
            <span>Sign In</span>
          </Link>
        ) : (
          <button
            type="button"
            onClick={onRetry}
            className="h-10 px-4 rounded bg-primary text-on-primary hover:bg-primary-navy font-label text-label-lg inline-flex items-center justify-center gap-2 transition-colors duration-state-change"
          >
            <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
              refresh
            </span>
            <span>Retry</span>
          </button>
        )}

        <Link
          to={WORKSPACE_ROUTES.FOCUS}
          className="h-10 px-4 rounded border border-border bg-surface text-primary-navy hover:bg-surface-subtle font-label text-label-lg inline-flex items-center justify-center transition-colors duration-state-change"
        >
          Start Focus Session
        </Link>
      </div>
    </section>
  );
}
