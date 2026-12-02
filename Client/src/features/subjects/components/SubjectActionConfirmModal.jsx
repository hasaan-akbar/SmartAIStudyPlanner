import { useEffect, useState } from 'react';
import { formatLinkedRecordsSummary } from '../validations/subjectValidation';

/**
 * Confirmation dialog for Archiving/Restoring or Deleting a Subject (SRS BR-07).
 * Reproduces Stitch add_edit_subject/code.html confirmation dialog styling.
 */
export default function SubjectActionConfirmModal({
  actionType = 'delete', // 'archive' | 'restore' | 'delete'
  subject,
  onClose,
  onConfirm,
}) {
  const [isProcessing, setIsProcessing] = useState(false);
  const [errorMessage, setErrorMessage] = useState('');

  useEffect(() => {
    const handleKeyDown = (event) => {
      if (event.key === 'Escape' && !isProcessing) {
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isProcessing, onClose]);

  const linked = formatLinkedRecordsSummary(subject);
  const isDelete = actionType === 'delete';
  const isRestore = actionType === 'restore';

  const title = isDelete
    ? linked.hasLinked
      ? 'Delete subject with linked records?'
      : `Delete "${subject.name}"?`
    : isRestore
      ? `Restore "${subject.name}"?`
      : linked.hasLinked
        ? 'Archive subject with linked records?'
        : `Archive "${subject.name}"?`;

  const description = isDelete
    ? linked.hasLinked
      ? `This subject is linked to ${linked.detailedSummary}. Deleting it will permanently remove this subject from your active planner according to workspace retention rules.`
      : 'Deleting this subject permanently removes it from your study workspace. This action cannot be undone.'
    : isRestore
      ? 'Restoring this subject moves it back to your active courses so it can be included in weekly study plans.'
      : linked.hasLinked
        ? `This subject has ${linked.detailedSummary}. Archiving will pause future study blocks while preserving your history.`
        : 'Archiving hides this course from active planning while keeping your historical records intact.';

  const iconWrapClass = isDelete
    ? 'bg-soft-red text-on-soft-red'
    : isRestore
      ? 'bg-soft-teal text-primary'
      : 'bg-soft-amber text-on-soft-amber';

  const iconName = isDelete ? 'warning' : isRestore ? 'unarchive' : 'archive';

  const proceedBtnClass = isDelete
    ? 'bg-error text-on-error hover:bg-primary-navy'
    : 'bg-primary text-on-primary hover:bg-primary-navy';

  const proceedLabel = isProcessing
    ? isDelete
      ? 'Deleting...'
      : isRestore
        ? 'Restoring...'
        : 'Archiving...'
    : isDelete
      ? 'Delete Subject'
      : isRestore
        ? 'Restore Subject'
        : 'Archive Subject';

  const handleConfirm = async () => {
    if (isProcessing) return;
    setIsProcessing(true);
    setErrorMessage('');
    try {
      await onConfirm();
      onClose();
    } catch (err) {
      setErrorMessage(
        err?.message || `Unable to complete this action for "${subject.name}". Please try again.`
      );
    } finally {
      setIsProcessing(false);
    }
  };

  return (
    <div
      id="confirm-dialog"
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-primary-navy/40"
      role="alertdialog"
      aria-modal="true"
      aria-labelledby="confirm-title"
      aria-describedby="confirm-desc"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget && !isProcessing) {
          onClose();
        }
      }}
    >
      <div className="w-full max-w-md bg-surface border border-border rounded-md p-6 flex flex-col gap-4 shadow-lg">
        <div className="flex items-start gap-3">
          <span
            id="confirm-icon-wrap"
            className={`w-10 h-10 rounded-full flex items-center justify-center shrink-0 ${iconWrapClass}`}
          >
            <span id="confirm-icon" className="material-symbols-outlined text-[20px]" aria-hidden="true">
              {iconName}
            </span>
          </span>
          <div className="flex flex-col gap-1">
            <h2 id="confirm-title" className="font-headline text-title-md text-primary-navy">
              {title}
            </h2>
            <p id="confirm-desc" className="font-body text-body-sm text-text-secondary text-pretty">
              {description}
            </p>
          </div>
        </div>

        {linked.hasLinked && (
          <div className="p-3 rounded bg-surface-subtle border border-border flex flex-col gap-1">
            <span className="font-label text-label-md text-primary-navy">
              Linked academic records
            </span>
            <span className="font-body text-body-sm text-text-secondary">
              {linked.detailedSummary}
            </span>
          </div>
        )}

        {errorMessage && (
          <div
            role="alert"
            className="rounded border border-error/30 bg-soft-red/70 px-3 py-2 font-body text-body-sm text-on-soft-red"
          >
            {errorMessage}
          </div>
        )}

        <div className="flex items-center justify-end gap-2.5 pt-2">
          <button
            id="confirm-cancel-btn"
            type="button"
            disabled={isProcessing}
            onClick={onClose}
            className="h-9 px-4 rounded bg-surface border border-border font-label text-label-md text-primary-navy hover:bg-surface-subtle cursor-pointer disabled:opacity-50"
          >
            Cancel
          </button>
          <button
            id="confirm-proceed-btn"
            type="button"
            disabled={isProcessing}
            onClick={handleConfirm}
            className={`h-9 px-4 rounded font-label text-label-md transition-colors duration-state-change cursor-pointer disabled:opacity-60 ${proceedBtnClass}`}
          >
            {proceedLabel}
          </button>
        </div>
      </div>
    </div>
  );
}
