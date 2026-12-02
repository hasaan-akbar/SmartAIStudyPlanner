import { NavLink } from 'react-router-dom';
import { WORKSPACE_ROUTES } from '../../../app/constants/routes';
import WorkspaceLayout from '../../../components/layout/WorkspaceLayout';
import NotificationSettingsForm from '../components/NotificationSettingsForm';
import {
  NotificationSettingsLoadErrorState,
  NotificationSettingsLoadingSkeleton,
} from '../components/NotificationSettingsStates';
import { useNotificationSettings } from '../hooks/useNotificationSettings';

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
 * Screen 36 — Notification Settings (`/settings/notifications`).
 * Manages authenticated notification delivery channels (In-App, Email, Browser with explicit consent,
 * unsupported SMS/Mobile Push) and alert categories while strictly respecting server capabilities
 * and verified backend persistence.
 */
export default function NotificationSettingsPage() {
  const {
    savedSettings,
    draftSettings,
    capabilities,
    resolvedEmail,
    browserPermission,
    browserConsentOpen,
    isRequestingPermission,
    browserNotice,
    hasLoadedFromServer,
    hasUnsavedChanges,
    hasAnyActiveDeliveryChannel,
    isLoading,
    loadError,
    isSaving,
    saveError,
    saveSuccessText,
    toggleChannel,
    toggleAlert,
    confirmBrowserPermissionConsent,
    cancelBrowserPermissionConsent,
    discardChanges,
    savePreferences,
    reloadPreferences,
  } = useNotificationSettings();

  let statusPill = null;
  if (isSaving) {
    statusPill = {
      className:
        'inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-soft-teal text-on-soft-teal font-label text-label-md self-start sm:self-auto shrink-0',
      icon: 'sync',
      text: 'Saving changes...',
    };
  } else if (saveError) {
    statusPill = {
      className:
        'inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-soft-red text-on-soft-red font-label text-label-md self-start sm:self-auto shrink-0',
      icon: 'error',
      text: 'Save failed',
    };
  } else if (hasUnsavedChanges) {
    statusPill = {
      className:
        'inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-soft-amber text-on-soft-amber font-label text-label-md self-start sm:self-auto shrink-0',
      icon: 'edit',
      text: 'Unsaved changes',
    };
  } else if (hasLoadedFromServer) {
    statusPill = {
      className:
        'inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-soft-green text-on-soft-green font-label text-label-md self-start sm:self-auto shrink-0',
      icon: 'check_circle',
      text: 'All changes saved',
    };
  }

  return (
    <WorkspaceLayout
      pageTitle="Settings"
      pageSubtitle="Notification Preferences"
      hideHeaderSearch
      mainClassName="max-w-4xl px-4 sm:px-6 lg:px-8 py-6 lg:py-8 gap-6"
    >
      {/* Page Heading & Settings Tabs */}
      <section className="flex flex-col gap-4">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
          <div className="flex flex-col gap-1">
            <h1 className="font-headline text-headline-lg text-primary-navy">
              Notification Settings
            </h1>
            <p className="font-body text-body-md text-text-secondary">
              Choose which reminders and account updates you receive, and where they are delivered.
            </p>
          </div>

          {statusPill ? (
            <span id="save-status-pill" className={statusPill.className}>
              <span className="material-symbols-outlined text-[15px]" aria-hidden="true">
                {statusPill.icon}
              </span>
              <span>{statusPill.text}</span>
            </span>
          ) : null}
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

      {/* Verified Backend Save Feedback */}
      {saveSuccessText ? (
        <div
          role="status"
          aria-live="polite"
          className="p-4 rounded bg-soft-green text-on-soft-green flex items-center gap-3"
        >
          <span className="material-symbols-outlined text-[20px] shrink-0" aria-hidden="true">
            check_circle
          </span>
          <span className="font-body text-body-sm font-medium">{saveSuccessText}</span>
        </div>
      ) : null}

      {/* Honest Backend Save Failure Banner */}
      {saveError ? (
        <div
          role="alert"
          aria-live="assertive"
          className="p-4 rounded bg-soft-red text-on-soft-red border border-error/30 flex items-start gap-3"
        >
          <span
            className="material-symbols-outlined text-[20px] text-error shrink-0 mt-0.5"
            aria-hidden="true"
          >
            error
          </span>
          <div className="flex flex-col gap-0.5">
            <span className="font-title text-title-sm">{saveError.title}</span>
            <span className="font-body text-body-sm">{saveError.message}</span>
            {saveError.requestId ? (
              <span className="font-label text-label-md opacity-80">
                Reference ID: <span className="font-mono">{saveError.requestId}</span>
              </span>
            ) : null}
          </div>
        </div>
      ) : null}

      {/* Main Content Body */}
      {isLoading ? (
        <NotificationSettingsLoadingSkeleton />
      ) : loadError ? (
        <NotificationSettingsLoadErrorState error={loadError} onRetry={reloadPreferences} />
      ) : (
        <NotificationSettingsForm
          savedSettings={savedSettings}
          draftSettings={draftSettings}
          capabilities={capabilities}
          resolvedEmail={resolvedEmail}
          browserPermission={browserPermission}
          browserConsentOpen={browserConsentOpen}
          isRequestingPermission={isRequestingPermission}
          browserNotice={browserNotice}
          hasLoadedFromServer={hasLoadedFromServer}
          hasUnsavedChanges={hasUnsavedChanges}
          hasAnyActiveDeliveryChannel={hasAnyActiveDeliveryChannel}
          isSaving={isSaving}
          onToggleChannel={toggleChannel}
          onToggleAlert={toggleAlert}
          onConfirmBrowserConsent={confirmBrowserPermissionConsent}
          onCancelBrowserConsent={cancelBrowserPermissionConsent}
          onDiscardChanges={discardChanges}
          onSave={savePreferences}
        />
      )}
    </WorkspaceLayout>
  );
}
