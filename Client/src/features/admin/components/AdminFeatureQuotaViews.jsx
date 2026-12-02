import {
  SUPPORTED_ENTITLEMENT_STATUSES,
  SUPPORTED_QUOTA_PERIODS,
} from '../validations/adminFeatureQuotaUtils';

/**
 * Loading skeleton matching the Plan Filter Bar, Feature Quotas table, and Audit Log table.
 */
export function AdminFeatureQuotaLoadingSkeleton() {
  return (
    <div className="flex flex-col gap-6" aria-busy="true" aria-label="Loading feature entitlements">
      <div className="bg-surface border border-border rounded-md p-4 flex items-center justify-between">
        <div className="h-9 w-56 bg-border/60 rounded animate-pulse" />
        <div className="h-4 w-36 bg-border/50 rounded animate-pulse" />
      </div>

      <div className="bg-surface border border-border rounded-md overflow-hidden">
        <div className="px-5 py-3.5 bg-surface-subtle border-b border-border flex items-center justify-between">
          <div className="h-4 w-56 bg-border/60 rounded animate-pulse" />
          <div className="h-3.5 w-32 bg-border/50 rounded animate-pulse" />
        </div>
        <div className="p-4 flex flex-col gap-3">
          {[0, 1, 2, 3, 4].map((row) => (
            <div key={row} className="grid grid-cols-6 gap-4 py-2 border-b border-border/60 last:border-0">
              <div className="h-4 bg-border/60 rounded animate-pulse" />
              <div className="h-4 bg-border/50 rounded animate-pulse" />
              <div className="h-8 bg-border/50 rounded animate-pulse" />
              <div className="h-8 bg-border/50 rounded animate-pulse" />
              <div className="h-8 bg-border/50 rounded animate-pulse" />
              <div className="h-4 bg-border/40 rounded animate-pulse" />
            </div>
          ))}
        </div>
      </div>

      <div className="bg-surface border border-border rounded-md overflow-hidden">
        <div className="px-5 py-3.5 bg-surface-subtle border-b border-border flex items-center justify-between">
          <div className="h-4 w-52 bg-border/60 rounded animate-pulse" />
          <div className="h-3.5 w-24 bg-border/50 rounded animate-pulse" />
        </div>
        <div className="p-4 flex flex-col gap-3">
          {[0, 1].map((row) => (
            <div key={row} className="grid grid-cols-4 gap-4 py-2 border-b border-border/60 last:border-0">
              <div className="h-4 bg-border/50 rounded animate-pulse" />
              <div className="h-4 bg-border/50 rounded animate-pulse" />
              <div className="h-4 bg-border/50 rounded animate-pulse" />
              <div className="h-4 bg-border/40 rounded animate-pulse" />
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

/**
 * Warning Confirmation Panel matching the Stitch reference (`Confirm Active Entitlement Update`).
 * Summarizes every pending quota/entitlement diff and requires an audit note before publishing.
 */
export function ConfirmEntitlementUpdatePanel({
  pendingDiffs,
  auditNote,
  auditNoteError,
  saveError,
  isSaving,
  onAuditNoteChange,
  onCancel,
  onPublish,
}) {
  return (
    <section
      id="confirm-entitlement-panel"
      className="bg-surface border border-border rounded-md overflow-hidden flex flex-col shadow-sm"
      role="region"
      aria-labelledby="confirm-entitlement-title"
    >
      <div className="px-5 py-3.5 bg-soft-amber border-b border-border flex items-center justify-between gap-2">
        <div className="flex items-center gap-2 text-on-soft-amber">
          <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
            warning
          </span>
          <h2 id="confirm-entitlement-title" className="font-headline text-title-sm">
            Confirm Active Entitlement Update
          </h2>
        </div>
        <button
          type="button"
          onClick={onCancel}
          disabled={isSaving}
          aria-label="Dismiss confirmation"
          className="text-on-soft-amber hover:text-primary-navy p-1 rounded disabled:opacity-50"
        >
          <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
            close
          </span>
        </button>
      </div>

      <form
        onSubmit={(e) => {
          e.preventDefault();
          onPublish();
        }}
        className="p-5 flex flex-col gap-4"
        noValidate
      >
        <p className="font-body text-body-sm text-text-secondary">
          You are about to publish updated feature entitlements and quota limits to the server
          policy engine. Active user sessions will be evaluated against the new limits on their next
          request.
        </p>

        {saveError ? (
          <div
            role="alert"
            className="p-3.5 rounded bg-soft-red border border-error/30 text-on-soft-red flex items-start gap-2.5"
          >
            <span
              className="material-symbols-outlined text-[18px] text-error shrink-0 mt-0.5"
              aria-hidden="true"
            >
              error
            </span>
            <div className="flex flex-col gap-0.5 min-w-0">
              <span className="font-title text-title-sm text-primary-navy">{saveError.title}</span>
              <span className="font-body text-body-sm text-primary-navy/90">
                {saveError.message}
              </span>
              {saveError.requestId ? (
                <span className="font-label text-label-sm text-text-secondary mt-0.5">
                  Reference ID: {saveError.requestId}
                </span>
              ) : null}
            </div>
          </div>
        ) : null}

        {pendingDiffs.length > 0 ? (
          <div className="rounded-md bg-background border border-border p-3.5 flex flex-col gap-2">
            <span className="font-label text-label-sm text-text-secondary uppercase tracking-wider">
              Pending Policy Changes ({pendingDiffs.length})
            </span>
            <ul className="flex flex-col gap-1.5 font-body text-body-sm">
              {pendingDiffs.map((diff) => (
                <li
                  key={diff.id}
                  className="flex flex-wrap items-center justify-between gap-2 text-primary-navy"
                >
                  <span className="font-medium">
                    {diff.featureKey}{' '}
                    <span className="font-normal text-text-secondary">({diff.planName})</span>
                  </span>
                  <span className="text-text-secondary tabular-nums">
                    {diff.previous.status} · {diff.previous.limit} / {diff.previous.period} →{' '}
                    <span className="font-medium text-primary">
                      {diff.next.status} · {diff.next.limit} / {diff.next.period}
                    </span>
                  </span>
                </li>
              ))}
            </ul>
          </div>
        ) : null}

        <div className="flex flex-col gap-1.5">
          <label htmlFor="change-reason" className="font-label text-label-md text-primary-navy">
            Audit Note <span className="text-error" aria-hidden="true">*</span>
          </label>
          <input
            id="change-reason"
            type="text"
            maxLength={300}
            disabled={isSaving}
            value={auditNote}
            onChange={(e) => onAuditNoteChange(e.target.value)}
            placeholder="e.g. Adjusted Free AI plan generation quota for semester finals"
            aria-invalid={Boolean(auditNoteError)}
            aria-describedby={auditNoteError ? 'audit-note-error' : undefined}
            className="h-10 px-3 rounded border border-border bg-surface font-body text-body-sm text-primary-navy placeholder:text-text-muted focus:border-primary focus:ring-1 focus:ring-primary disabled:opacity-60"
          />
          {auditNoteError ? (
            <p id="audit-note-error" role="alert" className="font-body text-body-sm text-error">
              {auditNoteError}
            </p>
          ) : null}
        </div>

        <div className="flex flex-wrap items-center justify-end gap-2.5 pt-2 border-t border-border">
          <button
            type="button"
            onClick={onCancel}
            disabled={isSaving}
            className="h-9 px-3.5 rounded border border-border bg-surface text-primary-navy hover:bg-surface-subtle font-label text-label-md disabled:opacity-50"
          >
            Cancel
          </button>
          <button
            type="submit"
            disabled={isSaving}
            className="h-9 px-4 rounded bg-primary text-on-primary hover:bg-primary-navy font-label text-label-md transition-colors duration-state-change focus-visible:ring-2 focus-visible:ring-primary disabled:opacity-50"
          >
            {isSaving ? 'Publishing Policy…' : 'Confirm & Publish Policy'}
          </button>
        </div>
      </form>
    </section>
  );
}

/**
 * Editable Feature Entitlements & Quotas Table Card matching Stitch columns and inputs.
 */
export function FeatureQuotaRulesTableCard({
  rules,
  dirtyRuleIds,
  rowErrors,
  canConfigureQuotas,
  isSaving,
  onRuleFieldChange,
}) {
  const errorCount = Object.keys(rowErrors).length;

  return (
    <section
      className="bg-surface border border-border rounded-md overflow-hidden flex flex-col"
      aria-labelledby="config-table-heading"
    >
      <div className="px-5 py-3.5 bg-surface-subtle border-b border-border flex flex-wrap items-center justify-between gap-2">
        <h2 id="config-table-heading" className="font-headline text-title-md text-primary-navy">
          Feature Entitlements &amp; Quotas
        </h2>
        <span className="font-label text-label-sm text-text-secondary uppercase tracking-wider">
          Editable Server Rules
        </span>
      </div>

      {errorCount > 0 ? (
        <div
          role="alert"
          className="px-5 py-3 bg-soft-red border-b border-error/30 text-on-soft-red flex items-center gap-2 font-body text-body-sm"
        >
          <span className="material-symbols-outlined text-[18px] text-error shrink-0" aria-hidden="true">
            error
          </span>
          <span>
            {errorCount === 1
              ? '1 entitlement row has an invalid quota configuration. Correct the highlighted field before publishing.'
              : `${errorCount} entitlement rows have invalid quota configurations. Correct the highlighted fields before publishing.`}
          </span>
        </div>
      ) : null}

      <div className="overflow-x-auto">
        <table className="w-full text-left border-collapse">
          <thead>
            <tr className="border-b border-border bg-background">
              <th
                scope="col"
                className="px-4 py-3 font-label text-label-sm text-text-secondary uppercase tracking-wider"
              >
                Feature Identifier
              </th>
              <th
                scope="col"
                className="px-4 py-3 font-label text-label-sm text-text-secondary uppercase tracking-wider"
              >
                Plan
              </th>
              <th
                scope="col"
                className="px-4 py-3 font-label text-label-sm text-text-secondary uppercase tracking-wider"
              >
                Status
              </th>
              <th
                scope="col"
                className="px-4 py-3 font-label text-label-sm text-text-secondary uppercase tracking-wider"
              >
                Quota Limit
              </th>
              <th
                scope="col"
                className="px-4 py-3 font-label text-label-sm text-text-secondary uppercase tracking-wider"
              >
                Quota Period
              </th>
              <th
                scope="col"
                className="px-4 py-3 font-label text-label-sm text-text-secondary uppercase tracking-wider"
              >
                Last Updated
              </th>
            </tr>
          </thead>
          <tbody className="divide-y divide-border font-body text-body-sm">
            {rules.length === 0 ? (
              <tr>
                <td colSpan={6} className="px-4 py-8 text-center text-text-secondary">
                  No feature entitlement rules match the selected subscription plan filter.
                </td>
              </tr>
            ) : (
              rules.map((rule) => {
                const isDirty = dirtyRuleIds.has(rule.id);
                const rowError = rowErrors[rule.id];
                const disabledControls = !canConfigureQuotas || isSaving;

                return (
                  <tr
                    key={rule.id}
                    className={`hover:bg-background/60 ${
                      rowError ? 'bg-soft-red/30' : isDirty ? 'bg-soft-teal/25' : ''
                    }`}
                  >
                    <td className="px-4 py-3 font-medium text-primary-navy whitespace-nowrap align-top">
                      <div className="flex flex-col gap-1">
                        <div className="flex items-center gap-2">
                          <span>{rule.featureKey}</span>
                          {isDirty ? (
                            <span className="px-1.5 py-0.5 rounded bg-soft-teal text-on-soft-teal font-label text-label-sm">
                              Edited
                            </span>
                          ) : null}
                        </div>
                        {rowError ? (
                          <p className="font-body text-label-md text-error whitespace-normal max-w-xs">
                            {rowError}
                          </p>
                        ) : null}
                      </div>
                    </td>
                    <td className="px-4 py-3 text-text-secondary whitespace-nowrap align-top">
                      {rule.planName}
                    </td>
                    <td className="px-4 py-3 whitespace-nowrap align-top">
                      <select
                        aria-label={`Status for ${rule.featureKey} on ${rule.planName}`}
                        disabled={disabledControls}
                        value={rule.status}
                        onChange={(e) => onRuleFieldChange(rule.id, 'status', e.target.value)}
                        className={`h-8 pl-2.5 pr-7 rounded border bg-surface font-label text-label-sm text-primary-navy focus:border-primary focus:ring-1 focus:ring-primary disabled:opacity-60 ${
                          rowError ? 'border-error' : 'border-border'
                        }`}
                      >
                        {SUPPORTED_ENTITLEMENT_STATUSES.map((statusOption) => (
                          <option key={statusOption} value={statusOption}>
                            {statusOption}
                          </option>
                        ))}
                      </select>
                    </td>
                    <td className="px-4 py-3 whitespace-nowrap align-top">
                      <input
                        type="text"
                        aria-label={`Quota limit for ${rule.featureKey} on ${rule.planName}`}
                        aria-invalid={Boolean(rowError)}
                        disabled={disabledControls}
                        value={rule.limit}
                        onChange={(e) => onRuleFieldChange(rule.id, 'limit', e.target.value)}
                        className={`h-8 w-24 px-2.5 rounded border bg-surface font-body text-body-sm text-primary-navy tabular-nums focus:border-primary focus:ring-1 focus:ring-primary disabled:opacity-60 ${
                          rowError ? 'border-error' : 'border-border'
                        }`}
                      />
                    </td>
                    <td className="px-4 py-3 whitespace-nowrap align-top">
                      <select
                        aria-label={`Quota period for ${rule.featureKey} on ${rule.planName}`}
                        disabled={disabledControls}
                        value={rule.period}
                        onChange={(e) => onRuleFieldChange(rule.id, 'period', e.target.value)}
                        className={`h-8 pl-2.5 pr-7 rounded border bg-surface font-body text-body-sm text-primary-navy focus:border-primary focus:ring-1 focus:ring-primary disabled:opacity-60 ${
                          rowError ? 'border-error' : 'border-border'
                        }`}
                      >
                        {SUPPORTED_QUOTA_PERIODS.map((periodOption) => (
                          <option key={periodOption} value={periodOption}>
                            {periodOption}
                          </option>
                        ))}
                      </select>
                    </td>
                    <td className="px-4 py-3 text-text-secondary whitespace-nowrap tabular-nums align-top">
                      {rule.updatedLabel}
                    </td>
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
      </div>
    </section>
  );
}

/**
 * Immutable Entitlement Audit Information Table Card.
 */
export function EntitlementAuditTableCard({ auditLog }) {
  return (
    <section
      className="bg-surface border border-border rounded-md overflow-hidden flex flex-col"
      aria-labelledby="audit-heading"
    >
      <div className="px-5 py-3.5 bg-surface-subtle border-b border-border flex flex-wrap items-center justify-between gap-2">
        <h2 id="audit-heading" className="font-headline text-title-md text-primary-navy">
          Entitlement Audit Information
        </h2>
        <span className="font-label text-label-sm text-text-secondary uppercase tracking-wider">
          Immutable Log
        </span>
      </div>

      <div className="overflow-x-auto">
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
                Policy Scope
              </th>
              <th
                scope="col"
                className="px-4 py-2.5 font-label text-label-sm text-text-secondary uppercase tracking-wider"
              >
                Audit Note
              </th>
            </tr>
          </thead>
          <tbody className="divide-y divide-border font-body text-body-sm">
            {auditLog.length === 0 ? (
              <tr>
                <td colSpan={4} className="px-4 py-8 text-center text-text-secondary">
                  No entitlement audit entries have been recorded yet.
                </td>
              </tr>
            ) : (
              auditLog.map((entry) => (
                <tr key={entry.id}>
                  <td className="px-4 py-3 text-text-secondary whitespace-nowrap tabular-nums">
                    {entry.timestampUtc}
                  </td>
                  <td className="px-4 py-3 font-medium text-primary-navy whitespace-nowrap">
                    {entry.administrator}
                  </td>
                  <td className="px-4 py-3 font-medium text-primary-navy whitespace-nowrap">
                    {entry.policyScope}
                  </td>
                  <td className="px-4 py-3 text-text-secondary">{entry.auditNote}</td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
    </section>
  );
}
