import { useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { AUTH_ROUTES, WORKSPACE_ROUTES } from '../../../app/constants/routes';
import WorkspaceLayout from '../../../components/layout/WorkspaceLayout';
import PlanReviewConfirmModal from '../components/PlanReviewConfirmModal';
import PlanReviewInspector from '../components/PlanReviewInspector';
import PlanReviewTimetable from '../components/PlanReviewTimetable';
import { usePlanReview } from '../hooks/usePlanReview';
import { calculateHorizonDays, formatShortDate } from '../validations/plannerConfigValidation';

function PlanReviewLoadingSkeleton() {
  return (
    <div className="flex flex-col gap-6 animate-pulse" role="status" aria-label="Loading generated study plan">
      <div className="bg-surface border border-border rounded-md p-6 flex flex-col gap-4">
        <div className="h-6 w-48 rounded bg-surface-subtle" />
        <div className="h-8 w-2/3 rounded bg-surface-subtle" />
        <div className="h-12 w-full rounded bg-surface-subtle" />
      </div>
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-8 bg-surface border border-border rounded-md p-6 h-96" />
        <div className="lg:col-span-4 bg-surface border border-border rounded-md p-6 h-72" />
      </div>
    </div>
  );
}

/**
 * Screen 29 — Generated Study Plan Review (/planner/plans/:id)
 * Retrieves the actual generated study plan draft, displays scheduled activities grouped by week & day,
 * validates scheduling conflicts against draft & existing calendar sessions, supports inline editing,
 * guarded regeneration, discard, and overwrite-safe approval syncing Calendar, Dashboard, and Sessions.
 */
export default function GeneratedStudyPlanReviewPage() {
  const { id: planId } = useParams();
  const [confirmModalMode, setConfirmModalMode] = useState(null); // 'accept' | 'regenerate' | 'discard' | null

  const {
    plan,
    draftSessions,
    existingActivePlans,
    weeks,
    subjectLegend,
    conflictAnalysis,
    totalPlannedMinutes,
    selectedSession,
    hasUnsavedDraftEdits,
    isLoading,
    loadError,
    isEditMode,
    activeWeekIndex,
    isMutating,
    statusBanner,
    actionError,
    setIsEditMode,
    setSelectedSessionId,
    setActiveWeekIndex,
    dismissStatusBanner,
    clearActionError,
    removeSession,
    editSessionSchedule,
    resetDraftEdits,
    saveDraftEdits,
    approvePlan,
    regeneratePlan,
    discardPlan,
    jumpToConflict,
    reloadPlanReview,
  } = usePlanReview(planId);

  const isAccepted = plan?.status === 'active';
  const isDiscarded = plan?.status === 'discarded';
  const isReadOnly = isAccepted || isDiscarded;

  const sourceLabel =
    plan?.generationSource === 'fallback' || plan?.generationSource === 'deterministic'
      ? 'Deterministic Fallback Draft'
      : 'AI-Assisted Draft Suggestion';

  const versionBadge = isAccepted
    ? {
        label: 'Accepted · Saved to Schedule',
        className:
          'inline-flex items-center px-2.5 py-1 rounded-full bg-soft-green text-on-soft-green font-label text-label-md',
      }
    : isDiscarded
      ? {
          label: 'Draft Discarded',
          className:
            'inline-flex items-center px-2.5 py-1 rounded-full bg-soft-red text-on-soft-red font-label text-label-md',
        }
      : {
          label: `Draft v${plan?.versionNo || 1} · Unsaved`,
          className:
            'inline-flex items-center px-2.5 py-1 rounded-full bg-surface-subtle text-on-surface-subtle font-label text-label-md tabular-nums',
        };

  const horizonDays =
    plan?.startDate && plan?.endDate ? calculateHorizonDays(plan.startDate, plan.endDate) : Number.NaN;
  const dateRangeText =
    plan?.startDate && plan?.endDate
      ? `${formatShortDate(plan.startDate)} – ${formatShortDate(plan.endDate)}${
          !Number.isNaN(horizonDays) && horizonDays > 0 ? ` (${horizonDays} days)` : ''
        }`
      : weeks.length > 0
        ? `${weeks[0].label}${weeks.length > 1 ? ` – ${weeks[weeks.length - 1].label}` : ''}`
        : 'Date range unavailable';

  const handleModalConfirm = async (options) => {
    let ok = false;
    if (confirmModalMode === 'accept') ok = await approvePlan(options);
    else if (confirmModalMode === 'regenerate') ok = await regeneratePlan(options);
    else if (confirmModalMode === 'discard') ok = await discardPlan();
    if (ok) setConfirmModalMode(null);
  };

  const primaryConflict = conflictAnalysis.conflicts[0] || null;

  return (
    <WorkspaceLayout
      pageTitle="Study Planner"
      pageSubtitle="Generated Plan Review"
      hideHeaderSearch
      mainClassName="max-w-[1200px] px-4 sm:px-6 lg:px-8 py-6 lg:py-8 gap-6"
    >
      {isLoading ? (
        <PlanReviewLoadingSkeleton />
      ) : loadError || !plan ? (
        <section
          role="alert"
          className="bg-surface rounded-md border border-error/30 p-6 sm:p-8 flex flex-col items-center text-center gap-4 max-w-xl mx-auto my-6"
        >
          <span className="w-12 h-12 rounded-full bg-soft-red text-error inline-flex items-center justify-center">
            <span className="material-symbols-outlined text-[24px]" aria-hidden="true">
              {loadError?.status === 401 ? 'lock' : 'event_busy'}
            </span>
          </span>
          <div className="flex flex-col gap-1.5">
            <h1 className="font-headline text-title-md text-primary-navy">
              {loadError?.title || 'Generated study plan unavailable'}
            </h1>
            <p className="font-body text-body-md text-text-secondary leading-relaxed">
              {loadError?.message ||
                'This study plan draft could not be retrieved or did not finish generating.'}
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
            ) : (
              <button
                type="button"
                onClick={reloadPlanReview}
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
              Configure New Plan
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
        <>
          {/* AI-Assisted Suggestion Notice + Plan Header */}
          <section
            className="bg-surface border border-border rounded-md p-6 flex flex-col gap-5"
            aria-labelledby="plan-title-heading"
          >
            <div className="flex flex-col lg:flex-row lg:items-start lg:justify-between gap-4">
              <div className="flex flex-col gap-2 min-w-0">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-soft-teal text-primary-navy font-label text-label-md">
                    <span className="material-symbols-outlined text-[15px]" aria-hidden="true">
                      auto_awesome
                    </span>
                    <span>{sourceLabel}</span>
                  </span>
                  <span id="draft-version-badge" className={versionBadge.className}>
                    {versionBadge.label}
                  </span>
                </div>

                <h1
                  id="plan-title-heading"
                  className="font-headline text-headline-lg text-primary-navy text-balance"
                >
                  {plan.title}
                </h1>

                <div className="flex flex-wrap items-center gap-x-4 gap-y-1 font-body text-body-sm text-text-secondary">
                  <span className="inline-flex items-center gap-1.5 tabular-nums">
                    <span className="material-symbols-outlined text-[16px] text-primary" aria-hidden="true">
                      date_range
                    </span>
                    <span>{dateRangeText}</span>
                  </span>
                  <span className="inline-flex items-center gap-1.5 tabular-nums">
                    <span className="material-symbols-outlined text-[16px] text-primary" aria-hidden="true">
                      schedule
                    </span>
                    <span>
                      {(totalPlannedMinutes / 60).toFixed(1)} hrs across {draftSessions.length}{' '}
                      {draftSessions.length === 1 ? 'session' : 'sessions'}
                    </span>
                  </span>
                  <span className="inline-flex items-center gap-1.5 tabular-nums">
                    <span
                      className={`material-symbols-outlined text-[16px] ${
                        conflictAnalysis.conflicts.length > 0 ? 'text-warning' : 'text-success'
                      }`}
                      aria-hidden="true"
                    >
                      {conflictAnalysis.conflicts.length > 0 ? 'warning' : 'verified'}
                    </span>
                    <span>
                      {conflictAnalysis.conflicts.length} scheduling{' '}
                      {conflictAnalysis.conflicts.length === 1 ? 'conflict' : 'conflicts'} ·{' '}
                      {plan.unscheduledItems.length} unscheduled{' '}
                      {plan.unscheduledItems.length === 1 ? 'task' : 'tasks'}
                    </span>
                  </span>
                </div>
              </div>

              {/* Primary & Secondary Plan Actions */}
              <div className="flex flex-wrap items-center gap-2.5 shrink-0">
                {!isReadOnly ? (
                  <>
                    <button
                      id="accept-plan-btn"
                      type="button"
                      disabled={isMutating || draftSessions.length === 0 || conflictAnalysis.hasHardOverlaps}
                      onClick={() => setConfirmModalMode('accept')}
                      className="h-10 px-4 rounded bg-primary text-on-primary hover:bg-primary-navy font-label text-label-lg inline-flex items-center justify-center gap-2 transition-colors duration-state-change cursor-pointer disabled:opacity-55 disabled:cursor-not-allowed"
                    >
                      <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
                        check_circle
                      </span>
                      <span>Accept Plan</span>
                    </button>
                    <button
                      id="edit-schedule-btn"
                      type="button"
                      aria-pressed={isEditMode}
                      disabled={isMutating}
                      onClick={() => setIsEditMode((prev) => !prev)}
                      className={`h-10 px-3.5 rounded border font-label text-label-lg inline-flex items-center justify-center gap-2 transition-colors duration-state-change cursor-pointer ${
                        isEditMode
                          ? 'border-primary bg-soft-teal text-primary-navy'
                          : 'border-border bg-surface text-primary-navy hover:bg-surface-subtle'
                      }`}
                    >
                      <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
                        edit_calendar
                      </span>
                      <span>Edit Schedule</span>
                    </button>
                    <button
                      id="regenerate-btn"
                      type="button"
                      disabled={isMutating}
                      onClick={() => setConfirmModalMode('regenerate')}
                      className="h-10 px-3.5 rounded border border-border bg-surface text-primary-navy hover:bg-surface-subtle font-label text-label-lg inline-flex items-center justify-center gap-2 transition-colors duration-state-change cursor-pointer disabled:opacity-50"
                    >
                      <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
                        refresh
                      </span>
                      <span>Regenerate</span>
                    </button>
                    <button
                      id="discard-draft-btn"
                      type="button"
                      disabled={isMutating}
                      onClick={() => setConfirmModalMode('discard')}
                      className="h-10 px-3 rounded text-error hover:bg-soft-red font-label text-label-lg inline-flex items-center justify-center gap-1.5 transition-colors duration-state-change cursor-pointer disabled:opacity-50"
                    >
                      <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
                        delete_outline
                      </span>
                      <span>Discard Draft</span>
                    </button>
                  </>
                ) : (
                  <>
                    <Link
                      to={WORKSPACE_ROUTES.CALENDAR}
                      className="h-10 px-4 rounded bg-primary text-on-primary hover:bg-primary-navy font-label text-label-lg inline-flex items-center gap-2"
                    >
                      <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
                        calendar_month
                      </span>
                      <span>Open Calendar</span>
                    </Link>
                    <Link
                      to={WORKSPACE_ROUTES.DASHBOARD}
                      className="h-10 px-4 rounded border border-border bg-surface text-primary-navy hover:bg-surface-subtle font-label text-label-lg inline-flex items-center"
                    >
                      Dashboard
                    </Link>
                    <Link
                      to={WORKSPACE_ROUTES.PLANNER}
                      className="h-10 px-4 rounded border border-border bg-surface text-primary-navy hover:bg-surface-subtle font-label text-label-lg inline-flex items-center"
                    >
                      New Plan
                    </Link>
                  </>
                )}
              </div>
            </div>

            {/* Non-Optimal AI Suggestion Disclaimer */}
            <div className="p-3.5 rounded bg-surface-subtle border border-border flex items-start gap-3">
              <span className="material-symbols-outlined text-[18px] text-primary shrink-0 mt-0.5" aria-hidden="true">
                info
              </span>
              <p className="font-body text-body-sm text-text-secondary text-pretty">
                This draft is an AI-assisted suggestion generated from your availability, deadlines,
                and priority preferences. It is a starting point—not guaranteed to be optimal—and
                will not modify your saved schedule until you choose{' '}
                <strong className="font-semibold text-primary-navy">Accept Plan</strong>.
              </p>
            </div>
          </section>

          {/* Verified Status Feedback Banner */}
          {statusBanner && (
            <div
              id="plan-status-banner"
              role="status"
              className="p-4 rounded bg-soft-green text-on-soft-green flex flex-wrap items-center justify-between gap-3"
            >
              <div className="flex items-center gap-2.5">
                <span className="material-symbols-outlined text-[20px] shrink-0" aria-hidden="true">
                  task_alt
                </span>
                <span id="plan-status-text" className="font-body text-body-sm font-medium">
                  {statusBanner.message}
                </span>
              </div>
              <div className="flex items-center gap-3 shrink-0">
                {statusBanner.type === 'accepted' && (
                  <>
                    <Link to={WORKSPACE_ROUTES.CALENDAR} className="font-label text-label-md underline">
                      Open Calendar
                    </Link>
                    <Link to={WORKSPACE_ROUTES.DASHBOARD} className="font-label text-label-md underline">
                      Dashboard
                    </Link>
                    <Link to={WORKSPACE_ROUTES.FOCUS} className="font-label text-label-md underline">
                      Focus Sessions
                    </Link>
                  </>
                )}
                <button
                  id="dismiss-status-btn"
                  type="button"
                  onClick={dismissStatusBanner}
                  aria-label="Dismiss status message"
                  className="p-1 rounded hover:bg-primary-navy/10 cursor-pointer"
                >
                  <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
                    close
                  </span>
                </button>
              </div>
            </div>
          )}

          {/* Backend Action Error Banner */}
          {actionError && (
            <div
              role="alert"
              className="p-4 rounded bg-soft-red text-on-soft-red border border-error/30 flex items-center justify-between gap-3"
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

          {/* Warnings, Assumptions & Conflict Indicators Strip */}
          <section
            className="grid grid-cols-1 md:grid-cols-2 gap-4"
            aria-label="Warnings, assumptions, and conflicts"
          >
            {/* Warnings & Assumptions */}
            <div className="bg-surface border border-border rounded-md p-5 flex flex-col gap-3">
              <div className="flex items-center gap-2">
                <span className="material-symbols-outlined text-[18px] text-warning" aria-hidden="true">
                  tune
                </span>
                <h2 className="font-headline text-title-sm text-primary-navy">
                  Warnings &amp; scheduling assumptions
                </h2>
              </div>
              {plan.warnings.length === 0 && plan.assumptions.length === 0 ? (
                <p className="font-body text-body-sm text-text-secondary">
                  Generated using your configured weekly availability, daily study capacity, and
                  priority strategy.
                </p>
              ) : (
                <ul className="flex flex-col gap-2 font-body text-body-sm text-text-secondary">
                  {plan.warnings.map((warn) => (
                    <li key={warn} className="flex items-start gap-2">
                      <span
                        className="material-symbols-outlined text-[16px] text-warning shrink-0 mt-0.5"
                        aria-hidden="true"
                      >
                        event_busy
                      </span>
                      <span>{warn}</span>
                    </li>
                  ))}
                  {plan.assumptions.map((assumption) => (
                    <li key={assumption} className="flex items-start gap-2">
                      <span
                        className="material-symbols-outlined text-[16px] text-primary shrink-0 mt-0.5"
                        aria-hidden="true"
                      >
                        rule
                      </span>
                      <span>{assumption}</span>
                    </li>
                  ))}
                </ul>
              )}
            </div>

            {/* Conflict Indicators */}
            {primaryConflict ? (
              <div
                className={`border rounded-md p-5 flex flex-col justify-between gap-3 ${
                  conflictAnalysis.hasHardOverlaps
                    ? 'bg-soft-red/50 border-error/40'
                    : 'bg-soft-amber/40 border-warning/40'
                }`}
              >
                <div className="flex flex-col gap-2">
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <span
                        className={`material-symbols-outlined text-[18px] ${
                          conflictAnalysis.hasHardOverlaps ? 'text-error' : 'text-warning'
                        }`}
                        aria-hidden="true"
                      >
                        report_problem
                      </span>
                      <h2 className="font-headline text-title-sm text-primary-navy">
                        Conflict indicator ({conflictAnalysis.conflicts.length})
                      </h2>
                    </div>
                    <span className="px-2 py-0.5 rounded-full bg-soft-red text-on-soft-red font-label text-label-md tabular-nums">
                      {formatShortDate(primaryConflict.dateKey)}
                    </span>
                  </div>
                  <p className="font-body text-body-sm text-on-soft-amber text-pretty">
                    <strong className="font-semibold">{primaryConflict.title}:</strong>{' '}
                    {primaryConflict.message}
                  </p>
                </div>
                <div className="flex items-center gap-3">
                  <button
                    id="jump-conflict-btn"
                    type="button"
                    onClick={() => jumpToConflict(primaryConflict)}
                    className="font-label text-label-md text-primary-navy underline hover:text-primary cursor-pointer"
                  >
                    Highlight conflict in timetable
                  </button>
                </div>
              </div>
            ) : (
              <div className="bg-surface border border-border rounded-md p-5 flex flex-col justify-between gap-2">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <span className="material-symbols-outlined text-[18px] text-success" aria-hidden="true">
                      verified
                    </span>
                    <h2 className="font-headline text-title-sm text-primary-navy">
                      Conflict indicator (0)
                    </h2>
                  </div>
                  <span className="px-2 py-0.5 rounded-full bg-soft-green text-on-soft-green font-label text-label-md">
                    Clear
                  </span>
                </div>
                <p className="font-body text-body-sm text-text-secondary">
                  No overlapping sessions or tight turnaround conflicts detected against your draft
                  or existing confirmed calendar sessions.
                </p>
              </div>
            )}
          </section>

          {/* Main 12-Column Grid: Timetable (8 cols) + Rationale & Unscheduled Inspector (4 cols) */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
            <PlanReviewTimetable
              weeks={weeks}
              subjectLegend={subjectLegend}
              conflictAnalysis={conflictAnalysis}
              selectedSession={selectedSession}
              activeWeekIndex={activeWeekIndex}
              isEditMode={isEditMode}
              hasUnsavedDraftEdits={hasUnsavedDraftEdits}
              isMutating={isMutating}
              isReadOnly={isReadOnly}
              onSelectWeek={setActiveWeekIndex}
              onSelectSession={setSelectedSessionId}
              onEditSessionSchedule={editSessionSchedule}
              onRemoveSession={removeSession}
              onSaveDraftEdits={saveDraftEdits}
              onResetDraftEdits={resetDraftEdits}
              onDoneEditing={() => setIsEditMode(false)}
            />

            <PlanReviewInspector
              plan={plan}
              selectedSession={selectedSession}
              conflictAnalysis={conflictAnalysis}
            />
          </div>

          {/* Guarded Confirmation Modal */}
          {confirmModalMode && (
            <PlanReviewConfirmModal
              key={confirmModalMode}
              mode={confirmModalMode}
              planTitle={plan.title}
              sessionCount={draftSessions.length}
              existingActivePlans={existingActivePlans}
              isMutating={isMutating}
              onCancel={() => setConfirmModalMode(null)}
              onConfirm={handleModalConfirm}
            />
          )}
        </>
      )}
    </WorkspaceLayout>
  );
}
