import { useState } from 'react';
import { Link } from 'react-router-dom';
import { AUTH_ROUTES, WORKSPACE_ROUTES } from '../../../app/constants/routes';
import {
  deriveGenerationSteps,
  formatDurationShort,
  formatPlannedHoursLabel,
  formatSessionScheduleLine,
  formatShortDate,
  getPriorityLabel,
} from '../validations/plannerConfigValidation';

export function PreservedInputsStrip({ config, jobId, requestId, planId }) {
  if (!config) return null;

  const dateRangeLabel =
    config.startDate && config.endDate
      ? `${formatShortDate(config.startDate)} – ${formatShortDate(config.endDate)}`
      : 'Date range preserved';

  const subjectsText =
    Array.isArray(config.subjectLabels) && config.subjectLabels.length > 0
      ? config.subjectLabels.join(', ')
      : `${(config.selectedSubjectIds || []).length} selected`;

  const capNum = Number(config.dailyCapacityHours);
  const capText = Number.isNaN(capNum) ? '--' : `${capNum} ${capNum === 1 ? 'hour' : 'hours'}`;
  const trackingId = planId || jobId || requestId || null;

  return (
    <section
      className="bg-surface border border-border rounded-md p-4 flex flex-col gap-2"
      aria-label="Preserved planner inputs"
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="font-label text-label-sm text-text-secondary uppercase tracking-wider">
          Entered Planning Inputs (Preserved)
        </span>
        <div className="flex flex-wrap items-center gap-2">
          {trackingId && (
            <span className="px-2 py-0.5 rounded-full bg-background border border-border text-text-secondary font-mono text-[11px]">
              Ref: {trackingId}
            </span>
          )}
          <span className="px-2 py-0.5 rounded-full bg-surface-subtle text-primary-navy font-label text-label-sm tabular-nums">
            {dateRangeLabel}
          </span>
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-x-6 gap-y-1 font-body text-body-sm text-primary-navy">
        <span>
          <span className="text-text-secondary">Subjects:</span> {subjectsText}
        </span>
        <span>
          <span className="text-text-secondary">Daily cap:</span> {capText}
        </span>
        <span>
          <span className="text-text-secondary">Session block:</span>{' '}
          {config.sessionDurationMinutes} min
        </span>
        <span>
          <span className="text-text-secondary">Priority:</span>{' '}
          {getPriorityLabel(config.priorityMode)}
        </span>
      </div>
    </section>
  );
}

export function GenerationIdleCard({ hasConfig, onStart }) {
  return (
    <section
      className="bg-surface border border-border rounded-md p-6 flex flex-col items-start gap-4"
      aria-labelledby="idle-heading"
    >
      <div className="flex items-start gap-3">
        <span className="inline-flex items-center justify-center w-10 h-10 rounded bg-soft-teal text-primary shrink-0">
          <span className="material-symbols-outlined text-[22px]" aria-hidden="true">
            auto_awesome
          </span>
        </span>
        <div className="flex flex-col gap-1">
          <h2 id="idle-heading" className="font-headline text-title-md text-primary-navy">
            {hasConfig ? 'Ready to generate your study plan draft' : 'No study plan configuration loaded'}
          </h2>
          <p className="font-body text-body-sm text-text-secondary">
            {hasConfig
              ? 'Your entered planning inputs above are preserved. Start generation to request an editable study plan draft from the backend planner service.'
              : 'Configure your planning horizon, subjects, tasks, exams, and daily study capacity before starting AI plan generation.'}
          </p>
        </div>
      </div>

      <div className="pt-2 border-t border-border w-full flex flex-wrap items-center justify-end gap-2.5">
        <Link
          to={WORKSPACE_ROUTES.PLANNER}
          className="h-10 px-4 inline-flex items-center justify-center rounded border border-border bg-surface text-primary-navy hover:bg-surface-subtle font-label text-label-md"
        >
          {hasConfig ? 'Edit Inputs' : 'Configure Study Plan'}
        </Link>
        {hasConfig && (
          <button
            type="button"
            onClick={onStart}
            className="h-10 px-5 inline-flex items-center justify-center gap-2 rounded bg-primary text-on-primary hover:bg-primary-navy font-label text-label-lg transition-colors cursor-pointer"
          >
            <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
              auto_awesome
            </span>
            <span>Start Plan Generation</span>
          </button>
        )}
      </div>
    </section>
  );
}

export function GenerationLoadingCard({
  lifecycleState,
  backendStage,
  stageMessage,
  progressPercent,
  onCancel,
}) {
  const steps = deriveGenerationSteps({ lifecycleState, backendStage });
  const hasRealPercent = typeof progressPercent === 'number';
  const headingText =
    lifecycleState === 'pending'
      ? 'Queued for study plan generation...'
      : 'Generating your study plan...';
  const progressText =
    stageMessage ||
    (hasRealPercent
      ? `In progress — ${progressPercent}% complete`
      : 'In progress — preparing suggested schedule');

  return (
    <section
      id="state-loading"
      className="bg-surface border border-border rounded-md p-6 flex flex-col gap-5"
      aria-labelledby="loading-heading"
      aria-live="polite"
    >
      <div className="flex items-start gap-3">
        <span className="inline-flex items-center justify-center w-10 h-10 rounded bg-soft-teal text-primary shrink-0">
          <span
            className="material-symbols-outlined text-[22px] animate-spin"
            aria-hidden="true"
          >
            progress_activity
          </span>
        </span>
        <div className="flex flex-col gap-1">
          <h2 id="loading-heading" className="font-headline text-title-md text-primary-navy">
            {headingText}
          </h2>
          <p className="font-body text-body-sm text-text-secondary">
            We are matching your open tasks and upcoming exams against your weekly availability.
            Your entered preferences are preserved.
          </p>
        </div>
      </div>

      {/* Real backend progress bar if numeric progress provided; otherwise honest indeterminate bar */}
      <div className="flex flex-col gap-1.5">
        <div
          className="w-full h-2 rounded-full bg-surface-subtle border border-border overflow-hidden"
          role="progressbar"
          aria-label="Study plan generation progress"
          aria-valuemin={hasRealPercent ? 0 : undefined}
          aria-valuemax={hasRealPercent ? 100 : undefined}
          aria-valuenow={hasRealPercent ? progressPercent : undefined}
          aria-valuetext={progressText}
        >
          <div
            className={`h-full bg-primary rounded-full ${
              hasRealPercent ? 'transition-all duration-300' : 'w-2/3 animate-pulse'
            }`}
            style={hasRealPercent ? { width: `${progressPercent}%` } : undefined}
          />
        </div>
        <span className="font-body text-body-sm text-text-secondary tabular-nums">
          {progressText}
        </span>
      </div>

      {/* Backend-Driven Planning Steps Checklist */}
      <ol className="flex flex-col gap-2.5 p-4 rounded bg-background border border-border">
        {steps.map((step) => {
          const isDone = step.state === 'done';
          const isActive = step.state === 'active';
          return (
            <li
              key={step.key}
              className={`flex items-center gap-2.5 font-body text-body-sm ${
                isDone
                  ? 'text-primary-navy'
                  : isActive
                    ? 'font-medium text-primary-navy'
                    : 'text-text-secondary'
              }`}
            >
              <span
                className={`material-symbols-outlined text-[18px] shrink-0 ${
                  isDone
                    ? 'text-on-soft-green'
                    : isActive
                      ? 'text-primary'
                      : 'text-text-secondary'
                }`}
                aria-hidden="true"
              >
                {isDone ? 'check_circle' : isActive ? 'pending' : 'radio_button_unchecked'}
              </span>
              <span>{step.label}</span>
            </li>
          );
        })}
      </ol>

      <div className="pt-2 border-t border-border flex items-center justify-end">
        <button
          type="button"
          onClick={onCancel}
          className="h-9 px-4 inline-flex items-center justify-center rounded border border-border bg-surface text-primary-navy hover:bg-surface-subtle font-label text-label-md cursor-pointer focus-visible:outline focus-visible:outline-2 focus-visible:outline-primary"
        >
          Cancel Generation
        </button>
      </div>
    </section>
  );
}

export function GenerationErrorCard({ error, hasConfig, onRetry }) {
  const isAuth = error?.status === 401;
  const isQuota = error?.code === 'QUOTA_EXCEEDED' || error?.status === 402;
  const isCanceled = error?.code === 'GENERATION_CANCELED';

  return (
    <section
      id="state-error"
      role="alert"
      className="bg-surface border border-error/40 rounded-md overflow-hidden flex flex-col"
      aria-labelledby="error-heading"
    >
      <div className="px-6 py-4 bg-soft-red text-on-soft-red border-b border-error/25 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2.5">
          <span className="material-symbols-outlined text-[20px] text-error shrink-0" aria-hidden="true">
            {isQuota ? 'workspace_premium' : isCanceled ? 'cancel' : 'error'}
          </span>
          <h2 id="error-heading" className="font-headline text-title-md text-on-soft-red">
            {error?.title || 'Unable to generate study plan'}
          </h2>
        </div>
        <span className="px-2.5 py-0.5 rounded-full bg-surface text-error border border-error/30 font-label text-label-sm">
          No Changes Made
        </span>
      </div>

      <div className="p-6 flex flex-col gap-4">
        <p className="font-body text-body-md text-primary-navy">
          {error?.message ||
            'The study plan generator could not produce a valid schedule right now. All of your entered planning inputs, subjects, tasks, and existing timetable blocks remain completely intact.'}
        </p>

        <div className="p-3.5 rounded bg-background border border-border font-body text-body-sm text-text-secondary flex flex-col gap-1">
          <span>
            You can retry generation with your current settings, adjust your constraints, or build
            your weekly study blocks manually on the timetable.
          </span>
          {error?.requestId && (
            <span className="font-label text-[12px] text-text-secondary">
              Reference ID: <span className="font-mono">{error.requestId}</span>
            </span>
          )}
        </div>

        <div className="pt-2 border-t border-border flex flex-wrap items-center justify-between gap-3">
          <Link
            to={WORKSPACE_ROUTES.CALENDAR}
            className="h-10 px-4 inline-flex items-center justify-center rounded border border-border bg-surface text-primary-navy hover:bg-surface-subtle font-label text-label-md"
          >
            Plan Manually on Timetable
          </Link>

          <div className="flex flex-wrap items-center gap-2.5">
            <Link
              to={WORKSPACE_ROUTES.PLANNER}
              className="h-10 px-4 inline-flex items-center justify-center rounded border border-border bg-surface text-primary-navy hover:bg-surface-subtle font-label text-label-md"
            >
              Edit Inputs
            </Link>

            {isAuth ? (
              <Link
                to={AUTH_ROUTES.LOGIN}
                className="h-10 px-5 inline-flex items-center justify-center rounded bg-primary text-on-primary hover:bg-primary-navy font-label text-label-lg"
              >
                Sign In Again
              </Link>
            ) : isQuota ? (
              <Link
                to={WORKSPACE_ROUTES.BILLING}
                className="h-10 px-5 inline-flex items-center justify-center rounded bg-primary text-on-primary hover:bg-primary-navy font-label text-label-lg"
              >
                Upgrade Plan
              </Link>
            ) : (
              hasConfig && (
                <button
                  id="retry-gen-btn"
                  type="button"
                  onClick={onRetry}
                  className="h-10 px-5 inline-flex items-center justify-center gap-2 rounded bg-primary text-on-primary hover:bg-primary-navy font-label text-label-lg transition-colors duration-state-change cursor-pointer"
                >
                  <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
                    refresh
                  </span>
                  <span>Retry Generation</span>
                </button>
              )
            )}
          </div>
        </div>
      </div>
    </section>
  );
}

export function GenerationResultCard({
  draft,
  isAccepting,
  isDiscarding,
  isAccepted,
  actionError,
  onAccept,
  onDiscard,
}) {
  const [confirmDiscard, setConfirmDiscard] = useState(false);

  if (!draft) return null;

  const editRoute = draft.id
    ? `${WORKSPACE_ROUTES.PLANNER}/plans/${encodeURIComponent(draft.id)}`
    : WORKSPACE_ROUTES.PLANNER;

  return (
    <section
      id="state-result"
      className="flex flex-col gap-5"
      aria-labelledby="result-heading"
    >
      <div className="bg-surface border border-border rounded-md p-6 flex flex-col gap-4">
        <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-border">
          <div className="flex flex-col gap-0.5">
            <h2 id="result-heading" className="font-headline text-title-md text-primary-navy">
              {draft.title || 'Generated study plan summary'}
            </h2>
            <span className="font-body text-body-sm text-text-secondary">
              {isAccepted
                ? 'Confirmed and saved to your timetable.'
                : 'Draft suggestion ready for your review — not yet saved to your timetable.'}
            </span>
          </div>
          <span
            id="result-badge"
            className={`px-2.5 py-1 rounded-full font-label text-label-sm ${
              isAccepted
                ? 'bg-soft-green text-on-soft-green'
                : 'bg-soft-teal text-primary-navy'
            }`}
          >
            {isAccepted ? 'Saved to Timetable' : 'Draft Suggestion'}
          </span>
        </div>

        {/* 3-Column KPI Strip */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <div className="p-3.5 rounded bg-background border border-border flex flex-col gap-0.5">
            <span className="font-label text-label-sm text-text-secondary uppercase">
              Scheduled Sessions
            </span>
            <span className="font-headline text-headline-md text-primary-navy tabular-nums">
              {draft.sessionCount} {draft.sessionCount === 1 ? 'session' : 'sessions'}
            </span>
          </div>
          <div className="p-3.5 rounded bg-background border border-border flex flex-col gap-0.5">
            <span className="font-label text-label-sm text-text-secondary uppercase">
              Planned Study Time
            </span>
            <span className="font-headline text-headline-md text-primary-navy tabular-nums">
              {formatPlannedHoursLabel(draft.totalPlannedMinutes)}
            </span>
          </div>
          <div className="p-3.5 rounded bg-background border border-border flex flex-col gap-0.5">
            <span className="font-label text-label-sm text-text-secondary uppercase">
              Unscheduled Tasks
            </span>
            <span className="font-headline text-headline-md text-primary-navy tabular-nums">
              {draft.unscheduledCount} {draft.unscheduledCount === 1 ? 'task' : 'tasks'}
            </span>
          </div>
        </div>

        {/* Scheduling Warnings */}
        {draft.warnings.length > 0 && (
          <div className="p-4 rounded bg-soft-amber text-on-soft-amber border border-warning/30 flex items-start gap-3">
            <span
              className="material-symbols-outlined text-[20px] text-warning shrink-0 mt-0.5"
              aria-hidden="true"
            >
              warning
            </span>
            <div className="flex flex-col gap-1">
              <span className="font-label text-label-md text-on-soft-amber">
                Scheduling warning
              </span>
              {draft.warnings.map((warn) => (
                <p key={warn} className="font-body text-body-sm">
                  {warn}
                </p>
              ))}
            </div>
          </div>
        )}

        {/* Proposed Study Sessions */}
        <div className="flex flex-col gap-2.5">
          <h3 className="font-headline text-title-sm text-primary-navy">Proposed study sessions</h3>
          {draft.sessions.length === 0 ? (
            <div className="p-4 rounded-md border border-border bg-background font-body text-body-sm text-text-secondary">
              No individual session blocks were included in this draft summary. Open the full draft
              editor to inspect details.
            </div>
          ) : (
            <div className="divide-y divide-border border border-border rounded-md bg-background">
              {draft.sessions.map((sess) => (
                <div
                  key={sess.id}
                  className="p-3.5 flex flex-wrap items-center justify-between gap-2"
                >
                  <div className="flex flex-col">
                    <span className="font-label text-label-md text-primary-navy">
                      {sess.displayTitle}
                    </span>
                    <span className="font-body text-body-sm text-text-secondary">
                      {formatSessionScheduleLine(sess.startsAt, sess.endsAt)}
                    </span>
                  </div>
                  <span className="font-label text-label-sm text-primary tabular-nums">
                    {formatDurationShort(sess.plannedMinutes)}
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Unscheduled Tasks */}
        {draft.unscheduledItems.length > 0 && (
          <div className="flex flex-col gap-2">
            <h3 className="font-headline text-title-sm text-primary-navy">Unscheduled tasks</h3>
            <div className="flex flex-col gap-2">
              {draft.unscheduledItems.map((item) => (
                <div
                  key={item.id}
                  className="p-3.5 rounded bg-background border border-border flex flex-wrap items-center justify-between gap-2"
                >
                  <div className="flex flex-col">
                    <span className="font-label text-label-md text-primary-navy">
                      {item.subjectLabel ? `${item.subjectLabel} · ` : ''}
                      {item.title}
                      {item.estimatedMinutes > 0
                        ? ` (${(item.estimatedMinutes / 60).toFixed(1)}h)`
                        : ''}
                    </span>
                    <span className="font-body text-body-sm text-text-secondary">
                      Reason: {item.reason}
                    </span>
                  </div>
                  <span className="px-2 py-0.5 rounded-full bg-surface-subtle text-text-secondary font-label text-label-sm">
                    Unscheduled
                  </span>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Action Error Banner */}
        {actionError && (
          <div
            role="alert"
            className="p-3.5 rounded bg-soft-red text-on-soft-red border border-error/30 font-body text-body-sm"
          >
            {actionError}
          </div>
        )}

        {/* Inline Discard Confirmation */}
        {confirmDiscard && !isAccepted && (
          <div
            role="alert"
            className="p-3.5 rounded bg-soft-red/60 border border-error/30 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
          >
            <span className="font-body text-body-sm text-on-soft-red">
              Discard this unconfirmed draft? Your original configuration inputs will stay preserved.
            </span>
            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                disabled={isDiscarding}
                onClick={() => setConfirmDiscard(false)}
                className="h-8 px-3 rounded border border-border bg-surface text-primary-navy font-label text-label-md cursor-pointer"
              >
                Keep Draft
              </button>
              <button
                type="button"
                disabled={isDiscarding}
                onClick={async () => {
                  const ok = await onDiscard();
                  if (ok) setConfirmDiscard(false);
                }}
                className="h-8 px-3 rounded bg-error text-on-error font-label text-label-md cursor-pointer disabled:opacity-60"
              >
                {isDiscarding ? 'Discarding...' : 'Confirm Discard'}
              </button>
            </div>
          </div>
        )}

        {/* Review & Acceptance Actions */}
        <div className="pt-3 border-t border-border flex flex-wrap items-center justify-between gap-3">
          {!isAccepted ? (
            <button
              id="discard-draft-btn"
              type="button"
              disabled={isAccepting || isDiscarding}
              onClick={() => setConfirmDiscard(true)}
              className="h-10 px-4 rounded border border-border bg-surface text-text-secondary hover:text-primary-navy hover:bg-surface-subtle font-label text-label-md cursor-pointer disabled:opacity-50"
            >
              Discard Draft
            </button>
          ) : (
            <Link
              to={WORKSPACE_ROUTES.PLANNER}
              className="h-10 px-4 inline-flex items-center justify-center rounded border border-border bg-surface text-primary-navy hover:bg-surface-subtle font-label text-label-md"
            >
              Configure Another Plan
            </Link>
          )}

          <div className="flex flex-wrap items-center gap-2.5">
            <Link
              to={editRoute}
              className="h-10 px-4 inline-flex items-center justify-center rounded border border-border bg-surface text-primary-navy hover:bg-surface-subtle font-label text-label-md"
            >
              Edit Sessions
            </Link>

            {isAccepted ? (
              <Link
                to={WORKSPACE_ROUTES.CALENDAR}
                className="h-10 px-5 inline-flex items-center justify-center gap-2 rounded bg-primary text-on-primary hover:bg-primary-navy font-label text-label-lg transition-colors"
              >
                <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
                  calendar_month
                </span>
                <span>Open Calendar</span>
              </Link>
            ) : (
              <button
                id="accept-plan-btn"
                type="button"
                disabled={isAccepting || isDiscarding || !draft.id}
                aria-busy={isAccepting}
                onClick={onAccept}
                className="h-10 px-5 inline-flex items-center justify-center gap-2 rounded bg-primary text-on-primary hover:bg-primary-navy font-label text-label-lg transition-colors duration-state-change cursor-pointer disabled:opacity-60"
              >
                <span
                  className={`material-symbols-outlined text-[18px] ${
                    isAccepting ? 'animate-spin' : ''
                  }`}
                  aria-hidden="true"
                >
                  {isAccepting ? 'progress_activity' : 'check'}
                </span>
                <span>{isAccepting ? 'Saving Plan...' : 'Accept & Save Plan'}</span>
              </button>
            )}
          </div>
        </div>
      </div>
    </section>
  );
}
