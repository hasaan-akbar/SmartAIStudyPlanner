import { useEffect, useState } from 'react';

/**
 * Confirmation dialog for permanent task deletion.
 */
export default function DeleteTaskModal({ task, onClose, onConfirmDelete }) {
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
      await onConfirmDelete(task);
      onClose();
    } catch (err) {
      setErrorMessage(
        err?.message || `Unable to delete "${task.title}" right now. Please try again.`
      );
    } finally {
      setIsDeleting(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-primary-navy/40"
      role="alertdialog"
      aria-modal="true"
      aria-labelledby="delete-task-title"
      aria-describedby="delete-task-desc"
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
            <h2 id="delete-task-title" className="font-headline text-title-md text-primary-navy">
              Delete &ldquo;{task.title}&rdquo;?
            </h2>
            <p id="delete-task-desc" className="font-body text-body-sm text-text-secondary">
              Deleting this task permanently removes it and any associated subtasks from your task
              list and future study plan schedules. This action cannot be undone.
            </p>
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

        <div className="flex items-center justify-end gap-2.5 pt-2 border-t border-border">
          <button
            type="button"
            disabled={isDeleting}
            onClick={onClose}
            className="h-9 px-4 rounded bg-surface border border-border font-label text-label-md text-primary-navy hover:bg-surface-subtle cursor-pointer disabled:opacity-50"
          >
            Cancel
          </button>
          <button
            type="button"
            disabled={isDeleting}
            onClick={handleConfirm}
            className="h-9 px-4 rounded bg-error text-on-error hover:bg-primary-navy font-label text-label-md transition-colors duration-state-change cursor-pointer disabled:opacity-60"
          >
            {isDeleting ? 'Deleting...' : 'Delete Task'}
          </button>
        </div>
      </div>
    </div>
  );
}
