import { formatExamDateTime } from '../validations/examValidation';

function formatCountdownPill(daysRemaining) {
  if (daysRemaining === null || daysRemaining === undefined) {
    return { label: 'Scheduled', className: 'bg-surface-subtle text-primary-navy' };
  }
  if (daysRemaining === 0) {
    return { label: 'Today', className: 'bg-soft-red text-on-soft-red' };
  }
  if (daysRemaining === 1) {
    return { label: '1 day', className: 'bg-soft-red text-on-soft-red' };
  }
  if (daysRemaining <= 7) {
    return { label: `${daysRemaining} days`, className: 'bg-soft-red text-on-soft-red' };
  }
  if (daysRemaining <= 14) {
    return { label: `${daysRemaining} days`, className: 'bg-soft-amber text-on-soft-amber' };
  }
  return { label: `${daysRemaining} days`, className: 'bg-soft-teal text-primary-navy' };
}

/**
 * Upcoming Exams Overview Strip reproducing Stitch exams_deadlines/code.html lines 234–265.
 */
export default function ExamsOverviewStrip({ overview }) {
  const { nextExam, imminentCount, imminentSubjectsLabel, upcomingCount, pastCount, rangeLabel } =
    overview;
  const nextBadge = nextExam ? formatCountdownPill(nextExam.daysRemaining) : null;

  return (
    <section
      aria-label="Upcoming exams overview"
      className="grid grid-cols-1 sm:grid-cols-3 gap-4"
    >
      {/* Card 1: Next Examination */}
      <article className="bg-surface border border-border rounded-md p-4 flex items-center justify-between gap-3">
        <div className="flex flex-col gap-0.5 min-w-0">
          <span className="font-label text-label-md text-text-secondary">Next examination</span>
          <span className="font-headline text-title-md text-primary-navy truncate">
            {nextExam ? nextExam.title : 'No upcoming exams'}
          </span>
          <span className="font-body text-body-sm text-text-secondary tabular-nums truncate">
            {nextExam
              ? `${formatExamDateTime(nextExam.startsAt, nextExam.dateLabel)}${
                  nextExam.location ? ` · ${nextExam.location}` : ''
                }`
              : 'Add your upcoming exam dates'}
          </span>
        </div>
        {nextBadge ? (
          <span
            className={`px-2.5 py-1 rounded-full font-label text-label-md tabular-nums shrink-0 ${nextBadge.className}`}
          >
            {nextBadge.label}
          </span>
        ) : (
          <span className="w-9 h-9 rounded-full bg-surface-subtle text-text-secondary flex items-center justify-center shrink-0">
            <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
              event
            </span>
          </span>
        )}
      </article>

      {/* Card 2: Imminent (Next 14 Days) */}
      <article className="bg-surface border border-border rounded-md p-4 flex items-center justify-between gap-3">
        <div className="flex flex-col gap-0.5 min-w-0">
          <span className="font-label text-label-md text-text-secondary">
            Imminent (next 14 days)
          </span>
          <span className="font-headline text-title-md text-primary-navy tabular-nums">
            {imminentCount} {imminentCount === 1 ? 'exam scheduled' : 'exams scheduled'}
          </span>
          <span className="font-body text-body-sm text-text-secondary truncate">
            {imminentSubjectsLabel || 'No approaching deadlines'}
          </span>
        </div>
        <span className="w-9 h-9 rounded-full bg-soft-amber text-on-soft-amber flex items-center justify-center shrink-0">
          <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
            event_upcoming
          </span>
        </span>
      </article>

      {/* Card 3: Total Upcoming */}
      <article className="bg-surface border border-border rounded-md p-4 flex items-center justify-between gap-3">
        <div className="flex flex-col gap-0.5 min-w-0">
          <span className="font-label text-label-md text-text-secondary">Total upcoming</span>
          <span
            id="overview-total-exams"
            className="font-headline text-title-md text-primary-navy tabular-nums"
          >
            {upcomingCount} {upcomingCount === 1 ? 'examination' : 'examinations'}
          </span>
          <span className="font-body text-body-sm text-text-secondary truncate">
            {rangeLabel || (pastCount > 0 ? `${pastCount} past recorded` : 'No dates scheduled')}
            {rangeLabel && pastCount > 0 ? ` · ${pastCount} past` : ''}
          </span>
        </div>
        <span className="w-9 h-9 rounded-full bg-soft-teal text-primary-navy flex items-center justify-center shrink-0">
          <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
            quiz
          </span>
        </span>
      </article>
    </section>
  );
}
