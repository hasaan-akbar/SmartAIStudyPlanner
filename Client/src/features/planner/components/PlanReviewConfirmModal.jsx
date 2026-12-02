import { useState } from 'react';

/**
 * Confirmation modal for Accept Plan (with overwrite protection), Regenerate, and Discard Draft.
 * Uses a keyed inner state reset via parent conditional rendering to stay React 19 clean.
 */
export default function PlanReviewConfirmModal({
  mode, // 'accept' | 'regenerate' | 'discard'
  planTitle,
  sessionCount,
  existingActivePlans,
  isMutating,
  onCancel,
  onConfirm,
}) {
  const [preserveCompleted, setPreserveCompleted] = useState(true);

  if (!mode) return null;

  const hasExistingActive = Array.isArray(existingActivePlans) && existingActivePlans.length > 0;

  const config =
    mode === 'accept'
      ? {
          title: hasExistingActive ? 'Approve plan & replace active draft?' : 'Approve & save study plan?',
          description: hasExistingActive
            ? `You already have ${existingActivePlans.length} active study ${
                existingActivePlans.length === 1 ? 'plan' : 'plans'
              } (${existingActivePlans[0].title}). Approving "${planTitle}" will publish ${sessionCount} study sessions to your Calendar, Dashboard, and Focus Timer without accidentally erasing completed work.`
            : `Approving "${planTitle}" will publish ${sessionCount} study sessions to your Calendar, Dashboard, and Focus Timer.`,
          confirmLabel: isMutating ? 'Approving...' : 'Approve & Save Plan',
          confirmClass: 'bg-primary text-on-primary hover:bg-primary-navy',
          showPreserveOption: true,
        }
      : mode === 'regenerate'
        ? {
            title: 'Regenerate study plan draft?',
            description:
              'Request a refreshed draft version using your constraints. Any unsaved inline session edits on the current draft will be replaced by the new version.',
            confirmLabel: isMutating ? 'Regenerating...' : 'Regenerate Draft',
            confirmClass: 'bg-primary text-on-primary hover:bg-primary-navy',
            showPreserveOption: true,
          }
        : {
            title: 'Discard draft study plan?',
            description:
              'Discarding this AI-assisted draft will not affect your existing saved schedule. You can generate a new draft anytime.',
            confirmLabel: isMutating ? 'Discarding...' : 'Discard Draft',
            confirmClass: 'bg-error text-on-error hover:bg-primary-navy',
            showPreserveOption: false,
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
          {config.title}
        </h2>

        <p id="modal-desc" className="font-body text-body-sm text-text-secondary text-pretty">
          {config.description}
        </p>

        {mode === 'accept' && hasExistingActive && (
          <div className="p-3 rounded bg-soft-amber border border-warning/35 font-body text-body-sm text-on-soft-amber flex items-start gap-2">
            <span className="material-symbols-outlined text-[18px] text-warning shrink-0 mt-0.5" aria-hidden="true">
              shield
            </span>
            <span>
              Overwrite protection active: your previously saved schedule will remain archived rather
              than silently lost.
            </span>
          </div>
        )}

        {config.showPreserveOption && (
          <label className="flex items-start gap-2.5 p-3 rounded bg-background border border-border cursor-pointer">
            <input
              type="checkbox"
              checked={preserveCompleted}
              onChange={(e) => setPreserveCompleted(e.target.checked)}
              className="mt-0.5 rounded border-border text-primary accent-primary focus:ring-primary"
            />
            <span className="font-body text-body-sm text-primary-navy">
              Preserve already completed study sessions (recommended)
            </span>
          </label>
        )}

        <div className="flex items-center justify-end gap-2.5 pt-2">
          <button
            id="modal-cancel-btn"
            type="button"
            disabled={isMutating}
            onClick={onCancel}
            className="h-9 px-3.5 rounded border border-border bg-surface text-primary-navy hover:bg-surface-subtle font-label text-label-md cursor-pointer disabled:opacity-50"
          >
            Cancel
          </button>
          <button
            id="modal-confirm-btn"
            type="button"
            disabled={isMutating}
            onClick={() => onConfirm({ preserveCompletedSessions: preserveCompleted })}
            className={`h-9 px-3.5 rounded font-label text-label-md transition-colors cursor-pointer disabled:opacity-60 ${config.confirmClass}`}
          >
            {config.confirmLabel}
          </button>
        </div>
      </div>
    </div>
  );
}
