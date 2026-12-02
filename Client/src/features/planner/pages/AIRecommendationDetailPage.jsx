import { useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { AUTH_ROUTES, WORKSPACE_ROUTES } from '../../../app/constants/routes';
import WorkspaceLayout from '../../../components/layout/WorkspaceLayout';
import RecommendationConfirmDialog from '../components/RecommendationConfirmDialog';
import { useRecommendationDetail } from '../hooks/useRecommendationDetail';

function RecommendationLoadingSkeleton() {
  return (
    <div
      className="flex flex-col gap-6 animate-pulse"
      role="status"
      aria-label="Loading AI recommendation detail"
    >
      <div className="h-16 rounded-md bg-surface border border-border" />
      <div className="bg-surface border border-border rounded-md p-6 flex flex-col gap-5">
        <div className="h-4 w-44 rounded bg-surface-subtle" />
        <div className="h-8 w-3/4 rounded bg-surface-subtle" />
        <div className="h-14 w-full rounded bg-surface-subtle" />
        <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
          <div className="h-24 rounded bg-surface-subtle" />
          <div className="h-24 rounded bg-surface-subtle" />
          <div className="h-24 rounded bg-surface-subtle" />
        </div>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
          <div className="h-32 rounded bg-surface-subtle" />
          <div className="h-32 rounded bg-surface-subtle" />
        </div>
      </div>
    </div>
  );
}

/**
 * Screen 30 — AI Recommendation Detail (/ai-assistant/recommendations/:id, /planner/recommendations/:id)
 * Retrieves actual AI recommendation details from the secure backend service, links related
 * subjects/tasks/exams to live student activity, and persists explicit accept/dismiss decisions.
 */
export default function AIRecommendationDetailPage() {
  const { id: recommendationId } = useParams();
  const [confirmMode, setConfirmMode] = useState(null); // 'accept' | 'dismiss' | null

  const {
    recommendation,
    enrichedRelatedItems,
    adjustments,
    adjustmentNote,
    isEditing,
    isLoading,
    loadError,
    isSubmitting,
    feedback,
    actionError,
    setIsEditing,
    setAdjustmentNote,
    updateAdjustment,
    clearActionError,
    acceptRecommendation,
    dismissRecommendation,
    reloadRecommendation,
  } = useRecommendationDetail(recommendationId);

  const isPending = recommendation?.status === 'pending';
  const isAccepted = recommendation?.status === 'accepted';
  const isDismissed = recommendation?.status === 'dismissed';

  const statusBadge = isAccepted
    ? {
        label: 'Applied to Schedule',
        className: 'px-3 py-1 rounded-full bg-soft-green text-on-soft-green font-label text-label-sm',
      }
    : isDismissed
      ? {
          label: 'Dismissed',
          className:
            'px-3 py-1 rounded-full bg-surface-subtle text-text-secondary font-label text-label-sm',
        }
      : {
          label: 'Advisory Suggestion · Not Applied',
          className: 'px-3 py-1 rounded-full bg-soft-teal text-primary-navy font-label text-label-sm',
        };

  const handleConfirmDialog = async () => {
    const ok =
      confirmMode === 'accept' ? await acceptRecommendation() : await dismissRecommendation();
    if (ok) {
      setConfirmMode(null);
    }
  };

  return (
    <WorkspaceLayout
      pageTitle="AI Study Assistant"
      pageSubtitle="Recommendation Detail"
      hideHeaderSearch
      mainClassName="max-w-4xl px-4 sm:px-6 lg:px-8 py-6 lg:py-8 gap-6"
    >
      {/* Back Navigation & Advisory Status Row */}
      <section className="flex flex-col gap-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <Link
            to={WORKSPACE_ROUTES.AI_ASSISTANT}
            className="inline-flex items-center gap-1.5 font-label text-label-md text-primary hover:text-primary-navy"
          >
            <span className="material-symbols-outlined text-[16px]" aria-hidden="true">
              arrow_back
            </span>
            <span>Back to AI Study Assistant</span>
          </Link>

          {recommendation && (
            <span id="rec-status-badge" className={statusBadge.className}>
              {statusBadge.label}
            </span>
          )}
        </div>

        {/* Advisory Notice Banner */}
        <div className="p-4 rounded bg-soft-teal/40 border border-primary/25 flex items-start gap-3">
          <span
            className="material-symbols-outlined text-[20px] text-primary shrink-0 mt-0.5"
            aria-hidden="true"
          >
            info
          </span>
          <p className="font-body text-body-sm text-primary-navy">
            <span className="font-semibold">Advisory recommendation only:</span> No changes are
            applied to your saved study schedule or academic records without your explicit
            confirmation.
          </p>
        </div>
      </section>

      {/* Verified Decision Feedback Banner */}
      {feedback && (
        <div
          id="rec-feedback-banner"
          role="status"
          className={`p-4 rounded border flex flex-col sm:flex-row sm:items-center justify-between gap-3 ${
            feedback.type === 'accepted'
              ? 'bg-soft-green border-success/30 text-primary-navy'
              : 'bg-surface-subtle border-border text-primary-navy'
          }`}
        >
          <div className="flex items-start gap-3">
            <span
              className={`material-symbols-outlined text-[20px] shrink-0 mt-0.5 ${
                feedback.type === 'accepted' ? 'text-on-soft-green' : 'text-text-secondary'
              }`}
              aria-hidden="true"
            >
              {feedback.type === 'accepted' ? 'check_circle' : 'info'}
            </span>
            <span id="rec-feedback-text" className="font-body text-body-sm font-medium">
              {feedback.message}
            </span>
          </div>
          {feedback.type === 'accepted' && (
            <div className="flex items-center gap-3 shrink-0">
              <Link
                to={WORKSPACE_ROUTES.CALENDAR}
                className="font-label text-label-md text-primary underline"
              >
                Open Calendar
              </Link>
              <Link
                to={WORKSPACE_ROUTES.DASHBOARD}
                className="font-label text-label-md text-primary-navy underline"
              >
                Dashboard
              </Link>
            </div>
          )}
        </div>
      )}

      {/* Action Persistence Error Banner */}
      {actionError && (
        <div
          role="alert"
          className="p-4 rounded bg-soft-red border border-error/30 text-on-soft-red flex items-center justify-between gap-3"
        >
          <div className="flex items-center gap-2.5">
            <span className="material-symbols-outlined text-[20px] text-error shrink-0" aria-hidden="true">
              error
            </span>
            <span className="font-body text-body-sm font-medium">{actionError}</span>
          </div>
          <button
            type="button"
            onClick={clearActionError}
            aria-label="Dismiss error"
            className="p-1 rounded hover:bg-primary-navy/10 cursor-pointer"
          >
            <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
              close
            </span>
          </button>
        </div>
      )}

      {/* Loading / Unavailable / Main Editorial Content */}
      {isLoading ? (
        <RecommendationLoadingSkeleton />
      ) : loadError || !recommendation ? (
        <section
          role="alert"
          className="bg-surface border border-error/30 rounded-md p-6 sm:p-8 flex flex-col items-center text-center gap-4 max-w-xl mx-auto my-4"
        >
          <span className="w-12 h-12 rounded-full bg-soft-red text-error inline-flex items-center justify-center">
            <span className="material-symbols-outlined text-[24px]" aria-hidden="true">
              {loadError?.status === 401
                ? 'lock'
                : loadError?.status === 402
                  ? 'workspace_premium'
                  : 'cloud_off'}
            </span>
          </span>

          <div className="flex flex-col gap-1.5">
            <h1 className="font-headline text-title-md text-primary-navy">
              {loadError?.title || 'Recommendation unavailable'}
            </h1>
            <p className="font-body text-body-md text-text-secondary leading-relaxed">
              {loadError?.message ||
                'This AI recommendation could not be loaded from the backend service.'}
            </p>
            {loadError?.requestId && (
              <p className="font-label text-label-md text-text-secondary">
                Reference ID: <span className="font-mono">{loadError.requestId}</span>
              </p>
            )}
          </div>

          <div className="flex flex-wrap items-center justify-center gap-3">
            {loadError?.status === 401 ? (
              <Link
                to={AUTH_ROUTES.LOGIN}
                className="h-10 px-5 rounded bg-primary text-on-primary font-label text-label-lg inline-flex items-center"
              >
                Sign In Again
              </Link>
            ) : loadError?.status === 402 ? (
              <Link
                to={WORKSPACE_ROUTES.BILLING}
                className="h-10 px-5 rounded bg-primary text-on-primary font-label text-label-lg inline-flex items-center"
              >
                Upgrade Plan
              </Link>
            ) : (
              <button
                type="button"
                onClick={reloadRecommendation}
                className="h-10 px-5 rounded bg-primary text-on-primary font-label text-label-lg inline-flex items-center gap-2 cursor-pointer"
              >
                <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
                  refresh
                </span>
                Retry
              </button>
            )}
            <Link
              to={WORKSPACE_ROUTES.PLANNER}
              className="h-10 px-4 rounded border border-border bg-surface text-primary-navy font-label text-label-lg inline-flex items-center hover:bg-surface-subtle"
            >
              Study Planner
            </Link>
            <Link
              to={WORKSPACE_ROUTES.CALENDAR}
              className="h-10 px-4 rounded border border-border bg-surface text-primary-navy font-label text-label-lg inline-flex items-center hover:bg-surface-subtle"
            >
              Open Calendar
            </Link>
          </div>
        </section>
      ) : (
        <article className="bg-surface border border-border rounded-md p-6 flex flex-col gap-6">
          {/* Header: Category, Title & Summary */}
          <header className="flex flex-col gap-2 pb-5 border-b border-border">
            <span className="font-label text-label-sm text-primary uppercase tracking-wider">
              {recommendation.categoryLabel}
            </span>
            <h1 className="font-headline text-headline-lg text-primary-navy">
              {recommendation.title}
            </h1>
            {recommendation.summary && (
              <p className="font-body text-body-md text-text-secondary">{recommendation.summary}</p>
            )}
          </header>

          {/* Related Subjects, Tasks & Live Activity Relevance */}
          <section className="flex flex-col gap-3" aria-labelledby="related-heading">
            <h2 id="related-heading" className="font-headline text-title-md text-primary-navy">
              Related subjects &amp; tasks
            </h2>

            {enrichedRelatedItems.length === 0 ? (
              <p className="font-body text-body-sm text-text-secondary p-3.5 rounded bg-background border border-border">
                No specific subject, task, or exam records were linked to this recommendation.
              </p>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                {enrichedRelatedItems.map((item) => {
                  const cardBody = (
                    <>
                      <div className="flex items-center justify-between gap-2">
                        <span
                          className={`font-label text-label-sm uppercase truncate ${
                            item.emphasis === 'secondary' ? 'text-text-secondary' : 'text-primary'
                          }`}
                        >
                          {item.subjectLabel || item.kind}
                        </span>
                        {item.liveStatusLabel && (
                          <span className="px-1.5 py-0.5 rounded bg-surface-subtle text-text-secondary font-label text-[10px] shrink-0">
                            {item.liveStatusLabel}
                          </span>
                        )}
                      </div>
                      <span className="font-label text-label-lg text-primary-navy">
                        {item.title}
                      </span>
                      {item.impactLabel && (
                        <span className="font-body text-body-sm text-text-secondary">
                          {item.impactLabel}
                        </span>
                      )}
                    </>
                  );

                  if (item.route) {
                    return (
                      <Link
                        key={item.id}
                        to={item.route}
                        className="p-3.5 rounded bg-background border border-border hover:border-primary transition-colors flex flex-col gap-1"
                      >
                        {cardBody}
                      </Link>
                    );
                  }

                  return (
                    <div
                      key={item.id}
                      className="p-3.5 rounded bg-background border border-border flex flex-col gap-1"
                    >
                      {cardBody}
                    </div>
                  );
                })}
              </div>
            )}
          </section>

          {/* Reasoning & Scheduling Considerations */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
            <section className="flex flex-col gap-2.5" aria-labelledby="reasoning-heading">
              <h2 id="reasoning-heading" className="font-headline text-title-md text-primary-navy">
                Reasoning behind this suggestion
              </h2>
              {recommendation.reasoning.length === 0 ? (
                <p className="font-body text-body-sm text-text-secondary">
                  No additional reasoning notes were provided by the backend AI service for this
                  recommendation.
                </p>
              ) : (
                <ul className="list-disc pl-5 flex flex-col gap-2 font-body text-body-sm text-text-secondary">
                  {recommendation.reasoning.map((reason) => (
                    <li key={reason}>{reason}</li>
                  ))}
                </ul>
              )}
            </section>

            <section className="flex flex-col gap-2.5" aria-labelledby="considerations-heading">
              <h2
                id="considerations-heading"
                className="font-headline text-title-md text-primary-navy"
              >
                Scheduling considerations
              </h2>
              {recommendation.considerations.length === 0 ? (
                <p className="font-body text-body-sm text-text-secondary">
                  No explicit constraint considerations were attached to this recommendation.
                </p>
              ) : (
                <ul className="list-disc pl-5 flex flex-col gap-2 font-body text-body-sm text-text-secondary">
                  {recommendation.considerations.map((item) => (
                    <li key={item}>{item}</li>
                  ))}
                </ul>
              )}
            </section>
          </div>

          {/* Potential Warnings (Only rendered when provided by backend) */}
          {recommendation.warnings.length > 0 && (
            <section
              className="p-4 rounded bg-soft-amber text-on-soft-amber border border-warning/30 flex items-start gap-3"
              aria-labelledby="warnings-heading"
            >
              <span
                className="material-symbols-outlined text-[20px] text-warning shrink-0 mt-0.5"
                aria-hidden="true"
              >
                warning
              </span>
              <div className="flex flex-col gap-1">
                <h2 id="warnings-heading" className="font-headline text-title-sm text-on-soft-amber">
                  Potential warning
                </h2>
                {recommendation.warnings.map((warn) => (
                  <p key={warn} className="font-body text-body-sm">
                    {warn}
                  </p>
                ))}
              </div>
            </section>
          )}

          {/* Inline Edit Panel (Toggled by "Edit" button while pending) */}
          {isEditing && isPending && (
            <section
              id="edit-panel"
              className="p-4 rounded bg-background border border-border flex flex-col gap-3"
              aria-label="Edit recommendation before applying"
            >
              <h3 className="font-headline text-title-sm text-primary-navy">
                Adjust proposed parameters before confirming
              </h3>

              {recommendation.editableFields.length > 0 && (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  {recommendation.editableFields.map((field) => (
                    <div key={field.key} className="flex flex-col gap-1">
                      <label
                        htmlFor={`rec-edit-${field.key}`}
                        className="font-label text-label-sm text-primary-navy"
                      >
                        {field.label}
                      </label>
                      <select
                        id={`rec-edit-${field.key}`}
                        disabled={isSubmitting}
                        value={adjustments[field.key] ?? field.defaultValue}
                        onChange={(e) => updateAdjustment(field.key, e.target.value)}
                        className="h-10 px-3 rounded border border-border bg-surface text-on-surface font-body text-body-sm focus:outline-none focus:border-primary focus:ring-1 focus:ring-primary"
                      >
                        {field.options.map((opt) => (
                          <option key={opt.value} value={opt.value}>
                            {opt.label}
                          </option>
                        ))}
                      </select>
                    </div>
                  ))}
                </div>
              )}

              <div className="flex flex-col gap-1">
                <label htmlFor="rec-edit-note" className="font-label text-label-sm text-primary-navy">
                  Optional note for your schedule log
                </label>
                <input
                  id="rec-edit-note"
                  type="text"
                  maxLength={200}
                  disabled={isSubmitting}
                  value={adjustmentNote}
                  onChange={(e) => setAdjustmentNote(e.target.value)}
                  placeholder="e.g., Keep Friday evening free for lab review"
                  className="h-10 px-3 rounded border border-border bg-surface text-on-surface font-body text-body-sm focus:outline-none focus:border-primary focus:ring-1 focus:ring-primary"
                />
              </div>
            </section>
          )}

          {/* Contextual Action Bar (Accept, Edit, Dismiss) */}
          <div className="pt-4 border-t border-border flex flex-wrap items-center justify-between gap-3">
            {isPending ? (
              <>
                <button
                  id="dismiss-rec-btn"
                  type="button"
                  disabled={isSubmitting}
                  onClick={() => setConfirmMode('dismiss')}
                  className="h-10 px-4 inline-flex items-center justify-center rounded border border-border bg-surface text-text-secondary hover:text-primary-navy hover:bg-surface-subtle font-label text-label-md transition-colors duration-state-change cursor-pointer disabled:opacity-50"
                >
                  Dismiss
                </button>

                <div className="flex flex-wrap items-center gap-2.5">
                  <button
                    id="edit-rec-btn"
                    type="button"
                    aria-pressed={isEditing}
                    disabled={isSubmitting}
                    onClick={() => setIsEditing((prev) => !prev)}
                    className={`h-10 px-4 inline-flex items-center justify-center gap-1.5 rounded border font-label text-label-md transition-colors duration-state-change cursor-pointer ${
                      isEditing
                        ? 'border-primary bg-soft-teal text-primary-navy'
                        : 'border-border bg-surface text-primary-navy hover:bg-surface-subtle'
                    }`}
                  >
                    <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
                      edit
                    </span>
                    <span>{isEditing ? 'Hide Edit' : 'Edit'}</span>
                  </button>

                  <button
                    id="accept-rec-btn"
                    type="button"
                    disabled={isSubmitting}
                    onClick={() => setConfirmMode('accept')}
                    className="h-10 px-5 inline-flex items-center justify-center gap-2 rounded bg-primary text-on-primary hover:bg-primary-navy font-label text-label-lg transition-colors duration-state-change cursor-pointer disabled:opacity-60"
                  >
                    <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
                      check
                    </span>
                    <span>Accept &amp; Confirm</span>
                  </button>
                </div>
              </>
            ) : (
              <>
                <Link
                  to={WORKSPACE_ROUTES.AI_ASSISTANT}
                  className="h-10 px-4 inline-flex items-center justify-center rounded border border-border bg-surface text-primary-navy hover:bg-surface-subtle font-label text-label-md"
                >
                  Back to AI Assistant
                </Link>
                <Link
                  to={WORKSPACE_ROUTES.CALENDAR}
                  className="h-10 px-5 inline-flex items-center justify-center gap-2 rounded bg-primary text-on-primary hover:bg-primary-navy font-label text-label-lg"
                >
                  <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
                    calendar_month
                  </span>
                  <span>View Calendar</span>
                </Link>
              </>
            )}
          </div>
        </article>
      )}

      {/* Explicit Confirmation Dialog */}
      <RecommendationConfirmDialog
        mode={confirmMode}
        recommendation={recommendation}
        adjustments={adjustments}
        adjustmentNote={adjustmentNote}
        isSubmitting={isSubmitting}
        onClose={() => setConfirmMode(null)}
        onConfirm={handleConfirmDialog}
      />
    </WorkspaceLayout>
  );
}
