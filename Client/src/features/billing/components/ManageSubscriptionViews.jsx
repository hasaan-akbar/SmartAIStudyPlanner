import { useEffect } from 'react';
import { Link } from 'react-router-dom';
import { AUTH_ROUTES, PUBLIC_ROUTES, WORKSPACE_ROUTES } from '../../../app/constants/routes';
import {
  CANCELLATION_REASON_OPTIONS,
  MAX_CANCELLATION_FEEDBACK_LENGTH,
  getRenewalManagementPresentation,
} from '../validations/manageSubscriptionUtils';

/**
 * Current Subscription & Renewal Information Card matching Stitch Screen 47.
 */
export function ManageRenewalCard({
  userEmail,
  subscription,
  isMutating = false,
  onOpenCancelDialog,
  onReactivateRenewal,
  onOpenPaymentPortal,
  onRefreshStatus,
}) {
  const view = getRenewalManagementPresentation(subscription);

  return (
    <section
      className="bg-surface border border-border rounded-md overflow-hidden flex flex-col"
      aria-labelledby="sub-info-heading"
    >
      <div className="px-6 py-4 border-b border-border flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-col gap-0.5">
          <h2 id="sub-info-heading" className="font-headline text-title-md text-primary-navy">
            Current subscription &amp; renewal status
          </h2>
          {userEmail ? (
            <span className="font-body text-body-sm text-text-secondary">
              Account: <span className="font-medium text-primary-navy">{userEmail}</span>
            </span>
          ) : null}
        </div>

        <span
          className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full font-label text-label-sm ${view.badgeClass}`}
        >
          <span className="material-symbols-outlined text-[15px]" aria-hidden="true">
            {view.badgeIcon}
          </span>
          <span>{view.badgeText}</span>
        </span>
      </div>

      <div className="p-6 flex flex-col gap-5">
        {/* Renewal & Expiration Metadata */}
        <dl className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 p-4 rounded bg-background border border-border">
          <div className="flex flex-col gap-0.5">
            <dt className="font-label text-label-sm text-text-secondary uppercase">Plan</dt>
            <dd className="font-body text-body-sm font-medium text-primary-navy">
              {view.planTitle}
            </dd>
          </div>
          <div className="flex flex-col gap-0.5">
            <dt className="font-label text-label-sm text-text-secondary uppercase">
              Renewal Status
            </dt>
            <dd className={`font-body text-body-sm font-medium ${view.renewalStatusClass}`}>
              {view.renewalStatusText}
            </dd>
          </div>
          <div className="flex flex-col gap-0.5">
            <dt className="font-label text-label-sm text-text-secondary uppercase">
              Paid-Through Date
            </dt>
            <dd className="font-body text-body-sm font-medium text-primary-navy tabular-nums">
              {view.paidThroughDate}
            </dd>
          </div>
          <div className="flex flex-col gap-0.5">
            <dt className="font-label text-label-sm text-text-secondary uppercase">
              Next Scheduled Charge
            </dt>
            <dd className="font-body text-body-sm font-medium text-primary-navy tabular-nums">
              {view.nextChargeText}
            </dd>
          </div>
        </dl>

        {/* Clear Access & Entitlement Impact Explanation */}
        <div className="p-4 rounded bg-soft-teal/40 border border-primary/25 flex items-start gap-3">
          <span
            className="material-symbols-outlined text-[20px] text-primary shrink-0 mt-0.5"
            aria-hidden="true"
          >
            info
          </span>
          <div className="flex flex-col gap-1">
            <span className="font-label text-label-md text-primary-navy">{view.accessTitle}</span>
            <p className="font-body text-body-sm text-text-secondary text-pretty">
              {view.accessDescription}
            </p>
          </div>
        </div>

        {/* Supported Renewal / Cancellation Controls */}
        {view.actionMode === 'cancel' ? (
          <div className="pt-4 border-t border-border flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-col gap-0.5">
              <span className="font-label text-label-md text-primary-navy">
                Stop automatic renewal
              </span>
              <span className="font-body text-body-sm text-text-secondary">
                Takes effect at the end of your current paid period.
              </span>
            </div>
            <div className="flex flex-wrap items-center gap-2.5">
              {view.canUpdatePayment ? (
                <button
                  type="button"
                  disabled={isMutating}
                  onClick={onOpenPaymentPortal}
                  className="h-10 px-4 inline-flex items-center justify-center rounded border border-border bg-surface text-primary-navy hover:bg-surface-subtle font-label text-label-md transition-colors duration-state-change focus-visible:ring-2 focus-visible:ring-primary whitespace-nowrap disabled:opacity-60 cursor-pointer"
                >
                  Update Payment Method
                </button>
              ) : null}
              <button
                type="button"
                disabled={isMutating}
                onClick={onOpenCancelDialog}
                className="h-10 px-4 inline-flex items-center justify-center rounded border border-error/40 bg-surface text-error hover:bg-soft-red font-label text-label-md transition-colors duration-state-change focus-visible:ring-2 focus-visible:ring-error whitespace-nowrap disabled:opacity-60 cursor-pointer"
              >
                Cancel Renewal
              </button>
            </div>
          </div>
        ) : view.actionMode === 'reactivate' ? (
          <div className="pt-4 border-t border-border flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-col gap-0.5">
              <span className="font-label text-label-md text-primary-navy">
                Changed your mind before {view.paidThroughDate}?
              </span>
              <span className="font-body text-body-sm text-text-secondary">
                Reactivate auto-renewal to keep Premium uninterrupted without re-entering checkout.
              </span>
            </div>
            <button
              type="button"
              disabled={isMutating}
              onClick={onReactivateRenewal}
              className="h-10 px-4 inline-flex items-center justify-center rounded bg-primary text-on-primary hover:bg-primary-navy font-label text-label-md transition-colors duration-state-change focus-visible:ring-2 focus-visible:ring-primary whitespace-nowrap disabled:opacity-60 cursor-pointer"
            >
              {isMutating ? 'Reactivating...' : 'Reactivate Auto-Renewal'}
            </button>
          </div>
        ) : view.actionMode === 'past_due' ? (
          <div className="pt-4 border-t border-border flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-col gap-0.5">
              <span className="font-label text-label-md text-primary-navy">
                Resolve past-due renewal or cancel
              </span>
              <span className="font-body text-body-sm text-text-secondary">
                Update your hosted payment method to keep Premium active, or stop future retries.
              </span>
            </div>
            <div className="flex flex-wrap items-center gap-2.5">
              {view.canCancel ? (
                <button
                  type="button"
                  disabled={isMutating}
                  onClick={onOpenCancelDialog}
                  className="h-10 px-4 inline-flex items-center justify-center rounded border border-error/40 bg-surface text-error hover:bg-soft-red font-label text-label-md transition-colors duration-state-change focus-visible:ring-2 focus-visible:ring-error whitespace-nowrap disabled:opacity-60 cursor-pointer"
                >
                  Cancel Renewal
                </button>
              ) : null}
              <button
                type="button"
                disabled={isMutating}
                onClick={onOpenPaymentPortal}
                className="h-10 px-4 inline-flex items-center justify-center rounded bg-primary text-on-primary hover:bg-primary-navy font-label text-label-md transition-colors duration-state-change focus-visible:ring-2 focus-visible:ring-primary whitespace-nowrap disabled:opacity-60 cursor-pointer"
              >
                {isMutating ? 'Opening Portal...' : 'Update Payment Method'}
              </button>
            </div>
          </div>
        ) : view.actionMode === 'pending' ? (
          <div className="pt-4 border-t border-border flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-col gap-0.5">
              <span className="font-label text-label-md text-primary-navy">
                Awaiting server payment verification
              </span>
              <span className="font-body text-body-sm text-text-secondary">
                Check again once your payment provider confirms the transaction.
              </span>
            </div>
            <button
              type="button"
              disabled={isMutating}
              onClick={onRefreshStatus}
              className="h-10 px-4 inline-flex items-center justify-center rounded bg-primary text-on-primary hover:bg-primary-navy font-label text-label-md transition-colors duration-state-change focus-visible:ring-2 focus-visible:ring-primary whitespace-nowrap disabled:opacity-60 cursor-pointer"
            >
              Refresh Status
            </button>
          </div>
        ) : view.actionMode === 'suspended' ? (
          <div className="pt-4 border-t border-border flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-col gap-0.5">
              <span className="font-label text-label-md text-primary-navy">
                Need help resolving this billing review?
              </span>
              <span className="font-body text-body-sm text-text-secondary">
                Reach out to support for account billing assistance.
              </span>
            </div>
            <Link
              to={PUBLIC_ROUTES.CONTACT}
              className="h-10 px-4 inline-flex items-center justify-center rounded bg-primary text-on-primary hover:bg-primary-navy font-label text-label-md transition-colors duration-state-change focus-visible:ring-2 focus-visible:ring-primary whitespace-nowrap"
            >
              Contact Support
            </Link>
          </div>
        ) : view.actionMode === 'upgrade' ? (
          <div className="pt-4 border-t border-border flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-col gap-0.5">
              <span className="font-label text-label-md text-primary-navy">
                Explore Premium study planning
              </span>
              <span className="font-body text-body-sm text-text-secondary">
                Compare Free and Premium entitlements or start a new subscription anytime.
              </span>
            </div>
            <div className="flex flex-wrap items-center gap-2.5">
              <Link
                to={WORKSPACE_ROUTES.BILLING_COMPARE}
                className="h-10 px-4 inline-flex items-center justify-center rounded border border-border bg-surface text-primary-navy hover:bg-surface-subtle font-label text-label-md transition-colors duration-state-change focus-visible:ring-2 focus-visible:ring-primary whitespace-nowrap"
              >
                Compare Plans
              </Link>
              <Link
                to={WORKSPACE_ROUTES.BILLING_UPGRADE}
                className="h-10 px-4 inline-flex items-center justify-center rounded bg-primary text-on-primary hover:bg-primary-navy font-label text-label-md transition-colors duration-state-change focus-visible:ring-2 focus-visible:ring-primary whitespace-nowrap"
              >
                View Upgrade Options
              </Link>
            </div>
          </div>
        ) : null}
      </div>
    </section>
  );
}

/**
 * Straightforward Cancellation Confirmation Dialog matching Stitch Screen 47.
 */
export function CancelRenewalDialog({
  open,
  paidThroughDate,
  cancelReason,
  cancelFeedback,
  formErrors,
  dialogError,
  isMutating = false,
  onReasonChange,
  onFeedbackChange,
  onClose,
  onConfirm,
}) {
  useEffect(() => {
    if (!open) return undefined;
    const handleKeyDown = (event) => {
      if (event.key === 'Escape' && !isMutating) {
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [open, isMutating, onClose]);

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-primary-navy/50"
      role="dialog"
      aria-modal="true"
      aria-labelledby="cancel-dialog-title"
    >
      <div className="w-full max-w-md bg-surface border border-border rounded-lg shadow-lg overflow-hidden flex flex-col">
        <div className="px-5 py-4 bg-surface-subtle border-b border-border flex items-center justify-between gap-3">
          <h3 id="cancel-dialog-title" className="font-headline text-title-md text-primary-navy">
            Confirm renewal cancellation
          </h3>
          <button
            type="button"
            disabled={isMutating}
            onClick={onClose}
            aria-label="Close dialog"
            className="inline-flex items-center justify-center w-8 h-8 rounded text-text-secondary hover:text-primary-navy hover:bg-background focus-visible:ring-2 focus-visible:ring-primary disabled:opacity-50 cursor-pointer"
          >
            <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
              close
            </span>
          </button>
        </div>

        <div className="p-5 flex flex-col gap-4">
          <p className="font-body text-body-md text-primary-navy">
            Are you sure you want to cancel auto-renewal for your Premium subscription?
          </p>

          <div className="p-3.5 rounded bg-background border border-border flex flex-col gap-1.5 font-body text-body-sm text-text-secondary">
            <div className="flex items-center justify-between gap-2">
              <span>Paid-through date:</span>
              <span className="font-medium text-primary-navy tabular-nums">{paidThroughDate}</span>
            </div>
            <div className="flex items-center justify-between gap-2">
              <span>Access after cancellation:</span>
              <span className="font-medium text-primary-navy text-right">
                Full Premium until {paidThroughDate}
              </span>
            </div>
            <div className="flex items-center justify-between gap-2">
              <span>Future renewal charges:</span>
              <span className="font-medium text-primary-navy">None</span>
            </div>
          </div>

          <div className="flex flex-col gap-1.5">
            <label htmlFor="cancel-reason" className="font-label text-label-md text-primary-navy">
              Reason for cancelling (optional)
            </label>
            <select
              id="cancel-reason"
              value={cancelReason}
              disabled={isMutating}
              onChange={(event) => onReasonChange(event.target.value)}
              className="h-10 rounded border border-border bg-surface text-on-surface font-body text-body-sm px-3 focus:border-primary focus-visible:ring-2 focus-visible:ring-primary disabled:opacity-60"
            >
              {CANCELLATION_REASON_OPTIONS.map((option) => (
                <option key={option.value || 'none'} value={option.value}>
                  {option.label}
                </option>
              ))}
            </select>
            {formErrors?.reason ? (
              <p className="font-body text-body-sm text-error" role="alert">
                {formErrors.reason}
              </p>
            ) : null}
          </div>

          {cancelReason === 'other' ? (
            <div className="flex flex-col gap-1.5">
              <div className="flex items-center justify-between gap-2">
                <label
                  htmlFor="cancel-feedback"
                  className="font-label text-label-md text-primary-navy"
                >
                  Additional details (optional)
                </label>
                <span className="font-label text-[11px] text-text-muted tabular-nums">
                  {cancelFeedback.length}/{MAX_CANCELLATION_FEEDBACK_LENGTH}
                </span>
              </div>
              <textarea
                id="cancel-feedback"
                rows={3}
                maxLength={MAX_CANCELLATION_FEEDBACK_LENGTH}
                disabled={isMutating}
                value={cancelFeedback}
                onChange={(event) => onFeedbackChange(event.target.value)}
                placeholder="Share any context that would help us improve."
                className="rounded border border-border bg-surface text-on-surface font-body text-body-sm p-2.5 focus:border-primary focus-visible:ring-2 focus-visible:ring-primary disabled:opacity-60"
              />
              {formErrors?.feedback ? (
                <p className="font-body text-body-sm text-error" role="alert">
                  {formErrors.feedback}
                </p>
              ) : null}
            </div>
          ) : null}

          {dialogError ? (
            <div
              role="alert"
              className="p-3 rounded bg-soft-red text-on-soft-red border border-error/30 flex items-start gap-2.5"
            >
              <span
                className="material-symbols-outlined text-[18px] text-error shrink-0 mt-0.5"
                aria-hidden="true"
              >
                error
              </span>
              <div className="flex flex-col gap-0.5">
                <span className="font-title text-title-sm">{dialogError.title}</span>
                <span className="font-body text-body-sm">{dialogError.message}</span>
                {dialogError.status === 401 ? (
                  <Link
                    to={AUTH_ROUTES.LOGIN}
                    className="mt-1 font-label text-label-sm text-primary underline"
                  >
                    Sign in to continue
                  </Link>
                ) : null}
              </div>
            </div>
          ) : null}
        </div>

        <div className="px-5 py-4 bg-surface-subtle border-t border-border flex items-center justify-end gap-2.5">
          <button
            type="button"
            disabled={isMutating}
            onClick={onClose}
            className="h-9 px-3.5 rounded border border-border bg-surface text-primary-navy hover:bg-background font-label text-label-md focus-visible:ring-2 focus-visible:ring-primary disabled:opacity-60 cursor-pointer"
          >
            Keep Auto-Renewal
          </button>
          <button
            type="button"
            disabled={isMutating}
            onClick={onConfirm}
            className="h-9 px-4 rounded bg-error text-on-error hover:bg-error/90 font-label text-label-md focus-visible:ring-2 focus-visible:ring-error disabled:opacity-60 cursor-pointer"
          >
            {isMutating ? 'Cancelling...' : 'Confirm Cancellation'}
          </button>
        </div>
      </div>
    </div>
  );
}
