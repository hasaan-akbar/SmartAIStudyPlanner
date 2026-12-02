import { useMemo } from 'react';
import {
  GRID_END_HOUR,
  GRID_START_HOUR,
  HOUR_HEIGHT_PX,
  computeTimeBlockPosition,
  getLocalTimezoneAbbreviation,
} from '../services/calendarProjection';

const HOURS = Array.from(
  { length: GRID_END_HOUR - GRID_START_HOUR },
  (_, idx) => GRID_START_HOUR + idx
);

function formatHourLabel(hour) {
  return `${String(hour).padStart(2, '0')}:00`;
}

/**
 * Desktop 7-day (Monday–Sunday) 08:00–20:00 timetable grid matching the Stitch Calendar reference.
 * Includes timezone header, Today highlight + current-time red indicator, task deadlines strip,
 * and positioned session/exam blocks with side-by-side conflict lane geometry.
 */
export default function CalendarWeekGrid({
  weekDays,
  events,
  selectedEvent,
  onSelectEvent,
  onSelectDay,
}) {
  const tzLabel = useMemo(() => getLocalTimezoneAbbreviation(), []);

  const eventsByDay = useMemo(() => {
    const map = new Map();
    weekDays.forEach((day) => {
      map.set(day.key, { deadlines: [], timed: [] });
    });
    (Array.isArray(events) ? events : []).forEach((ev) => {
      const bucket = map.get(ev.dateKey);
      if (!bucket) return;
      if (ev.isAllDay) {
        bucket.deadlines.push(ev);
      } else {
        bucket.timed.push(ev);
      }
    });
    return map;
  }, [weekDays, events]);

  const nowIndicatorTopPx = useMemo(() => {
    const now = new Date();
    const mins = now.getHours() * 60 + now.getMinutes();
    const minGrid = GRID_START_HOUR * 60;
    const maxGrid = GRID_END_HOUR * 60;
    if (mins < minGrid || mins > maxGrid) return null;
    return Math.round(((mins - minGrid) / 60) * HOUR_HEIGHT_PX);
  }, []);

  const gridHeightPx = (GRID_END_HOUR - GRID_START_HOUR) * HOUR_HEIGHT_PX;

  return (
    <div
      className="bg-surface rounded-md border border-border overflow-hidden"
      aria-label="Weekly timetable grid"
    >
      {/* Day Headers Row */}
      <div className="grid grid-cols-[64px_repeat(7,minmax(0,1fr))] border-b border-border bg-surface-subtle">
        <div
          className="px-2 py-2.5 flex items-end justify-end font-label text-label-md text-text-secondary border-r border-border"
          title="Local timezone"
        >
          {tzLabel}
        </div>
        {weekDays.map((day) => (
          <button
            key={day.key}
            type="button"
            onClick={() => onSelectDay(day.date)}
            className={`px-2 py-2.5 text-center border-r last:border-r-0 border-border transition-colors duration-state-change cursor-pointer focus-visible:outline focus-visible:outline-2 focus-visible:outline-primary ${
              day.isToday
                ? 'bg-soft-teal/40 hover:bg-soft-teal/60'
                : 'hover:bg-surface'
            }`}
          >
            <div
              className={`font-label text-label-md ${
                day.isToday ? 'text-primary font-semibold' : 'text-text-secondary'
              }`}
            >
              {day.isToday ? `${day.shortLabel} · TODAY` : day.shortLabel}
            </div>
            {day.isToday ? (
              <div className="inline-flex items-center justify-center w-7 h-7 rounded-full bg-primary text-on-primary font-headline text-title-sm tabular-nums mt-0.5">
                {day.dayNumber}
              </div>
            ) : (
              <div className="font-headline text-title-sm text-primary-navy tabular-nums mt-0.5">
                {day.dayNumber}
              </div>
            )}
          </button>
        ))}
      </div>

      {/* All-day / Task Deadlines Strip */}
      <div className="grid grid-cols-[64px_repeat(7,minmax(0,1fr))] border-b border-border bg-surface text-label-md">
        <div className="px-2 py-2 flex items-center justify-end font-label text-text-secondary border-r border-border">
          Due
        </div>
        {weekDays.map((day) => {
          const dayDeadlines = eventsByDay.get(day.key)?.deadlines || [];
          return (
            <div
              key={`due-${day.key}`}
              className={`p-1.5 border-r last:border-r-0 border-border flex flex-col gap-1 min-h-[34px] ${
                day.isToday ? 'bg-soft-teal/15' : ''
              }`}
            >
              {dayDeadlines.map((taskEv) => {
                const isSelected = selectedEvent?.id === taskEv.id;
                return (
                  <button
                    key={taskEv.id}
                    type="button"
                    onClick={() => onSelectEvent(taskEv)}
                    title={`${taskEv.title} (${taskEv.timeRangeLabel})`}
                    className={`w-full text-left px-1.5 py-0.5 rounded font-label text-[11px] truncate inline-flex items-center gap-1 transition-all cursor-pointer focus-visible:outline focus-visible:outline-2 focus-visible:outline-primary ${
                      taskEv.cardClass
                    } ${isSelected ? 'ring-2 ring-primary ring-offset-1' : 'hover:opacity-90'}`}
                  >
                    <span
                      className="material-symbols-outlined text-[12px] shrink-0"
                      aria-hidden="true"
                    >
                      flag
                    </span>
                    <span className="truncate">{taskEv.shortTitle}</span>
                  </button>
                );
              })}
            </div>
          );
        })}
      </div>

      {/* Time Grid Body (08:00 – 20:00) */}
      <div
        className="grid grid-cols-[64px_repeat(7,minmax(0,1fr))] relative"
        style={{ height: `${gridHeightPx}px` }}
      >
        {/* Time Axis Column */}
        <div className="border-r border-border relative select-none">
          {HOURS.map((hour) => (
            <div
              key={hour}
              className="h-16 pr-2 pt-1 text-right font-label text-label-md text-text-secondary tabular-nums"
            >
              {formatHourLabel(hour)}
            </div>
          ))}
        </div>

        {/* 7 Day Columns */}
        {weekDays.map((day) => {
          const timedEvents = eventsByDay.get(day.key)?.timed || [];
          return (
            <div
              key={`col-${day.key}`}
              className={`relative border-r last:border-r-0 border-border ${
                day.isToday ? 'bg-soft-teal/15' : ''
              }`}
            >
              {/* Hourly horizontal divider lines */}
              <div className="pointer-events-none absolute inset-0 flex flex-col" aria-hidden="true">
                {HOURS.map((hour) => (
                  <div
                    key={`line-${day.key}-${hour}`}
                    className="h-16 border-b border-border/60"
                  />
                ))}
              </div>

              {/* Current-time red indicator bar on Today */}
              {day.isToday && nowIndicatorTopPx !== null && (
                <div
                  className="pointer-events-none absolute left-0 right-0 z-20 flex items-center"
                  style={{ top: `${nowIndicatorTopPx}px` }}
                  aria-hidden="true"
                >
                  <span className="w-2 h-2 rounded-full bg-error -ml-1 shrink-0" />
                  <span className="flex-1 h-0.5 bg-error" />
                </div>
              )}

              {/* Timed Study Sessions & Examinations */}
              {timedEvents.map((ev) => {
                const { topPx, heightPx } = computeTimeBlockPosition(
                  ev.startMinutes,
                  ev.endMinutes
                );
                const isSelected = selectedEvent?.id === ev.id;
                const hasConflict = ev.conflictWithIds.length > 0;
                const isExam = ev.kind === 'exam';
                const isCompleted = ev.status === 'completed';

                const style = {
                  top: `${topPx}px`,
                  height: `${heightPx}px`,
                };

                if (hasConflict && ev.laneCount > 1) {
                  const widthPct = 100 / ev.laneCount;
                  const leftPct = ev.laneIndex * widthPct;
                  style.left = `calc(${leftPct}% + 3px)`;
                  style.width = `calc(${widthPct}% - 5px)`;
                } else {
                  style.left = '4px';
                  style.right = '4px';
                }

                const visualClasses = hasConflict
                  ? 'border border-error bg-soft-red text-on-soft-red'
                  : isExam
                    ? 'border border-primary-navy bg-primary-navy text-on-primary-navy'
                    : `border ${ev.cardClass}`;

                return (
                  <button
                    key={ev.id}
                    type="button"
                    onClick={() => onSelectEvent(ev)}
                    style={style}
                    title={`${ev.title} (${ev.timeRangeLabel})`}
                    className={`absolute rounded p-1.5 text-left overflow-hidden flex flex-col justify-start transition-shadow cursor-pointer focus-visible:outline focus-visible:outline-2 focus-visible:outline-primary ${visualClasses} ${
                      isCompleted ? 'opacity-75' : ''
                    } ${
                      isSelected
                        ? 'ring-2 ring-primary ring-offset-1 shadow-sm z-20'
                        : 'hover:shadow-sm z-10'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-1 w-full">
                      <span
                        className={`font-label text-[10px] tabular-nums truncate ${
                          isExam
                            ? 'text-on-primary-navy/90'
                            : hasConflict
                              ? 'text-on-soft-red font-semibold'
                              : 'text-text-secondary'
                        }`}
                      >
                        {ev.timeRangeLabel}
                      </span>
                      {hasConflict ? (
                        <span
                          className="material-symbols-outlined text-[13px] text-error shrink-0"
                          aria-label="Scheduling conflict"
                        >
                          warning
                        </span>
                      ) : isExam ? (
                        <span
                          className="material-symbols-outlined text-[13px] text-on-primary-navy shrink-0"
                          aria-hidden="true"
                        >
                          school
                        </span>
                      ) : isCompleted ? (
                        <span
                          className="material-symbols-outlined text-[13px] text-success shrink-0"
                          aria-label="Completed"
                        >
                          check_circle
                        </span>
                      ) : null}
                    </div>

                    <span className="font-label text-[11px] font-semibold leading-tight truncate mt-0.5">
                      {ev.shortTitle}
                    </span>

                    {heightPx >= 64 && (
                      <span
                        className={`font-body text-[10px] truncate mt-0.5 ${
                          isExam
                            ? 'text-on-primary-navy/80'
                            : hasConflict
                              ? 'text-on-soft-red/85'
                              : 'text-text-secondary'
                        }`}
                      >
                        {isExam ? ev.location : ev.subjectLabel}
                      </span>
                    )}
                  </button>
                );
              })}
            </div>
          );
        })}
      </div>
    </div>
  );
}
