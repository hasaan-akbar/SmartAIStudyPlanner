import { Link } from 'react-router-dom';
import { WORKSPACE_ROUTES } from '../../../app/constants/routes';

export default function DashboardMetricsStrip({
  dailyGoal,
  tasksSummary,
  nextExam,
  weeklyTarget,
}) {
  return (
    <section
      aria-label="Academic overview metrics"
      className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4 items-stretch"
    >
      {/* Daily Study Goal Progress */}
      <article className="bg-surface border border-border rounded-md p-5 flex flex-col justify-between gap-3">
        <header className="flex items-center justify-between gap-2">
          <h2 className="font-title text-title-sm text-text-secondary">Daily study goal</h2>
          {dailyGoal ? (
            <span className="px-2 py-0.5 rounded-full bg-soft-teal text-primary-navy font-label text-label-md tabular-nums">
              {dailyGoal.percent}%
            </span>
          ) : (
            <span className="material-symbols-outlined text-[18px] text-text-muted" aria-hidden="true">
              schedule
            </span>
          )}
        </header>
        {dailyGoal ? (
          <div className="flex flex-col gap-2">
            <p className="font-headline text-headline-md text-primary-navy tabular-nums">
              {dailyGoal.completedHours.toFixed(1)} / {dailyGoal.targetHours.toFixed(1)} hrs
            </p>
            <div
              className="w-full h-2 rounded-full bg-surface-subtle overflow-hidden"
              role="progressbar"
              aria-valuenow={dailyGoal.percent}
              aria-valuemin={0}
              aria-valuemax={100}
              aria-label="Daily study goal progress"
            >
              <div
                className="h-full bg-primary rounded-full transition-[width] duration-surface-enter"
                style={{ width: `${dailyGoal.percent}%` }}
              />
            </div>
            <p className="font-body text-body-sm text-text-secondary tabular-nums">
              {dailyGoal.remainingHours.toFixed(1)} hrs remaining in today&apos;s plan
            </p>
          </div>
        ) : (
          <div className="flex flex-col gap-1">
            <p className="font-headline text-title-md text-primary-navy">Not configured</p>
            <Link
              to={WORKSPACE_ROUTES.AVAILABILITY}
              className="font-body text-body-sm text-primary hover:underline w-fit"
            >
              Set daily study target
            </Link>
          </div>
        )}
      </article>

      {/* Tasks Summary */}
      <article className="bg-surface border border-border rounded-md p-5 flex flex-col justify-between gap-3">
        <header className="flex items-center justify-between gap-2">
          <h2 className="font-title text-title-sm text-text-secondary">Tasks summary</h2>
          <span className="material-symbols-outlined text-[18px] text-primary" aria-hidden="true">
            fact_check
          </span>
        </header>
        <div className="flex flex-col gap-2">
          <p className="font-headline text-headline-md text-primary-navy tabular-nums">
            {tasksSummary.activeCount}{' '}
            {tasksSummary.activeCount === 1 ? 'active task' : 'active tasks'}
          </p>
          <div className="flex items-center gap-2 flex-wrap">
            {tasksSummary.overdueCount > 0 && (
              <span className="px-2 py-0.5 rounded-full bg-soft-red text-on-soft-red font-label text-label-md tabular-nums">
                {tasksSummary.overdueCount} overdue
              </span>
            )}
            <span className="px-2 py-0.5 rounded-full bg-soft-amber text-on-soft-amber font-label text-label-md tabular-nums">
              {tasksSummary.pendingCount} pending
            </span>
            <span className="px-2 py-0.5 rounded-full bg-soft-green text-on-soft-green font-label text-label-md tabular-nums">
              {tasksSummary.completedCount} done
            </span>
          </div>
        </div>
      </article>

      {/* Next Examination */}
      <article className="bg-surface border border-border rounded-md p-5 flex flex-col justify-between gap-3">
        <header className="flex items-center justify-between gap-2">
          <h2 className="font-title text-title-sm text-text-secondary">Next examination</h2>
          <span className="material-symbols-outlined text-[18px] text-warning" aria-hidden="true">
            quiz
          </span>
        </header>
        {nextExam ? (
          <div className="flex flex-col gap-1">
            <p className="font-headline text-headline-md text-primary-navy tabular-nums">
              {nextExam.dateShort || nextExam.startsAtLabel}
              {typeof nextExam.daysUntil === 'number' && (
                <>
                  {' · '}
                  {nextExam.daysUntil === 0
                    ? 'Today'
                    : nextExam.daysUntil === 1
                      ? '1 day'
                      : `${nextExam.daysUntil} days`}
                </>
              )}
            </p>
            <p className="font-body text-body-sm text-text-secondary truncate">
              {[nextExam.subjectCode, nextExam.title].filter(Boolean).join(' · ')}
            </p>
          </div>
        ) : (
          <div className="flex flex-col gap-1">
            <p className="font-headline text-title-md text-primary-navy">No upcoming exams</p>
            <Link
              to={WORKSPACE_ROUTES.EXAMS_NEW}
              className="font-body text-body-sm text-primary hover:underline w-fit"
            >
              Add an exam date
            </Link>
          </div>
        )}
      </article>

      {/* Weekly Study Target */}
      <article className="bg-surface border border-border rounded-md p-5 flex flex-col justify-between gap-3">
        <header className="flex items-center justify-between gap-2">
          <h2 className="font-title text-title-sm text-text-secondary">Weekly study target</h2>
          <span className="material-symbols-outlined text-[18px] text-success" aria-hidden="true">
            trending_up
          </span>
        </header>
        {weeklyTarget ? (
          <div className="flex flex-col gap-2">
            <p className="font-headline text-headline-md text-primary-navy tabular-nums">
              {weeklyTarget.completedHours.toFixed(1)} / {weeklyTarget.targetHours.toFixed(1)} hrs
            </p>
            <div
              className="w-full h-2 rounded-full bg-surface-subtle overflow-hidden"
              role="progressbar"
              aria-valuenow={weeklyTarget.percent}
              aria-valuemin={0}
              aria-valuemax={100}
              aria-label="Weekly study target progress"
            >
              <div
                className="h-full bg-success rounded-full transition-[width] duration-surface-enter"
                style={{ width: `${weeklyTarget.percent}%` }}
              />
            </div>
            <p className="font-body text-body-sm text-text-secondary tabular-nums">
              {weeklyTarget.percent}%
              {weeklyTarget.dateRangeLabel ? ` of ${weeklyTarget.dateRangeLabel} goal` : ' of weekly goal'}
            </p>
          </div>
        ) : (
          <div className="flex flex-col gap-1">
            <p className="font-headline text-title-md text-primary-navy">No weekly goal set</p>
            <Link
              to={WORKSPACE_ROUTES.AVAILABILITY}
              className="font-body text-body-sm text-primary hover:underline w-fit"
            >
              Configure weekly capacity
            </Link>
          </div>
        )}
      </article>
    </section>
  );
}
