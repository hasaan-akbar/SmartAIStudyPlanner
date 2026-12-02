import { useEffect, useState } from 'react';

/**
 * Confirmation dialog for destructive subject deletion (SRS BR-07).
 * Warns about linked tasks/exams/sessions and offers archiving as a non-destructive alternative.
 */
export default function DeleteSubjectModal({
  subject,
  onClose,
  onConfirmDelete,
  onArchiveInstead,
}) {
  const [isDeleting, setIsDeleting] = useState(false);
  const [errorMessage, setErrorMessage] = useState('');

  useEffect(() => {
    const handleKeyDown = (event) => {
      if (event.key === 'Escape' && !isDeleting) {
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isDeleting, onClose]);

  const handleConfirm = async () => {
    if (isDeleting) return;
    setIsDeleting(true);
    setErrorMessage('');
    try {
      await onConfirmDelete(subject);
      onClose();
    } catch (err) {
      setErrorMessage(
        err?.message || 'Unable to delete this subject right now. Please try again.'
      );
    } finally {
      setIsDeleting(false);
    }
  };

  const handleArchive = async () => {
    if (isDeleting) return;
    setIsDeleting(true);
    setErrorMessage('');
    try {
      const updated = await onArchiveInstead(subject);
      if (updated !== null) {
        onClose();
      }
    } finally {
      setIsDeleting(false);
    }
  };

  const linkedSummaryParts = [];
  if (subject.linkedTasksCount > 0) linkedSummaryParts.push(`${subject.linkedTasksCount} tasks`);
  if (subject.linkedExamsCount > 0) linkedSummaryParts.push(`${subject.linkedExamsCount} exams`);
  if (subject.linkedSessionsCount > 0) {
    linkedSummaryParts.push(`${subject.linkedSessionsCount} study sessions`);
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-primary-navy/40"
      role="alertdialog"
      aria-modal="true"
      aria-labelledby="delete-subject-title"
      aria-describedby="delete-subject-desc"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget && !isDeleting) {
          onClose();
        }
      }}
    >
      <div className="w-full max-w-md bg-surface border border-border rounded-md p-6 flex flex-col gap-4 shadow-lg">
        <div className="flex items-start gap-3">
          <span className="w-10 h-10 rounded-full bg-soft-red text-error flex items-center justify-center shrink-0">
            <span className="material-symbols-outlined text-[20px]" aria-hidden="true">
              warning
            </span>
          </span>
          <div className="flex flex-col gap-1">
            <h2 id="delete-subject-title" className="font-headline text-title-md text-primary-navy">
              Delete &ldquo;{subject.name}&rdquo;?
            </h2>
            <p id="delete-subject-desc" className="font-body text-body-sm text-text-secondary">
              Deleting a subject permanently removes it from your active planner. Any linked tasks,
              exams, or scheduled study sessions will be affected according to workspace retention
              rules.
            </p>
            {linkedSummaryParts.length > 0 && (
              <p className="font-label text-label-md text-on-soft-red bg-soft-red/60 rounded px-2.5 py-1.5 mt-1">
                Linked records: {linkedSummaryParts.join(', ')}.
              </p>
            )}
          </div>
        </div>

        {errorMessage && (
          <div
            role="alert"
            className="rounded border border-error/30 bg-soft-red/70 px-3 py-2 font-body text-body-sm text-on-soft-red"
          >
            {errorMessage}
          </div>
        )}

        <div className="flex flex-wrap items-center justify-end gap-2 pt-2 border-t border-border">
          <button
            type="button"
            disabled={isDeleting}
            onClick={onClose}
            className="h-9 px-3.5 rounded bg-surface border border-border font-label text-label-md text-primary-navy hover:bg-surface-subtle cursor-pointer disabled:opacity-50"
          >
            Cancel
          </button>

          {!subject.archived && (
            <button
              type="button"
              disabled={isDeleting}
              onClick={handleArchive}
              className="h-9 px-3.5 rounded bg-surface-subtle text-primary-navy hover:bg-border/70 font-label text-label-md cursor-pointer disabled:opacity-50"
            >
              Archive instead
            </button>
          )}

          <button
            type="button"
            disabled={isDeleting}
            onClick={handleConfirm}
            className="h-9 px-3.5 rounded bg-error text-on-error hover:bg-error/90 font-label text-label-md cursor-pointer disabled:opacity-60"
          >
            {isDeleting ? 'Deleting...' : 'Delete permanently'}
          </button>
        </div>
      </div>
    </div>
  );
}
