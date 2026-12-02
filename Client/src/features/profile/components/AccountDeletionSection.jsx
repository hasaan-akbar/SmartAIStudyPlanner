import { useEffect, useRef } from 'react';
import { DELETION_CONFIRMATION_PHRASE } from '../validations/dataPrivacyValidation';

/**
 * Stitch Section 3 — Danger Zone: Permanent Account Deletion.
 */
export function AccountDeletionSection({
  resolvedEmail,
  deletionRequest,
  hasPendingDeletion,
  deletionSupported,
  onOpenStep1,
}) {
  const emailDisplay = resolvedEmail || 'your authenticated account';

  return (
    <section
      className="bg-surface border border-error/40 rounded-md overflow-hidden flex flex-col"
      aria-labelledby="delete-heading"
    >
      <div className="px-6 py-4 bg-soft-red text-on-soft-red border-b border-error/25 flex items-center justify-between gap-3">
        <div className="flex items-center gap-2.5">
          <span
            className="material-symbols-outlined text-[20px] text-error shrink-0"
            aria-hidden="true"
          >
            warning
          </span>
          <h2 id="delete-heading" className="font-headline text-title-md text-on-soft-red">
            Delete account
          </h2>
        </div>
        <span className="px-2.5 py-0.5 rounded-full bg-surface text-error font-label text-label-sm border border-error/30">
          Irreversible action
        </span>
      </div>

      <div className="p-6 flex flex-col gap-4">
        <p className="font-body text-body-md text-primary-navy">
          Permanently close your Smart AI Study Planner account (
          <span className="font-medium">{emailDisplay}</span>). Before proceeding, review the
          consequences:
        </p>

        <ul className="flex flex-col gap-2 font-body text-body-sm text-text-secondary list-disc pl-5">
          <li>
            All active study plans, subjects, tasks, exams, and focus session records will be
            permanently deleted and cannot be recovered.
          </li>
          <li>
            Any active web or mobile sessions will be signed out immediately, and scheduled study
            reminders will stop.
          </li>
          <li>
            If you have an active paid subscription, it will be canceled at closure; however, past
            invoices and audit logs remain retained under our Data Retention Policy.
          </li>
        </ul>

        {hasPendingDeletion && deletionRequest ? (
          <div
            role="status"
            className="p-3.5 rounded bg-soft-amber text-on-soft-amber border border-warning/30 flex items-start gap-2.5"
          >
            <span className="material-symbols-outlined text-[18px] shrink-0 mt-0.5" aria-hidden="true">
              schedule
            </span>
            <p className="font-body text-body-sm">
              An account deletion request is currently{' '}
              <strong className="font-semibold">{deletionRequest.status}</strong>
              {deletionRequest.requestId ? ` (Audit Ref: ${deletionRequest.requestId})` : ''}.
            </p>
          </div>
        ) : null}

        <div className="pt-2 flex flex-wrap items-center justify-between gap-3 border-t border-border">
          <span className="font-body text-body-sm text-text-secondary">
            Need a copy first? Request a data export above before deleting.
          </span>
          <button
            id="open-delete-step1-btn"
            type="button"
            disabled={hasPendingDeletion || !deletionSupported}
            onClick={onOpenStep1}
            className="h-10 px-4 rounded bg-error text-on-error hover:bg-error/90 font-label text-label-lg transition-colors duration-state-change focus-visible:outline focus-visible:outline-2 focus-visible:outline-error whitespace-nowrap cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
          >
            {hasPendingDeletion ? 'Deletion Request Pending' : 'Delete Account'}
          </button>
        </div>
      </div>
    </section>
  );
}

/**
 * Stitch Two-Step Destructive Confirmation Dialogs (#delete-dialog-step1 & #delete-dialog-step2).
 */
export function AccountDeletionDialogs({
  step,
  resolvedEmail,
  ackChecked,
  confirmPhrase,
  password,
  requirePassword,
  validationError,
  isStep2Valid,
  isSubmitting,
  onChangeAck,
  onChangePhrase,
  onChangePassword,
  onContinueToStep2,
  onClose,
  onSubmitFinal,
}) {
  const phraseInputRef = useRef(null);

  useEffect(() => {
    if (!step) return undefined;
    const handleKeyDown = (event) => {
      if (event.key === 'Escape' && !isSubmitting) {
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [step, isSubmitting, onClose]);

  useEffect(() => {
    if (step === 2) {
      requestAnimationFrame(() => {
        phraseInputRef.current?.focus();
      });
    }
  }, [step]);

  if (!step) return null;

  const emailDisplay = resolvedEmail || 'your account';

  if (step === 1) {
    return (
      <div
        id="delete-dialog-step1"
        className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-primary-navy/50"
        role="dialog"
        aria-modal="true"
        aria-labelledby="step1-title"
      >
        <div className="w-full max-w-md bg-surface border border-border rounded-lg shadow-lg overflow-hidden flex flex-col">
          <div className="px-5 py-4 bg-soft-red text-on-soft-red border-b border-error/25 flex items-center justify-between gap-3">
            <div className="flex items-center gap-2">
              <span className="material-symbols-outlined text-[20px] text-error" aria-hidden="true">
                warning
              </span>
              <h3 id="step1-title" className="font-headline text-title-md text-on-soft-red">
                Confirm account deletion
              </h3>
            </div>
            <button
              id="step1-close-btn"
              type="button"
              onClick={onClose}
              aria-label="Close dialog"
              className="inline-flex items-center justify-center w-8 h-8 rounded text-on-soft-red hover:bg-error/10 cursor-pointer"
            >
              <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
                close
              </span>
            </button>
          </div>
          <div className="p-5 flex flex-col gap-3">
            <p className="font-body text-body-md text-primary-navy">
              Are you sure you want to delete your account for{' '}
              <span className="font-medium">{emailDisplay}</span>?
            </p>
            <p className="font-body text-body-sm text-text-secondary">
              Your academic subjects, tasks, exams, and study schedule will be permanently erased.
              Financial billing records and security audit logs will still be retained as required
              by law.
            </p>
          </div>
          <div className="px-5 py-4 bg-surface-subtle border-t border-border flex items-center justify-end gap-2.5">
            <button
              id="step1-cancel-btn"
              type="button"
              onClick={onClose}
              className="h-9 px-3.5 rounded border border-border bg-surface text-primary-navy hover:bg-background font-label text-label-md cursor-pointer"
            >
              Cancel
            </button>
            <button
              id="step1-continue-btn"
              type="button"
              onClick={onContinueToStep2}
              className="h-9 px-3.5 rounded bg-error text-on-error hover:bg-error/90 font-label text-label-md cursor-pointer"
            >
              Continue to Final Confirmation
            </button>
          </div>
        </div>
      </div>
    );
  }

  const handleSubmit = (event) => {
    event.preventDefault();
    onSubmitFinal();
  };

  return (
    <div
      id="delete-dialog-step2"
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-primary-navy/50"
      role="dialog"
      aria-modal="true"
      aria-labelledby="step2-title"
    >
      <div className="w-full max-w-md bg-surface border border-error/50 rounded-lg shadow-lg overflow-hidden flex flex-col">
        <div className="px-5 py-4 bg-soft-red text-on-soft-red border-b border-error/25 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <span className="material-symbols-outlined text-[20px] text-error" aria-hidden="true">
              delete_forever
            </span>
            <h3 id="step2-title" className="font-headline text-title-md text-on-soft-red">
              Final destructive confirmation
            </h3>
          </div>
          <button
            id="step2-close-btn"
            type="button"
            disabled={isSubmitting}
            onClick={onClose}
            aria-label="Close dialog"
            className="inline-flex items-center justify-center w-8 h-8 rounded text-on-soft-red hover:bg-error/10 cursor-pointer disabled:opacity-50"
          >
            <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
              close
            </span>
          </button>
        </div>

        <form id="final-delete-form" onSubmit={handleSubmit} className="p-5 flex flex-col gap-4">
          <p className="font-body text-body-sm text-text-secondary">
            This is your final step. Once confirmed by our servers, your study account cannot be
            restored.
          </p>

          <label className="flex items-start gap-2.5 cursor-pointer">
            <input
              id="delete-ack-checkbox"
              type="checkbox"
              checked={ackChecked}
              disabled={isSubmitting}
              onChange={(event) => onChangeAck(event.target.checked)}
              className="mt-0.5 rounded border-border text-error focus:ring-error"
            />
            <span className="font-body text-body-sm text-primary-navy">
              I understand that all study data will be permanently deleted and that required billing
              and audit records are retained per policy.
            </span>
          </label>

          <div className="flex flex-col gap-1.5">
            <label
              htmlFor="delete-confirm-input"
              className="font-label text-label-md text-primary-navy"
            >
              Type <span className="font-semibold text-error">{DELETION_CONFIRMATION_PHRASE}</span>{' '}
              to confirm
            </label>
            <input
              ref={phraseInputRef}
              id="delete-confirm-input"
              type="text"
              autoComplete="off"
              placeholder={DELETION_CONFIRMATION_PHRASE}
              value={confirmPhrase}
              disabled={isSubmitting}
              onChange={(event) => onChangePhrase(event.target.value)}
              className="h-10 px-3 rounded border border-border bg-surface text-on-surface font-body text-body-md focus:outline-none focus:border-error focus:ring-1 focus:ring-error"
            />
          </div>

          {requirePassword ? (
            <div className="flex flex-col gap-1.5">
              <label
                htmlFor="delete-password-input"
                className="font-label text-label-md text-primary-navy"
              >
                Current password
              </label>
              <input
                id="delete-password-input"
                type="password"
                autoComplete="current-password"
                placeholder="Enter your current password"
                value={password}
                disabled={isSubmitting}
                onChange={(event) => onChangePassword(event.target.value)}
                className="h-10 px-3 rounded border border-border bg-surface text-on-surface font-body text-body-md focus:outline-none focus:border-error focus:ring-1 focus:ring-error"
              />
            </div>
          ) : null}

          {validationError ? (
            <p id="delete-validation-error" className="font-body text-body-sm text-error" role="alert">
              {validationError}
            </p>
          ) : null}

          <div className="pt-2 border-t border-border flex items-center justify-end gap-2.5">
            <button
              id="step2-cancel-btn"
              type="button"
              disabled={isSubmitting}
              onClick={onClose}
              className="h-9 px-3.5 rounded border border-border bg-surface text-primary-navy hover:bg-background font-label text-label-md cursor-pointer disabled:opacity-50"
            >
              Cancel
            </button>
            <button
              id="final-delete-submit-btn"
              type="submit"
              disabled={!isStep2Valid || isSubmitting}
              className="h-9 px-3.5 rounded bg-error text-on-error font-label text-label-md transition-opacity duration-state-change cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
            >
              {isSubmitting ? 'Submitting Request...' : 'Permanently Delete Account'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
