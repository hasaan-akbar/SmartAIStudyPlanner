import { useEffect } from 'react';
import { Link } from 'react-router-dom';
import { AUTH_ROUTES } from '../../../app/constants/routes';
import { PLANNED_FUTURE_INTEGRATIONS } from '../validations/connectedServicesUtils';

/**
 * Stitch Section 1 — Connected Services (shows live backend connections or honest empty/error states).
 */
export function ConnectedServicesSection({
  connectedServices = [],
  totalConnected = 0,
  isLoading = false,
  loadError = null,
  copiedProvider = null,
  onCopyFeedUrl,
  onRequestDisconnect,
  onRetry,
}) {
  const isAuthError = loadError?.status === 401;

  return (
    <section
      className="bg-surface border border-border rounded-md p-6 flex flex-col gap-4"
      aria-labelledby="connected-heading"
    >
      <div className="flex items-center justify-between gap-2 pb-3 border-b border-border">
        <h2 id="connected-heading" className="font-headline text-title-md text-primary-navy">
          Connected services
        </h2>
        <span
          id="connected-count-badge"
          className="px-2.5 py-0.5 rounded-full bg-surface-subtle text-primary-navy font-label text-label-sm tabular-nums"
        >
          {totalConnected} connected
        </span>
      </div>

      {isLoading ? (
        <div className="flex flex-col gap-3 animate-pulse" aria-busy="true">
          <div className="h-24 rounded bg-surface-subtle/70 border border-border" />
        </div>
      ) : loadError ? (
        <div
          role="alert"
          className="p-5 rounded bg-background border border-border flex flex-col sm:flex-row sm:items-center justify-between gap-4"
        >
          <div className="flex items-start gap-3">
            <span
              className="material-symbols-outlined text-[20px] text-text-secondary shrink-0 mt-0.5"
              aria-hidden="true"
            >
              {isAuthError ? 'lock' : 'cloud_off'}
            </span>
            <div className="flex flex-col gap-0.5">
              <span className="font-label text-label-lg text-primary-navy">
                {loadError.title || 'Unable to verify connected services'}
              </span>
              <span className="font-body text-body-sm text-text-secondary text-pretty">
                {loadError.message}
              </span>
            </div>
          </div>

          {isAuthError ? (
            <Link
              to={AUTH_ROUTES.LOGIN}
              className="h-9 px-3.5 rounded bg-primary text-on-primary hover:bg-primary-navy font-label text-label-md inline-flex items-center justify-center shrink-0"
            >
              Sign In
            </Link>
          ) : (
            <button
              type="button"
              onClick={onRetry}
              className="h-9 px-3.5 rounded border border-border bg-surface text-primary-navy hover:bg-surface-subtle font-label text-label-md shrink-0 cursor-pointer"
            >
              Retry
            </button>
          )}
        </div>
      ) : connectedServices.length === 0 ? (
        <div
          id="connected-empty"
          className="p-6 rounded bg-background border border-border text-center flex flex-col items-center gap-2"
        >
          <span
            className="material-symbols-outlined text-[24px] text-text-secondary"
            aria-hidden="true"
          >
            link_off
          </span>
          <span className="font-label text-label-lg text-primary-navy">
            No external services connected
          </span>
          <p className="font-body text-body-sm text-text-secondary max-w-md text-pretty">
            Your study sessions and exam schedules stay inside Smart AI Study Planner until you
            connect an available integration below.
          </p>
        </div>
      ) : (
        <div className="flex flex-col gap-3">
          {connectedServices.map((service) => (
            <div
              key={service.provider}
              className="p-4 rounded border border-primary/30 bg-soft-teal/25 flex flex-col gap-3"
            >
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div className="flex items-start gap-3 min-w-0">
                  <span className="inline-flex items-center justify-center w-10 h-10 rounded bg-soft-teal text-primary-navy shrink-0">
                    <span className="material-symbols-outlined text-[20px]" aria-hidden="true">
                      {service.iconConnected}
                    </span>
                  </span>
                  <div className="flex flex-col gap-1 min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-headline text-title-sm text-primary-navy">
                        {service.name}
                      </span>
                      <span className="px-2 py-0.5 rounded-full bg-soft-green text-on-soft-green font-label text-label-sm">
                        Connected
                      </span>
                      {service.accountLabel ? (
                        <span className="font-label text-label-sm text-text-secondary truncate">
                          {service.accountLabel}
                        </span>
                      ) : null}
                    </div>
                    <span className="font-body text-body-sm text-text-secondary">
                      {service.permissionsSummary}
                    </span>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={() => onRequestDisconnect(service)}
                  className="h-9 px-3.5 rounded border border-error/40 bg-surface text-error hover:bg-soft-red font-label text-label-md shrink-0 self-start sm:self-center whitespace-nowrap cursor-pointer transition-colors duration-state-change"
                >
                  Disconnect
                </button>
              </div>

              {service.feedUrl ? (
                <div className="pt-2.5 border-t border-primary/15 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
                  <div className="flex flex-col gap-0.5 min-w-0">
                    <span className="font-label text-label-sm text-text-secondary">
                      Private read-only feed URL (do not share publicly)
                    </span>
                    <code className="font-mono text-body-sm text-primary-navy truncate block">
                      {service.feedUrl}
                    </code>
                  </div>
                  <button
                    type="button"
                    onClick={() => onCopyFeedUrl(service)}
                    className="h-8 px-3 rounded border border-border bg-surface text-primary-navy hover:bg-surface-subtle font-label text-label-md shrink-0 self-start sm:self-center cursor-pointer"
                  >
                    {copiedProvider === service.provider ? 'Copied' : 'Copy Feed URL'}
                  </button>
                </div>
              ) : null}
            </div>
          ))}
        </div>
      )}
    </section>
  );
}

/**
 * Stitch Section 2 — Available Integrations (strictly project-scoped supported integrations).
 */
export function AvailableIntegrationsSection({
  availableServices = [],
  isLoading = false,
  loadError = null,
  connectingProvider = null,
  onConnect,
}) {
  return (
    <section
      className="bg-surface border border-border rounded-md p-6 flex flex-col gap-4"
      aria-labelledby="available-heading"
    >
      <div className="flex items-center justify-between gap-2 pb-3 border-b border-border">
        <h2 id="available-heading" className="font-headline text-title-md text-primary-navy">
          Available integrations
        </h2>
        <span className="px-2.5 py-0.5 rounded-full bg-soft-teal text-primary-navy font-label text-label-sm">
          {loadError ? 'Unavailable' : 'Ready to connect'}
        </span>
      </div>

      {isLoading ? (
        <div className="h-24 rounded bg-surface-subtle/70 border border-border animate-pulse" />
      ) : loadError ? (
        <div className="p-4 rounded border border-border bg-background/60">
          <p className="font-body text-body-sm text-text-secondary">
            Available integrations will appear here once the backend integrations service is
            reachable.
          </p>
        </div>
      ) : availableServices.length === 0 ? (
        <div className="p-4 rounded border border-border bg-background/60">
          <p className="font-body text-body-sm text-text-secondary">
            All currently supported integrations are already connected to your account.
          </p>
        </div>
      ) : (
        <div className="flex flex-col gap-3">
          {availableServices.map((service) => {
            const isConnecting = connectingProvider === service.provider;
            const hasWarning =
              service.status === 'error' ||
              service.status === 'permission_revoked' ||
              service.status === 'expired';

            return (
              <div
                key={service.provider}
                className="p-4 rounded border border-border bg-background/50 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
              >
                <div className="flex items-start gap-3 min-w-0">
                  <span className="inline-flex items-center justify-center w-10 h-10 rounded bg-surface border border-border text-primary-navy shrink-0">
                    <span className="material-symbols-outlined text-[20px]" aria-hidden="true">
                      {service.iconAvailable}
                    </span>
                  </span>
                  <div className="flex flex-col gap-1 min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-headline text-title-sm text-primary-navy">
                        {service.name}
                      </span>
                      <span
                        className={`px-2 py-0.5 rounded-full font-label text-label-sm ${
                          hasWarning
                            ? 'bg-soft-amber text-on-soft-amber'
                            : 'bg-surface-subtle text-primary-navy'
                        }`}
                      >
                        {hasWarning ? 'Attention needed' : 'Not connected'}
                      </span>
                    </div>
                    <span className="font-body text-body-sm text-text-secondary text-pretty">
                      {service.availableDescription}
                    </span>
                    {service.errorMessage ? (
                      <span className="font-body text-body-sm text-error">
                        {service.errorMessage}
                      </span>
                    ) : null}
                  </div>
                </div>

                <button
                  type="button"
                  disabled={Boolean(connectingProvider)}
                  onClick={() => onConnect(service)}
                  className="h-9 px-4 rounded bg-primary text-on-primary hover:bg-primary-navy font-label text-label-md shrink-0 self-start sm:self-center whitespace-nowrap transition-colors duration-state-change cursor-pointer disabled:opacity-60 disabled:cursor-not-allowed"
                >
                  {isConnecting
                    ? 'Connecting...'
                    : hasWarning
                      ? 'Reconnect'
                      : 'Connect'}
                </button>
              </div>
            );
          })}
        </div>
      )}
    </section>
  );
}

/**
 * Stitch Section 3 — Planned Future-Release Integrations (strictly read-only roadmap disclosure).
 */
export function PlannedIntegrationsSection() {
  return (
    <section
      className="bg-surface border border-border rounded-md p-6 flex flex-col gap-4"
      aria-labelledby="future-heading"
    >
      <div className="flex flex-col gap-0.5 pb-3 border-b border-border">
        <h2 id="future-heading" className="font-headline text-title-md text-primary-navy">
          Not yet available
        </h2>
        <p className="font-body text-body-sm text-text-secondary">
          Planned integrations for future releases. These services are not currently connected or
          active.
        </p>
      </div>

      <div className="divide-y divide-border border border-border rounded">
        {PLANNED_FUTURE_INTEGRATIONS.map((item) => (
          <div
            key={item.key}
            className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
          >
            <div className="flex items-start gap-3 min-w-0">
              <span className="inline-flex items-center justify-center w-9 h-9 rounded bg-surface-subtle text-text-secondary shrink-0">
                <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
                  {item.icon}
                </span>
              </span>
              <div className="flex flex-col gap-0.5 min-w-0">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="font-label text-label-lg text-primary-navy">{item.name}</span>
                  <span className="px-2 py-0.5 rounded-full bg-surface-subtle text-primary-navy font-label text-label-sm">
                    Not yet available
                  </span>
                </div>
                <span className="font-body text-body-sm text-text-secondary">
                  {item.description}
                </span>
              </div>
            </div>
            <span className="font-label text-label-md text-text-secondary shrink-0">Planned</span>
          </div>
        ))}
      </div>
    </section>
  );
}

/**
 * Stitch Disconnect Confirmation Modal (#disconnect-modal).
 */
export function DisconnectConfirmModal({
  service,
  isDisconnecting = false,
  onCancel,
  onConfirm,
}) {
  useEffect(() => {
    if (!service) return undefined;
    const handleKeyDown = (event) => {
      if (event.key === 'Escape' && !isDisconnecting) {
        onCancel();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [service, isDisconnecting, onCancel]);

  if (!service) return null;

  return (
    <div
      id="disconnect-modal"
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-primary-navy/50"
      role="dialog"
      aria-modal="true"
      aria-labelledby="disc-modal-title"
    >
      <div className="bg-surface border border-border rounded-md max-w-md w-full p-6 flex flex-col gap-4 shadow-lg">
        <h2 id="disc-modal-title" className="font-headline text-title-md text-primary-navy">
          Disconnect {service.name}?
        </h2>
        <p className="font-body text-body-sm text-text-secondary text-pretty">
          {service.disconnectWarning}
        </p>
        <div className="flex items-center justify-end gap-2.5 pt-2">
          <button
            id="disc-cancel-btn"
            type="button"
            disabled={isDisconnecting}
            onClick={onCancel}
            className="h-9 px-3.5 rounded border border-border bg-surface text-primary-navy hover:bg-surface-subtle font-label text-label-md cursor-pointer disabled:opacity-50"
          >
            Cancel
          </button>
          <button
            id="disc-confirm-btn"
            type="button"
            disabled={isDisconnecting}
            onClick={onConfirm}
            className="h-9 px-3.5 rounded bg-error text-on-error hover:bg-primary-navy font-label text-label-md cursor-pointer disabled:opacity-60"
          >
            {isDisconnecting ? 'Disconnecting...' : 'Disconnect'}
          </button>
        </div>
      </div>
    </div>
  );
}
