import { Link } from 'react-router-dom';
import { AUTH_ROUTES } from '../../../app/constants/routes';

export function AvailabilityLoadingSkeleton() {
  return (
    <div
      className="flex flex-col gap-6 animate-pulse"
      role="status"
      aria-label="Loading weekly availability preferences"
    >
      <div className="hidden lg:block bg-surface border border-border rounded-md p-5">
        <div className="h-5 w-48 rounded bg-surface-subtle mb-4" />
        <div className="h-48 rounded bg-surface-subtle" />
      </div>
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-8 bg-surface border border-border rounded-md p-5 flex flex-col gap-4">
          <div className="h-5 w-56 rounded bg-surface-subtle" />
          {Array.from({ length: 5 }).map((_, idx) => (
            <div key={idx} className="h-14 rounded bg-surface-subtle" />
          ))}
        </div>
        <div className="lg:col-span-4 bg-surface border border-border rounded-md p-5 flex flex-col gap-3">
          <div className="h-5 w-44 rounded bg-surface-subtle" />
          <div className="h-16 rounded bg-surface-subtle" />
          <div className="h-10 rounded bg-surface-subtle" />
          <div className="h-10 rounded bg-surface-subtle" />
        </div>
      </div>
    </div>
  );
}

export function AvailabilityLoadNotice({ error, onRetry }) {
  if (!error) return null;
  const isAuthError = error.status === 401;

  return (
    <div
      role="alert"
      className="p-4 rounded-md bg-soft-amber border border-warning/40 text-on-soft-amber flex flex-col sm:flex-row sm:items-center justify-between gap-3"
    >
      <div className="flex items-start gap-2.5">
        <span
          className="material-symbols-outlined text-[20px] text-warning shrink-0 mt-0.5"
          aria-hidden="true"
        >
          {isAuthError ? 'lock' : 'cloud_off'}
        </span>
        <div className="flex flex-col gap-0.5">
          <span className="font-title text-title-sm text-primary-navy">{error.title}</span>
          <p className="font-body text-body-sm text-on-soft-amber/90">{error.message}</p>
        </div>
      </div>

      <div className="flex items-center gap-2 shrink-0">
        {isAuthError ? (
          <Link
            to={AUTH_ROUTES.LOGIN}
            className="h-9 px-3.5 rounded bg-primary text-on-primary font-label text-label-md inline-flex items-center hover:opacity-95"
          >
            Sign In Again
          </Link>
        ) : (
          <button
            type="button"
            onClick={onRetry}
            className="h-9 px-3.5 rounded bg-surface border border-border text-primary-navy font-label text-label-md inline-flex items-center gap-1.5 hover:bg-surface-subtle cursor-pointer"
          >
            <span className="material-symbols-outlined text-[16px]" aria-hidden="true">
              refresh
            </span>
            Retry
          </button>
        )}
      </div>
    </div>
  );
}
