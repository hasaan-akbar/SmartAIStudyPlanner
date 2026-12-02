import AdminLayout from '../../../components/layout/AdminLayout';
import { AdminDashboardErrorCard } from '../components/AdminDashboardWidgets';
import {
  AdminSystemSettingsSkeleton,
  ConfirmSystemSettingsPanel,
  EditableSettingsColumn,
  ReadOnlyTelemetryColumn,
  SystemSettingsHeaderActions,
  SystemSettingsHistoryCard,
  UninitializedSettingsCard,
} from '../components/AdminSystemSettingsViews';
import { useAdminSystemSettings } from '../hooks/useAdminSystemSettings';

/**
 * Screen 64 — Admin System Settings (`/admin/settings`).
 * Protected administrative console separating safe editable application configuration
 * from read-only infrastructure health telemetry (secrets and env vars never exposed).
 */
export default function AdminSystemSettingsPage() {
  const {
    canEditSettings,
    isAuthorized,
    isUninitialized,
    isLocked,
    lockReason,
    draftSettings,
    providers,
    systemHealth,
    history,
    diffs,
    hasUnsavedChanges,
    hasHighImpactChanges,
    isLoading,
    isRefreshing,
    loadError,
    fieldErrors,
    confirmOpen,
    auditReason,
    auditReasonError,
    isSaving,
    saveError,
    saveToast,
    handleFieldChange,
    handleResetBaseline,
    handleRequestSave,
    handleToggleMaintenanceFromMenu,
    handleCancelConfirm,
    handleAuditReasonChange,
    handleApplySettings,
    dismissToast,
    dismissSaveError,
    reloadSettings,
    refreshSettings,
  } = useAdminSystemSettings();

  const fieldErrorKeys = Object.keys(fieldErrors);
  const controlsDisabled = !canEditSettings || isSaving;

  const headerActions = (
    <SystemSettingsHeaderActions
      canEditSettings={canEditSettings}
      draftSettings={draftSettings}
      hasUnsavedChanges={hasUnsavedChanges}
      isLoading={isLoading}
      isRefreshing={isRefreshing}
      isSaving={isSaving}
      loadError={loadError}
      onRefresh={refreshSettings}
      onResetBaseline={handleResetBaseline}
      onToggleMaintenance={handleToggleMaintenanceFromMenu}
      onRequestSave={handleRequestSave}
    />
  );

  return (
    <AdminLayout
      pageTitle="System Settings"
      pageSubtitle="Editable platform configuration & read-only provider telemetry"
      headerActions={headerActions}
      mainClassName="max-w-7xl px-4 sm:px-6 lg:px-8 py-5 sm:py-6 gap-5 sm:gap-6"
    >
      {/* Form Validation Summary Banner */}
      {fieldErrorKeys.length > 0 ? (
        <div
          className="p-4 rounded-md bg-soft-red text-on-soft-red border border-error/30 flex items-start justify-between gap-3"
          role="alert"
        >
          <div className="flex items-start gap-2.5 min-w-0">
            <span className="material-symbols-outlined text-[20px] text-error shrink-0 mt-0.5" aria-hidden="true">
              error
            </span>
            <div className="flex flex-col gap-1">
              <span className="font-title text-title-sm">Configuration has validation errors</span>
              <span className="font-body text-body-sm">
                Review the highlighted fields below before saving your platform configuration.
              </span>
            </div>
          </div>
          <button
            type="button"
            onClick={handleResetBaseline}
            className="font-label text-label-sm underline shrink-0"
          >
            Reset Fields
          </button>
        </div>
      ) : null}

      {/* Server or Network Save Error Banner (preserves unsaved edits) */}
      {saveError ? (
        <div
          className={`p-4 rounded-md border flex flex-col sm:flex-row sm:items-center justify-between gap-3 ${
            saveError.isNetwork
              ? 'bg-soft-amber text-on-soft-amber border-warning/30'
              : 'bg-soft-red text-on-soft-red border-error/30'
          }`}
          role="alert"
        >
          <div className="flex items-start gap-2.5 min-w-0">
            <span
              className={`material-symbols-outlined text-[20px] shrink-0 mt-0.5 ${
                saveError.isNetwork ? '' : 'text-error'
              }`}
              aria-hidden="true"
            >
              {saveError.isNetwork ? 'wifi_off' : 'cloud_off'}
            </span>
            <div className="flex flex-col gap-0.5">
              <span className="font-title text-title-sm">{saveError.title}</span>
              <span className="font-body text-body-sm">{saveError.message}</span>
            </div>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={handleApplySettings}
              disabled={isSaving}
              className="h-9 px-3 rounded bg-primary text-on-primary hover:bg-primary-navy font-label text-label-sm disabled:opacity-50"
            >
              {saveError.isNetwork ? 'Reconnect & Retry' : 'Retry Save'}
            </button>
            <button
              type="button"
              onClick={handleResetBaseline}
              disabled={isSaving}
              className="h-9 px-3 rounded border border-border bg-surface text-primary-navy hover:bg-surface-subtle font-label text-label-sm disabled:opacity-50"
            >
              Discard Edits
            </button>
            <button
              type="button"
              onClick={dismissSaveError}
              className="font-label text-label-sm underline px-1"
            >
              Dismiss
            </button>
          </div>
        </div>
      ) : null}

      {/* Read-Only / Locked Controls Notice Banner */}
      {!isLoading && !loadError && !isUninitialized && (!isAuthorized || isLocked) ? (
        <div
          className="p-4 rounded-md bg-surface-subtle text-primary-navy border border-border flex items-center justify-between gap-3"
          role="status"
        >
          <div className="flex items-center gap-2.5 min-w-0">
            <span className="material-symbols-outlined text-[20px] text-text-secondary shrink-0" aria-hidden="true">
              lock
            </span>
            <div className="flex flex-col gap-0.5">
              <span className="font-title text-title-sm">Settings are currently read-only</span>
              <span className="font-body text-body-sm text-text-secondary">
                {lockReason ||
                  'Controls are locked while a policy deployment is in progress or when signed in with read-only privileges.'}
              </span>
            </div>
          </div>
        </div>
      ) : null}

      {/* Confirmation Panel for Audited / High-Impact Configuration Changes */}
      {confirmOpen && canEditSettings ? (
        <ConfirmSystemSettingsPanel
          diffs={diffs}
          hasHighImpactChanges={hasHighImpactChanges}
          auditReason={auditReason}
          auditReasonError={auditReasonError}
          isSaving={isSaving}
          onAuditReasonChange={handleAuditReasonChange}
          onCancel={handleCancelConfirm}
          onApply={handleApplySettings}
        />
      ) : null}

      {/* Server-Confirmed Saved Feedback Toast */}
      {saveToast ? (
        <div
          className="p-3.5 rounded bg-soft-green text-on-soft-green border border-success/30 flex items-center justify-between gap-3"
          role="status"
        >
          <div className="flex items-center gap-2 min-w-0">
            <span className="material-symbols-outlined text-[18px] shrink-0" aria-hidden="true">
              check_circle
            </span>
            <span className="font-body text-body-sm font-medium">{saveToast}</span>
          </div>
          <button
            type="button"
            onClick={dismissToast}
            className="font-label text-label-sm underline shrink-0 rounded px-1"
          >
            Dismiss
          </button>
        </div>
      ) : null}

      {/* Loading, Error, Uninitialized, or Populated Content */}
      {isLoading ? (
        <AdminSystemSettingsSkeleton />
      ) : loadError ? (
        <AdminDashboardErrorCard error={loadError} onRetry={reloadSettings} />
      ) : isUninitialized || !draftSettings ? (
        <UninitializedSettingsCard onReload={reloadSettings} />
      ) : (
        <div className="flex flex-col gap-5 sm:gap-6">
          {/* Mobile Quick Section Jump Bar */}
          <nav aria-label="Settings sections" className="flex sm:hidden items-center gap-2 overflow-x-auto pb-1">
            <a
              href="#general-heading"
              className="px-3 py-1.5 rounded-full bg-surface border border-border font-label text-label-sm text-primary-navy whitespace-nowrap"
            >
              General
            </a>
            <a
              href="#availability-heading"
              className="px-3 py-1.5 rounded-full bg-surface border border-border font-label text-label-sm text-primary-navy whitespace-nowrap"
            >
              Features
            </a>
            <a
              href="#providers-heading"
              className="px-3 py-1.5 rounded-full bg-surface border border-border font-label text-label-sm text-primary-navy whitespace-nowrap"
            >
              Providers
            </a>
            <a
              href="#history-heading"
              className="px-3 py-1.5 rounded-full bg-surface border border-border font-label text-label-sm text-primary-navy whitespace-nowrap"
            >
              History
            </a>
          </nav>

          {/* 12-Col Split Workspace */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 sm:gap-6 items-start">
            <EditableSettingsColumn
              draftSettings={draftSettings}
              fieldErrors={fieldErrors}
              controlsDisabled={controlsDisabled}
              onFieldChange={handleFieldChange}
            />

            <ReadOnlyTelemetryColumn providers={providers} systemHealth={systemHealth} />
          </div>

          <SystemSettingsHistoryCard history={history} />
        </div>
      )}
    </AdminLayout>
  );
}
