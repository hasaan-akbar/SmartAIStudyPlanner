import { useState } from 'react';
import { formatTimeHHMM, toLocalDateKey } from '../../calendar/services/calendarProjection';
import { formatSessionTimeRange24h } from '../validations/planReviewUtils';

function InlineSessionTimeEditor({ session, onSave, onCancel }) {
  const [date, setDate] = useState(() => (session.startsAt ? toLocalDateKey(session.startsAt) : ''));
  const [startTime, setStartTime] = useState(() =>
    session.startsAt ? formatTimeHHMM(session.startsAt) : '09:00'
  );
  const [plannedMinutes, setPlannedMinutes] = useState(session.plannedMinutes || 60);

  const handleApply = (e) => {
    e.preventDefault();
    e.stopPropagation();
    if (!date || !startTime) return;
    onSave(session.id, { date, startTime, plannedMinutes: Number(plannedMinutes) });
    onCancel();
  };

  return (
    <div
      onClick={(e) => e.stopPropagation()}
      className="mt-2 pt-2 border-t border-border/70 flex flex-col gap-2"
    >
      <div className="grid grid-cols-3 gap-1.5">
        <label className="flex flex-col gap-0.5">
          <span className="font-label text-[10px] text-text-secondary">Date</span>
          <input
            type="date"
            value={date}
            onChange={(e) => setDate(e.target.value)}
            className="h-8 px-1.5 rounded border border-border bg-surface font-body text-[12px] text-primary-navy"
          />
        </label>
        <label className="flex flex-col gap-0.5">
          <span className="font-label text-[10px] text-text-secondary">Start</span>
          <input
            type="time"
            value={startTime}
            onChange={(e) => setStartTime(e.target.value)}
            className="h-8 px-1.5 rounded border border-border bg-surface font-body text-[12px] text-primary-navy"
          />
        </label>
        <label className="flex flex-col gap-0.5">
          <span className="font-label text-[10px] text-text-secondary">Min</span>
          <input
            type="number"
            min="15"
            max="240"
            step="15"
            value={plannedMinutes}
            onChange={(e) => setPlannedMinutes(e.target.value)}
            className="h-8 px-1.5 rounded border border-border bg-surface font-body text-[12px] text-primary-navy tabular-nums"
          />
        </label>
      </div>
      <div className="flex items-center justify-end gap-2">
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            onCancel();
          }}
          className="h-7 px-2.5 rounded border border-border bg-surface font-label text-[11px] text-text-secondary hover:text-primary-navy cursor-pointer"
        >
          Cancel
        </button>
        <button
          type="button"
          onClick={handleApply}
          className="h-7 px-2.5 rounded bg-primary text-on-primary font-label text-[11px] hover:bg-primary-navy cursor-pointer"
        >
          Apply
        </button>
      </div>
    </div>
  );
}

/**
 * Left 8-column Daily Study Schedule Timetable matching the Stitch Generated Study Plan Review layout.
 */
export default function PlanReviewTimetable({
  weeks,
  subjectLegend,
  conflictAnalysis,
  selectedSession,
  activeWeekIndex,
  isEditMode,
  hasUnsavedDraftEdits,
  isMutating,
  isReadOnly,
  onSelectWeek,
  onSelectSession,
  onEditSessionSchedule,
  onRemoveSession,
  onSaveDraftEdits,
  onResetDraftEdits,
  onDoneEditing,
}) {
  const [editingSessionId, setEditingSessionId] = useState(null);

  const legendMap = new Map(subjectLegend.map((item) => [item.key, item]));
  const safeWeekIdx = Math.min(Math.max(0, activeWeekIndex), Math.max(0, weeks.length - 1));
  const activeWeek = weeks[safeWeekIdx] || null;

  return (
    <section
      className="lg:col-span-8 bg-surface border border-border rounded-md p-5 sm:p-6 flex flex-col gap-5"
      aria-labelledby="timetable-heading"
    >
      {/* Timetable Controls & Subject Legend */}
      <div className="flex flex-col gap-4">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
          <h2 id="timetable-heading" className="font-headline text-title-md text-primary-navy">
            Daily study schedule
          </h2>

          {weeks.length > 1 && (
            <div
              className="inline-flex p-1 rounded bg-surface-subtle border border-border overflow-x-auto"
              role="tablist"
              aria-label="Planning week"
            >
              {weeks.map((wk, idx) => {
                const isSelected = idx === safeWeekIdx;
                return (
                  <button
                    key={`wk-${wk.weekIndex}`}
                    type="button"
                    role="tab"
                    aria-selected={isSelected}
                    onClick={() => onSelectWeek(idx)}
                    className={`h-8 px-2.5 rounded font-label text-label-md whitespace-nowrap transition-colors cursor-pointer ${
                      isSelected
                        ? 'bg-surface text-primary-navy shadow-sm'
                        : 'text-text-secondary hover:text-primary-navy'
                    }`}
                  >
                    {wk.label}
                  </button>
                );
              })}
            </div>
          )}
        </div>

        {/* Dynamic Subject Color Legend */}
        <div
          className="flex flex-wrap items-center gap-x-4 gap-y-2 pb-3 border-b border-border"
          aria-label="Subject color legend"
        >
          {subjectLegend.map((item) => (
            <span
              key={item.key}
              className="inline-flex items-center gap-1.5 font-label text-label-md text-primary-navy"
            >
              <span className={`w-2.5 h-2.5 rounded-full ${item.dotClass} shrink-0`} aria-hidden="true" />
              <span>{item.label}</span>
            </span>
          ))}
          <span className="inline-flex items-center gap-1.5 font-label text-label-md text-on-soft-red">
            <span className="material-symbols-outlined text-[14px] text-error shrink-0" aria-hidden="true">
              warning
            </span>
            <span>Conflict / Tight Buffer</span>
          </span>
        </div>
      </div>

      {/* Edit Schedule Mode Notice */}
      {isEditMode && !isReadOnly && (
        <div
          id="edit-mode-bar"
          className="px-3.5 py-2.5 rounded bg-soft-teal text-primary-navy flex flex-wrap items-center justify-between gap-3"
        >
          <span className="font-body text-body-sm font-medium">
            Edit Schedule mode active: adjust session times or remove individual draft blocks below.
          </span>
          <div className="flex items-center gap-3 shrink-0">
            {hasUnsavedDraftEdits && (
              <>
                <button
                  type="button"
                  disabled={isMutating}
                  onClick={() => {
                    setEditingSessionId(null);
                    onResetDraftEdits();
                  }}
                  className="font-label text-label-md text-text-secondary hover:text-primary-navy underline cursor-pointer"
                >
                  Reset edits
                </button>
                <button
                  type="button"
                  disabled={isMutating}
                  onClick={onSaveDraftEdits}
                  className="h-7 px-3 rounded bg-primary text-on-primary font-label text-label-md hover:bg-primary-navy cursor-pointer disabled:opacity-60"
                >
                  {isMutating ? 'Saving...' : 'Save Draft Edits'}
                </button>
              </>
            )}
            <button
              id="done-editing-btn"
              type="button"
              onClick={() => {
                setEditingSessionId(null);
                onDoneEditing();
              }}
              className="font-label text-label-md underline cursor-pointer"
            >
              Done editing
            </button>
          </div>
        </div>
      )}

      {/* Daily Grouped Schedule Cards */}
      {!activeWeek || activeWeek.days.length === 0 ? (
        <div className="p-8 rounded-md border border-border bg-background/40 text-center flex flex-col items-center gap-2">
          <span className="material-symbols-outlined text-[24px] text-text-secondary" aria-hidden="true">
            event_busy
          </span>
          <p className="font-title text-title-sm text-primary-navy">No sessions in this draft</p>
          <p className="font-body text-body-sm text-text-secondary max-w-sm">
            All draft study sessions have been removed or none were generated. Reset your edits or
            regenerate a new draft.
          </p>
        </div>
      ) : (
        <div className="flex flex-col gap-3">
          {activeWeek.days.map((day) => {
            const totalHrs = (day.totalMinutes / 60).toFixed(1);
            return (
              <div
                key={day.dateKey}
                className="border border-border rounded-md p-4 flex flex-col gap-3 bg-background/40"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="font-headline text-title-sm text-primary-navy">
                    {day.heading}
                  </span>
                  <span className="font-label text-label-md text-text-secondary tabular-nums">
                    {totalHrs}h scheduled
                  </span>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  {day.sessions.map((sess) => {
                    const style = legendMap.get(sess.subjectId || sess.subjectLabel) || {
                      dotClass: 'bg-primary',
                      cardClass: 'border-primary/25 bg-soft-teal/50 text-primary-navy',
                    };
                    const isSelected = selectedSession?.id === sess.id;
                    const hasHardOverlap = conflictAnalysis.hardOverlapSessionIds.has(sess.id);
                    const hasConflict = conflictAnalysis.conflictSessionIds.has(sess.id);
                    const isInlineEditing = isEditMode && editingSessionId === sess.id;

                    if (sess.isExamAnchor) {
                      return (
                        <div
                          key={sess.id}
                          onClick={() => onSelectSession(sess.id)}
                          className={`p-3 rounded border border-primary bg-surface flex flex-col gap-1.5 cursor-pointer ${
                            isSelected ? 'ring-2 ring-primary ring-offset-1' : ''
                          }`}
                        >
                          <div className="flex items-center justify-between gap-2">
                            <span className="inline-flex items-center gap-1.5 font-label text-label-md text-primary-navy">
                              <span
                                className="material-symbols-outlined text-[15px] text-primary"
                                aria-hidden="true"
                              >
                                school
                              </span>
                              <span className="truncate">Exam · {sess.title}</span>
                            </span>
                            <span className="font-label text-label-md text-primary-navy tabular-nums shrink-0">
                              {sess.plannedMinutes} min
                            </span>
                          </div>
                          <span className="font-body text-body-sm font-medium text-primary-navy">
                            Fixed Examination Block
                          </span>
                          <span className="font-body text-body-sm text-text-secondary tabular-nums">
                            {formatSessionTimeRange24h(sess.startsAt, sess.endsAt)}
                            {sess.location ? ` · ${sess.location}` : ''}
                          </span>
                        </div>
                      );
                    }

                    const cardClasses = hasConflict
                      ? 'border-error/50 bg-soft-red/70 hover:border-error text-on-soft-red'
                      : `${style.cardClass} hover:border-primary`;

                    return (
                      <div
                        key={sess.id}
                        role="button"
                        tabIndex={0}
                        onClick={() => onSelectSession(sess.id)}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter' || e.key === ' ') {
                            e.preventDefault();
                            onSelectSession(sess.id);
                          }
                        }}
                        className={`text-left p-3 rounded border transition-colors duration-state-change flex flex-col gap-1.5 cursor-pointer focus-visible:outline focus-visible:outline-2 focus-visible:outline-primary ${cardClasses} ${
                          isSelected ? 'ring-2 ring-primary ring-offset-1 shadow-xs' : ''
                        }`}
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="inline-flex items-center gap-1.5 font-label text-label-md min-w-0">
                            {hasConflict ? (
                              <span
                                className="material-symbols-outlined text-[15px] text-error shrink-0"
                                aria-hidden="true"
                              >
                                warning
                              </span>
                            ) : (
                              <span
                                className={`w-2 h-2 rounded-full ${style.dotClass} shrink-0`}
                                aria-hidden="true"
                              />
                            )}
                            <span className="truncate">{sess.subjectLabel}</span>
                          </span>
                          <span className="font-label text-label-md tabular-nums shrink-0">
                            {sess.plannedMinutes} min
                          </span>
                        </div>

                        <span className="font-body text-body-sm font-medium text-primary-navy">
                          {sess.title}
                        </span>

                        <div className="flex items-center justify-between gap-2 pt-0.5">
                          <span
                            className={`font-body text-body-sm tabular-nums ${
                              hasConflict ? 'text-on-soft-red' : 'text-text-secondary'
                            }`}
                          >
                            {formatSessionTimeRange24h(sess.startsAt, sess.endsAt)}
                          </span>
                          {hasHardOverlap ? (
                            <span className="px-1.5 py-0.5 rounded bg-surface text-error font-label text-label-sm">
                              Overlap Conflict
                            </span>
                          ) : hasConflict ? (
                            <span className="px-1.5 py-0.5 rounded bg-surface text-error font-label text-label-sm">
                              Tight Buffer
                            </span>
                          ) : sess.priorityTag ? (
                            <span className="font-label text-label-sm text-primary-navy">
                              {sess.priorityTag}
                            </span>
                          ) : null}
                        </div>

                        {isEditMode && !isReadOnly && !isInlineEditing && (
                          <div className="pt-1.5 border-t border-border/60 flex items-center justify-end gap-3">
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                setEditingSessionId(sess.id);
                              }}
                              className="font-label text-label-md text-primary hover:underline cursor-pointer"
                            >
                              Adjust time
                            </button>
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                onRemoveSession(sess.id);
                              }}
                              className="font-label text-label-md text-error hover:underline cursor-pointer"
                            >
                              Remove
                            </button>
                          </div>
                        )}

                        {isInlineEditing && (
                          <InlineSessionTimeEditor
                            key={sess.id}
                            session={sess}
                            onSave={onEditSessionSchedule}
                            onCancel={() => setEditingSessionId(null)}
                          />
                        )}
                      </div>
                    );
                  })}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </section>
  );
}
