import { useEffect, useRef, useState } from 'react';
import {
  SUPPORTED_MAINTENANCE_MODES,
  SUPPORTED_MFA_POLICIES,
  SUPPORTED_SYSTEM_TIMEZONES,
} from '../validations/adminSystemSettingsUtils';

/**
 * Header Actions dropdown menu (`Actions`) + primary `Save Settings` CTA matching Stitch reference.
 */
export function SystemSettingsHeaderActions({
  canEditSettings,
  draftSettings,
  hasUnsavedChanges,
  isLoading,
  isRefreshing,
  isSaving,
  loadError,
  onRefresh,
  onResetBaseline,
  onToggleMaintenance,
  onRequestSave,
}) {
  const [menuOpen, setMenuOpen] = useState(false);
  const wrapperRef = useRef(null);
  const triggerRef = useRef(null);

  useEffect(() => {
    if (!menuOpen) return undefined;
    const handleClickOutside = (event) => {
      if (wrapperRef.current && !wrapperRef.current.contains(event.target)) {
        setMenuOpen(false);
      }
    };
    const handleKeyDown = (event) => {
      if (event.key === 'Escape') {
        setMenuOpen(false);
        triggerRef.current?.focus();
      }
    };
    document.addEventListener('click', handleClickOutside);
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('click', handleClickOutside);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [menuOpen]);

  const isMaintenanceEnabled = draftSettings?.maintenanceMode === 'Enabled';

  return (
    <div className="flex items-center gap-2 shrink-0">
      <div className="relative" ref={wrapperRef}>
        <button
          ref={triggerRef}
          type="button"
          onClick={() => setMenuOpen((prev) => !prev)}
          aria-haspopup="menu"
          aria-expanded={menuOpen}
          aria-controls="settings-actions-menu"
          className="h-9 sm:h-10 px-3 inline-flex items-center gap-1.5 rounded border border-border bg-surface text-primary-navy hover:bg-surface-subtle font-label text-label-md transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2 whitespace-nowrap"
        >
          <span>Actions</span>
          <span
            className={`material-symbols-outlined text-[18px] transition-transform ${
              menuOpen ? 'rotate-180' : ''
            }`}
            aria-hidden="true"
          >
            expand_more
          </span>
        </button>

        {menuOpen ? (
          <div
            id="settings-actions-menu"
            role="menu"
            className="absolute right-0 mt-1.5 w-60 rounded-md bg-surface border border-border shadow-md py-1 z-30"
          >
            <button
              type="button"
              role="menuitem"
              disabled={!hasUnsavedChanges || isSaving}
              onClick={() => {
                setMenuOpen(false);
                onResetBaseline();
              }}
              className="w-full px-3.5 py-2 text-left font-body text-body-sm text-primary-navy hover:bg-surface-subtle disabled:opacity-50 flex items-center gap-2"
            >
              <span className="material-symbols-outlined text-[16px] text-text-secondary" aria-hidden="true">
                restart_alt
              </span>
              <span>Reset Form to Baseline</span>
            </button>

            <button
              type="button"
              role="menuitem"
              disabled={isLoading || isRefreshing || isSaving}
              onClick={() => {
                setMenuOpen(false);
                onRefresh();
              }}
              className="w-full px-3.5 py-2 text-left font-body text-body-sm text-primary-navy hover:bg-surface-subtle disabled:opacity-50 flex items-center gap-2"
            >
              <span className="material-symbols-outlined text-[16px] text-text-secondary" aria-hidden="true">
                refresh
              </span>
              <span>{isRefreshing ? 'Refreshing…' : 'Reload Configuration'}</span>
            </button>

            {canEditSettings ? (
              <>
                <div className="my-1 border-t border-border" role="separator" />
                <button
                  type="button"
                  role="menuitem"
                  disabled={isSaving}
                  onClick={() => {
                    setMenuOpen(false);
                    onToggleMaintenance();
                  }}
                  className="w-full px-3.5 py-2 text-left font-body text-body-sm text-error hover:bg-soft-red disabled:opacity-50 flex items-center gap-2"
                >
                  <span className="material-symbols-outlined text-[16px]" aria-hidden="true">
                    power_settings_new
                  </span>
                  <span>
                    {isMaintenanceEnabled ? 'Disable Maintenance Mode' : 'Enable Maintenance Mode'}
                  </span>
                </button>
              </>
            ) : null}
          </div>
        ) : null}
      </div>

      <button
        type="button"
        onClick={onRequestSave}
        disabled={
          !canEditSettings || !hasUnsavedChanges || isSaving || isLoading || Boolean(loadError)
        }
        className="h-9 sm:h-10 px-3.5 sm:px-4 inline-flex items-center gap-1.5 rounded bg-primary text-on-primary hover:bg-primary-navy disabled:bg-surface-subtle disabled:text-text-secondary disabled:cursor-not-allowed font-label text-label-md transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2 whitespace-nowrap shrink-0"
      >
        <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
          save
        </span>
        <span>{isSaving ? 'Saving…' : 'Save Settings'}</span>
      </button>
    </div>
  );
}

/**
 * Skeleton Loading State matching Stitch 12-col split cards.
 */
export function AdminSystemSettingsSkeleton() {
  return (
    <section
      className="flex flex-col gap-5 sm:gap-6"
      aria-busy="true"
      aria-label="Loading system configuration"
    >
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 sm:gap-6 items-start">
        <div className="lg:col-span-7 flex flex-col gap-5 sm:gap-6">
          <div className="bg-surface border border-border rounded-md p-5 flex flex-col gap-4 animate-pulse">
            <div className="h-5 w-44 rounded bg-surface-subtle" />
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="h-10 rounded bg-surface-subtle" />
              <div className="h-10 rounded bg-surface-subtle" />
              <div className="h-10 rounded bg-surface-subtle" />
              <div className="h-10 rounded bg-surface-subtle" />
            </div>
          </div>
          <div className="bg-surface border border-border rounded-md p-5 flex flex-col gap-3 animate-pulse">
            <div className="h-5 w-40 rounded bg-surface-subtle" />
            <div className="h-14 rounded bg-surface-subtle" />
            <div className="h-14 rounded bg-surface-subtle" />
            <div className="h-14 rounded bg-surface-subtle" />
          </div>
        </div>
        <div className="lg:col-span-5 flex flex-col gap-5 sm:gap-6">
          <div className="bg-surface border border-border rounded-md p-5 flex flex-col gap-3 animate-pulse">
            <div className="h-5 w-40 rounded bg-surface-subtle" />
            <div className="h-16 rounded bg-surface-subtle" />
            <div className="h-16 rounded bg-surface-subtle" />
            <div className="h-16 rounded bg-surface-subtle" />
          </div>
          <div className="bg-surface border border-border rounded-md p-5 flex flex-col gap-3 animate-pulse">
            <div className="h-5 w-32 rounded bg-surface-subtle" />
            <div className="h-8 rounded bg-surface-subtle" />
            <div className="h-8 rounded bg-surface-subtle" />
            <div className="h-8 rounded bg-surface-subtle" />
          </div>
        </div>
      </div>
    </section>
  );
}

/**
 * Empty / Uninitialized Configuration Profile State matching Stitch reference.
 */
export function UninitializedSettingsCard({ onReload }) {
  return (
    <section className="bg-surface border border-border rounded-md p-8 sm:p-12 flex flex-col items-center justify-center text-center gap-4">
      <span className="inline-flex items-center justify-center w-12 h-12 rounded-full bg-surface-subtle text-primary-navy">
        <span className="material-symbols-outlined text-[24px]" aria-hidden="true">
          tune
        </span>
      </span>
      <div className="flex flex-col gap-1.5 max-w-md">
        <h2 className="font-headline text-title-md text-primary-navy">
          No configuration profile initialized
        </h2>
        <p className="font-body text-body-sm text-text-secondary">
          This environment has no persisted platform settings or audit records yet. Reload after the
          backend configuration store is initialized.
        </p>
      </div>
      <button
        type="button"
        onClick={onReload}
        className="h-10 px-4 rounded bg-primary text-on-primary hover:bg-primary-navy font-label text-label-md"
      >
        Reload Configuration
      </button>
    </section>
  );
}

/**
 * Confirmation Panel for Configuration Changes (highlights high-impact operational impact
 * and enforces mandatory Audit Reason before calling PUT /api/v1/admin/system-settings).
 */
export function ConfirmSystemSettingsPanel({
  diffs,
  hasHighImpactChanges,
  auditReason,
  auditReasonError,
  isSaving,
  onAuditReasonChange,
  onCancel,
  onApply,
}) {
  return (
    <section
      id="confirm-settings-panel"
      className={`bg-surface rounded-md overflow-hidden flex flex-col shadow-sm border ${
        hasHighImpactChanges ? 'border-error/40' : 'border-border'
      }`}
      role="alertdialog"
      aria-labelledby="confirm-settings-title"
    >
      <div className="px-4 sm:px-5 py-3.5 bg-soft-amber border-b border-border flex items-center justify-between gap-2">
        <div className="flex items-center gap-2 text-on-soft-amber min-w-0">
          <span className="material-symbols-outlined text-[18px] shrink-0" aria-hidden="true">
            warning
          </span>
          <h2 id="confirm-settings-title" className="font-headline text-title-sm truncate">
            {hasHighImpactChanges
              ? 'Confirm High-Impact Configuration Change'
              : 'Confirm System Configuration Update'}
          </h2>
        </div>
        <button
          type="button"
          onClick={onCancel}
          disabled={isSaving}
          aria-label="Dismiss confirmation"
          className="text-on-soft-amber hover:text-primary-navy p-1 rounded shrink-0 disabled:opacity-50"
        >
          <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
            close
          </span>
        </button>
      </div>

      <form
        onSubmit={(e) => {
          e.preventDefault();
          onApply();
        }}
        className="p-4 sm:p-5 flex flex-col gap-4"
        noValidate
      >
        {hasHighImpactChanges ? (
          <div className="p-3 rounded bg-soft-red text-on-soft-red border border-error/20 font-body text-body-sm">
            <strong>Operational Impact:</strong> Enabling Maintenance Mode, tightening MFA policy,
            or disabling AI Study Plan Generation / Registration immediately affects active student
            and administrator workflows until reverted.
          </div>
        ) : null}

        {diffs.length > 0 ? (
          <div className="p-3.5 rounded bg-background border border-border flex flex-col gap-2">
            <span className="font-label text-label-sm text-text-secondary uppercase tracking-wider">
              Pending Configuration Changes ({diffs.length})
            </span>
            <ul className="flex flex-col gap-1.5 font-body text-body-sm">
              {diffs.map((d) => (
                <li
                  key={d.field}
                  className="flex flex-wrap items-center justify-between gap-2 text-primary-navy"
                >
                  <span className="font-medium flex items-center gap-1.5">
                    <span>{d.label}</span>
                    {d.isHighImpact ? (
                      <span className="px-1.5 py-0.5 rounded bg-soft-red text-error font-label text-label-sm">
                        High Impact
                      </span>
                    ) : null}
                  </span>
                  <span className="text-text-secondary tabular-nums">
                    {d.previous} → <span className="font-medium text-primary">{d.next}</span>
                  </span>
                </li>
              ))}
            </ul>
          </div>
        ) : null}

        <div className="flex flex-col gap-1.5">
          <label htmlFor="settings-audit-note" className="font-label text-label-md text-primary-navy">
            Audit Reason <span className="text-error" aria-hidden="true">*</span>
          </label>
          <input
            id="settings-audit-note"
            type="text"
            maxLength={300}
            disabled={isSaving}
            value={auditReason}
            onChange={(e) => onAuditReasonChange(e.target.value)}
            placeholder="e.g. Scheduled database index maintenance window"
            aria-invalid={Boolean(auditReasonError)}
            aria-describedby={auditReasonError ? 'settings-error' : undefined}
            className="w-full h-10 px-3 rounded border border-border bg-surface font-body text-body-sm text-primary-navy placeholder:text-text-muted focus:border-primary focus:ring-1 focus:ring-primary disabled:opacity-60"
          />
          {auditReasonError ? (
            <p id="settings-error" role="alert" className="font-body text-body-sm text-error">
              {auditReasonError}
            </p>
          ) : null}
        </div>

        <div className="flex flex-col-reverse sm:flex-row sm:items-center sm:justify-end gap-2.5 pt-2 border-t border-border">
          <button
            type="button"
            onClick={onCancel}
            disabled={isSaving}
            className="w-full sm:w-auto h-10 sm:h-9 px-3.5 rounded border border-border bg-surface text-primary-navy hover:bg-surface-subtle font-label text-label-md disabled:opacity-50"
          >
            Cancel
          </button>
          <button
            type="submit"
            disabled={isSaving}
            className={`w-full sm:w-auto h-10 sm:h-9 px-4 rounded font-label text-label-md disabled:opacity-50 ${
              hasHighImpactChanges
                ? 'bg-error text-on-error hover:bg-primary-navy focus-visible:ring-error'
                : 'bg-primary text-on-primary hover:bg-primary-navy focus-visible:ring-primary'
            } focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-offset-2`}
          >
            {isSaving ? 'Applying Change…' : 'Confirm & Apply Change'}
          </button>
        </div>
      </form>
    </section>
  );
}

/**
 * Editable Platform Configuration Column (Left 7 cols): General, Feature Availability, Operational.
 */
export function EditableSettingsColumn({
  draftSettings,
  fieldErrors,
  controlsDisabled,
  onFieldChange,
}) {
  const timezoneOptions = SUPPORTED_SYSTEM_TIMEZONES.some(
    (tz) => tz.value === draftSettings.timezone
  )
    ? SUPPORTED_SYSTEM_TIMEZONES
    : [
        { value: draftSettings.timezone, label: draftSettings.timezone },
        ...SUPPORTED_SYSTEM_TIMEZONES,
      ];

  const inputClass = (hasError) =>
    `w-full h-10 px-3 rounded border font-body text-body-sm text-primary-navy focus:border-primary focus:ring-1 focus:ring-primary disabled:bg-surface-subtle disabled:text-text-secondary disabled:cursor-not-allowed ${
      hasError ? 'border-error bg-soft-red/40' : 'border-border bg-surface'
    }`;

  return (
    <div className="lg:col-span-7 flex flex-col gap-5 sm:gap-6">
      {/* General Configuration */}
      <section
        className="bg-surface border border-border rounded-md overflow-hidden flex flex-col"
        aria-labelledby="general-heading"
      >
        <div className="px-4 sm:px-5 py-3.5 bg-surface-subtle border-b border-border flex items-center justify-between gap-2">
          <h2 id="general-heading" className="font-headline text-title-md text-primary-navy truncate">
            General Configuration
          </h2>
          <span className="px-2 py-0.5 rounded bg-soft-teal text-primary-navy font-label text-label-sm shrink-0">
            Editable
          </span>
        </div>
        <div className="p-4 sm:p-5 grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div className="flex flex-col gap-1.5">
            <label htmlFor="platform-name" className="font-label text-label-md text-primary-navy">
              Platform Name
            </label>
            <input
              id="platform-name"
              type="text"
              disabled={controlsDisabled}
              value={draftSettings.platformName}
              onChange={(e) => onFieldChange('platformName', e.target.value)}
              aria-invalid={Boolean(fieldErrors.platformName)}
              className={inputClass(Boolean(fieldErrors.platformName))}
            />
            {fieldErrors.platformName ? (
              <p className="font-body text-body-sm text-error">{fieldErrors.platformName}</p>
            ) : null}
          </div>

          <div className="flex flex-col gap-1.5">
            <label htmlFor="support-email" className="font-label text-label-md text-primary-navy">
              Support Email
            </label>
            <input
              id="support-email"
              type="email"
              disabled={controlsDisabled}
              value={draftSettings.supportEmail}
              onChange={(e) => onFieldChange('supportEmail', e.target.value)}
              aria-invalid={Boolean(fieldErrors.supportEmail)}
              className={inputClass(Boolean(fieldErrors.supportEmail))}
            />
            {fieldErrors.supportEmail ? (
              <p className="font-body text-body-sm text-error">{fieldErrors.supportEmail}</p>
            ) : null}
          </div>

          <div className="flex flex-col gap-1.5">
            <label htmlFor="default-tz" className="font-label text-label-md text-primary-navy">
              System Timezone
            </label>
            <select
              id="default-tz"
              disabled={controlsDisabled}
              value={draftSettings.timezone}
              onChange={(e) => onFieldChange('timezone', e.target.value)}
              className="w-full h-10 pl-3 pr-8 rounded border border-border bg-surface font-body text-body-sm text-primary-navy focus:border-primary focus:ring-1 focus:ring-primary disabled:bg-surface-subtle disabled:text-text-secondary disabled:cursor-not-allowed"
            >
              {timezoneOptions.map((tz) => (
                <option key={tz.value} value={tz.value}>
                  {tz.label}
                </option>
              ))}
            </select>
          </div>

          <div className="flex flex-col gap-1.5">
            <label htmlFor="maintenance-mode" className="font-label text-label-md text-primary-navy">
              Maintenance Mode
            </label>
            <select
              id="maintenance-mode"
              disabled={controlsDisabled}
              value={draftSettings.maintenanceMode}
              onChange={(e) => onFieldChange('maintenanceMode', e.target.value)}
              className="w-full h-10 pl-3 pr-8 rounded border border-border bg-surface font-body text-body-sm text-primary-navy focus:border-primary focus:ring-1 focus:ring-primary disabled:bg-surface-subtle disabled:text-text-secondary disabled:cursor-not-allowed"
            >
              {SUPPORTED_MAINTENANCE_MODES.map((opt) => (
                <option key={opt.value} value={opt.value}>
                  {opt.label}
                </option>
              ))}
            </select>
          </div>
        </div>
      </section>

      {/* Feature Availability */}
      <section
        className="bg-surface border border-border rounded-md overflow-hidden flex flex-col"
        aria-labelledby="availability-heading"
      >
        <div className="px-4 sm:px-5 py-3.5 bg-surface-subtle border-b border-border flex items-center justify-between gap-2">
          <h2 id="availability-heading" className="font-headline text-title-md text-primary-navy truncate">
            Feature Availability
          </h2>
          <span className="px-2 py-0.5 rounded bg-soft-teal text-primary-navy font-label text-label-sm shrink-0">
            Editable
          </span>
        </div>
        <div className="p-4 sm:p-5 flex flex-col gap-3">
          <label className="flex items-center justify-between gap-4 p-3 rounded bg-background border border-border cursor-pointer">
            <div className="flex flex-col min-w-0">
              <span className="font-title text-title-sm text-primary-navy">
                AI Study Plan Generation
              </span>
              <span className="font-body text-body-sm text-text-secondary">
                Global kill-switch for automated AI schedule generation
              </span>
            </div>
            <input
              id="toggle-ai-plan"
              type="checkbox"
              disabled={controlsDisabled}
              checked={Boolean(draftSettings.aiPlanGenerationEnabled)}
              onChange={(e) => onFieldChange('aiPlanGenerationEnabled', e.target.checked)}
              className="rounded border-border text-primary focus:ring-primary h-5 w-5 shrink-0 disabled:bg-surface-subtle disabled:text-text-secondary disabled:cursor-not-allowed"
            />
          </label>

          <label className="flex items-center justify-between gap-4 p-3 rounded bg-background border border-border cursor-pointer">
            <div className="flex flex-col min-w-0">
              <span className="font-title text-title-sm text-primary-navy">AI Study Assistant</span>
              <span className="font-body text-body-sm text-text-secondary">
                Conversational academic planning assistant
              </span>
            </div>
            <input
              id="toggle-ai-assistant"
              type="checkbox"
              disabled={controlsDisabled}
              checked={Boolean(draftSettings.aiStudyAssistantEnabled)}
              onChange={(e) => onFieldChange('aiStudyAssistantEnabled', e.target.checked)}
              className="rounded border-border text-primary focus:ring-primary h-5 w-5 shrink-0 disabled:bg-surface-subtle disabled:text-text-secondary disabled:cursor-not-allowed"
            />
          </label>

          <label className="flex items-center justify-between gap-4 p-3 rounded bg-background border border-border cursor-pointer">
            <div className="flex flex-col min-w-0">
              <span className="font-title text-title-sm text-primary-navy">
                Public Student Registration
              </span>
              <span className="font-body text-body-sm text-text-secondary">
                Allow new student sign-ups (admin registration stays disabled)
              </span>
            </div>
            <input
              id="toggle-public-reg"
              type="checkbox"
              disabled={controlsDisabled}
              checked={Boolean(draftSettings.publicRegistrationEnabled)}
              onChange={(e) => onFieldChange('publicRegistrationEnabled', e.target.checked)}
              className="rounded border-border text-primary focus:ring-primary h-5 w-5 shrink-0 disabled:bg-surface-subtle disabled:text-text-secondary disabled:cursor-not-allowed"
            />
          </label>
        </div>
      </section>

      {/* Operational Settings */}
      <section
        className="bg-surface border border-border rounded-md overflow-hidden flex flex-col"
        aria-labelledby="operational-heading"
      >
        <div className="px-4 sm:px-5 py-3.5 bg-surface-subtle border-b border-border flex items-center justify-between gap-2">
          <h2 id="operational-heading" className="font-headline text-title-md text-primary-navy truncate">
            Operational Settings
          </h2>
          <span className="px-2 py-0.5 rounded bg-soft-teal text-primary-navy font-label text-label-sm shrink-0">
            Editable
          </span>
        </div>
        <div className="p-4 sm:p-5 grid grid-cols-1 sm:grid-cols-3 gap-4">
          <div className="flex flex-col gap-1.5">
            <label htmlFor="ai-timeout" className="font-label text-label-md text-primary-navy">
              AI Timeout (ms)
            </label>
            <input
              id="ai-timeout"
              type="number"
              min={3000}
              max={60000}
              step={500}
              disabled={controlsDisabled}
              value={draftSettings.aiTimeoutMs}
              onChange={(e) => onFieldChange('aiTimeoutMs', e.target.value)}
              aria-invalid={Boolean(fieldErrors.aiTimeoutMs)}
              className={`${inputClass(Boolean(fieldErrors.aiTimeoutMs))} tabular-nums`}
            />
            {fieldErrors.aiTimeoutMs ? (
              <p className="font-body text-body-sm text-error">{fieldErrors.aiTimeoutMs}</p>
            ) : null}
          </div>

          <div className="flex flex-col gap-1.5">
            <label htmlFor="audit-retention" className="font-label text-label-md text-primary-navy">
              Audit Retention (days)
            </label>
            <input
              id="audit-retention"
              type="number"
              min={90}
              max={3650}
              disabled={controlsDisabled}
              value={draftSettings.auditRetentionDays}
              onChange={(e) => onFieldChange('auditRetentionDays', e.target.value)}
              aria-invalid={Boolean(fieldErrors.auditRetentionDays)}
              className={`${inputClass(Boolean(fieldErrors.auditRetentionDays))} tabular-nums`}
            />
            {fieldErrors.auditRetentionDays ? (
              <p className="font-body text-body-sm text-error">{fieldErrors.auditRetentionDays}</p>
            ) : null}
          </div>

          <div className="flex flex-col gap-1.5">
            <label htmlFor="admin-mfa" className="font-label text-label-md text-primary-navy">
              Admin MFA Policy
            </label>
            <select
              id="admin-mfa"
              disabled={controlsDisabled}
              value={draftSettings.adminMfaPolicy}
              onChange={(e) => onFieldChange('adminMfaPolicy', e.target.value)}
              className="w-full h-10 pl-3 pr-8 rounded border border-border bg-surface font-body text-body-sm text-primary-navy focus:border-primary focus:ring-1 focus:ring-primary disabled:bg-surface-subtle disabled:text-text-secondary disabled:cursor-not-allowed"
            >
              {SUPPORTED_MFA_POLICIES.map((pol) => (
                <option key={pol.value} value={pol.value}>
                  {pol.label}
                </option>
              ))}
            </select>
          </div>
        </div>
      </section>
    </div>
  );
}

/**
 * Read-Only Right Rail (5 cols): Provider Health Status (Secrets Redacted) + System Health.
 */
export function ReadOnlyTelemetryColumn({ providers, systemHealth }) {
  const statusPill = (status) => {
    if (status === 'Operational') return 'bg-soft-green text-on-soft-green';
    if (status === 'Degraded') return 'bg-soft-amber text-on-soft-amber';
    return 'bg-soft-red text-on-soft-red';
  };

  return (
    <div className="lg:col-span-5 grid grid-cols-1 md:grid-cols-2 lg:grid-cols-1 gap-5 sm:gap-6">
      {/* External Provider Status */}
      <section
        className="bg-surface border border-border rounded-md overflow-hidden flex flex-col"
        aria-labelledby="providers-heading"
      >
        <div className="px-4 sm:px-5 py-3.5 bg-surface-subtle border-b border-border flex items-center justify-between gap-2">
          <h2 id="providers-heading" className="font-headline text-title-md text-primary-navy truncate">
            Provider Health Status
          </h2>
          <span className="px-2 py-0.5 rounded bg-surface text-text-secondary border border-border font-label text-label-sm shrink-0">
            Read-Only
          </span>
        </div>

        <div className="p-4 sm:p-5 flex flex-col gap-3.5">
          {providers.length === 0 ? (
            <p className="font-body text-body-sm text-text-secondary">
              No external provider health telemetry returned. Infrastructure credentials and API keys
              are stored privately on the server and never exposed here.
            </p>
          ) : (
            providers.map((prov) => (
              <div
                key={prov.id}
                className="p-3.5 rounded bg-background border border-border flex flex-col gap-1.5"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="font-title text-title-sm text-primary-navy">{prov.name}</span>
                  <span
                    className={`px-2 py-0.5 rounded-full font-label text-label-sm shrink-0 ${statusPill(
                      prov.status
                    )}`}
                  >
                    {prov.status}
                  </span>
                </div>
                <div className="flex flex-wrap items-center justify-between gap-2 font-body text-body-sm text-text-secondary">
                  <span>{prov.metricLabel}</span>
                  <span>{prov.credentialState}</span>
                </div>
              </div>
            ))
          )}
        </div>
      </section>

      {/* System Health Summaries */}
      <section
        className="bg-surface border border-border rounded-md overflow-hidden flex flex-col"
        aria-labelledby="health-heading"
      >
        <div className="px-4 sm:px-5 py-3.5 bg-surface-subtle border-b border-border flex items-center justify-between gap-2">
          <h2 id="health-heading" className="font-headline text-title-md text-primary-navy truncate">
            System Health
          </h2>
          <span className="px-2 py-0.5 rounded bg-surface text-text-secondary border border-border font-label text-label-sm shrink-0">
            Read-Only
          </span>
        </div>
        <div className="p-4 sm:p-5 flex flex-col gap-2.5 font-body text-body-sm">
          <div className="flex items-center justify-between gap-2 py-1.5 border-b border-border">
            <span className="text-text-secondary">Primary Database</span>
            <span className="font-medium text-primary-navy tabular-nums">
              {systemHealth?.primaryDatabase || '—'}
            </span>
          </div>
          <div className="flex items-center justify-between gap-2 py-1.5 border-b border-border">
            <span className="text-text-secondary">Background Queue</span>
            <span className="font-medium text-primary-navy tabular-nums">
              {systemHealth?.backgroundQueue || '—'}
            </span>
          </div>
          <div className="flex items-center justify-between gap-2 py-1.5 border-b border-border">
            <span className="text-text-secondary">Quota &amp; Rate Cache</span>
            <span className="font-medium text-primary-navy">
              {systemHealth?.quotaCache || '—'}
            </span>
          </div>
          <div className="flex items-center justify-between gap-2 pt-1.5">
            <span className="text-text-secondary">Last Check (UTC)</span>
            <span className="font-medium text-primary-navy tabular-nums">
              {systemHealth?.lastCheckUtc || '—'}
            </span>
          </div>
        </div>
      </section>
    </div>
  );
}

/**
 * Configuration Change History (Table on md+, Stacked List on mobile) matching Stitch reference.
 */
export function SystemSettingsHistoryCard({ history }) {
  return (
    <section
      className="bg-surface border border-border rounded-md overflow-hidden flex flex-col"
      aria-labelledby="history-heading"
    >
      <div className="px-4 sm:px-5 py-3.5 bg-surface-subtle border-b border-border flex items-center justify-between gap-2">
        <h2 id="history-heading" className="font-headline text-title-md text-primary-navy truncate">
          Configuration History
        </h2>
        <span className="font-label text-label-sm text-text-secondary uppercase tracking-wider shrink-0">
          Audit Trail
        </span>
      </div>

      {history.length === 0 ? (
        <div className="p-8 text-center font-body text-body-sm text-text-secondary">
          No system configuration changes have been recorded yet.
        </div>
      ) : (
        <>
          {/* Tablet & Desktop Table (md+) */}
          <div className="hidden md:block overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-border bg-background">
                  <th
                    scope="col"
                    className="px-4 py-2.5 font-label text-label-sm text-text-secondary uppercase tracking-wider"
                  >
                    Timestamp (UTC)
                  </th>
                  <th
                    scope="col"
                    className="px-4 py-2.5 font-label text-label-sm text-text-secondary uppercase tracking-wider"
                  >
                    Administrator
                  </th>
                  <th
                    scope="col"
                    className="px-4 py-2.5 font-label text-label-sm text-text-secondary uppercase tracking-wider"
                  >
                    Section
                  </th>
                  <th
                    scope="col"
                    className="px-4 py-2.5 font-label text-label-sm text-text-secondary uppercase tracking-wider"
                  >
                    Recorded Change Note
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border font-body text-body-sm">
                {history.map((item) => (
                  <tr key={item.id}>
                    <td className="px-4 py-3 text-text-secondary whitespace-nowrap tabular-nums">
                      {item.timestampUtc}
                    </td>
                    <td className="px-4 py-3 font-medium text-primary-navy whitespace-nowrap">
                      {item.administrator}
                    </td>
                    <td className="px-4 py-3 font-medium text-primary-navy whitespace-nowrap">
                      {item.section}
                    </td>
                    <td className="px-4 py-3 text-text-secondary">{item.changeNote}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {/* Mobile Readable List (< 768px) */}
          <ul className="md:hidden divide-y divide-border">
            {history.map((item) => (
              <li key={item.id} className="p-4 flex flex-col gap-1.5">
                <div className="flex items-center justify-between gap-2">
                  <span className="font-title text-title-sm text-primary-navy">{item.section}</span>
                  <span className="font-label text-label-sm text-text-secondary tabular-nums">
                    {item.shortTimestampUtc}
                  </span>
                </div>
                <p className="font-body text-body-sm text-text-secondary">{item.changeNote}</p>
                <span className="font-label text-label-sm text-primary-navy">
                  By {item.administrator}
                </span>
              </li>
            ))}
          </ul>
        </>
      )}
    </section>
  );
}
