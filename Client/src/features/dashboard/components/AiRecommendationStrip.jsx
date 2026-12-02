export default function AiRecommendationStrip({
  recommendation,
  actionState,
  onApply,
  onDismiss,
}) {
  if (!recommendation || actionState?.dismissed) {
    return null;
  }

  return (
    <section
      id="ai-recommendation-bar"
      className="rounded-md border border-primary/30 bg-soft-teal/40 px-4 py-3.5 flex flex-col gap-2"
      aria-label="AI planning recommendation"
    >
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex items-start sm:items-center gap-3 min-w-0">
          <span className="w-8 h-8 rounded bg-primary text-on-primary flex items-center justify-center shrink-0">
            <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
              lightbulb
            </span>
          </span>
          <div className="flex flex-col gap-0.5 min-w-0">
            <div className="flex items-center gap-2 flex-wrap">
              <span className="font-label text-label-md text-primary-navy">
                Planning recommendation
              </span>
              <span className="px-2 py-0.5 rounded-full bg-surface text-text-secondary border border-border font-label text-label-sm">
                AI suggestion
              </span>
            </div>
            <p id="ai-rec-text" className="font-body text-body-sm text-primary-navy text-pretty">
              {actionState?.appliedMessage || recommendation.message}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          {!actionState?.appliedMessage && (
            <button
              id="apply-rec-btn"
              type="button"
              disabled={actionState?.busy}
              onClick={() => onApply(recommendation.id)}
              className="h-8 px-3 rounded bg-primary text-on-primary font-label text-label-md hover:bg-primary-navy transition-colors duration-state-change whitespace-nowrap cursor-pointer disabled:opacity-60 disabled:cursor-not-allowed"
            >
              {actionState?.busy
                ? 'Applying...'
                : recommendation.actionLabel || 'Apply adjustment'}
            </button>
          )}
          <button
            id="dismiss-rec-btn"
            type="button"
            disabled={actionState?.busy}
            onClick={() => onDismiss(recommendation.id)}
            aria-label="Dismiss recommendation"
            className="w-8 h-8 rounded text-primary-navy hover:bg-surface/60 flex items-center justify-center transition-colors duration-state-change cursor-pointer disabled:opacity-50"
          >
            <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
              close
            </span>
          </button>
        </div>
      </div>

      {actionState?.errorMessage && (
        <p role="alert" className="font-body text-body-sm text-error pl-11">
          {actionState.errorMessage}
        </p>
      )}
    </section>
  );
}
