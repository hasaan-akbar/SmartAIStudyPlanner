import { useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { WORKSPACE_ROUTES } from '../../../app/constants/routes';
import WorkspaceLayout from '../../../components/layout/WorkspaceLayout';
import { formatTimeHHMM } from '../../calendar/services/calendarProjection';
import FocusSessionConfirmModal from '../components/FocusSessionConfirmModal';
import FocusSessionSetupBar from '../components/FocusSessionSetupBar';
import { useFocusSession } from '../hooks/useFocusSession';
import {
  formatCountdownMMSS,
  formatElapsedHuman,
} from '../validations/focusTimerUtils';

const LIFECYCLE_STEPS = [
  { key: 'not-started', label: 'Not Started' },
  { key: 'active', label: 'Active' },
  { key: 'paused', label: 'Paused' },
  { key: 'completed', label: 'Completed' },
];

function getStatusBadgeConfig(timerState) {
  if (timerState === 'active') {
    return {
      icon: 'play_circle',
      label: 'In Progress',
      className:
        'inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-soft-teal text-primary-navy font-label text-label-md',
    };
  }
  if (timerState === 'paused') {
    return {
      icon: 'pause_circle',
      label: 'Paused',
      className:
        'inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-soft-amber text-on-soft-amber font-label text-label-md',
    };
  }
  if (timerState === 'completed') {
    return {
      icon: 'check_circle',
      label: 'Completed',
      className:
        'inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-soft-green text-on-soft-green font-label text-label-md',
    };
  }
  if (timerState === 'skipped') {
    return {
      icon: 'skip_next',
      label: 'Skipped',
      className:
        'inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-surface-subtle text-on-surface-subtle font-label text-label-md',
    };
  }
  return {
    icon: 'schedule',
    label: 'Not Started',
    className:
      'inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-surface-subtle text-on-surface-subtle font-label text-label-md',
  };
}

/**
 * Screen 31 — Focus Study Session (/focus and /sessions/:id/focus)
 * Distraction-free wall-clock focus timer with Start, Pause, Resume, Complete, and Skip controls,
 * interrupted-session recovery, navigation protection, duplicate-submission prevention, and
 * cross-module sync to Calendar, Dashboard, Tasks, and Analytics.
 */
export default function FocusStudySessionPage() {
  const { id: routeSessionId } = useParams();
  const navigate = useNavigate();
  const [confirmMode, setConfirmMode] = useState(null); // 'complete' | 'skip' | 'leave' | null

  const {
    scheduledSessions,
    subjects,
    tasks,
    activeSessionRecord,
    selectedSubject,
    selectedTask,
    selectedSubjectId,
    selectedTaskId,
    sessionTitle,
    plannedMinutes,
    notes,
    timerState,
    timerSnapshot,
    wasRecovered,
    isLoading,
    loadNotice,
    isSubmitting,
    isSubmitted,
    submitSuccess,
    submitError,
    setSelectedSubjectId,
    setSelectedTaskId,
    setSessionTitle,
    setPlannedMinutes,
    updateNotes,
    selectScheduledSession,
    startSession,
    pauseSession,
    resumeSession,
    completeSession,
    skipSession,
    resetForNewAdhocSession,
    reloadContext,
  } = useFocusSession(routeSessionId || null);

  const statusBadge = getStatusBadgeConfig(timerState);
  const isTerminal = timerState === 'completed' || timerState === 'skipped';

  const subjectDisplay = selectedSubject
    ? selectedSubject.code
      ? `${selectedSubject.code} · ${selectedSubject.name}`
      : selectedSubject.name
    : activeSessionRecord?.subjectLabel || 'General Study';

  const subjectDotHex =
    selectedSubject?.colorHex || activeSessionRecord?.subjectColorHex || '#0F766E';

  const scheduledRangeText =
    activeSessionRecord?.startsAt && activeSessionRecord?.endsAt
      ? `${formatTimeHHMM(activeSessionRecord.startsAt)} – ${formatTimeHHMM(
          activeSessionRecord.endsAt
        )}`
      : 'Ad-hoc Focus';

  const timerCaption =
    timerState === 'not-started'
      ? 'Planned Duration'
      : timerState === 'completed'
        ? 'Session Complete'
        : timerState === 'skipped'
          ? 'Session Skipped'
          : timerSnapshot.isOvertime
            ? timerState === 'paused'
              ? 'Paused · Overtime Logged'
              : 'Overtime Elapsed'
            : timerState === 'paused'
              ? 'Paused · Time Remaining'
              : 'Time Remaining';

  const mainTimerReadout =
    timerState === 'not-started'
      ? formatCountdownMMSS(plannedMinutes * 60 * 1000)
      : timerState === 'completed'
        ? '00:00'
        : timerSnapshot.isOvertime
          ? `+${formatCountdownMMSS(timerSnapshot.overtimeMs)}`
          : formatCountdownMMSS(timerSnapshot.remainingMs);

  const progressPct = timerState === 'completed' ? 100 : timerSnapshot.progressPercent;

  const handleBackToCalendar = (event) => {
    if (timerState === 'active' || timerState === 'paused') {
      event.preventDefault();
      setConfirmMode('leave');
    }
  };

  const handleModalConfirm = async () => {
    if (confirmMode === 'leave') {
      if (timerState === 'active') pauseSession();
      setConfirmMode(null);
      navigate(WORKSPACE_ROUTES.CALENDAR);
      return;
    }

    const ok = confirmMode === 'complete' ? await completeSession() : await skipSession();
    if (ok) {
      setConfirmMode(null);
    }
  };

  return (
    <WorkspaceLayout
      pageTitle="Focus Timer"
      pageSubtitle="Distraction-Free Study Session"
      hideHeaderSearch
      mainClassName="max-w-2xl px-4 sm:px-6 py-8 lg:py-10 gap-6"
    >
      {/* Top Back Link & Live Lifecycle Pill Bar */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <Link
          to={WORKSPACE_ROUTES.CALENDAR}
          onClick={handleBackToCalendar}
          className="inline-flex items-center gap-1.5 font-label text-label-md text-text-secondary hover:text-primary-navy"
        >
          <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
            arrow_back
          </span>
          <span>Back to Calendar</span>
        </Link>

        {/* Live Session Lifecycle Indicator (mirrors real timer state) */}
        <div
          className="inline-flex p-1 rounded bg-surface-subtle border border-border self-start sm:self-auto"
          role="status"
          aria-label="Session lifecycle state"
        >
          {LIFECYCLE_STEPS.map((step) => {
            const isActive = step.key === timerState;
            return (
              <span
                key={step.key}
                aria-current={isActive ? 'step' : undefined}
                className={`h-8 px-2.5 rounded inline-flex items-center font-label text-label-md whitespace-nowrap ${
                  isActive
                    ? 'bg-surface text-primary-navy shadow-sm'
                    : 'text-text-secondary'
                }`}
              >
                {step.label}
              </span>
            );
          })}
        </div>
      </div>

      {/* Interrupted Session Recovery Banner */}
      {wasRecovered && (
        <div
          role="status"
          className="p-3.5 rounded-md bg-soft-teal/50 border border-primary/25 text-primary-navy flex items-center gap-2.5 font-body text-body-sm"
        >
          <span className="material-symbols-outlined text-[18px] text-primary shrink-0" aria-hidden="true">
            restore
          </span>
          <span>
            Restored your interrupted focus session ({formatElapsedHuman(timerSnapshot.elapsedMs)}{' '}
            logged). Continue whenever you are ready.
          </span>
        </div>
      )}

      {/* Honest Scheduled Session Load Notice (if /sessions/:id failed) */}
      {loadNotice && (
        <div
          role="alert"
          className="p-4 rounded-md bg-soft-amber border border-warning/35 text-on-soft-amber flex flex-col sm:flex-row sm:items-center justify-between gap-3"
        >
          <div className="flex flex-col gap-0.5">
            <span className="font-title text-title-sm text-primary-navy">{loadNotice.title}</span>
            <span className="font-body text-body-sm">{loadNotice.message}</span>
          </div>
          <button
            type="button"
            onClick={reloadContext}
            className="h-9 px-3.5 rounded bg-surface border border-border text-primary-navy font-label text-label-md shrink-0 cursor-pointer"
          >
            Retry
          </button>
        </div>
      )}

      {/* Verified Backend Save Banner */}
      {submitSuccess && (
        <div
          role="status"
          aria-live="polite"
          className="p-4 rounded-md bg-soft-green border border-success/30 text-on-soft-green flex flex-col sm:flex-row sm:items-center justify-between gap-3"
        >
          <div className="flex items-start gap-2.5">
            <span className="material-symbols-outlined text-[20px] shrink-0 mt-0.5" aria-hidden="true">
              check_circle
            </span>
            <span className="font-body text-body-sm font-medium">{submitSuccess}</span>
          </div>
          <Link
            to={WORKSPACE_ROUTES.ANALYTICS}
            className="font-label text-label-md underline shrink-0"
          >
            View Analytics
          </Link>
        </div>
      )}

      {/* Backend Persistence Error Banner (with Retry preserving elapsed time) */}
      {submitError && (
        <div
          role="alert"
          className="p-4 rounded-md bg-soft-red border border-error/30 text-on-soft-red flex flex-col sm:flex-row sm:items-center justify-between gap-3"
        >
          <div className="flex items-start gap-2.5">
            <span className="material-symbols-outlined text-[20px] text-error shrink-0 mt-0.5" aria-hidden="true">
              error
            </span>
            <div className="flex flex-col gap-0.5">
              <span className="font-title text-title-sm">{submitError.title}</span>
              <span className="font-body text-body-sm">{submitError.message}</span>
            </div>
          </div>
          <button
            type="button"
            disabled={isSubmitting}
            onClick={completeSession}
            className="h-9 px-3.5 rounded bg-surface border border-error/30 text-on-soft-red font-label text-label-md shrink-0 cursor-pointer hover:bg-soft-red"
          >
            Retry Save
          </button>
        </div>
      )}

      {/* Ad-hoc / Scheduled Session Association Setup (on /focus before starting) */}
      {!routeSessionId && timerState === 'not-started' && !isLoading && (
        <FocusSessionSetupBar
          scheduledSessions={scheduledSessions}
          subjects={subjects}
          tasks={tasks}
          activeSessionRecord={activeSessionRecord}
          selectedSubjectId={selectedSubjectId}
          selectedTaskId={selectedTaskId}
          sessionTitle={sessionTitle}
          plannedMinutes={plannedMinutes}
          onSelectScheduledSession={selectScheduledSession}
          onSelectSubject={setSelectedSubjectId}
          onSelectTask={setSelectedTaskId}
          onChangeTitle={setSessionTitle}
          onChangeDuration={setPlannedMinutes}
        />
      )}

      {/* Primary Focus Session Card */}
      {isLoading ? (
        <div
          className="bg-surface border border-border rounded-md p-8 flex flex-col gap-6 animate-pulse"
          role="status"
          aria-label="Loading focus study session"
        >
          <div className="h-6 w-48 rounded bg-surface-subtle" />
          <div className="h-9 w-3/4 rounded bg-surface-subtle" />
          <div className="h-44 rounded-md bg-surface-subtle" />
          <div className="h-10 w-64 mx-auto rounded bg-surface-subtle" />
        </div>
      ) : (
        <section
          className="bg-surface border border-border rounded-md p-6 sm:p-8 flex flex-col gap-6"
          aria-labelledby="session-task-heading"
        >
          {/* Subject & Status Header */}
          <div className="flex flex-col gap-2">
            <div className="flex flex-wrap items-center justify-between gap-2">
              {selectedSubjectId ? (
                <Link
                  to={`${WORKSPACE_ROUTES.SUBJECTS}/${encodeURIComponent(selectedSubjectId)}`}
                  className="inline-flex items-center gap-2 px-2.5 py-1 rounded-full bg-soft-teal text-primary-navy font-label text-label-md hover:opacity-90"
                >
                  <span
                    className="w-2 h-2 rounded-full shrink-0"
                    style={{ backgroundColor: subjectDotHex }}
                    aria-hidden="true"
                  />
                  <span>{subjectDisplay}</span>
                </Link>
              ) : (
                <span className="inline-flex items-center gap-2 px-2.5 py-1 rounded-full bg-soft-teal text-primary-navy font-label text-label-md">
                  <span
                    className="w-2 h-2 rounded-full shrink-0"
                    style={{ backgroundColor: subjectDotHex }}
                    aria-hidden="true"
                  />
                  <span>{subjectDisplay}</span>
                </span>
              )}

              <span id="session-status-badge" className={statusBadge.className}>
                <span className="material-symbols-outlined text-[15px]" aria-hidden="true">
                  {statusBadge.icon}
                </span>
                <span>{statusBadge.label}</span>
              </span>
            </div>

            <h1
              id="session-task-heading"
              className="font-headline text-headline-md sm:text-headline-lg text-primary-navy text-balance pt-1"
            >
              {sessionTitle || 'Focus Study Session'}
            </h1>

            {selectedTask && (
              <p className="font-body text-body-sm text-text-secondary">
                Related task:{' '}
                <Link
                  to={`${WORKSPACE_ROUTES.TASKS}/${encodeURIComponent(selectedTask.id)}`}
                  className="font-medium text-primary-navy hover:text-primary underline"
                >
                  {selectedTask.title}
                </Link>
                {selectedTask.dueDateFormatted ? ` · Due ${selectedTask.dueDateFormatted}` : ''}
              </p>
            )}
          </div>

          {/* Calm Wall-Clock Timer Block */}
          <div className="p-6 rounded-md bg-background border border-border flex flex-col items-center gap-4 text-center">
            <span id="timer-caption" className="font-label text-label-md text-text-secondary">
              {timerCaption}
            </span>
            <div
              id="timer-display"
              className="font-display text-display-lg text-primary-navy tabular-nums tracking-tight"
            >
              {mainTimerReadout}
            </div>

            {/* Subtle Progress Bar */}
            <div
              className="w-full max-w-md h-2 rounded-full bg-surface-subtle overflow-hidden"
              role="progressbar"
              aria-valuenow={progressPct}
              aria-valuemin={0}
              aria-valuemax={100}
              aria-label="Session progress"
            >
              <div
                id="timer-progress-bar"
                className={`h-full rounded-full transition-all duration-300 ${
                  timerState === 'completed' ? 'bg-success' : 'bg-primary'
                }`}
                style={{ width: `${progressPct}%` }}
              />
            </div>

            {/* Scheduled vs Planned vs Actual Elapsed Metadata */}
            <div className="w-full max-w-md grid grid-cols-3 gap-3 pt-2 border-t border-border text-center">
              <div className="flex flex-col gap-0.5">
                <span className="font-label text-label-sm text-text-secondary">Scheduled</span>
                <span className="font-body text-body-sm font-medium text-primary-navy tabular-nums">
                  {scheduledRangeText}
                </span>
              </div>
              <div className="flex flex-col gap-0.5">
                <span className="font-label text-label-sm text-text-secondary">Planned</span>
                <span className="font-body text-body-sm font-medium text-primary-navy tabular-nums">
                  {plannedMinutes} min
                </span>
              </div>
              <div className="flex flex-col gap-0.5">
                <span className="font-label text-label-sm text-text-secondary">Actual Elapsed</span>
                <span
                  id="elapsed-display"
                  className="font-body text-body-sm font-medium text-primary-navy tabular-nums"
                >
                  {formatElapsedHuman(timerSnapshot.elapsedMs)}
                </span>
              </div>
            </div>
          </div>

          {/* State-Specific Controls */}
          <div id="session-controls" className="flex flex-wrap items-center justify-center gap-3">
            {timerState === 'not-started' && (
              <>
                <button
                  id="btn-start"
                  type="button"
                  disabled={isSubmitting}
                  onClick={startSession}
                  className="h-10 px-5 rounded bg-primary text-on-primary hover:bg-primary-navy font-label text-label-lg inline-flex items-center justify-center gap-2 transition-colors duration-state-change cursor-pointer"
                >
                  <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
                    play_arrow
                  </span>
                  <span>Start Session</span>
                </button>
                {activeSessionRecord && (
                  <button
                    id="btn-skip"
                    type="button"
                    disabled={isSubmitting}
                    onClick={() => setConfirmMode('skip')}
                    className="h-10 px-4 rounded text-text-secondary hover:text-error hover:bg-soft-red font-label text-label-lg inline-flex items-center justify-center gap-1.5 transition-colors duration-state-change cursor-pointer"
                  >
                    <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
                      skip_next
                    </span>
                    <span>Skip Session</span>
                  </button>
                )}
              </>
            )}

            {timerState === 'active' && (
              <>
                <button
                  id="btn-pause"
                  type="button"
                  disabled={isSubmitting}
                  onClick={pauseSession}
                  className="h-10 px-5 rounded bg-primary-navy text-on-primary-navy hover:bg-primary font-label text-label-lg inline-flex items-center justify-center gap-2 transition-colors duration-state-change cursor-pointer"
                >
                  <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
                    pause
                  </span>
                  <span>Pause</span>
                </button>
                <button
                  id="btn-complete"
                  type="button"
                  disabled={isSubmitting || isSubmitted}
                  onClick={() => setConfirmMode('complete')}
                  className="h-10 px-4 rounded border border-border bg-surface text-primary-navy hover:bg-surface-subtle font-label text-label-lg inline-flex items-center justify-center gap-2 transition-colors duration-state-change cursor-pointer disabled:opacity-50"
                >
                  <span className="material-symbols-outlined text-[18px] text-success" aria-hidden="true">
                    check_circle
                  </span>
                  <span>Complete</span>
                </button>
                <button
                  id="btn-skip"
                  type="button"
                  disabled={isSubmitting || isSubmitted}
                  onClick={() => setConfirmMode('skip')}
                  className="h-10 px-4 rounded text-text-secondary hover:text-error hover:bg-soft-red font-label text-label-lg inline-flex items-center justify-center gap-1.5 transition-colors duration-state-change cursor-pointer disabled:opacity-50"
                >
                  <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
                    skip_next
                  </span>
                  <span>Skip Session</span>
                </button>
              </>
            )}

            {timerState === 'paused' && (
              <>
                <button
                  id="btn-resume"
                  type="button"
                  disabled={isSubmitting}
                  onClick={resumeSession}
                  className="h-10 px-5 rounded bg-primary text-on-primary hover:bg-primary-navy font-label text-label-lg inline-flex items-center justify-center gap-2 transition-colors duration-state-change cursor-pointer"
                >
                  <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
                    play_arrow
                  </span>
                  <span>Resume</span>
                </button>
                <button
                  id="btn-complete"
                  type="button"
                  disabled={isSubmitting || isSubmitted}
                  onClick={() => setConfirmMode('complete')}
                  className="h-10 px-4 rounded border border-border bg-surface text-primary-navy hover:bg-surface-subtle font-label text-label-lg inline-flex items-center justify-center gap-2 transition-colors duration-state-change cursor-pointer disabled:opacity-50"
                >
                  <span className="material-symbols-outlined text-[18px] text-success" aria-hidden="true">
                    check_circle
                  </span>
                  <span>Complete</span>
                </button>
                <button
                  id="btn-skip"
                  type="button"
                  disabled={isSubmitting || isSubmitted}
                  onClick={() => setConfirmMode('skip')}
                  className="h-10 px-4 rounded text-text-secondary hover:text-error hover:bg-soft-red font-label text-label-lg inline-flex items-center justify-center gap-1.5 transition-colors duration-state-change cursor-pointer disabled:opacity-50"
                >
                  <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
                    skip_next
                  </span>
                  <span>Skip Session</span>
                </button>
              </>
            )}

            {isTerminal && (
              <>
                <Link
                  id="btn-back-done"
                  to={WORKSPACE_ROUTES.CALENDAR}
                  className="h-10 px-5 rounded bg-primary text-on-primary hover:bg-primary-navy font-label text-label-lg inline-flex items-center justify-center gap-2 transition-colors duration-state-change"
                >
                  <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
                    event_available
                  </span>
                  <span>Return to Calendar</span>
                </Link>
                {!routeSessionId && (
                  <button
                    type="button"
                    onClick={resetForNewAdhocSession}
                    className="h-10 px-4 rounded border border-border bg-surface text-primary-navy hover:bg-surface-subtle font-label text-label-lg cursor-pointer"
                  >
                    Start Another Session
                  </button>
                )}
              </>
            )}
          </div>

          {/* Optional Session Notes / Reflection */}
          <div className="flex flex-col gap-2 pt-2 border-t border-border">
            <div className="flex items-center justify-between gap-2">
              <label htmlFor="session-notes" className="font-label text-label-md text-primary-navy">
                Session notes &amp; reflection (optional)
              </label>
              <span id="notes-saved-hint" className="font-label text-label-sm text-text-secondary">
                {isTerminal ? 'Saved with session' : 'Autosaved locally'}
              </span>
            </div>
            <textarea
              id="session-notes"
              rows={3}
              disabled={isTerminal || isSubmitting}
              value={notes}
              onChange={(e) => updateNotes(e.target.value)}
              placeholder="Jot down key takeaways, blockers, or where to pick up next..."
              className="w-full px-3.5 py-2.5 rounded border border-border bg-surface font-body text-body-sm text-on-surface placeholder:text-text-muted focus:outline-none focus:border-primary focus:ring-1 focus:ring-primary disabled:opacity-70"
            />
          </div>
        </section>
      )}

      {/* Confirmation Modal */}
      <FocusSessionConfirmModal
        mode={confirmMode}
        elapsedMs={timerSnapshot.elapsedMs}
        isScheduledSession={Boolean(activeSessionRecord?.id)}
        isSubmitting={isSubmitting}
        onCancel={() => setConfirmMode(null)}
        onConfirm={handleModalConfirm}
      />
    </WorkspaceLayout>
  );
}
