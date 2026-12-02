import { Link } from 'react-router-dom';
import { AUTH_ROUTES } from '../../../app/constants/routes';
import { formatSessionDate } from '../validations/securityValidation';

function getDeviceIcon(deviceType) {
  if (deviceType === 'mobile' || deviceType === 'phone') return 'smartphone';
  if (deviceType === 'tablet') return 'tablet_mac';
  return 'laptop_mac';
}

/**
 * Stitch-faithful Session & Security Overview section with honest backend session loading,
 * active device rows (strictly without exposing tokens/secrets), and session revocation actions.
 */
export default function ActiveSessionsCard({
  sessions = [],
  otherSessions = [],
  canRevokeSessions = true,
  isLoading = false,
  error = null,
  actionFeedback = '',
  actionError = null,
  onRetry,
  onRequestRevokeSession,
  onRequestRevokeOthers,
}) {
  const isAuthError = error?.status === 401;
  const isLoaded = !isLoading && !error;

  return (
    <section
      className="bg-surface border border-border rounded-md p-6 flex flex-col gap-4"
      aria-labelledby="session-info-heading"
    >
      <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-border">
        <div className="flex items-center gap-2">
          <span className="material-symbols-outlined text-[18px] text-primary" aria-hidden="true">
            verified_user
          </span>
          <h2 id="session-info-heading" className="font-headline text-title-md text-primary-navy">
            Session &amp; security overview
          </h2>
        </div>

        <div className="flex items-center gap-2.5">
          {isLoaded && canRevokeSessions && otherSessions.length > 0 ? (
            <button
              type="button"
              onClick={onRequestRevokeOthers}
              className="h-8 px-3 rounded border border-error/40 bg-surface text-error hover:bg-soft-red/40 font-label text-label-md cursor-pointer transition-colors duration-state-change"
            >
              Sign Out Other Devices ({otherSessions.length})
            </button>
          ) : null}

          {isLoaded ? (
            <span className="px-2.5 py-0.5 rounded-full bg-soft-green text-on-soft-green font-label text-label-sm">
              Protected
            </span>
          ) : null}
        </div>
      </div>

      {actionFeedback ? (
        <div
          role="status"
          aria-live="polite"
          className="rounded border border-success/25 bg-soft-green px-3.5 py-2.5 flex items-center gap-2 font-body text-body-sm text-on-soft-green font-medium"
        >
          <span className="material-symbols-outlined text-[18px] shrink-0" aria-hidden="true">
            check_circle
          </span>
          <span>{actionFeedback}</span>
        </div>
      ) : null}

      {actionError ? (
        <div
          role="alert"
          className="rounded border border-error/30 bg-soft-red px-3.5 py-2.5 flex items-start gap-2.5 text-on-soft-red"
        >
          <span
            className="material-symbols-outlined text-[18px] text-error shrink-0 mt-0.5"
            aria-hidden="true"
          >
            error
          </span>
          <div className="flex flex-col gap-0.5">
            <span className="font-label text-label-md text-primary-navy">{actionError.title}</span>
            <span className="font-body text-body-sm">{actionError.message}</span>
          </div>
        </div>
      ) : null}

      {isLoading ? (
        <div className="flex flex-col gap-3 animate-pulse" aria-busy="true">
          <div className="h-20 rounded bg-surface-subtle/70 border border-border" />
        </div>
      ) : error ? (
        <div
          role="alert"
          className="p-4 rounded bg-background border border-border flex flex-col sm:flex-row sm:items-center justify-between gap-4"
        >
          <div className="flex items-start gap-3">
            <span
              className="material-symbols-outlined text-[20px] text-text-secondary shrink-0 mt-0.5"
              aria-hidden="true"
            >
              {isAuthError ? 'lock' : 'info'}
            </span>
            <div className="flex flex-col gap-0.5">
              <span className="font-label text-label-lg text-primary-navy">
                {error.title || 'Active session list unavailable'}
              </span>
              <span className="font-body text-body-sm text-text-secondary text-pretty">
                {error.message}
              </span>
            </div>
          </div>

          {isAuthError ? (
            <Link
              to={AUTH_ROUTES.LOGIN}
              className="h-9 px-3.5 rounded bg-primary text-on-primary hover:bg-primary-navy font-label text-label-md inline-flex items-center justify-center shrink-0 transition-colors duration-state-change"
            >
              Sign In
            </Link>
          ) : (
            <button
              type="button"
              onClick={onRetry}
              className="h-9 px-3.5 rounded border border-border bg-surface text-primary-navy hover:bg-surface-subtle font-label text-label-md shrink-0 cursor-pointer transition-colors duration-state-change"
            >
              Retry
            </button>
          )}
        </div>
      ) : sessions.length === 0 ? (
        <div className="p-4 rounded bg-background border border-border text-center">
          <p className="font-body text-body-sm text-text-secondary">
            No active session records were returned for this account.
          </p>
        </div>
      ) : (
        <div className="flex flex-col gap-3">
          {sessions.map((session) => {
            const signedInDate = formatSessionDate(session.createdAt);
            const metaParts = [
              session.deviceLabel,
              session.location,
              signedInDate ? `Signed in ${signedInDate}` : '',
            ].filter(Boolean);

            return (
              <div
                key={session.id}
                className="p-4 rounded bg-background border border-border flex flex-col sm:flex-row sm:items-center justify-between gap-3"
              >
                <div className="flex items-start gap-3 min-w-0">
                  <span
                    className="material-symbols-outlined text-[20px] text-primary shrink-0 mt-0.5"
                    aria-hidden="true"
                  >
                    {getDeviceIcon(session.deviceType)}
                  </span>
                  <div className="flex flex-col gap-0.5 min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-label text-label-lg text-primary-navy">
                        {session.isCurrent ? 'Current Web Session' : session.deviceLabel}
                      </span>
                      {session.isCurrent ? (
                        <span className="px-2 py-0.5 rounded bg-soft-teal text-primary-navy font-label text-label-sm">
                          Active now
                        </span>
                      ) : null}
                    </div>
                    <span className="font-body text-body-sm text-text-secondary">
                      {metaParts.join(' · ')}
                    </span>
                  </div>
                </div>

                {session.isCurrent ? (
                  <span className="font-label text-label-md text-text-secondary shrink-0">
                    {session.authMethod}
                  </span>
                ) : canRevokeSessions ? (
                  <button
                    type="button"
                    onClick={() => onRequestRevokeSession(session)}
                    className="h-8 px-3 rounded border border-border bg-surface text-error hover:bg-soft-red/40 font-label text-label-md shrink-0 self-start sm:self-center cursor-pointer transition-colors duration-state-change"
                  >
                    Revoke Session
                  </button>
                ) : (
                  <span className="font-label text-label-md text-text-secondary shrink-0">
                    {session.authMethod}
                  </span>
                )}
              </div>
            );
          })}
        </div>
      )}
    </section>
  );
}
