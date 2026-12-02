import { useRef } from 'react';
import { NavLink } from 'react-router-dom';
import { WORKSPACE_ROUTES } from '../../../app/constants/routes';
import WorkspaceLayout from '../../../components/layout/WorkspaceLayout';
import {
  AccountInformationCard,
  ProfileDetailsForm,
} from '../components/ProfileDetailsForm';
import ProfileIdentityCard from '../components/ProfileIdentityCard';
import {
  ProfileLoadErrorState,
  ProfileLoadingSkeleton,
} from '../components/ProfileStates';
import { useProfileSettings } from '../hooks/useProfileSettings';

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
 * Screen 37 — Profile Settings (`/settings/profile`).
 * Manages authenticated personal profile details, local timezone, and optional profile photo
 * separately from Academic Preferences and Schedule Preferences, reflecting verified updates
 * across AuthContext and the shared WorkspaceLayout shell.
 */
export default function ProfileSettingsPage() {
  const fullNameInputRef = useRef(null);

  const {
    profile,
    formValues,
    fieldErrors,
    isEditing,
    hasUnsavedChanges,
    isLoading,
    loadError,
    isSaving,
    saveError,
    saveSuccessText,
    isUploadingAvatar,
    avatarError,
    startEditing,
    cancelEditing,
    updateField,
    saveProfile,
    handleAvatarSelected,
    handleRemoveAvatar,
    reloadProfile,
  } = useProfileSettings();

  const handleEditClick = () => {
    startEditing();
    requestAnimationFrame(() => {
      fullNameInputRef.current?.focus();
    });
  };

  return (
    <WorkspaceLayout
      pageTitle="Settings"
      pageSubtitle="Profile & Academic Identity"
      hideHeaderSearch
      mainClassName="max-w-4xl px-4 sm:px-6 lg:px-8 py-6 lg:py-8 gap-6"
    >
      {/* Page Heading & Settings Tabs */}
      <section className="flex flex-col gap-4">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
          <div className="flex flex-col gap-1">
            <h1 className="font-headline text-headline-lg text-primary-navy">Profile Settings</h1>
            <p className="font-body text-body-md text-text-secondary">
              Manage your personal details, academic identity, and local timezone.
            </p>
          </div>

          {!isLoading && !loadError && profile && !isEditing ? (
            <button
              id="edit-profile-btn"
              type="button"
              onClick={handleEditClick}
              className="h-10 px-4 rounded bg-primary text-on-primary hover:bg-primary-navy font-label text-label-lg inline-flex items-center justify-center gap-2 transition-colors duration-state-change self-start sm:self-auto shrink-0 whitespace-nowrap cursor-pointer focus-visible:outline focus-visible:outline-2 focus-visible:outline-primary"
            >
              <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
                edit
              </span>
              <span>Edit Profile</span>
            </button>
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

      {/* Verified Save Feedback Banner */}
      {saveSuccessText ? (
        <div
          id="profile-save-banner"
          className="p-4 rounded bg-soft-green text-on-soft-green flex items-center gap-3"
          role="status"
          aria-live="polite"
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

      {/* Main Content */}
      {isLoading ? (
        <ProfileLoadingSkeleton />
      ) : loadError || !profile ? (
        <ProfileLoadErrorState error={loadError} onRetry={reloadProfile} />
      ) : (
        <>
          <ProfileIdentityCard
            profile={profile}
            isEditing={isEditing}
            isUploadingAvatar={isUploadingAvatar}
            avatarError={avatarError}
            onSelectAvatar={handleAvatarSelected}
            onRemoveAvatar={handleRemoveAvatar}
          />

          <ProfileDetailsForm
            formValues={formValues}
            fieldErrors={fieldErrors}
            isEditing={isEditing}
            isSaving={isSaving}
            hasUnsavedChanges={hasUnsavedChanges}
            fullNameInputRef={fullNameInputRef}
            onUpdateField={updateField}
            onCancel={cancelEditing}
            onSubmit={saveProfile}
          />

          <AccountInformationCard profile={profile} />
        </>
      )}
    </WorkspaceLayout>
  );
}
