import { useEffect } from 'react';
import { formatElapsedHuman } from '../validations/focusTimerUtils';

/**
 * Confirmation modal matching the Stitch Focus Study Session dialog (#confirm-modal)
 * for Completing early, Skipping a session, or Leaving an active focus session safely.
 */
export default function FocusSessionConfirmModal({
  mode, // 'complete' | 'skip' | 'leave' | null
  elapsedMs,
  isScheduledSession,
  isSubmitting,
  onCancel,
  onConfirm,
}) {
  useEffect(() => {
    if (!mode) return undefined;
    const handleKey = (e) => {
      if (e.key === 'Escape' && !isSubmitting) onCancel();
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [mode, isSubmitting, onCancel]);

  if (!mode) return null;

  const elapsedLabel = formatElapsedHuman(elapsedMs);

  const copy =
    mode === 'complete'
      ? {
          title: 'Complete study session?',
          description: `You have logged ${elapsedLabel} so far. Completing now will record your actual elapsed time, save your notes, and update your study analytics.`,
          cancelLabel: 'Keep Studying',
          confirmLabel: isSubmitting ? 'Saving...' : 'Complete Session',
          confirmClass: 'bg-primary text-on-primary hover:bg-primary-navy',
        }
      : mode === 'skip'
        ? {
            title: elapsedMs > 0 ? 'Skip active study session?' : 'Skip study session?',
            description:
              elapsedMs > 0
                ? `You have already logged ${elapsedLabel} on this session. ${
                    isScheduledSession
                      ? 'Skipping will mark it as skipped and return any remaining work to your task backlog.'
                      : 'Discarding will close this focus block without recording completion.'
                  }`
                : isScheduledSession
                  ? 'Skipping will mark this scheduled block as skipped and keep any linked task in your backlog.'
                  : 'Discard this unstarted focus session?',
            cancelLabel: 'Keep Studying',
            confirmLabel: isSubmitting ? 'Updating...' : isScheduledSession ? 'Skip Session' : 'Discard',
            confirmClass: 'bg-error text-on-error hover:bg-primary-navy',
          }
        : {
            title: 'Leave active focus session?',
            description: `You have ${elapsedLabel} logged in this session. Your timer checkpoint and notes will stay paused locally so you can resume when you return.`,
            cancelLabel: 'Stay Here',
            confirmLabel: 'Pause & Leave',
            confirmClass: 'bg-primary-navy text-on-primary-navy hover:bg-primary',
          };

  return (
    <div
      id="confirm-modal"
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-primary-navy/50"
      role="dialog"
      aria-modal="true"
      aria-labelledby="modal-title"
    >
      <div className="bg-surface border border-border rounded-md max-w-md w-full p-6 flex flex-col gap-4 shadow-lg">
        <h2 id="modal-title" className="font-headline text-title-md text-primary-navy">
          {copy.title}
        </h2>
        <p id="modal-desc" className="font-body text-body-sm text-text-secondary text-pretty">
          {copy.description}
        </p>
        <div className="flex items-center justify-end gap-2.5 pt-2">
          <button
            id="modal-cancel-btn"
            type="button"
            disabled={isSubmitting}
            onClick={onCancel}
            className="h-9 px-3.5 rounded border border-border bg-surface text-primary-navy hover:bg-surface-subtle font-label text-label-md cursor-pointer disabled:opacity-50"
          >
            {copy.cancelLabel}
          </button>
          <button
            id="modal-confirm-btn"
            type="button"
            disabled={isSubmitting}
            onClick={onConfirm}
            className={`h-9 px-3.5 rounded font-label text-label-md transition-colors cursor-pointer disabled:opacity-60 ${copy.confirmClass}`}
          >
            {copy.confirmLabel}
          </button>
        </div>
      </div>
    </div>
  );
}
