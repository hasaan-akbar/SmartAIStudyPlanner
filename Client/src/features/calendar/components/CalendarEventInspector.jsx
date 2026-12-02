import { useState } from 'react';
import { Link } from 'react-router-dom';
import { WORKSPACE_ROUTES } from '../../../app/constants/routes';
import { formatTimeHHMM } from '../services/calendarProjection';

function RescheduleSessionForm({ event, isMutating, onSubmit, onCancel }) {
  const [newDate, setNewDate] = useState(event.dateKey || '');
  const [newStartTime, setNewStartTime] = useState(formatTimeHHMM(event.startDate) || '09:00');
  const [localError, setLocalError] = useState('');

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!newDate || !newStartTime) {
      setLocalError('Please choose both a date and start time.');
      return;
    }
    setLocalError('');
    const ok = await onSubmit(event, { newDate, newStartTime });
    if (ok) {
      onCancel();
    }
  };

  return (
    <form
      onSubmit={handleSubmit}
      className="rounded border border-border bg-surface-subtle p-3 flex flex-col gap-3"
    >
      <div className="flex items-center justify-between">
        <span className="font-label text-label-md text-primary-navy font-semibold">
          Reschedule session
        </span>
        <span className="font-body text-[11px] text-text-secondary">
          Keeps {event.durationLabel} duration
        </span>
      </div>

      <div className="grid grid-cols-2 gap-2.5">
        <label className="flex flex-col gap-1">
          <span className="font-label text-[11px] text-text-secondary">New Date</span>
          <input
            type="date"
            required
            value={newDate}
            onChange={(e) => setNewDate(e.target.value)}
            className="h-9 px-2.5 rounded border border-border bg-surface font-body text-body-sm text-on-surface focus:outline-none focus:border-primary focus:ring-1 focus:ring-primary"
          />
        </label>
        <label className="flex flex-col gap-1">
          <span className="font-label text-[11px] text-text-secondary">Start Time</span>
          <input
            type="time"
            required
            value={newStartTime}
            onChange={(e) => setNewStartTime(e.target.value)}
            className="h-9 px-2.5 rounded border border-border bg-surface font-body text-body-sm text-on-surface focus:outline-none focus:border-primary focus:ring-1 focus:ring-primary"
          />
        </label>
      </div>

      {localError && (
        <p className="font-body text-body-sm text-error" role="alert">
          {localError}
        </p>
      )}

      <div className="flex items-center justify-end gap-2">
        <button
          type="button"
          onClick={onCancel}
          disabled={isMutating}
          className="h-8 px-3 rounded border border-border bg-surface font-label text-label-md text-text-secondary hover:text-primary-navy hover:bg-surface cursor-pointer disabled:opacity-50"
        >
          Cancel
        </button>
        <button
          type="submit"
          disabled={isMutating}
          className="h-8 px-3 rounded bg-primary text-on-primary font-label text-label-md hover:opacity-95 cursor-pointer disabled:opacity-60"
        >
          {isMutating ? 'Saving...' : 'Save Time'}
        </button>
      </div>
    </form>
  );
}

/**
 * Right 4-column Event Details Inspector + Scheduling Conflicts Summary
 * matching the Stitch Calendar / Timetable reference.
 */
export default function CalendarEventInspector({
  selectedEvent,
  weekConflicts,
  isMutating,
  actionFeedback,
  onClearFeedback,
  onCompleteEvent,
  onRescheduleSession,
  onInspectConflict,
}) {
  const [rescheduleEventId, setRescheduleEventId] = useState(null);

  const isRescheduling = Boolean(
    selectedEvent && selectedEvent.kind === 'session' && rescheduleEventId === selectedEvent.id
  );

  const typeBadgeClass = !selectedEvent
    ? ''
    : selectedEvent.kind === 'exam'
      ? 'bg-primary-navy text-on-primary-navy'
      : selectedEvent.kind === 'task'
        ? selectedEvent.isOverdue
          ? 'bg-soft-red text-on-soft-red'
          : 'bg-soft-amber text-on-soft-amber'
        : 'bg-soft-teal text-primary-navy';

  return (
    <aside className="lg:col-span-4 flex flex-col gap-5" aria-label="Event details and conflicts">
      {/* Event Details Inspector Card */}
      <section className="bg-surface rounded-md border border-border p-5 flex flex-col gap-4">
        <div className="flex items-center justify-between gap-2 pb-3 border-b border-border">
          <h2 className="font-headline text-title-sm text-primary-navy">Event details</h2>
          {selectedEvent && (
            <span className={`px-2 py-0.5 rounded font-label text-label-md ${typeBadgeClass}`}>
              {selectedEvent.typeLabel}
            </span>
          )}
        </div>

        {!selectedEvent ? (
          <div className="py-6 text-center flex flex-col items-center gap-2">
            <span className="w-10 h-10 rounded-full bg-surface-subtle text-text-secondary inline-flex items-center justify-center">
              <span className="material-symbols-outlined text-[20px]" aria-hidden="true">
                touch_app
              </span>
            </span>
            <p className="font-body text-body-sm text-text-secondary max-w-[240px]">
              Select any study session, examination, or task deadline to inspect details and quick actions.
            </p>
          </div>
        ) : (
          <>
            {/* Subject & Title */}
            <div className="flex flex-col gap-1.5">
              <div className="flex items-center gap-2">
                <span
                  className="w-2.5 h-2.5 rounded-full shrink-0"
                  style={{ backgroundColor: selectedEvent.subjectColorHex || '#0D9488' }}
                  aria-hidden="true"
                />
                {selectedEvent.subjectId ? (
                  <Link
                    to={`${WORKSPACE_ROUTES.SUBJECTS}/${encodeURIComponent(selectedEvent.subjectId)}`}
                    className="font-label text-label-md text-primary hover:underline truncate"
                  >
                    {selectedEvent.subjectLabel}
                  </Link>
                ) : (
                  <span className="font-label text-label-md text-text-secondary truncate">
                    {selectedEvent.subjectLabel}
                  </span>
                )}
              </div>
              <h3 className="font-headline text-title-md text-primary-navy leading-snug">
                {selectedEvent.title}
              </h3>
            </div>

            {/* 2x2 Metadata Definition List */}
            <dl className="grid grid-cols-2 gap-3 pt-1">
              <div className="flex flex-col gap-0.5">
                <dt className="font-label text-[11px] text-text-secondary uppercase tracking-wide">
                  Date &amp; Time
                </dt>
                <dd className="font-label text-label-md text-primary-navy tabular-nums">
                  {selectedEvent.dateTimeLabel}
                </dd>
              </div>
              <div className="flex flex-col gap-0.5">
                <dt className="font-label text-[11px] text-text-secondary uppercase tracking-wide">
                  Duration
                </dt>
                <dd className="font-label text-label-md text-primary-navy tabular-nums">
                  {selectedEvent.durationLabel}
                </dd>
              </div>
              <div className="flex flex-col gap-0.5">
                <dt className="font-label text-[11px] text-text-secondary uppercase tracking-wide">
                  Status
                </dt>
                <dd className="font-label text-label-md text-primary-navy">
                  {selectedEvent.statusLabel}
                </dd>
              </div>
              <div className="flex flex-col gap-0.5">
                <dt className="font-label text-[11px] text-text-secondary uppercase tracking-wide">
                  Location
                </dt>
                <dd className="font-label text-label-md text-primary-navy truncate">
                  {selectedEvent.location}
                </dd>
              </div>
            </dl>

            {/* Optional Notes */}
            {selectedEvent.notes && (
              <div className="rounded bg-surface-subtle border border-border/70 p-3">
                <span className="block font-label text-[11px] text-text-secondary uppercase tracking-wide mb-1">
                  Notes
                </span>
                <p className="font-body text-body-sm text-on-surface leading-relaxed">
                  {selectedEvent.notes}
                </p>
              </div>
            )}

            {/* Conditional Conflict Warning Box (SRS BR-04) */}
            {selectedEvent.conflictText && (
              <div
                role="alert"
                className="rounded bg-soft-red border border-error/30 p-3 flex items-start gap-2.5"
              >
                <span
                  className="material-symbols-outlined text-[18px] text-error shrink-0 mt-0.5"
                  aria-hidden="true"
                >
                  warning
                </span>
                <div className="flex flex-col gap-0.5">
                  <span className="font-label text-label-md font-semibold text-on-soft-red">
                    Scheduling overlap detected
                  </span>
                  <p className="font-body text-body-sm text-on-soft-red/90">
                    {selectedEvent.conflictText}
                  </p>
                </div>
              </div>
            )}

            {/* Action Feedback Banner */}
            {actionFeedback && (
              <div
                role="status"
                className={`rounded p-2.5 flex items-start justify-between gap-2 font-body text-body-sm border ${
                  actionFeedback.type === 'error'
                    ? 'bg-soft-red border-error/30 text-on-soft-red'
                    : 'bg-soft-green border-success/30 text-on-soft-green'
                }`}
              >
                <span>{actionFeedback.message}</span>
                <button
                  type="button"
                  onClick={onClearFeedback}
                  aria-label="Dismiss notification"
                  className="shrink-0 opacity-75 hover:opacity-100 cursor-pointer"
                >
                  <span className="material-symbols-outlined text-[16px]" aria-hidden="true">
                    close
                  </span>
                </button>
              </div>
            )}

            {/* Inline Quick Reschedule Form (Sessions) */}
            {isRescheduling && (
              <RescheduleSessionForm
                key={selectedEvent.id}
                event={selectedEvent}
                isMutating={isMutating}
                onSubmit={onRescheduleSession}
                onCancel={() => setRescheduleEventId(null)}
              />
            )}

            {/* Context-Aware Quick Actions */}
            <div className="flex flex-col gap-2 pt-2 border-t border-border">
              {selectedEvent.kind === 'session' && (
                <>
                  <Link
                    to={selectedEvent.route}
                    className="w-full h-10 px-4 rounded bg-primary text-on-primary font-label text-label-lg inline-flex items-center justify-center gap-2 hover:opacity-95 transition-opacity focus-visible:outline focus-visible:outline-2 focus-visible:outline-primary"
                  >
                    <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
                      play_arrow
                    </span>
                    Start Focus Session
                  </Link>
                  <div className="grid grid-cols-2 gap-2">
                    <button
                      type="button"
                      disabled={isMutating || selectedEvent.status === 'completed'}
                      onClick={() => onCompleteEvent(selectedEvent)}
                      className="h-9 px-3 rounded border border-border bg-surface text-primary-navy font-label text-label-md inline-flex items-center justify-center gap-1.5 hover:bg-surface-subtle transition-colors cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
                    >
                      <span className="material-symbols-outlined text-[16px]" aria-hidden="true">
                        check_circle
                      </span>
                      {selectedEvent.status === 'completed' ? 'Completed' : 'Complete'}
                    </button>
                    <button
                      type="button"
                      disabled={isMutating}
                      onClick={() =>
                        setRescheduleEventId((prev) =>
                          prev === selectedEvent.id ? null : selectedEvent.id
                        )
                      }
                      className="h-9 px-3 rounded border border-border bg-surface text-primary-navy font-label text-label-md inline-flex items-center justify-center gap-1.5 hover:bg-surface-subtle transition-colors cursor-pointer disabled:opacity-50"
                    >
                      <span className="material-symbols-outlined text-[16px]" aria-hidden="true">
                        event_repeat
                      </span>
                      {isRescheduling ? 'Close' : 'Reschedule'}
                    </button>
                  </div>
                </>
              )}

              {selectedEvent.kind === 'exam' && (
                <>
                  <Link
                    to={selectedEvent.route}
                    className="w-full h-10 px-4 rounded bg-primary-navy text-on-primary-navy font-label text-label-lg inline-flex items-center justify-center gap-2 hover:opacity-95 transition-opacity"
                  >
                    <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
                      edit_calendar
                    </span>
                    Edit Exam Details
                  </Link>
                  <Link
                    to={WORKSPACE_ROUTES.EXAMS}
                    className="w-full h-9 px-3 rounded border border-border bg-surface text-primary-navy font-label text-label-md inline-flex items-center justify-center gap-1.5 hover:bg-surface-subtle transition-colors"
                  >
                    <span className="material-symbols-outlined text-[16px]" aria-hidden="true">
                      school
                    </span>
                    View All Exams
                  </Link>
                </>
              )}

              {selectedEvent.kind === 'task' && (
                <>
                  <Link
                    to={selectedEvent.route}
                    className="w-full h-10 px-4 rounded bg-primary text-on-primary font-label text-label-lg inline-flex items-center justify-center gap-2 hover:opacity-95 transition-opacity"
                  >
                    <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
                      open_in_new
                    </span>
                    Open Task Details
                  </Link>
                  <div className="grid grid-cols-2 gap-2">
                    <button
                      type="button"
                      disabled={isMutating}
                      onClick={() => onCompleteEvent(selectedEvent)}
                      className="h-9 px-3 rounded border border-border bg-surface text-primary-navy font-label text-label-md inline-flex items-center justify-center gap-1.5 hover:bg-surface-subtle transition-colors cursor-pointer disabled:opacity-50"
                    >
                      <span className="material-symbols-outlined text-[16px]" aria-hidden="true">
                        {selectedEvent.isCompleted ? 'undo' : 'check_circle'}
                      </span>
                      {selectedEvent.isCompleted ? 'Reopen' : 'Complete'}
                    </button>
                    <Link
                      to={`${WORKSPACE_ROUTES.TASKS}/${encodeURIComponent(
                        selectedEvent.sourceId
                      )}/edit`}
                      className="h-9 px-3 rounded border border-border bg-surface text-primary-navy font-label text-label-md inline-flex items-center justify-center gap-1.5 hover:bg-surface-subtle transition-colors"
                    >
                      <span className="material-symbols-outlined text-[16px]" aria-hidden="true">
                        edit
                      </span>
                      Edit Task
                    </Link>
                  </div>
                </>
              )}
            </div>
          </>
        )}
      </section>

      {/* Scheduling Conflicts Summary Card */}
      <section className="bg-surface rounded-md border border-border p-5 flex flex-col gap-3">
        <div className="flex items-center justify-between gap-2">
          <h2 className="font-headline text-title-sm text-primary-navy">Scheduling conflicts</h2>
          {weekConflicts.length === 0 ? (
            <span className="px-2 py-0.5 rounded bg-soft-green text-on-soft-green font-label text-label-md tabular-nums">
              0 active
            </span>
          ) : (
            <span className="px-2 py-0.5 rounded bg-soft-red text-on-soft-red font-label text-label-md tabular-nums">
              {weekConflicts.length} {weekConflicts.length === 1 ? 'overlap' : 'overlaps'}
            </span>
          )}
        </div>

        {weekConflicts.length === 0 ? (
          <p className="font-body text-body-sm text-text-secondary">
            No overlapping study sessions or exams detected in this week.
          </p>
        ) : (
          <div className="flex flex-col gap-2.5">
            {weekConflicts.map((conflict) => (
              <div
                key={conflict.id}
                className="rounded bg-soft-red/60 border border-error/25 p-3 flex flex-col gap-2"
              >
                <div className="flex items-start gap-2">
                  <span
                    className="material-symbols-outlined text-[16px] text-error shrink-0 mt-0.5"
                    aria-hidden="true"
                  >
                    warning
                  </span>
                  <div className="min-w-0">
                    <p className="font-label text-label-md text-on-soft-red font-semibold leading-snug">
                      {conflict.firstEvent.title} &amp; {conflict.secondEvent.title}
                    </p>
                    <p className="font-body text-[12px] text-on-soft-red/85 mt-0.5 tabular-nums">
                      {conflict.dateTimeSummary} · {conflict.overlapMinutes} min overlap
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => onInspectConflict(conflict)}
                  className="self-start h-7 px-2.5 rounded bg-surface border border-error/30 font-label text-[12px] text-on-soft-red hover:bg-soft-red transition-colors cursor-pointer"
                >
                  Inspect conflict
                </button>
              </div>
            ))}
          </div>
        )}
      </section>
    </aside>
  );
}
