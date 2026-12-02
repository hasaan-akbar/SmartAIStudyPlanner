import { Link } from 'react-router-dom';
import { AUTH_ROUTES, WORKSPACE_ROUTES } from '../../../app/constants/routes';

export function NotificationsLoadingSkeleton() {
  return (
    <div
      className="bg-surface border border-border rounded-md divide-y divide-border overflow-hidden animate-pulse"
      aria-busy="true"
      aria-label="Loading notifications"
    >
      {[0, 1, 2, 3].map((row) => (
        <div key={row} className="p-4 sm:p-5 flex items-start justify-between gap-4">
          <div className="flex items-start gap-3.5 flex-1 min-w-0">
            <div className="w-9 h-9 rounded-full bg-surface-subtle shrink-0" />
            <div className="flex flex-col gap-2 flex-1 max-w-xl">
              <div className="flex items-center gap-2">
                <div className="h-4 w-16 rounded-full bg-surface-subtle" />
                <div className="h-3 w-28 rounded bg-surface-subtle" />
              </div>
              <div className="h-4 w-3/4 rounded bg-surface-subtle" />
              <div className="h-3 w-full rounded bg-surface-subtle" />
            </div>
          </div>
          <div className="h-8 w-24 rounded bg-surface-subtle shrink-0" />
        </div>
      ))}
    </div>
  );
}

/**
 * Exact Stitch Empty State (#empty-notifications) for both filtered and truly empty inboxes.
 */
export function NotificationsEmptyState({ hasActiveFilters = false, onResetFilters }) {
  return (
    <section
      id="empty-notifications"
      className="bg-surface border border-border rounded-md p-10 text-center flex flex-col items-center gap-4"
      aria-label="No matching notifications"
    >
      <div className="w-12 h-12 rounded-full bg-soft-teal text-primary-navy flex items-center justify-center">
        <span className="material-symbols-outlined text-[24px]" aria-hidden="true">
          notifications_off
        </span>
      </div>
      <div className="flex flex-col gap-1 max-w-sm">
        <h2 className="font-headline text-headline-sm text-primary-navy">
          You&apos;re all caught up
        </h2>
        <p className="font-body text-body-sm text-text-secondary text-pretty">
          {hasActiveFilters
            ? 'There are no notifications matching this filter right now. New study reminders, deadline alerts, and account updates will appear here.'
            : 'There are no notifications in your inbox yet. New study reminders, deadline alerts, and account updates will appear here.'}
        </p>
      </div>
      {hasActiveFilters ? (
        <button
          id="reset-filters-btn"
          type="button"
          onClick={onResetFilters}
          className="h-9 px-4 rounded border border-border bg-surface text-primary-navy hover:bg-surface-subtle font-label text-label-md cursor-pointer transition-colors duration-state-change"
        >
          Show all notifications
        </button>
      ) : (
        <Link
          to={WORKSPACE_ROUTES.SETTINGS_NOTIFICATIONS}
          className="h-9 px-4 rounded border border-border bg-surface text-primary-navy hover:bg-surface-subtle font-label text-label-md inline-flex items-center justify-center transition-colors duration-state-change"
        >
          Notification Settings
        </Link>
      )}
    </section>
  );
}

/**
 * Honest Error / Unauthorized / Forbidden State when GET /api/v1/notifications fails.
 */
export function NotificationsErrorState({ error, onRetry }) {
  const isAuthError = error?.status === 401;
  const isForbidden = error?.status === 403;

  return (
    <section
      role="alert"
      className="bg-surface border border-border rounded-md p-8 sm:p-10 text-center flex flex-col items-center gap-4"
    >
      <div className="w-12 h-12 rounded-full bg-soft-red text-error flex items-center justify-center">
        <span className="material-symbols-outlined text-[24px]" aria-hidden="true">
          {isAuthError || isForbidden ? 'lock' : 'cloud_off'}
        </span>
      </div>
      <div className="flex flex-col gap-1.5 max-w-lg">
        <h2 className="font-headline text-headline-sm text-primary-navy">
          {error?.title || 'Unable to load notifications'}
        </h2>
        <p className="font-body text-body-sm text-text-secondary text-pretty">
          {error?.message ||
            'The notifications backend service could not be reached. Please try again shortly.'}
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
        ) : isForbidden ? (
          <Link
            to={WORKSPACE_ROUTES.DASHBOARD}
            className="h-10 px-4 rounded bg-primary text-on-primary hover:bg-primary-navy font-label text-label-lg inline-flex items-center justify-center transition-colors duration-state-change"
          >
            Return to Dashboard
          </Link>
        ) : (
          <button
            type="button"
            onClick={onRetry}
            className="h-10 px-4 rounded bg-primary text-on-primary hover:bg-primary-navy font-label text-label-lg inline-flex items-center justify-center gap-2 cursor-pointer transition-colors duration-state-change"
          >
            <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
              refresh
            </span>
            <span>Retry</span>
          </button>
        )}

        <Link
          to={WORKSPACE_ROUTES.SETTINGS_NOTIFICATIONS}
          className="h-10 px-4 rounded border border-border bg-surface text-primary-navy hover:bg-surface-subtle font-label text-label-lg inline-flex items-center justify-center transition-colors duration-state-change"
        >
          Notification Settings
        </Link>
      </div>
    </section>
  );
}
