import { Link } from 'react-router-dom';
import { AUTH_ROUTES, WORKSPACE_ROUTES } from '../../../app/constants/routes';

export function PlannerLoadingSkeleton() {
  return (
    <div
      className="grid grid-cols-1 lg:grid-cols-12 gap-6 animate-pulse"
      role="status"
      aria-label="Loading academic profile, subjects, tasks, exams, and availability"
    >
      <div className="lg:col-span-7 flex flex-col gap-6">
        {Array.from({ length: 4 }).map((_, idx) => (
          <div
            key={idx}
            className="bg-surface border border-border rounded-md p-6 flex flex-col gap-4"
          >
            <div className="h-5 w-52 rounded bg-surface-subtle" />
            <div className="grid grid-cols-2 gap-3">
              <div className="h-11 rounded bg-surface-subtle" />
              <div className="h-11 rounded bg-surface-subtle" />
            </div>
          </div>
        ))}
      </div>
      <div className="lg:col-span-5 bg-surface border border-border rounded-md p-6 flex flex-col gap-4">
        <div className="h-5 w-48 rounded bg-surface-subtle" />
        <div className="h-4 w-full rounded bg-surface-subtle" />
        <div className="h-4 w-full rounded bg-surface-subtle" />
        <div className="h-4 w-3/4 rounded bg-surface-subtle" />
        <div className="h-11 w-full rounded bg-surface-subtle mt-2" />
      </div>
    </div>
  );
}

export function PlannerLoadErrorState({ error, onRetry }) {
  const isAuthError = error?.status === 401;

  return (
    <div
      role="alert"
      className="bg-surface rounded-md border border-error/30 p-6 sm:p-8 flex flex-col items-center text-center gap-4 max-w-xl mx-auto my-4"
    >
      <span className="w-12 h-12 rounded-full bg-soft-red text-error inline-flex items-center justify-center">
        <span className="material-symbols-outlined text-[24px]" aria-hidden="true">
          {isAuthError ? 'lock' : 'cloud_off'}
        </span>
      </span>

      <div className="flex flex-col gap-1.5">
        <h2 className="font-headline text-title-md text-primary-navy">
          {error?.title || 'Unable to load academic planner inputs'}
        </h2>
        <p className="font-body text-body-md text-text-secondary leading-relaxed">
          {error?.message}
        </p>
        {error?.requestId && (
          <p className="font-label text-label-md text-text-secondary">
            Reference ID: <span className="font-mono">{error.requestId}</span>
          </p>
        )}
      </div>

      <div className="flex flex-wrap items-center justify-center gap-3">
        {isAuthError ? (
          <Link
            to={AUTH_ROUTES.LOGIN}
            className="h-10 px-5 rounded bg-primary text-on-primary font-label text-label-lg inline-flex items-center hover:opacity-95"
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
            Retry Loading Inputs
          </button>
        )}
        <Link
          to={WORKSPACE_ROUTES.CALENDAR}
          className="h-10 px-4 rounded border border-border bg-surface text-primary-navy font-label text-label-lg inline-flex items-center hover:bg-surface-subtle"
        >
          Open Calendar
        </Link>
      </div>
    </div>
  );
}

export function PlannerGeneratedDraftBanner({ draft }) {
  if (!draft) return null;
  const sourceLabel =
    draft.generationSource === 'fallback' || draft.generationSource === 'deterministic'
      ? 'Deterministic fallback schedule'
      : 'AI-assisted draft';
  const draftRoute = draft.id
    ? `${WORKSPACE_ROUTES.PLANNER}/plans/${encodeURIComponent(draft.id)}`
    : WORKSPACE_ROUTES.CALENDAR;

  return (
    <div
      id="draft-banner"
      role="status"
      aria-live="polite"
      className="p-4 rounded-md bg-soft-green text-on-soft-green border border-success/30 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
    >
      <div className="flex items-start gap-3">
        <span className="material-symbols-outlined text-[20px] shrink-0 mt-0.5" aria-hidden="true">
          auto_awesome
        </span>
        <div className="flex flex-col gap-0.5">
          <span id="draft-banner-text" className="font-body text-body-sm font-medium">
            {draft.title} (v{draft.versionNo} · {sourceLabel}) generated
            {draft.sessionCount > 0 ? ` with ${draft.sessionCount} proposed sessions` : ''}.
          </span>
          {draft.unscheduledCount > 0 && (
            <span className="font-body text-body-sm opacity-90">
              {draft.unscheduledCount} lower-priority items could not fit inside your selected window
              and are flagged in the draft review.
            </span>
          )}
        </div>
      </div>

      <Link
        to={draftRoute}
        className="h-9 px-4 rounded bg-success text-on-success font-label text-label-md inline-flex items-center justify-center shrink-0 hover:opacity-95"
      >
        Review Draft Plan
      </Link>
    </div>
  );
}

export function PlannerGenerateErrorBanner({ error, onRetry }) {
  if (!error) return null;
  const isQuota = error.code === 'QUOTA_EXCEEDED' || error.status === 402;
  const isAuth = error.status === 401;

  return (
    <div
      role="alert"
      aria-live="assertive"
      className={`p-4 rounded-md border flex flex-col sm:flex-row sm:items-center justify-between gap-3 ${
        isQuota
          ? 'bg-soft-amber border-warning/40 text-on-soft-amber'
          : 'bg-soft-red border-error/30 text-on-soft-red'
      }`}
    >
      <div className="flex items-start gap-3">
        <span
          className={`material-symbols-outlined text-[20px] shrink-0 mt-0.5 ${
            isQuota ? 'text-warning' : 'text-error'
          }`}
          aria-hidden="true"
        >
          {isQuota ? 'workspace_premium' : 'error'}
        </span>
        <div className="flex flex-col gap-0.5">
          <span className="font-title text-title-sm">{error.title}</span>
          <p className="font-body text-body-sm">{error.message}</p>
          {error.requestId && (
            <span className="font-label text-label-md opacity-80">
              Reference ID: <span className="font-mono">{error.requestId}</span>
            </span>
          )}
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-2 shrink-0">
        {isAuth ? (
          <Link
            to={AUTH_ROUTES.LOGIN}
            className="h-9 px-3.5 rounded bg-primary text-on-primary font-label text-label-md inline-flex items-center hover:opacity-95"
          >
            Sign In Again
          </Link>
        ) : isQuota ? (
          <>
            <Link
              to={WORKSPACE_ROUTES.BILLING}
              className="h-9 px-3.5 rounded bg-primary text-on-primary font-label text-label-md inline-flex items-center hover:opacity-95"
            >
              Upgrade Plan
            </Link>
            <Link
              to={WORKSPACE_ROUTES.CALENDAR}
              className="h-9 px-3.5 rounded bg-surface border border-border text-primary-navy font-label text-label-md inline-flex items-center hover:bg-surface-subtle"
            >
              Manual Calendar
            </Link>
          </>
        ) : (
          <>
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
            <Link
              to={WORKSPACE_ROUTES.CALENDAR}
              className="h-9 px-3.5 rounded bg-surface border border-border text-primary-navy font-label text-label-md inline-flex items-center hover:bg-surface-subtle"
            >
              Plan Manually
            </Link>
          </>
        )}
      </div>
    </div>
  );
}
