import { Link } from 'react-router-dom';
import { ADMIN_ROUTES, AUTH_ROUTES } from '../../../app/constants/routes';
import {
  ADMIN_ACTION_REASON_CATEGORIES,
  MAX_DETAIL_REASON_NOTE,
  MAX_SUPPORT_REFERENCE,
  getAuditActionBadgePresentation,
} from '../validations/adminUserDetailUtils';
import {
  getAccountStatusBadge,
  getSubscriptionStateBadge,
} from '../validations/adminUsersUtils';

/**
 * Loading skeleton matching Screen 57 layout.
 */
export function AdminUserDetailLoadingSkeleton() {
  return (
    <div
      className="flex flex-col gap-6 animate-pulse"
      role="status"
      aria-label="Loading user account details"
    >
      <div className="bg-surface border border-border rounded-md p-6 flex items-center justify-between gap-4">
        <div className="flex items-center gap-4">
          <div className="w-12 h-12 rounded-full bg-surface-subtle" />
          <div className="flex flex-col gap-2">
            <div className="h-6 w-52 rounded bg-surface-subtle" />
            <div className="h-4 w-72 rounded bg-surface-subtle" />
          </div>
        </div>
        <div className="h-10 w-36 rounded bg-surface-subtle" />
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
        {[0, 1, 2].map((i) => (
          <div
            key={i}
            className="bg-surface border border-border rounded-md p-5 flex flex-col gap-3"
          >
            <div className="h-5 w-40 rounded bg-surface-subtle" />
            <div className="h-4 w-full rounded bg-surface-subtle" />
            <div className="h-4 w-full rounded bg-surface-subtle" />
            <div className="h-4 w-3/4 rounded bg-surface-subtle" />
          </div>
        ))}
      </div>

      <div className="bg-surface border border-border rounded-md h-48" />
    </div>
  );
}

/**
 * Missing User (404) / Unauthorized (401) / Forbidden (403) / Network Error Card.
 */
export function AdminUserDetailErrorCard({ error, onRetry }) {
  const isUnauthorized = error?.status === 401;
  const isForbidden = error?.status === 403;
  const isNotFound =
    error?.status === 404 && error?.code !== 'ENDPOINT_NOT_AVAILABLE';

  return (
    <section
      role="alert"
      className="bg-surface border border-border rounded-md p-8 sm:p-10 text-center flex flex-col items-center gap-4"
    >
      <span
        className={`inline-flex items-center justify-center w-12 h-12 rounded-full ${
          isNotFound
            ? 'bg-surface-subtle text-text-secondary'
            : isUnauthorized || isForbidden
              ? 'bg-soft-amber text-on-soft-amber'
              : 'bg-soft-red text-error'
        }`}
      >
        <span className="material-symbols-outlined text-[24px]" aria-hidden="true">
          {isNotFound
            ? 'person_off'
            : isUnauthorized
              ? 'lock'
              : isForbidden
                ? 'gpp_bad'
                : 'cloud_off'}
        </span>
      </span>

      <div className="flex flex-col gap-1.5 max-w-lg">
        <h2 className="font-headline text-headline-sm text-primary-navy">
          {error?.title || 'Unable to load user details'}
        </h2>
        <p className="font-body text-body-sm text-text-secondary text-pretty">
          {error?.message ||
            'Could not retrieve authorized administrative details for this account.'}
        </p>
        {error?.requestId ? (
          <p className="font-label text-label-md text-text-muted">
            Reference ID: <span className="font-mono">{error.requestId}</span>
          </p>
        ) : null}
      </div>

      <div className="flex flex-wrap items-center justify-center gap-2.5 pt-1">
        {isUnauthorized ? (
          <Link
            to={ADMIN_ROUTES.LOGIN}
            className="h-9 px-4 inline-flex items-center justify-center rounded bg-primary text-on-primary hover:bg-primary-navy font-label text-label-md transition-colors"
          >
            Admin Sign In
          </Link>
        ) : isForbidden ? (
          <Link
            to={AUTH_ROUTES.UNAUTHORIZED}
            className="h-9 px-4 inline-flex items-center justify-center rounded border border-border bg-surface text-primary-navy hover:bg-surface-subtle font-label text-label-md transition-colors"
          >
            View Access Notice
          </Link>
        ) : !isNotFound ? (
          <button
            type="button"
            onClick={onRetry}
            className="h-9 px-4 inline-flex items-center justify-center gap-1.5 rounded bg-primary text-on-primary hover:bg-primary-navy font-label text-label-md transition-colors cursor-pointer"
          >
            <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
              refresh
            </span>
            <span>Retry</span>
          </button>
        ) : null}

        <Link
          to={ADMIN_ROUTES.USERS}
          className="h-9 px-4 inline-flex items-center justify-center rounded border border-border bg-surface text-primary-navy hover:bg-surface-subtle font-label text-label-md transition-colors"
        >
          Back to User Directory
        </Link>
      </div>
    </section>
  );
}

/**
 * Account Identity & Primary Status Header Card matching Stitch Screen 57.
 */
export function AdminUserIdentityCard({
  detail,
  isSelfAccount = false,
  isMutating = false,
  onOpenReasonPanel,
}) {
  const statusBadge = getAccountStatusBadge(detail.accountStatus);
  const subBadge = getSubscriptionStateBadge(detail.subscriptionState);
  const isSuspended = detail.accountStatus === 'SUSPENDED';

  return (
    <section
      className="bg-surface border border-border rounded-md p-5 sm:p-6 flex flex-col md:flex-row md:items-center justify-between gap-5"
      aria-labelledby="user-name-heading"
    >
      <div className="flex items-start gap-4 min-w-0">
        <div
          className="w-12 h-12 rounded-full bg-primary-navy text-on-primary-navy flex items-center justify-center font-headline text-title-md shrink-0"
          aria-hidden="true"
        >
          {detail.initials}
        </div>
        <div className="flex flex-col gap-1 min-w-0">
          <div className="flex flex-wrap items-center gap-2.5">
            <h1 id="user-name-heading" className="font-headline text-headline-md text-primary-navy">
              {detail.name}
            </h1>
            <span
              className={`px-2.5 py-0.5 rounded-full font-label text-label-sm ${statusBadge.badgeClass}`}
            >
              {statusBadge.label}
            </span>
            <span
              className={`px-2.5 py-0.5 rounded-full font-label text-label-sm ${subBadge.badgeClass}`}
            >
              {detail.planLabel}
            </span>
          </div>
          <div className="flex flex-wrap items-center gap-x-4 gap-y-1 font-body text-body-sm text-text-secondary">
            <span className="truncate">{detail.email}</span>
            <span>
              ID: <span className="font-medium text-primary-navy font-mono">{detail.id}</span>
            </span>
            <span>
              Email:{' '}
              <span
                className={`font-medium ${
                  detail.emailVerified ? 'text-on-soft-green' : 'text-warning'
                }`}
              >
                {detail.emailVerified ? 'Verified' : 'Unverified'}
              </span>
            </span>
          </div>
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-2.5 shrink-0">
        {isSelfAccount ? (
          <span className="px-3 py-2 rounded bg-surface-subtle text-text-secondary font-label text-label-md">
            Your Active Admin Account
          </span>
        ) : (
          <button
            type="button"
            disabled={isMutating}
            onClick={onOpenReasonPanel}
            className={
              isSuspended
                ? 'h-10 px-4 inline-flex items-center justify-center gap-1.5 rounded bg-primary text-on-primary hover:bg-primary-navy font-label text-label-md transition-colors duration-state-change focus-visible:ring-2 focus-visible:ring-primary disabled:opacity-60 cursor-pointer'
                : 'h-10 px-4 inline-flex items-center justify-center gap-1.5 rounded border border-error text-error bg-surface hover:bg-soft-red font-label text-label-md transition-colors duration-state-change focus-visible:ring-2 focus-visible:ring-primary disabled:opacity-60 cursor-pointer'
            }
          >
            <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
              {isSuspended ? 'check_circle' : 'block'}
            </span>
            <span>{isSuspended ? 'Reactivate Account' : 'Suspend Account'}</span>
          </button>
        )}
      </div>
    </section>
  );
}

/**
 * Sensitive Action Confirmation & Reason Capture Panel matching Stitch Screen 57.
 */
export function SensitiveActionReasonPanel({
  open,
  isSuspended,
  reasonCategory,
  ticketRef,
  reasonNote,
  formErrors,
  actionError,
  isMutating = false,
  onCategoryChange,
  onTicketRefChange,
  onNoteChange,
  onClose,
  onSubmit,
}) {
  if (!open) return null;

  return (
    <section
      className="bg-surface border border-border rounded-md overflow-hidden flex flex-col shadow-sm"
      role="region"
      aria-labelledby="reason-panel-title"
    >
      <div className="px-5 py-3.5 bg-soft-amber border-b border-border flex items-center justify-between gap-2">
        <div className="flex items-center gap-2 text-on-soft-amber">
          <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
            gavel
          </span>
          <h2 id="reason-panel-title" className="font-headline text-title-sm">
            Reason Required for Sensitive Account Action
          </h2>
        </div>
        <button
          type="button"
          disabled={isMutating}
          onClick={onClose}
          aria-label="Close reason form"
          className="text-on-soft-amber hover:text-primary-navy p-1 rounded disabled:opacity-50 cursor-pointer"
        >
          <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
            close
          </span>
        </button>
      </div>

      <form onSubmit={onSubmit} className="p-5 flex flex-col gap-4" noValidate>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div className="flex flex-col gap-1.5">
            <label htmlFor="action-category" className="font-label text-label-md text-primary-navy">
              Reason Category{' '}
              <span className="text-error" aria-hidden="true">
                *
              </span>
            </label>
            <select
              id="action-category"
              disabled={isMutating}
              value={reasonCategory}
              onChange={(event) => onCategoryChange(event.target.value)}
              className="h-10 pl-3 pr-8 rounded border border-border bg-surface font-body text-body-sm text-primary-navy focus:border-primary focus:ring-1 focus:ring-primary disabled:opacity-60"
            >
              {ADMIN_ACTION_REASON_CATEGORIES.map((category) => (
                <option key={category} value={category}>
                  {category}
                </option>
              ))}
            </select>
            {formErrors?.category ? (
              <p role="alert" className="font-body text-body-sm text-error">
                {formErrors.category}
              </p>
            ) : null}
          </div>

          <div className="flex flex-col gap-1.5">
            <label htmlFor="ticket-ref" className="font-label text-label-md text-primary-navy">
              Support / Audit Reference
            </label>
            <input
              id="ticket-ref"
              type="text"
              disabled={isMutating}
              maxLength={MAX_SUPPORT_REFERENCE}
              value={ticketRef}
              onChange={(event) => onTicketRefChange(event.target.value)}
              placeholder="e.g. SEC-4092 (optional)"
              className="h-10 px-3 rounded border border-border bg-surface font-body text-body-sm text-primary-navy placeholder:text-text-muted focus:border-primary focus:ring-1 focus:ring-primary disabled:opacity-60"
            />
            {formErrors?.reference ? (
              <p role="alert" className="font-body text-body-sm text-error">
                {formErrors.reference}
              </p>
            ) : null}
          </div>
        </div>

        <div className="flex flex-col gap-1.5">
          <div className="flex items-center justify-between gap-2">
            <label
              htmlFor="action-reason-note"
              className="font-label text-label-md text-primary-navy"
            >
              Administrative Reason Note{' '}
              <span className="text-error" aria-hidden="true">
                *
              </span>
            </label>
            <span className="font-label text-label-sm text-text-muted tabular-nums">
              {reasonNote.length}/{MAX_DETAIL_REASON_NOTE}
            </span>
          </div>
          <textarea
            id="action-reason-note"
            rows={2}
            required
            disabled={isMutating}
            maxLength={MAX_DETAIL_REASON_NOTE}
            value={reasonNote}
            onChange={(event) => onNoteChange(event.target.value)}
            aria-invalid={formErrors?.note ? 'true' : undefined}
            aria-describedby={formErrors?.note ? 'reason-note-error' : undefined}
            placeholder="Document the factual reason for this status change (recorded in the immutable audit log)..."
            className={`w-full p-3 rounded border bg-surface font-body text-body-sm text-primary-navy placeholder:text-text-muted focus:border-primary focus:ring-1 focus:ring-primary disabled:opacity-60 ${
              formErrors?.note ? 'border-error' : 'border-border'
            }`}
          />
          {formErrors?.note ? (
            <p id="reason-note-error" role="alert" className="font-body text-body-sm text-error">
              {formErrors.note}
            </p>
          ) : null}
        </div>

        {actionError ? (
          <div
            role="alert"
            className="p-3 rounded bg-soft-red border border-error/30 text-on-soft-red flex items-start gap-2.5"
          >
            <span
              className="material-symbols-outlined text-[18px] text-error shrink-0 mt-0.5"
              aria-hidden="true"
            >
              error
            </span>
            <div className="flex flex-col gap-0.5">
              <span className="font-title text-title-sm">{actionError.title}</span>
              <span className="font-body text-body-sm">{actionError.message}</span>
            </div>
          </div>
        ) : null}

        <div className="flex flex-wrap items-center justify-end gap-2.5 pt-2 border-t border-border">
          <button
            type="button"
            disabled={isMutating}
            onClick={onClose}
            className="h-9 px-3.5 rounded border border-border bg-surface text-primary-navy hover:bg-surface-subtle font-label text-label-md disabled:opacity-50 cursor-pointer"
          >
            Cancel
          </button>
          <button
            type="submit"
            disabled={isMutating}
            className={`h-9 px-4 inline-flex items-center justify-center gap-1.5 rounded font-label text-label-md transition-colors disabled:opacity-60 cursor-pointer ${
              isSuspended
                ? 'bg-primary text-on-primary hover:bg-primary-navy'
                : 'bg-error text-on-error hover:bg-primary-navy'
            }`}
          >
            {isMutating ? (
              <span className="material-symbols-outlined text-[16px] animate-spin" aria-hidden="true">
                progress_activity
              </span>
            ) : null}
            <span>
              {isMutating
                ? isSuspended
                  ? 'Reactivating...'
                  : 'Suspending...'
                : isSuspended
                  ? 'Confirm Reactivate'
                  : 'Confirm Suspend'}
            </span>
          </button>
        </div>
      </form>
    </section>
  );
}

/**
 * Three-Column Metadata Grid: Registration, Subscription, Usage Summary.
 */
export function AdminUserMetadataGrid({ detail }) {
  const subBadge = getSubscriptionStateBadge(detail.subscriptionState);

  return (
    <section className="grid grid-cols-1 md:grid-cols-3 gap-5" aria-label="Account metadata summary">
      {/* Registration & Academic Metadata */}
      <div className="bg-surface border border-border rounded-md p-5 flex flex-col gap-3">
        <h2 className="font-headline text-title-md text-primary-navy pb-2 border-b border-border">
          Registration Information
        </h2>
        <dl className="flex flex-col gap-2.5 font-body text-body-sm">
          <div className="flex items-center justify-between gap-2">
            <dt className="text-text-secondary">Registered</dt>
            <dd className="font-medium text-primary-navy tabular-nums">
              {detail.registration.registeredLabel}
            </dd>
          </div>
          <div className="flex items-center justify-between gap-2">
            <dt className="text-text-secondary">Onboarding</dt>
            <dd className="font-medium text-primary-navy">{detail.registration.onboardingLabel}</dd>
          </div>
          <div className="flex items-center justify-between gap-2">
            <dt className="text-text-secondary">Auth Method</dt>
            <dd className="font-medium text-primary-navy">{detail.registration.authMethodLabel}</dd>
          </div>
          <div className="flex items-center justify-between gap-2">
            <dt className="text-text-secondary">Last Sign-In</dt>
            <dd className="font-medium text-primary-navy tabular-nums">
              {detail.registration.lastSignInLabel}
            </dd>
          </div>
          {detail.registration.academicProgram ? (
            <div className="flex items-center justify-between gap-2">
              <dt className="text-text-secondary">Program</dt>
              <dd className="font-medium text-primary-navy text-right">
                {detail.registration.academicProgram}
              </dd>
            </div>
          ) : null}
        </dl>
      </div>

      {/* Subscription State */}
      <div className="bg-surface border border-border rounded-md p-5 flex flex-col gap-3">
        <h2 className="font-headline text-title-md text-primary-navy pb-2 border-b border-border">
          Subscription State
        </h2>
        <dl className="flex flex-col gap-2.5 font-body text-body-sm">
          <div className="flex items-center justify-between gap-2">
            <dt className="text-text-secondary">Current Plan</dt>
            <dd className="font-medium text-primary-navy text-right">
              {detail.subscription.planLabel}
            </dd>
          </div>
          <div className="flex items-center justify-between gap-2">
            <dt className="text-text-secondary">Billing Status</dt>
            <dd>
              <span
                className={`px-2 py-0.5 rounded-full font-label text-label-sm ${subBadge.badgeClass}`}
              >
                {detail.subscription.billingStatusCode}
              </span>
            </dd>
          </div>
          <div className="flex items-center justify-between gap-2">
            <dt className="text-text-secondary">Renewal Date</dt>
            <dd className="font-medium text-primary-navy tabular-nums">
              {detail.subscription.renewalDateLabel}
            </dd>
          </div>
          <div className="flex items-center justify-between gap-2">
            <dt className="text-text-secondary">Payment Provider</dt>
            <dd className="font-medium text-primary-navy">
              {detail.subscription.paymentProviderLabel}
            </dd>
          </div>
        </dl>
      </div>

      {/* Usage Summary (Aggregate Counts Only) */}
      <div className="bg-surface border border-border rounded-md p-5 flex flex-col gap-3">
        <h2 className="font-headline text-title-md text-primary-navy pb-2 border-b border-border">
          Usage Summary
        </h2>
        <dl className="flex flex-col gap-2.5 font-body text-body-sm">
          <div className="flex items-center justify-between gap-2">
            <dt className="text-text-secondary">AI Plan Generations</dt>
            <dd className="font-medium text-primary-navy tabular-nums">
              {detail.usage.aiPlanGenerationsLabel}
            </dd>
          </div>
          <div className="flex items-center justify-between gap-2">
            <dt className="text-text-secondary">AI Assistant Prompts</dt>
            <dd className="font-medium text-primary-navy tabular-nums">
              {detail.usage.aiAssistantPromptsLabel}
            </dd>
          </div>
          <div className="flex items-center justify-between gap-2">
            <dt className="text-text-secondary">Subjects Count</dt>
            <dd className="font-medium text-primary-navy tabular-nums">
              {detail.usage.subjectsCountLabel}
            </dd>
          </div>
          <div className="flex items-center justify-between gap-2">
            <dt className="text-text-secondary">Focus Sessions</dt>
            <dd className="font-medium text-primary-navy tabular-nums">
              {detail.usage.focusSessionsLabel}
            </dd>
          </div>
        </dl>
      </div>
    </section>
  );
}

/**
 * Administrative Action History Table Card matching Stitch Screen 57.
 */
export function AdminUserAuditHistoryCard({ auditHistory = [] }) {
  return (
    <section
      className="bg-surface border border-border rounded-md overflow-hidden flex flex-col"
      aria-labelledby="history-heading"
    >
      <div className="px-5 py-3.5 bg-surface-subtle border-b border-border flex flex-wrap items-center justify-between gap-2">
        <h2 id="history-heading" className="font-headline text-title-md text-primary-navy">
          Administrative Action History
        </h2>
        <span className="font-label text-label-sm text-text-secondary uppercase tracking-wider">
          Audit Trail
        </span>
      </div>

      {auditHistory.length === 0 ? (
        <div className="p-8 text-center">
          <p className="font-body text-body-sm text-text-secondary">
            No administrative actions have been recorded for this account.
          </p>
        </div>
      ) : (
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
                  Action
                </th>
                <th
                  scope="col"
                  className="px-4 py-2.5 font-label text-label-sm text-text-secondary uppercase tracking-wider"
                >
                  Recorded Reason
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border font-body text-body-sm">
              {auditHistory.map((entry) => {
                const badge = getAuditActionBadgePresentation(entry.action);
                return (
                  <tr key={entry.id}>
                    <td className="px-4 py-3 text-text-secondary whitespace-nowrap tabular-nums">
                      {entry.timestampUtc}
                    </td>
                    <td className="px-4 py-3 font-medium text-primary-navy whitespace-nowrap">
                      {entry.administrator}
                    </td>
                    <td className="px-4 py-3 whitespace-nowrap">
                      <span
                        className={`px-2 py-0.5 rounded-full font-label text-label-sm ${badge.badgeClass}`}
                      >
                        {badge.label}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-text-secondary">{entry.reason}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}
