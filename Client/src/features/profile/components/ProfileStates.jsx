import { Link } from 'react-router-dom';
import { AUTH_ROUTES, WORKSPACE_ROUTES } from '../../../app/constants/routes';

export function ProfileLoadingSkeleton() {
  return (
    <div
      className="flex flex-col gap-6 animate-pulse"
      role="status"
      aria-label="Loading profile settings"
    >
      <div className="bg-surface border border-border rounded-md p-6 flex items-center gap-4">
        <div className="w-16 h-16 rounded-full bg-surface-subtle shrink-0" />
        <div className="flex flex-col gap-2 flex-1">
          <div className="h-5 w-44 rounded bg-surface-subtle" />
          <div className="h-3.5 w-52 rounded bg-surface-subtle" />
          <div className="h-3.5 w-72 max-w-full rounded bg-surface-subtle" />
        </div>
      </div>

      <div className="bg-surface border border-border rounded-md p-6 flex flex-col gap-5">
        <div className="h-5 w-48 rounded bg-surface-subtle" />
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
          {[0, 1, 2, 3].map((i) => (
            <div key={i} className="flex flex-col gap-2">
              <div className="h-3 w-28 rounded bg-surface-subtle" />
              <div className="h-10 w-full rounded bg-surface-subtle" />
            </div>
          ))}
          <div className="sm:col-span-2 flex flex-col gap-2">
            <div className="h-3 w-24 rounded bg-surface-subtle" />
            <div className="h-10 w-full rounded bg-surface-subtle" />
          </div>
        </div>
      </div>

      <div className="bg-surface border border-border rounded-md p-6 grid grid-cols-1 sm:grid-cols-3 gap-4">
        {[0, 1, 2].map((i) => (
          <div key={i} className="h-16 rounded bg-surface-subtle" />
        ))}
      </div>
    </div>
  );
}

/**
 * Honest Error / Auth / Permission State when GET /api/v1/users/me/profile fails.
 */
export function ProfileLoadErrorState({ error, onRetry }) {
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
          {error?.title || 'Unable to load profile settings'}
        </h2>
        <p className="font-body text-body-sm text-text-secondary text-pretty">
          {error?.message ||
            'Your authenticated student profile could not be retrieved from the backend service. Please try again.'}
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
          to={WORKSPACE_ROUTES.DASHBOARD}
          className="h-10 px-4 rounded border border-border bg-surface text-primary-navy hover:bg-surface-subtle font-label text-label-lg inline-flex items-center justify-center transition-colors duration-state-change"
        >
          Back to Dashboard
        </Link>
      </div>
    </section>
  );
}
