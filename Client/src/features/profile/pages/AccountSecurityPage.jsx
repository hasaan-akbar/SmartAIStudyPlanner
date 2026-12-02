import { Link, NavLink } from 'react-router-dom';
import { AUTH_ROUTES, WORKSPACE_ROUTES } from '../../../app/constants/routes';
import WorkspaceLayout from '../../../components/layout/WorkspaceLayout';
import ActiveSessionsCard from '../components/ActiveSessionsCard';
import ChangePasswordCard from '../components/ChangePasswordCard';
import SecurityConfirmModal from '../components/SecurityConfirmModal';
import { useAccountSecurity } from '../hooks/useAccountSecurity';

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
 * Screen 38 — Account Security (`/settings/security`).
 * Provides authenticated password updates with current-password verification, live 12-character
 * password rules, active session overview, and confirmed destructive session revocation.
 */
export default function AccountSecurityPage() {
  const {
    formValues,
    visibility,
    passwordRules,
    fieldErrors,
    isChangingPassword,
    passwordSuccessText,
    passwordError,
    sessions,
    otherSessions,
    canRevokeSessions,
    isLoadingSessions,
    sessionsError,
    confirmDialog,
    isRevoking,
    sessionActionFeedback,
    sessionActionError,
    updateField,
    toggleFieldVisibility,
    submitPasswordChange,
    reloadSessions,
    requestRevokeSession,
    requestRevokeOtherSessions,
    closeConfirmDialog,
    confirmRevocation,
  } = useAccountSecurity();

  return (
    <WorkspaceLayout
      pageTitle="Settings"
      pageSubtitle="Account Security"
      hideHeaderSearch
      mainClassName="max-w-4xl px-4 sm:px-6 lg:px-8 py-6 lg:py-8 gap-6"
    >
      {/* Page Heading & Settings Tabs */}
      <section className="flex flex-col gap-4">
        <div className="flex flex-col gap-1">
          <h1 className="font-headline text-headline-lg text-primary-navy">Account Security</h1>
          <p className="font-body text-body-md text-text-secondary">
            Update your account password and review your current sign-in session.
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

      {/* Verified Password Update Banner */}
      {passwordSuccessText ? (
        <div
          id="sec-success-banner"
          className="p-4 rounded bg-soft-green text-on-soft-green flex items-center gap-3"
          role="status"
          aria-live="polite"
        >
          <span className="material-symbols-outlined text-[20px] shrink-0" aria-hidden="true">
            check_circle
          </span>
          <span className="font-body text-body-sm font-medium">{passwordSuccessText}</span>
        </div>
      ) : null}

      {/* Honest Password Validation / Backend Error Banner */}
      {passwordError ? (
        <div
          id="sec-error-banner"
          className="p-4 rounded bg-soft-red text-on-soft-red border border-error/30 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
          role="alert"
          aria-live="assertive"
        >
          <div className="flex items-start gap-3">
            <span
              className="material-symbols-outlined text-[20px] text-error shrink-0 mt-0.5"
              aria-hidden="true"
            >
              error
            </span>
            <div className="flex flex-col gap-0.5">
              <span className="font-title text-title-sm">{passwordError.title}</span>
              <span id="sec-error-text" className="font-body text-body-sm">
                {passwordError.message}
              </span>
              {passwordError.requestId ? (
                <span className="font-label text-label-md opacity-80">
                  Reference ID: <span className="font-mono">{passwordError.requestId}</span>
                </span>
              ) : null}
            </div>
          </div>

          {passwordError.status === 401 && passwordError.code === 'UNAUTHORIZED' ? (
            <Link
              to={AUTH_ROUTES.LOGIN}
              className="h-9 px-3.5 rounded bg-primary text-on-primary hover:bg-primary-navy font-label text-label-md inline-flex items-center justify-center shrink-0"
            >
              Sign In
            </Link>
          ) : null}
        </div>
      ) : null}

      {/* Change Password Card */}
      <ChangePasswordCard
        formValues={formValues}
        visibility={visibility}
        passwordRules={passwordRules}
        fieldErrors={fieldErrors}
        isSubmitting={isChangingPassword}
        onUpdateField={updateField}
        onToggleVisibility={toggleFieldVisibility}
        onSubmit={submitPasswordChange}
      />

      {/* Active Sessions & Revocation Card */}
      <ActiveSessionsCard
        sessions={sessions}
        otherSessions={otherSessions}
        canRevokeSessions={canRevokeSessions}
        isLoading={isLoadingSessions}
        error={sessionsError}
        actionFeedback={sessionActionFeedback}
        actionError={sessionActionError}
        onRetry={reloadSessions}
        onRequestRevokeSession={requestRevokeSession}
        onRequestRevokeOthers={requestRevokeOtherSessions}
      />

      {/* Destructive Session Revocation Confirmation Modal */}
      <SecurityConfirmModal
        dialog={confirmDialog}
        otherSessionsCount={otherSessions.length}
        isRevoking={isRevoking}
        onCancel={closeConfirmDialog}
        onConfirm={confirmRevocation}
      />
    </WorkspaceLayout>
  );
}
