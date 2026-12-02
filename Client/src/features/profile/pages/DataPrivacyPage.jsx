import { Link, NavLink } from 'react-router-dom';
import { AUTH_ROUTES, WORKSPACE_ROUTES } from '../../../app/constants/routes';
import WorkspaceLayout from '../../../components/layout/WorkspaceLayout';
import {
  AccountDeletionDialogs,
  AccountDeletionSection,
} from '../components/AccountDeletionSection';
import {
  DataExportSection,
  DataRetentionSection,
} from '../components/DataExportSection';
import { useDataPrivacy } from '../hooks/useDataPrivacy';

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
 * Screen 39 — Data & Privacy (`/settings/data-privacy`).
 * Provides audited personal data export requests (when supported by server), retention
 * transparency, optional backend-synced consent controls, and a two-step destructive
 * account deletion workflow that never claims deletion without backend confirmation.
 */
export default function DataPrivacyPage() {
  const {
    privacyStatus,
    resolvedEmail,
    exportFormat,
    exportSupported,
    deletionSupported,
    requirePasswordForDeletion,
    isExportInProgress,
    hasPendingDeletion,
    isLoading,
    loadError,
    isRequestingExport,
    isSavingConsents,
    deleteDialogStep,
    deleteAckChecked,
    deleteConfirmPhrase,
    deletePassword,
    deleteValidationError,
    isStep2Valid,
    isSubmittingDeletion,
    statusBanner,
    actionError,
    setExportFormat,
    setDeleteAckChecked,
    setDeleteConfirmPhrase,
    setDeletePassword,
    submitDataExport,
    toggleConsent,
    openDeleteStep1,
    proceedToDeleteStep2,
    closeDeleteDialogs,
    submitAccountDeletion,
    reloadPrivacyStatus,
  } = useDataPrivacy();

  return (
    <WorkspaceLayout
      pageTitle="Settings"
      pageSubtitle="Account Data & Privacy"
      hideHeaderSearch
      mainClassName="max-w-4xl px-4 sm:px-6 lg:px-8 py-6 lg:py-8 gap-6"
    >
      {/* Page Heading & Settings Tabs */}
      <section className="flex flex-col gap-4">
        <div className="flex flex-col gap-1">
          <h1 className="font-headline text-headline-lg text-primary-navy">Data &amp; Privacy</h1>
          <p className="font-body text-body-md text-text-secondary">
            Request a copy of your study records, review how data is retained, or permanently delete
            your account.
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

      {/* Verified Backend Privacy Action Banner */}
      {statusBanner ? (
        <div
          id="privacy-status-banner"
          className="p-4 rounded bg-soft-teal text-primary-navy flex items-start gap-3"
          role="status"
          aria-live="polite"
        >
          <span
            className="material-symbols-outlined text-[20px] shrink-0 mt-0.5"
            aria-hidden="true"
          >
            info
          </span>
          <span id="privacy-status-text" className="font-body text-body-sm font-medium">
            {statusBanner}
          </span>
        </div>
      ) : null}

      {/* Honest Backend Privacy Action Error Banner */}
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

      {/* Section 1: Request Data Export */}
      <DataExportSection
        privacyStatus={privacyStatus}
        resolvedEmail={resolvedEmail}
        exportFormat={exportFormat}
        exportSupported={exportSupported}
        isExportInProgress={isExportInProgress}
        isLoading={isLoading}
        loadError={loadError}
        isRequestingExport={isRequestingExport}
        onChangeFormat={setExportFormat}
        onRequestExport={submitDataExport}
        onRetryLoad={reloadPrivacyStatus}
      />

      {/* Section 2: Data Retention & Legal Obligations */}
      <DataRetentionSection
        consents={privacyStatus?.consents ?? null}
        isSavingConsents={isSavingConsents}
        onToggleConsent={toggleConsent}
      />

      {/* Section 3: Account Deletion (Danger Zone) */}
      <AccountDeletionSection
        resolvedEmail={resolvedEmail}
        deletionRequest={privacyStatus?.deletionRequest ?? null}
        hasPendingDeletion={hasPendingDeletion}
        deletionSupported={deletionSupported}
        onOpenStep1={openDeleteStep1}
      />

      {/* Two-Step Destructive Confirmation Dialogs */}
      <AccountDeletionDialogs
        step={deleteDialogStep}
        resolvedEmail={resolvedEmail}
        ackChecked={deleteAckChecked}
        confirmPhrase={deleteConfirmPhrase}
        password={deletePassword}
        requirePassword={requirePasswordForDeletion}
        validationError={deleteValidationError}
        isStep2Valid={isStep2Valid}
        isSubmitting={isSubmittingDeletion}
        onChangeAck={setDeleteAckChecked}
        onChangePhrase={setDeleteConfirmPhrase}
        onChangePassword={setDeletePassword}
        onContinueToStep2={proceedToDeleteStep2}
        onClose={closeDeleteDialogs}
        onSubmitFinal={submitAccountDeletion}
      />
    </WorkspaceLayout>
  );
}
