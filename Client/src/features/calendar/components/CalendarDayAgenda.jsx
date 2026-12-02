import { useMemo } from 'react';
import { Link } from 'react-router-dom';
import { WORKSPACE_ROUTES } from '../../../app/constants/routes';
import { formatDayHeading, formatTimeHHMM } from '../services/calendarProjection';

/**
 * Day View & Mobile Agenda Timeline matching the Stitch Calendar reference.
 * Displays a 7-day selector strip, total scheduled hours pill, chronological event cards
 * (sessions, exams, task deadlines), and an inline NOW divider on Today.
 */
export default function CalendarDayAgenda({
  weekDays,
  selectedDayKey,
  events,
  selectedEvent,
  onSelectDay,
  onSelectEvent,
}) {
  const selectedDay = useMemo(
    () => weekDays.find((d) => d.key === selectedDayKey) || weekDays[0],
    [weekDays, selectedDayKey]
  );

  const eventCountByDay = useMemo(() => {
    const counts = new Map();
    (Array.isArray(events) ? events : []).forEach((ev) => {
      counts.set(ev.dateKey, (counts.get(ev.dateKey) || 0) + 1);
    });
    return counts;
  }, [events]);

  const dayEvents = useMemo(() => {
    return (Array.isArray(events) ? events : [])
      .filter((ev) => ev.dateKey === selectedDay?.key)
      .sort((a, b) => {
        if (a.isAllDay !== b.isAllDay) return a.isAllDay ? -1 : 1;
        return a.startMinutes - b.startMinutes;
      });
  }, [events, selectedDay]);

  const scheduledHoursLabel = useMemo(() => {
    const totalMinutes = dayEvents
      .filter((ev) => !ev.isAllDay)
      .reduce((sum, ev) => sum + (ev.durationMinutes || 0), 0);
    if (totalMinutes <= 0) return 'No timed blocks';
    const hrs = totalMinutes / 60;
    const formatted = Number.isInteger(hrs) ? `${hrs}h` : `${hrs.toFixed(1)}h`;
    return `${formatted} scheduled`;
  }, [dayEvents]);

  const nowInfo = useMemo(() => {
    const now = new Date();
    return {
      minutes: now.getHours() * 60 + now.getMinutes(),
      label: formatTimeHHMM(now),
    };
  }, []);

  const timelineItems = useMemo(() => {
    if (!selectedDay?.isToday || dayEvents.length === 0) {
      return dayEvents.map((ev) => ({ kind: 'event', event: ev }));
    }

    const items = [];
    let insertedNow = false;
    for (const ev of dayEvents) {
      if (!insertedNow && !ev.isAllDay && ev.startMinutes >= nowInfo.minutes) {
        items.push({ kind: 'now', id: 'now-divider' });
        insertedNow = true;
      }
      items.push({ kind: 'event', event: ev });
    }
    if (!insertedNow) {
      items.push({ kind: 'now', id: 'now-divider' });
    }
    return items;
  }, [dayEvents, selectedDay, nowInfo.minutes]);

  return (
    <div className="flex flex-col gap-3" aria-label="Daily schedule agenda">
      {/* 7-Day Selector Strip */}
      <div className="bg-surface rounded-md border border-border p-2 grid grid-cols-7 gap-1">
        {weekDays.map((day) => {
          const isActive = day.key === selectedDay?.key;
          const count = eventCountByDay.get(day.key) || 0;
          return (
            <button
              key={`strip-${day.key}`}
              type="button"
              onClick={() => onSelectDay(day.date)}
              aria-pressed={isActive}
              className={`flex flex-col items-center justify-center py-2 px-1 rounded transition-colors duration-state-change cursor-pointer focus-visible:outline focus-visible:outline-2 focus-visible:outline-primary ${
                isActive
                  ? 'bg-primary text-on-primary'
                  : day.isToday
                    ? 'bg-soft-teal/50 text-primary-navy hover:bg-soft-teal'
                    : 'text-text-secondary hover:bg-surface-subtle hover:text-primary-navy'
              }`}
            >
              <span className="font-label text-[11px] uppercase">{day.shortLabel[0]}</span>
              <span className="font-headline text-title-sm tabular-nums leading-tight mt-0.5">
                {day.dayNumber}
              </span>
              <span
                className={`w-1.5 h-1.5 rounded-full mt-1 ${
                  count > 0
                    ? isActive
                      ? 'bg-on-primary'
                      : 'bg-primary'
                    : 'bg-transparent'
                }`}
                aria-hidden="true"
              />
            </button>
          );
        })}
      </div>

      {/* Day Header & Chronological Timeline */}
      <div className="bg-surface rounded-md border border-border p-4 sm:p-5 flex flex-col gap-3">
        <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-border">
          <div>
            <h2 className="font-headline text-title-md text-primary-navy">
              {selectedDay ? formatDayHeading(selectedDay.date) : 'Selected Day'}
            </h2>
            <p className="font-body text-body-sm text-text-secondary mt-0.5">
              {dayEvents.length === 0
                ? 'No sessions, exams, or deadlines on this date.'
                : `${dayEvents.length} scheduled ${dayEvents.length === 1 ? 'item' : 'items'}`}
            </p>
          </div>
          <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded bg-soft-teal text-primary-navy font-label text-label-md tabular-nums">
            <span className="material-symbols-outlined text-[15px]" aria-hidden="true">
              schedule
            </span>
            {scheduledHoursLabel}
          </span>
        </div>

        {dayEvents.length === 0 ? (
          <div className="py-8 px-4 text-center flex flex-col items-center gap-3">
            <span className="w-10 h-10 rounded-full bg-surface-subtle text-text-secondary inline-flex items-center justify-center">
              <span className="material-symbols-outlined text-[22px]" aria-hidden="true">
                event_available
              </span>
            </span>
            <div>
              <p className="font-title text-title-sm text-primary-navy">This day is open</p>
              <p className="font-body text-body-sm text-text-secondary mt-1 max-w-sm">
                Add a task deadline, schedule an exam, or generate study blocks in your planner.
              </p>
            </div>
            <div className="flex flex-wrap items-center justify-center gap-2 mt-1">
              <Link
                to={WORKSPACE_ROUTES.TASKS_NEW}
                className="inline-flex items-center gap-1.5 h-8 px-3 rounded border border-border bg-surface text-primary-navy font-label text-label-md hover:bg-surface-subtle transition-colors"
              >
                <span className="material-symbols-outlined text-[16px]" aria-hidden="true">
                  add_task
                </span>
                Add Task
              </Link>
              <Link
                to={WORKSPACE_ROUTES.EXAMS_NEW}
                className="inline-flex items-center gap-1.5 h-8 px-3 rounded border border-border bg-surface text-primary-navy font-label text-label-md hover:bg-surface-subtle transition-colors"
              >
                <span className="material-symbols-outlined text-[16px]" aria-hidden="true">
                  school
                </span>
                Add Exam
              </Link>
              <Link
                to={WORKSPACE_ROUTES.PLANNER}
                className="inline-flex items-center gap-1.5 h-8 px-3 rounded bg-primary text-on-primary font-label text-label-md hover:opacity-95 transition-opacity"
              >
                <span className="material-symbols-outlined text-[16px]" aria-hidden="true">
                  auto_awesome
                </span>
                Study Planner
              </Link>
            </div>
          </div>
        ) : (
          <div className="flex flex-col gap-2.5">
            {timelineItems.map((item) => {
              if (item.kind === 'now') {
                return (
                  <div
                    key={item.id}
                    className="flex items-center gap-2 py-1"
                    aria-label={`Current time ${nowInfo.label}`}
                  >
                    <span className="px-2 py-0.5 rounded bg-error text-on-primary font-label text-[11px] tabular-nums">
                      {nowInfo.label} NOW
                    </span>
                    <span className="flex-1 h-0.5 bg-error/80" />
                  </div>
                );
              }

              const ev = item.event;
              const isSelected = selectedEvent?.id === ev.id;
              const hasConflict = ev.conflictWithIds.length > 0;
              const isExam = ev.kind === 'exam';
              const isTask = ev.kind === 'task';

              return (
                <button
                  key={`agenda-${ev.id}`}
                  type="button"
                  onClick={() => onSelectEvent(ev)}
                  className={`w-full text-left rounded-md p-3.5 border transition-all cursor-pointer focus-visible:outline focus-visible:outline-2 focus-visible:outline-primary ${
                    hasConflict
                      ? 'border-error bg-soft-red/70 text-on-soft-red'
                      : isExam
                        ? 'border-primary-navy bg-primary-navy text-on-primary-navy'
                        : 'border-border bg-surface hover:bg-surface-subtle text-primary-navy'
                  } ${isSelected ? 'ring-2 ring-primary ring-offset-1 shadow-sm' : ''}`}
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <span
                        className="w-2.5 h-2.5 rounded-full shrink-0"
                        style={{
                          backgroundColor: isExam
                            ? '#FFFFFF'
                            : ev.subjectColorHex || '#0D9488',
                        }}
                        aria-hidden="true"
                      />
                      <span
                        className={`font-label text-label-md tabular-nums ${
                          isExam
                            ? 'text-on-primary-navy/90'
                            : hasConflict
                              ? 'text-on-soft-red font-semibold'
                              : 'text-text-secondary'
                        }`}
                      >
                        {ev.timeRangeLabel}
                      </span>
                      <span
                        className={`px-2 py-0.5 rounded font-label text-[11px] ${
                          isExam
                            ? 'bg-on-primary-navy/15 text-on-primary-navy'
                            : hasConflict
                              ? 'bg-error text-on-primary'
                              : isTask
                                ? ev.cardClass
                                : 'bg-soft-teal text-primary-navy'
                        }`}
                      >
                        {hasConflict ? 'Conflict' : ev.typeLabel}
                      </span>
                    </div>

                    <span
                      className={`font-label text-label-md ${
                        isExam
                          ? 'text-on-primary-navy/85'
                          : hasConflict
                            ? 'text-on-soft-red'
                            : 'text-text-secondary'
                      }`}
                    >
                      {ev.durationLabel}
                    </span>
                  </div>

                  <p className="font-title text-title-sm mt-1.5">{ev.title}</p>

                  <div
                    className={`flex flex-wrap items-center gap-x-4 gap-y-1 mt-1.5 font-body text-body-sm ${
                      isExam
                        ? 'text-on-primary-navy/80'
                        : hasConflict
                          ? 'text-on-soft-red/90'
                          : 'text-text-secondary'
                    }`}
                  >
                    <span className="inline-flex items-center gap-1">
                      <span className="material-symbols-outlined text-[15px]" aria-hidden="true">
                        book_2
                      </span>
                      {ev.subjectLabel}
                    </span>
                    <span className="inline-flex items-center gap-1">
                      <span className="material-symbols-outlined text-[15px]" aria-hidden="true">
                        {isTask ? 'flag' : 'location_on'}
                      </span>
                      {ev.location}
                    </span>
                  </div>
                </button>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
