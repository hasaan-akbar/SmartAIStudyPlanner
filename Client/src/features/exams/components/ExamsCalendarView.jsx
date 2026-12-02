import { useMemo, useState } from 'react';
import { buildMonthCalendarGrid } from '../validations/examValidation';

/**
 * Interactive Monthly Calendar View reproducing Stitch exams_deadlines/code.html lines 326–340.
 * Dynamically supports navigating across any month (past or upcoming).
 */
export default function ExamsCalendarView({ exams, nextExam, onSelectExam }) {
  const initialDate = useMemo(() => {
    if (nextExam?.startsAt) {
      const parsed = new Date(nextExam.startsAt);
      if (!Number.isNaN(parsed.getTime())) return parsed;
    }
    return new Date();
  }, [nextExam]);

  const [cursor, setCursor] = useState({
    year: initialDate.getFullYear(),
    month: initialDate.getMonth(),
  });

  const grid = useMemo(
    () => buildMonthCalendarGrid(cursor.year, cursor.month, exams),
    [cursor.year, cursor.month, exams]
  );

  const shiftMonth = (delta) => {
    setCursor((prev) => {
      const next = new Date(prev.year, prev.month + delta, 1);
      return { year: next.getFullYear(), month: next.getMonth() };
    });
  };

  const jumpToday = () => {
    const now = new Date();
    setCursor({ year: now.getFullYear(), month: now.getMonth() });
  };

  return (
    <section
      id="exams-calendar-view"
      className="bg-surface border border-border rounded-md p-5 flex flex-col gap-4"
      aria-label={`${grid.monthLabel} exam calendar`}
    >
      <header className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <h2 className="font-headline text-title-md text-primary-navy">{grid.monthLabel}</h2>
          <span className="font-body text-body-sm text-text-secondary tabular-nums">
            {grid.monthExamCount} {grid.monthExamCount === 1 ? 'examination' : 'examinations'} marked
          </span>
        </div>

        <div className="inline-flex items-center gap-1.5">
          <button
            type="button"
            onClick={() => shiftMonth(-1)}
            aria-label="Previous month"
            className="h-8 w-8 inline-flex items-center justify-center rounded border border-border bg-surface text-text-secondary hover:bg-surface-subtle hover:text-primary-navy cursor-pointer"
          >
            <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
              chevron_left
            </span>
          </button>
          <button
            type="button"
            onClick={jumpToday}
            className="h-8 px-2.5 rounded border border-border bg-surface font-label text-label-md text-primary-navy hover:bg-surface-subtle cursor-pointer"
          >
            Today
          </button>
          <button
            type="button"
            onClick={() => shiftMonth(1)}
            aria-label="Next month"
            className="h-8 w-8 inline-flex items-center justify-center rounded border border-border bg-surface text-text-secondary hover:bg-surface-subtle hover:text-primary-navy cursor-pointer"
          >
            <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
              chevron_right
            </span>
          </button>
        </div>
      </header>

      <div className="border border-border rounded overflow-x-auto">
        <div className="min-w-[640px]">
          <div className="grid grid-cols-7 bg-surface-subtle border-b border-border text-center font-label text-label-md text-text-secondary py-2">
            <span>Mon</span>
            <span>Tue</span>
            <span>Wed</span>
            <span>Thu</span>
            <span>Fri</span>
            <span>Sat</span>
            <span>Sun</span>
          </div>

          <div
            id="calendar-grid"
            className="grid grid-cols-7 divide-x divide-y divide-border bg-surface"
          >
            {grid.cells.map((cell) =>
              cell.day === null ? (
                <div key={cell.key} className="min-h-[84px] p-2 bg-surface-subtle/50" />
              ) : (
                <div key={cell.key} className="min-h-[84px] p-2 flex flex-col gap-1">
                  <span className="font-label text-label-md text-text-secondary tabular-nums">
                    {cell.day}
                  </span>
                  {cell.exams.map((exam) => {
                    const pillClass = exam.isImminent
                      ? 'bg-soft-red text-on-soft-red'
                      : exam.isPast
                        ? 'bg-surface-subtle text-text-secondary'
                        : 'bg-soft-teal text-primary-navy';
                    return (
                      <button
                        key={exam.id}
                        type="button"
                        onClick={() => onSelectExam(exam)}
                        title={`${exam.title}${exam.location ? ` · ${exam.location}` : ''}`}
                        className={`text-left px-1.5 py-0.5 rounded text-label-md font-label truncate cursor-pointer hover:opacity-85 transition-opacity ${pillClass}`}
                      >
                        {exam.subjectLabel !== 'General' ? exam.subjectLabel : exam.title}
                      </button>
                    );
                  })}
                </div>
              )
            )}
          </div>
        </div>
      </div>
    </section>
  );
}
