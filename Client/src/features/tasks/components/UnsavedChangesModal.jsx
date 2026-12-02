import { useEffect } from 'react';

/**
 * Unsaved Changes Confirmation Dialog reproducing Stitch add_edit_task/code.html lines 354–377.
 */
export default function UnsavedChangesModal({ onKeepEditing, onDiscard }) {
  useEffect(() => {
    const handleKeyDown = (event) => {
      if (event.key === 'Escape') {
        onKeepEditing();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [onKeepEditing]);

  return (
    <div
      id="unsaved-dialog"
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-primary-navy/40"
      role="alertdialog"
      aria-modal="true"
      aria-labelledby="unsaved-title"
      aria-describedby="unsaved-desc"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) {
          onKeepEditing();
        }
      }}
    >
      <div className="w-full max-w-md bg-surface border border-border rounded-md p-6 flex flex-col gap-4 shadow-lg">
        <div className="flex items-start gap-3">
          <span className="w-10 h-10 rounded-full bg-soft-amber text-on-soft-amber flex items-center justify-center shrink-0">
            <span className="material-symbols-outlined text-[20px]" aria-hidden="true">
              edit_off
            </span>
          </span>
          <div className="flex flex-col gap-1">
            <h2 id="unsaved-title" className="font-headline text-title-md text-primary-navy">
              Discard unsaved changes?
            </h2>
            <p id="unsaved-desc" className="font-body text-body-sm text-text-secondary text-pretty">
              You have modified this task. Leaving now will discard your unsaved edits.
            </p>
          </div>
        </div>

        <div className="flex items-center justify-end gap-2.5 pt-2">
          <button
            id="keep-editing-btn"
            type="button"
            onClick={onKeepEditing}
            className="h-9 px-4 rounded bg-surface border border-border font-label text-label-md text-primary-navy hover:bg-surface-subtle cursor-pointer"
          >
            Keep editing
          </button>
          <button
            id="discard-changes-btn"
            type="button"
            onClick={onDiscard}
            className="h-9 px-4 rounded bg-error text-on-error font-label text-label-md hover:bg-primary-navy transition-colors duration-state-change cursor-pointer"
          >
            Discard changes
          </button>
        </div>
      </div>
    </div>
  );
}
