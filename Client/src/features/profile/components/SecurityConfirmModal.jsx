import { useEffect } from 'react';

/**
 * Accessible destructive confirmation modal for revoking active sign-in sessions.
 */
export default function SecurityConfirmModal({
  dialog,
  otherSessionsCount = 0,
  isRevoking = false,
  onCancel,
  onConfirm,
}) {
  useEffect(() => {
    if (!dialog) return undefined;
    const handleKeyDown = (event) => {
      if (event.key === 'Escape' && !isRevoking) {
        onCancel();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [dialog, isRevoking, onCancel]);

  if (!dialog) return null;

  const isAllOthers = dialog.mode === 'others';
  const title = isAllOthers ? 'Sign out all other devices?' : 'Revoke this sign-in session?';
  const description = isAllOthers
    ? `This will immediately sign out ${otherSessionsCount} other active ${
        otherSessionsCount === 1 ? 'device' : 'devices'
      }. Your current browser session will remain signed in.`
    : `This will immediately end the session on "${
        dialog.session?.deviceLabel || 'this device'
      }". That device will need to sign in again with your password.`;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-primary-navy/45 p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="security-confirm-title"
      aria-describedby="security-confirm-desc"
    >
      <div className="w-full max-w-md rounded-md bg-surface border border-border shadow-lg p-6 flex flex-col gap-4">
        <div className="flex items-start gap-3">
          <div className="w-10 h-10 rounded-full bg-soft-red text-error flex items-center justify-center shrink-0">
            <span className="material-symbols-outlined text-[20px]" aria-hidden="true">
              logout
            </span>
          </div>
          <div className="flex flex-col gap-1">
            <h2
              id="security-confirm-title"
              className="font-headline text-headline-sm text-primary-navy"
            >
              {title}
            </h2>
            <p
              id="security-confirm-desc"
              className="font-body text-body-sm text-text-secondary text-pretty"
            >
              {description}
            </p>
          </div>
        </div>

        <div className="flex items-center justify-end gap-2.5 pt-2 border-t border-border">
          <button
            type="button"
            disabled={isRevoking}
            onClick={onCancel}
            className="h-9 px-4 rounded border border-border bg-surface text-primary-navy hover:bg-surface-subtle font-label text-label-md cursor-pointer disabled:opacity-50"
          >
            Cancel
          </button>
          <button
            type="button"
            disabled={isRevoking}
            onClick={onConfirm}
            className="h-9 px-4 rounded bg-error text-on-error hover:opacity-90 font-label text-label-md cursor-pointer disabled:opacity-60"
          >
            {isRevoking
              ? 'Revoking...'
              : isAllOthers
                ? 'Sign Out Other Devices'
                : 'Revoke Session'}
          </button>
        </div>
      </div>
    </div>
  );
}
