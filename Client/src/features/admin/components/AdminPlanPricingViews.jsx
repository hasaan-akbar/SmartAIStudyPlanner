import { useEffect } from 'react';
import {
  SUPPORTED_BILLING_INTERVALS,
  SUPPORTED_PLAN_CURRENCIES,
  SUPPORTED_PLAN_STATUSES,
} from '../validations/adminPlanPricingUtils';

/**
 * Loading skeleton matching the Configured Plans and Configuration History tables.
 */
export function AdminPlanPricingLoadingSkeleton() {
  return (
    <div className="flex flex-col gap-6" aria-busy="true" aria-label="Loading plan configuration">
      <div className="bg-surface border border-border rounded-md overflow-hidden">
        <div className="px-5 py-3.5 bg-surface-subtle border-b border-border flex items-center justify-between">
          <div className="h-4 w-52 bg-border/60 rounded animate-pulse" />
          <div className="h-3.5 w-32 bg-border/50 rounded animate-pulse" />
        </div>
        <div className="p-4 flex flex-col gap-3">
          {[0, 1, 2, 3].map((row) => (
            <div key={row} className="grid grid-cols-6 gap-4 py-2 border-b border-border/60 last:border-0">
              <div className="h-4 bg-border/60 rounded animate-pulse col-span-2" />
              <div className="h-4 bg-border/50 rounded animate-pulse" />
              <div className="h-4 bg-border/50 rounded animate-pulse" />
              <div className="h-4 bg-border/40 rounded animate-pulse" />
              <div className="h-4 bg-border/40 rounded animate-pulse" />
            </div>
          ))}
        </div>
      </div>

      <div className="bg-surface border border-border rounded-md overflow-hidden">
        <div className="px-5 py-3.5 bg-surface-subtle border-b border-border flex items-center justify-between">
          <div className="h-4 w-44 bg-border/60 rounded animate-pulse" />
          <div className="h-3.5 w-20 bg-border/50 rounded animate-pulse" />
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
 * Create / Edit Subscription Plan Form Panel matching the Stitch reference layout.
 */
export function AdminPlanEditorPanel({
  editingPlan,
  formValues,
  formErrors,
  saveError,
  isSaving,
  onFieldChange,
  onClose,
  onSubmit,
}) {
  const isEditing = Boolean(editingPlan);

  return (
    <section
      id="plan-editor-panel"
      className="bg-surface border border-border rounded-md overflow-hidden flex flex-col shadow-sm"
      role="region"
      aria-labelledby="editor-title"
    >
      <div className="px-5 py-3.5 bg-surface-subtle border-b border-border flex items-center justify-between gap-2">
        <h2 id="editor-title" className="font-headline text-title-md text-primary-navy">
          {isEditing ? `Edit Plan: ${editingPlan.name}` : 'Create Subscription Plan'}
        </h2>
        <button
          type="button"
          onClick={onClose}
          disabled={isSaving}
          aria-label="Close plan editor"
          className="text-text-secondary hover:text-primary-navy p-1 rounded disabled:opacity-50"
        >
          <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
            close
          </span>
        </button>
      </div>

      <form onSubmit={onSubmit} className="p-5 flex flex-col gap-4" noValidate>
        {saveError ? (
          <div
            role="alert"
            className="p-3.5 rounded bg-soft-red border border-error/30 text-on-soft-red flex items-start gap-2.5"
          >
            <span className="material-symbols-outlined text-[18px] text-error shrink-0 mt-0.5" aria-hidden="true">
              error
            </span>
            <div className="flex flex-col gap-0.5 min-w-0">
              <span className="font-title text-title-sm text-primary-navy">{saveError.title}</span>
              <span className="font-body text-body-sm text-primary-navy/90">{saveError.message}</span>
              {saveError.requestId ? (
                <span className="font-label text-label-sm text-text-secondary mt-0.5">
                  Reference ID: {saveError.requestId}
                </span>
              ) : null}
            </div>
          </div>
        ) : null}

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {/* Plan Name */}
          <div className="flex flex-col gap-1.5">
            <label htmlFor="plan-name" className="font-label text-label-md text-primary-navy">
              Plan Name <span className="text-error" aria-hidden="true">*</span>
            </label>
            <input
              id="plan-name"
              type="text"
              required
              disabled={isSaving}
              value={formValues.name}
              onChange={(e) => onFieldChange('name', e.target.value)}
              placeholder="e.g. Premium Monthly"
              aria-invalid={Boolean(formErrors.name)}
              aria-describedby={formErrors.name ? 'plan-name-error' : undefined}
              className="h-10 px-3 rounded border border-border bg-surface font-body text-body-sm text-primary-navy focus:border-primary focus:ring-1 focus:ring-primary disabled:opacity-60"
            />
            {formErrors.name ? (
              <p id="plan-name-error" className="font-body text-body-sm text-error">
                {formErrors.name}
              </p>
            ) : null}
          </div>

          {/* Plan Code (immutable on edit to preserve historical transaction references) */}
          <div className="flex flex-col gap-1.5">
            <label htmlFor="plan-code" className="font-label text-label-md text-primary-navy">
              Plan Code <span className="text-error" aria-hidden="true">*</span>
            </label>
            <input
              id="plan-code"
              type="text"
              required
              disabled={isEditing || isSaving}
              readOnly={isEditing}
              value={formValues.code}
              onChange={(e) => onFieldChange('code', e.target.value)}
              placeholder="e.g. plan_premium_monthly"
              aria-invalid={Boolean(formErrors.code)}
              aria-describedby={formErrors.code ? 'plan-code-error' : isEditing ? 'plan-code-hint' : undefined}
              className={`h-10 px-3 rounded border border-border font-body text-body-sm text-primary-navy focus:border-primary focus:ring-1 focus:ring-primary ${
                isEditing ? 'bg-surface-subtle text-text-secondary cursor-not-allowed' : 'bg-surface'
              }`}
            />
            {isEditing ? (
              <p id="plan-code-hint" className="font-label text-label-sm text-text-secondary">
                Locked on edit to preserve historical transaction references.
              </p>
            ) : null}
            {formErrors.code ? (
              <p id="plan-code-error" className="font-body text-body-sm text-error">
                {formErrors.code}
              </p>
            ) : null}
          </div>

          {/* Catalog Status */}
          <div className="flex flex-col gap-1.5">
            <label htmlFor="plan-status" className="font-label text-label-md text-primary-navy">
              Catalog Status
            </label>
            <select
              id="plan-status"
              disabled={isSaving}
              value={formValues.status}
              onChange={(e) => onFieldChange('status', e.target.value)}
              aria-invalid={Boolean(formErrors.status)}
              className="h-10 pl-3 pr-8 rounded border border-border bg-surface font-body text-body-sm text-primary-navy focus:border-primary focus:ring-1 focus:ring-primary disabled:opacity-60"
            >
              {SUPPORTED_PLAN_STATUSES.map((statusOption) => (
                <option key={statusOption} value={statusOption}>
                  {statusOption}
                </option>
              ))}
            </select>
            {formErrors.status ? (
              <p className="font-body text-body-sm text-error">{formErrors.status}</p>
            ) : null}
          </div>

          {/* Configured Price */}
          <div className="flex flex-col gap-1.5">
            <label htmlFor="plan-price" className="font-label text-label-md text-primary-navy">
              Configured Price <span className="text-error" aria-hidden="true">*</span>
            </label>
            <input
              id="plan-price"
              type="number"
              step="0.01"
              min="0"
              required
              disabled={isSaving}
              value={formValues.price}
              onChange={(e) => onFieldChange('price', e.target.value)}
              placeholder="0.00"
              aria-invalid={Boolean(formErrors.price)}
              aria-describedby={formErrors.price ? 'plan-price-error' : undefined}
              className="h-10 px-3 rounded border border-border bg-surface font-body text-body-sm text-primary-navy tabular-nums focus:border-primary focus:ring-1 focus:ring-primary disabled:opacity-60"
            />
            {formErrors.price ? (
              <p id="plan-price-error" className="font-body text-body-sm text-error">
                {formErrors.price}
              </p>
            ) : null}
          </div>

          {/* Currency */}
          <div className="flex flex-col gap-1.5">
            <label htmlFor="plan-currency" className="font-label text-label-md text-primary-navy">
              Currency
            </label>
            <select
              id="plan-currency"
              disabled={isSaving}
              value={formValues.currency}
              onChange={(e) => onFieldChange('currency', e.target.value)}
              aria-invalid={Boolean(formErrors.currency)}
              className="h-10 pl-3 pr-8 rounded border border-border bg-surface font-body text-body-sm text-primary-navy focus:border-primary focus:ring-1 focus:ring-primary disabled:opacity-60"
            >
              {SUPPORTED_PLAN_CURRENCIES.map((curr) => (
                <option key={curr} value={curr}>
                  {curr}
                </option>
              ))}
            </select>
            {formErrors.currency ? (
              <p className="font-body text-body-sm text-error">{formErrors.currency}</p>
            ) : null}
          </div>

          {/* Billing Interval */}
          <div className="flex flex-col gap-1.5">
            <label htmlFor="plan-interval" className="font-label text-label-md text-primary-navy">
              Billing Interval
            </label>
            <select
              id="plan-interval"
              disabled={isSaving}
              value={formValues.interval}
              onChange={(e) => onFieldChange('interval', e.target.value)}
              aria-invalid={Boolean(formErrors.interval)}
              aria-describedby={formErrors.interval ? 'plan-interval-error' : undefined}
              className="h-10 pl-3 pr-8 rounded border border-border bg-surface font-body text-body-sm text-primary-navy focus:border-primary focus:ring-1 focus:ring-primary disabled:opacity-60"
            >
              {SUPPORTED_BILLING_INTERVALS.map((intervalOption) => (
                <option key={intervalOption} value={intervalOption}>
                  {intervalOption}
                </option>
              ))}
            </select>
            {formErrors.interval ? (
              <p id="plan-interval-error" className="font-body text-body-sm text-error">
                {formErrors.interval}
              </p>
            ) : null}
          </div>
        </div>

        {/* Optional Audit Change Note */}
        <div className="flex flex-col gap-1.5">
          <label htmlFor="plan-change-note" className="font-label text-label-md text-primary-navy">
            Audit Change Note <span className="font-body text-text-secondary">(optional)</span>
          </label>
          <input
            id="plan-change-note"
            type="text"
            maxLength={300}
            disabled={isSaving}
            value={formValues.changeNote}
            onChange={(e) => onFieldChange('changeNote', e.target.value)}
            placeholder="Record reason for this pricing or status change for the configuration audit trail"
            aria-invalid={Boolean(formErrors.changeNote)}
            className="h-10 px-3 rounded border border-border bg-surface font-body text-body-sm text-primary-navy focus:border-primary focus:ring-1 focus:ring-primary disabled:opacity-60"
          />
          {formErrors.changeNote ? (
            <p className="font-body text-body-sm text-error">{formErrors.changeNote}</p>
          ) : null}
        </div>

        {/* Sensitive Change Confirmation */}
        <div className="p-3.5 rounded bg-background border border-border flex flex-col gap-2">
          <label className="flex items-start gap-2.5 cursor-pointer">
            <input
              id="confirm-business-rules"
              type="checkbox"
              disabled={isSaving}
              checked={Boolean(formValues.confirmedBusinessRules)}
              onChange={(e) => onFieldChange('confirmedBusinessRules', e.target.checked)}
              className="mt-0.5 rounded border-border text-primary focus:ring-primary"
            />
            <span className="font-body text-body-sm text-primary-navy">
              I confirm that saving this plan configuration affects future subscription operations
              according to the implemented business rules.
            </span>
          </label>
          {formErrors.confirmedBusinessRules ? (
            <p className="font-body text-body-sm text-error" role="alert">
              {formErrors.confirmedBusinessRules}
            </p>
          ) : null}
        </div>

        <div className="flex flex-wrap items-center justify-end gap-2.5 pt-2 border-t border-border">
          <button
            type="button"
            onClick={onClose}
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
            {isSaving ? 'Publishing…' : 'Save Plan Configuration'}
          </button>
        </div>
      </form>
    </section>
  );
}

/**
 * Explicit Publish Confirmation Dialog displayed before calling protected admin write APIs.
 */
export function PublishPlanConfirmDialog({ publishPreview, isSaving, onCancel, onConfirm }) {
  useEffect(() => {
    if (!publishPreview) return undefined;
    const handleKeyDown = (event) => {
      if (event.key === 'Escape' && !isSaving) {
        onCancel();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [publishPreview, isSaving, onCancel]);

  if (!publishPreview) return null;

  const { isNew, payload } = publishPreview;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-primary-navy/50 p-4"
      role="presentation"
      onClick={(e) => {
        if (e.target === e.currentTarget && !isSaving) onCancel();
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="publish-plan-dialog-title"
        className="w-full max-w-lg rounded-lg bg-surface border border-border shadow-lg overflow-hidden"
      >
        <div className="px-5 py-4 bg-surface-subtle border-b border-border flex items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <span className="material-symbols-outlined text-[20px] text-primary" aria-hidden="true">
              verified_user
            </span>
            <h2 id="publish-plan-dialog-title" className="font-headline text-title-md text-primary-navy">
              {isNew ? 'Confirm New Plan Publication' : 'Confirm Plan Configuration Update'}
            </h2>
          </div>
          <button
            type="button"
            onClick={onCancel}
            disabled={isSaving}
            aria-label="Close confirmation dialog"
            className="text-text-secondary hover:text-primary-navy p-1 rounded disabled:opacity-50"
          >
            <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
              close
            </span>
          </button>
        </div>

        <div className="p-5 flex flex-col gap-4">
          <p className="font-body text-body-sm text-text-secondary">
            Review the validated plan attributes below before publishing to the server catalog.
            Published changes synchronize with public pricing, checkout, and future renewals while
            preserving all settled invoices and active billing periods.
          </p>

          <dl className="rounded-md bg-background border border-border p-4 grid grid-cols-1 sm:grid-cols-2 gap-3 text-body-sm">
            <div>
              <dt className="font-label text-label-sm text-text-secondary uppercase tracking-wider">
                Plan Name
              </dt>
              <dd className="font-medium text-primary-navy mt-0.5">{payload.name}</dd>
            </div>
            <div>
              <dt className="font-label text-label-sm text-text-secondary uppercase tracking-wider">
                Plan Code
              </dt>
              <dd className="font-medium text-primary-navy mt-0.5 break-all">{payload.plan_code}</dd>
            </div>
            <div>
              <dt className="font-label text-label-sm text-text-secondary uppercase tracking-wider">
                Price &amp; Currency
              </dt>
              <dd className="font-medium text-primary-navy mt-0.5 tabular-nums">
                {payload.priceDecimal} {payload.currency}
              </dd>
            </div>
            <div>
              <dt className="font-label text-label-sm text-text-secondary uppercase tracking-wider">
                Billing Interval
              </dt>
              <dd className="font-medium text-primary-navy mt-0.5">{payload.intervalLabel}</dd>
            </div>
            <div>
              <dt className="font-label text-label-sm text-text-secondary uppercase tracking-wider">
                Catalog Status
              </dt>
              <dd className="mt-0.5">
                <span
                  className={`inline-block px-2 py-0.5 rounded-full font-label text-label-sm ${
                    payload.statusLabel === 'Active'
                      ? 'bg-soft-green text-on-soft-green'
                      : 'bg-surface-subtle text-text-secondary'
                  }`}
                >
                  {payload.statusLabel}
                </span>
              </dd>
            </div>
            {payload.change_reason ? (
              <div className="sm:col-span-2 pt-2 border-t border-border">
                <dt className="font-label text-label-sm text-text-secondary uppercase tracking-wider">
                  Audit Change Note
                </dt>
                <dd className="font-body text-body-sm text-primary-navy mt-0.5">
                  {payload.change_reason}
                </dd>
              </div>
            ) : null}
          </dl>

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
              type="button"
              onClick={onConfirm}
              disabled={isSaving}
              className="h-9 px-4 rounded bg-primary text-on-primary hover:bg-primary-navy font-label text-label-md transition-colors duration-state-change focus-visible:ring-2 focus-visible:ring-primary disabled:opacity-50"
            >
              {isSaving ? 'Publishing…' : 'Confirm & Publish'}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

/**
 * Existing Configured Subscription Plans Table Card.
 */
export function ConfiguredPlansTableCard({ plans, canModifyPlans, onEditPlan }) {
  return (
    <section
      className="bg-surface border border-border rounded-md overflow-hidden flex flex-col"
      aria-labelledby="plans-heading"
    >
      <div className="px-5 py-3.5 bg-surface-subtle border-b border-border flex flex-wrap items-center justify-between gap-2">
        <h2 id="plans-heading" className="font-headline text-title-md text-primary-navy">
          Configured Subscription Plans
        </h2>
        <span className="font-body text-body-sm text-text-secondary">Server-defined catalog</span>
      </div>

      <div className="overflow-x-auto">
        <table className="w-full text-left border-collapse">
          <thead>
            <tr className="border-b border-border bg-background">
              <th
                scope="col"
                className="px-4 py-3 font-label text-label-sm text-text-secondary uppercase tracking-wider"
              >
                Plan Name
              </th>
              <th
                scope="col"
                className="px-4 py-3 font-label text-label-sm text-text-secondary uppercase tracking-wider"
              >
                Plan Code
              </th>
              <th
                scope="col"
                className="px-4 py-3 font-label text-label-sm text-text-secondary uppercase tracking-wider text-right"
              >
                Price &amp; Currency
              </th>
              <th
                scope="col"
                className="px-4 py-3 font-label text-label-sm text-text-secondary uppercase tracking-wider"
              >
                Billing Interval
              </th>
              <th
                scope="col"
                className="px-4 py-3 font-label text-label-sm text-text-secondary uppercase tracking-wider"
              >
                Status
              </th>
              <th
                scope="col"
                className="px-4 py-3 font-label text-label-sm text-text-secondary uppercase tracking-wider text-right"
              >
                Actions
              </th>
            </tr>
          </thead>
          <tbody className="divide-y divide-border font-body text-body-sm">
            {plans.length === 0 ? (
              <tr>
                <td colSpan={6} className="px-4 py-8 text-center text-text-secondary">
                  No subscription plans are currently returned by the catalog server.
                </td>
              </tr>
            ) : (
              plans.map((plan) => (
                <tr key={plan.id} className="hover:bg-background/60">
                  <td className="px-4 py-3 font-medium text-primary-navy whitespace-nowrap">
                    {plan.name}
                  </td>
                  <td className="px-4 py-3 text-text-secondary whitespace-nowrap">{plan.code}</td>
                  <td className="px-4 py-3 text-right font-medium text-primary-navy whitespace-nowrap tabular-nums">
                    {plan.priceDecimal} {plan.currency}
                  </td>
                  <td className="px-4 py-3 text-text-secondary whitespace-nowrap">
                    {plan.interval}
                  </td>
                  <td className="px-4 py-3 whitespace-nowrap">
                    {plan.status === 'Active' ? (
                      <span className="px-2 py-0.5 rounded-full bg-soft-green text-on-soft-green font-label text-label-sm">
                        Active
                      </span>
                    ) : (
                      <span className="px-2 py-0.5 rounded-full bg-surface-subtle text-text-secondary font-label text-label-sm">
                        Inactive
                      </span>
                    )}
                  </td>
                  <td className="px-4 py-3 text-right whitespace-nowrap">
                    {canModifyPlans ? (
                      <button
                        type="button"
                        onClick={() => onEditPlan(plan)}
                        className="font-label text-label-sm text-primary hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary rounded px-1"
                      >
                        Edit
                      </button>
                    ) : (
                      <span className="font-label text-label-sm text-text-muted">Read-only</span>
                    )}
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
    </section>
  );
}

/**
 * Configuration History Audit Trail Table Card.
 */
export function PlanConfigHistoryCard({ history }) {
  return (
    <section
      className="bg-surface border border-border rounded-md overflow-hidden flex flex-col"
      aria-labelledby="history-heading"
    >
      <div className="px-5 py-3.5 bg-surface-subtle border-b border-border flex flex-wrap items-center justify-between gap-2">
        <h2 id="history-heading" className="font-headline text-title-md text-primary-navy">
          Configuration History
        </h2>
        <span className="font-label text-label-sm text-text-secondary uppercase tracking-wider">
          Audit Trail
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
                Plan Code
              </th>
              <th
                scope="col"
                className="px-4 py-2.5 font-label text-label-sm text-text-secondary uppercase tracking-wider"
              >
                Change Summary
              </th>
            </tr>
          </thead>
          <tbody className="divide-y divide-border font-body text-body-sm">
            {history.length === 0 ? (
              <tr>
                <td colSpan={4} className="px-4 py-8 text-center text-text-secondary">
                  No configuration audit events have been recorded yet.
                </td>
              </tr>
            ) : (
              history.map((entry) => (
                <tr key={entry.id}>
                  <td className="px-4 py-3 text-text-secondary whitespace-nowrap tabular-nums">
                    {entry.timestampUtc}
                  </td>
                  <td className="px-4 py-3 font-medium text-primary-navy whitespace-nowrap">
                    {entry.administrator}
                  </td>
                  <td className="px-4 py-3 font-medium text-primary-navy whitespace-nowrap">
                    {entry.planCode}
                  </td>
                  <td className="px-4 py-3 text-text-secondary">{entry.summary}</td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
    </section>
  );
}
