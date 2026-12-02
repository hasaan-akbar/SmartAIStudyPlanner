import { useEffect } from 'react';

/**
 * Explicit Confirmation Dialog before applying or dismissing an AI recommendation,
 * matching the Stitch AI Recommendation Detail reference (#confirm-apply-dialog).
 */
export default function RecommendationConfirmDialog({
  mode, // 'accept' | 'dismiss' | null
  recommendation,
  adjustments,
  adjustmentNote,
  isSubmitting,
  onClose,
  onConfirm,
}) {
  useEffect(() => {
    if (!mode) return undefined;
    const handleKeyDown = (event) => {
      if (event.key === 'Escape' && !isSubmitting) {
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [mode, isSubmitting, onClose]);

  if (!mode || !recommendation) return null;

  const isAccept = mode === 'accept';
  const selectedAdjustments = (recommendation.editableFields || [])
    .map((field) => {
      const val = adjustments[field.key] ?? field.defaultValue;
      const matchedOpt = field.options.find((o) => o.value === val);
      return { label: field.label, valueLabel: matchedOpt?.label || val };
    });

  return (
    <div
      id="confirm-apply-dialog"
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-primary-navy/50"
      role="dialog"
      aria-modal="true"
      aria-labelledby="confirm-dialog-title"
    >
      <div className="w-full max-w-md bg-surface border border-border rounded-lg shadow-lg overflow-hidden flex flex-col">
        <div className="px-5 py-4 bg-surface-subtle border-b border-border flex items-center justify-between gap-3">
          <h3 id="confirm-dialog-title" className="font-headline text-title-md text-primary-navy">
            {isAccept ? 'Confirm schedule changes' : 'Dismiss recommendation?'}
          </h3>
          <button
            id="dialog-close-btn"
            type="button"
            disabled={isSubmitting}
            onClick={onClose}
            aria-label="Close dialog"
            className="inline-flex items-center justify-center w-8 h-8 rounded text-text-secondary hover:text-primary-navy hover:bg-background cursor-pointer disabled:opacity-50"
          >
            <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
              close
            </span>
          </button>
        </div>

        <div className="p-5 flex flex-col gap-3">
          {isAccept ? (
            <>
              <p className="font-body text-body-md text-primary-navy">
                Applying this suggestion will update your saved weekly study schedule:
              </p>
              {recommendation.proposedChanges.length > 0 ? (
                <ul className="list-disc pl-5 flex flex-col gap-1.5 font-body text-body-sm text-text-secondary">
                  {recommendation.proposedChanges.map((change) => (
                    <li key={change}>{change}</li>
                  ))}
                </ul>
              ) : (
                <p className="font-body text-body-sm text-text-secondary">
                  {recommendation.summary || recommendation.title}
                </p>
              )}

              {selectedAdjustments.length > 0 && (
                <div className="p-3 rounded bg-background border border-border flex flex-col gap-1">
                  <span className="font-label text-label-sm text-text-secondary uppercase">
                    Selected adjustments
                  </span>
                  {selectedAdjustments.map((adj) => (
                    <span key={adj.label} className="font-body text-body-sm text-primary-navy">
                      <strong className="font-medium">{adj.label}:</strong> {adj.valueLabel}
                    </span>
                  ))}
                </div>
              )}

              {adjustmentNote.trim() && (
                <p className="font-body text-body-sm text-text-secondary">
                  <strong className="font-medium text-primary-navy">Note:</strong>{' '}
                  {adjustmentNote.trim()}
                </p>
              )}
            </>
          ) : (
            <p className="font-body text-body-md text-primary-navy">
              Dismissing this advisory recommendation will record your decision without modifying
              your saved weekly timetable or academic records.
            </p>
          )}
        </div>

        <div className="px-5 py-4 bg-surface-subtle border-t border-border flex items-center justify-end gap-2.5">
          <button
            id="dialog-cancel-btn"
            type="button"
            disabled={isSubmitting}
            onClick={onClose}
            className="h-9 px-3.5 rounded border border-border bg-surface text-primary-navy hover:bg-background font-label text-label-md cursor-pointer disabled:opacity-50"
          >
            Cancel
          </button>
          <button
            id="dialog-confirm-btn"
            type="button"
            disabled={isSubmitting}
            onClick={onConfirm}
            className={`h-9 px-4 rounded font-label text-label-md cursor-pointer disabled:opacity-60 ${
              isAccept
                ? 'bg-primary text-on-primary hover:bg-primary-navy'
                : 'bg-primary-navy text-on-primary-navy hover:opacity-90'
            }`}
          >
            {isSubmitting
              ? isAccept
                ? 'Applying...'
                : 'Dismissing...'
              : isAccept
                ? 'Confirm & Apply to Schedule'
                : 'Confirm Dismiss'}
          </button>
        </div>
      </div>
    </div>
  );
}
