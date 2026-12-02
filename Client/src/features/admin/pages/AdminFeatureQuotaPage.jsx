import AdminLayout from '../../../components/layout/AdminLayout';
import { AdminDashboardErrorCard } from '../components/AdminDashboardWidgets';
import {
  AdminFeatureQuotaLoadingSkeleton,
  ConfirmEntitlementUpdatePanel,
  EntitlementAuditTableCard,
  FeatureQuotaRulesTableCard,
} from '../components/AdminFeatureQuotaViews';
import { useAdminFeatureQuota } from '../hooks/useAdminFeatureQuota';

/**
 * Screen 59 — Admin Feature & Quota Configuration (`/admin/features-quotas`).
 * Protected administrative console for viewing and configuring server-enforced feature
 * entitlements and per-plan usage quotas with strict validation, mandatory audit notes,
 * and immutable audit logging.
 */
export default function AdminFeatureQuotaPage() {
  const {
    canConfigureQuotas,
    policyVersion,
    availablePlans,
    planFilter,
    setPlanFilter,
    filteredRules,
    auditLog,
    dirtyDiffs,
    dirtyRuleIds,
    hasUnsavedChanges,
    isLoading,
    isRefreshing,
    loadError,
    rowErrors,
    confirmOpen,
    pendingDiffs,
    auditNote,
    auditNoteError,
    isSaving,
    saveError,
    saveToast,
    handleRuleFieldChange,
    handleResetDraft,
    handleRequestSave,
    handleCancelConfirm,
    handleAuditNoteChange,
    handlePublishPolicy,
    dismissToast,
    reloadConfiguration,
    refreshConfiguration,
  } = useAdminFeatureQuota();

  const headerActions = (
    <div className="flex items-center gap-2">
      <button
        type="button"
        onClick={refreshConfiguration}
        disabled={isLoading || isRefreshing || isSaving}
        className="h-10 px-3 inline-flex items-center gap-1.5 rounded border border-border bg-surface text-primary-navy hover:bg-surface-subtle font-label text-label-md transition-colors duration-state-change focus-visible:ring-2 focus-visible:ring-primary disabled:opacity-50 whitespace-nowrap"
      >
        <span
          className={`material-symbols-outlined text-[18px] ${isRefreshing ? 'animate-spin' : ''}`}
          aria-hidden="true"
        >
          refresh
        </span>
        <span className="hidden sm:inline">{isRefreshing ? 'Refreshing…' : 'Refresh'}</span>
      </button>

      {hasUnsavedChanges && canConfigureQuotas ? (
        <button
          type="button"
          onClick={handleResetDraft}
          disabled={isSaving}
          className="h-10 px-3 inline-flex items-center gap-1.5 rounded border border-border bg-surface text-primary-navy hover:bg-surface-subtle font-label text-label-md transition-colors duration-state-change focus-visible:ring-2 focus-visible:ring-primary disabled:opacity-50 whitespace-nowrap"
        >
          <span>Reset</span>
        </button>
      ) : null}

      {canConfigureQuotas ? (
        <button
          type="button"
          onClick={handleRequestSave}
          disabled={!hasUnsavedChanges || isSaving || isLoading || Boolean(loadError)}
          className="h-10 px-4 inline-flex items-center gap-1.5 rounded bg-primary text-on-primary hover:bg-primary-navy font-label text-label-md transition-colors duration-state-change focus-visible:ring-2 focus-visible:ring-primary disabled:opacity-50 whitespace-nowrap shrink-0"
        >
          <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
            save
          </span>
          <span>Save Changes{hasUnsavedChanges ? ` (${dirtyDiffs.length})` : ''}</span>
        </button>
      ) : null}
    </div>
  );

  return (
    <AdminLayout
      pageTitle="Feature & Quota Configuration"
      pageSubtitle="Server-side entitlement rules and per-plan usage limits"
      headerActions={headerActions}
      mainClassName="max-w-6xl px-4 sm:px-6 lg:px-8 py-6 gap-6"
    >
      {/* Authoritative Server Enforcement & Entitlement Warning */}
      <section
        className="bg-soft-amber border border-border rounded-md p-4 flex items-start gap-3"
        aria-label="Server-side enforcement notice"
      >
        <span
          className="material-symbols-outlined text-[20px] text-on-soft-amber shrink-0 mt-0.5"
          aria-hidden="true"
        >
          gpp_maybe
        </span>
        <div className="flex flex-col gap-0.5">
          <span className="font-title text-title-sm text-on-soft-amber">
            Authoritative Server-Side Enforcement
          </span>
          <p className="font-body text-body-sm text-on-soft-amber">
            Entitlement checks and quota limits are enforced by the backend policy service on every
            API request. Modifying active settings immediately affects live student access and quota
            evaluations.
          </p>
        </div>
      </section>

      {/* Warning Confirmation Panel (Shown when Save Changes passes validation) */}
      {confirmOpen && canConfigureQuotas ? (
        <ConfirmEntitlementUpdatePanel
          pendingDiffs={pendingDiffs}
          auditNote={auditNote}
          auditNoteError={auditNoteError}
          saveError={saveError}
          isSaving={isSaving}
          onAuditNoteChange={handleAuditNoteChange}
          onCancel={handleCancelConfirm}
          onPublish={handlePublishPolicy}
        />
      ) : null}

      {/* Server-Confirmed Save Toast */}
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
            className="font-label text-label-sm underline shrink-0"
          >
            Dismiss
          </button>
        </div>
      ) : null}

      {/* Loading, Error, or Data Sections */}
      {isLoading ? (
        <AdminFeatureQuotaLoadingSkeleton />
      ) : loadError ? (
        <AdminDashboardErrorCard error={loadError} onRetry={reloadConfiguration} />
      ) : (
        <>
          {/* Plan Filter Bar */}
          <section
            className="bg-surface border border-border rounded-md p-4 flex flex-wrap items-center justify-between gap-3"
            aria-label="Filter feature entitlements"
          >
            <div className="flex items-center gap-3">
              <label
                htmlFor="plan-filter"
                className="font-label text-label-sm text-text-secondary uppercase tracking-wider"
              >
                Subscription Plan
              </label>
              <select
                id="plan-filter"
                value={planFilter}
                onChange={(e) => setPlanFilter(e.target.value)}
                className="h-9 pl-3 pr-8 rounded border border-border bg-surface font-body text-body-sm text-primary-navy focus:border-primary focus:ring-1 focus:ring-primary"
              >
                <option value="all">All Plans</option>
                {availablePlans.map((planName) => (
                  <option key={planName} value={planName}>
                    {planName}
                  </option>
                ))}
              </select>
            </div>

            <div className="flex items-center gap-4">
              {hasUnsavedChanges ? (
                <span className="px-2 py-0.5 rounded-full bg-soft-teal text-on-soft-teal font-label text-label-sm">
                  {dirtyDiffs.length} unsaved {dirtyDiffs.length === 1 ? 'change' : 'changes'}
                </span>
              ) : null}
              <span className="font-body text-body-sm text-text-secondary">
                Policy Version:{' '}
                <span className="font-medium text-primary-navy">{policyVersion || '—'}</span>
              </span>
            </div>
          </section>

          {/* Editable Feature & Quota Configuration Table */}
          <FeatureQuotaRulesTableCard
            rules={filteredRules}
            dirtyRuleIds={dirtyRuleIds}
            rowErrors={rowErrors}
            canConfigureQuotas={canConfigureQuotas}
            isSaving={isSaving}
            onRuleFieldChange={handleRuleFieldChange}
          />

          {/* Audit Information Table */}
          <EntitlementAuditTableCard auditLog={auditLog} />
        </>
      )}
    </AdminLayout>
  );
}
