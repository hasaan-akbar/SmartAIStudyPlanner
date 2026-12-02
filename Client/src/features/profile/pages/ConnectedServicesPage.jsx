import { Link, NavLink } from 'react-router-dom';
import { AUTH_ROUTES, WORKSPACE_ROUTES } from '../../../app/constants/routes';
import WorkspaceLayout from '../../../components/layout/WorkspaceLayout';
import {
  AvailableIntegrationsSection,
  ConnectedServicesSection,
  DisconnectConfirmModal,
  PlannedIntegrationsSection,
} from '../components/ConnectedServicesSections';
import { useConnectedServices } from '../hooks/useConnectedServices';

const SETTINGS_TABS = [
  { key: 'profile', label: 'Profile', to: WORKSPACE_ROUTES.SETTINGS },
  { key: 'academic', label: 'Academic Preferences', to: WORKSPACE_ROUTES.SETTINGS_ACADEMIC },
  { key: 'schedule', label: 'Schedule Preferences', to: WORKSPACE_ROUTES.SETTINGS_SCHEDULE },
  { key: 'notifications', label: 'Notifications', to: WORKSPACE_ROUTES.SETTINGS_NOTIFICATIONS },
  { key: 'security', label: 'Security', to: WORKSPACE_ROUTES.SETTINGS_SECURITY },
  { key: 'connected', label: 'Connected Services', to: WORKSPACE_ROUTES.SETTINGS_CONNECTED },
  { key: 'data-privacy', label: 'Data & Privacy', to: WORKSPACE_ROUTES.SETTINGS_DATA_PRIVACY },
  { key: 'subscription', label: 'Subscription', to: WORKSPACE_ROUTES.BILLING },
];

/**
 * Screen 40 — Connected Services (`/settings/connected`).
 * Displays real backend connection state for SRS-supported integrations (iCalendar .ics feed
 * and any server-enabled OAuth providers), clearly separates planned future-release integrations,
 * and handles secure connect/OAuth/disconnect workflows without ever displaying fake connections.
 */
export default function ConnectedServicesPage() {
  const {
    connectedServices,
    availableServices,
    totalConnected,
    isLoading,
    loadError,
    connectingProvider,
    disconnectTarget,
    isDisconnecting,
    statusBanner,
    actionError,
    copiedProvider,
    connectService,
    requestDisconnect,
    cancelDisconnect,
    confirmDisconnect,
    copyFeedUrl,
    reloadIntegrations,
  } = useConnectedServices();

  return (
    <WorkspaceLayout
      pageTitle="Settings"
      pageSubtitle="Connected Services & Integrations"
      hideHeaderSearch
      mainClassName="max-w-4xl px-4 sm:px-6 lg:px-8 py-6 lg:py-8 gap-6"
    >
      {/* Page Heading & Settings Tabs */}
      <section className="flex flex-col gap-4">
        <div className="flex flex-col gap-1">
          <h1 className="font-headline text-headline-lg text-primary-navy">Connected Services</h1>
          <p className="font-body text-body-md text-text-secondary">
            Manage external calendar feeds and review upcoming integrations. No external calendars
            are connected unless you explicitly enable them.
          </p>
        </div>

        {/* Settings Sub-Navigation */}
        <nav
          aria-label="Settings sections"
          className="flex items-center gap-1 border-b border-border overflow-x-auto"
        >
          {SETTINGS_TABS.map((tab) => (
            <NavLink
              key={tab.key}
              to={tab.to}
              className={({ isActive }) =>
                `px-3.5 py-2.5 border-b-2 font-label text-label-md whitespace-nowrap transition-colors ${
                  isActive
                    ? 'border-primary text-primary-navy'
                    : 'border-transparent text-text-secondary hover:text-primary-navy'
                }`
              }
            >
              {tab.label}
            </NavLink>
          ))}
        </nav>
      </section>

      {/* Verified Backend Connection Feedback Banner */}
      {statusBanner ? (
        <div
          id="conn-status-banner"
          className="p-4 rounded bg-soft-teal text-primary-navy flex items-center gap-3"
          role="status"
          aria-live="polite"
        >
          <span className="material-symbols-outlined text-[20px] shrink-0" aria-hidden="true">
            info
          </span>
          <span id="conn-status-text" className="font-body text-body-sm font-medium">
            {statusBanner}
          </span>
        </div>
      ) : null}

      {/* Honest Connection / Permission Error Banner */}
      {actionError ? (
        <div
          role="alert"
          aria-live="assertive"
          className="p-4 rounded bg-soft-red text-on-soft-red border border-error/30 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
        >
          <div className="flex items-start gap-3">
            <span
              className="material-symbols-outlined text-[20px] text-error shrink-0 mt-0.5"
              aria-hidden="true"
            >
              error
            </span>
            <div className="flex flex-col gap-0.5">
              <span className="font-title text-title-sm">{actionError.title}</span>
              <span className="font-body text-body-sm">{actionError.message}</span>
              {actionError.requestId ? (
                <span className="font-label text-label-md opacity-80">
                  Reference ID: <span className="font-mono">{actionError.requestId}</span>
                </span>
              ) : null}
            </div>
          </div>

          {actionError.status === 401 ? (
            <Link
              to={AUTH_ROUTES.LOGIN}
              className="h-9 px-3.5 rounded bg-primary text-on-primary hover:bg-primary-navy font-label text-label-md inline-flex items-center justify-center shrink-0"
            >
              Sign In
            </Link>
          ) : null}
        </div>
      ) : null}

      {/* Section 1: Connected Services */}
      <ConnectedServicesSection
        connectedServices={connectedServices}
        totalConnected={totalConnected}
        isLoading={isLoading}
        loadError={loadError}
        copiedProvider={copiedProvider}
        onCopyFeedUrl={copyFeedUrl}
        onRequestDisconnect={requestDisconnect}
        onRetry={reloadIntegrations}
      />

      {/* Section 2: Available Integrations */}
      <AvailableIntegrationsSection
        availableServices={availableServices}
        isLoading={isLoading}
        loadError={loadError}
        connectingProvider={connectingProvider}
        onConnect={connectService}
      />

      {/* Section 3: Not Yet Available (Future Releases) */}
      <PlannedIntegrationsSection />

      {/* Disconnect Confirmation Modal */}
      <DisconnectConfirmModal
        service={disconnectTarget}
        isDisconnecting={isDisconnecting}
        onCancel={cancelDisconnect}
        onConfirm={confirmDisconnect}
      />
    </WorkspaceLayout>
  );
}
