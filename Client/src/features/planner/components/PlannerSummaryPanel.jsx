import {
  formatShortDate,
  getPriorityLabel,
} from '../validations/plannerConfigValidation';

/**
 * Right 5-column Sticky Plan Configuration Summary, Constraint Validation & Generate CTA
 * matching the Stitch Study Planner Configuration reference.
 */
export default function PlannerSummaryPanel({
  academicProfile,
  startDate,
  endDate,
  selectedSubjectCount,
  selectedTaskCount,
  selectedExamCount,
  dailyCapacityHours,
  sessionDurationMinutes,
  priorityMode,
  constraintResult,
  isGenerating,
  onGenerate,
}) {
  const { status, canGenerate, days, requiredWeeklyHours, issue } = constraintResult;

  const pillConfig =
    status === 'blocked'
      ? {
          label: 'Needs input',
          className: 'px-2.5 py-0.5 rounded-full bg-soft-red text-on-soft-red font-label text-label-md',
        }
      : status === 'warning'
        ? {
            label: 'Needs review',
            className: 'px-2.5 py-0.5 rounded-full bg-soft-amber text-on-soft-amber font-label text-label-md',
          }
        : {
            label: 'Ready',
            className: 'px-2.5 py-0.5 rounded-full bg-soft-green text-on-soft-green font-label text-label-md',
          };

  const horizonSummary =
    !Number.isNaN(days) && days >= 1
      ? `${days} ${days === 1 ? 'day' : 'days'} (${formatShortDate(startDate)} – ${formatShortDate(
          endDate
        )})`
      : 'Invalid date range';

  const capNum = Number(dailyCapacityHours);
  const capText = Number.isNaN(capNum) ? '--' : `${capNum.toFixed(1)} hrs/day`;

  return (
    <aside
      className="lg:col-span-5 bg-surface border border-border rounded-md p-6 flex flex-col gap-5 lg:sticky lg:top-24"
      aria-labelledby="summary-panel-heading"
    >
      <div className="flex items-center justify-between gap-2 pb-3 border-b border-border">
        <h2 id="summary-panel-heading" className="font-headline text-title-md text-primary-navy">
          Plan configuration summary
        </h2>
        <span id="feasibility-pill" className={pillConfig.className}>
          {pillConfig.label}
        </span>
      </div>

      <dl className="flex flex-col gap-3">
        {academicProfile && (academicProfile.program || academicProfile.semester) && (
          <div className="flex items-center justify-between gap-2">
            <dt className="font-body text-body-sm text-text-secondary">Academic profile</dt>
            <dd className="font-label text-label-md text-primary-navy text-right truncate max-w-[220px]">
              {[academicProfile.program, academicProfile.semester].filter(Boolean).join(' · ')}
            </dd>
          </div>
        )}
        <div className="flex items-center justify-between gap-2">
          <dt className="font-body text-body-sm text-text-secondary">Horizon</dt>
          <dd id="sum-horizon" className="font-label text-label-md text-primary-navy tabular-nums">
            {horizonSummary}
          </dd>
        </div>
        <div className="flex items-center justify-between gap-2">
          <dt className="font-body text-body-sm text-text-secondary">Selected subjects</dt>
          <dd id="sum-subjects" className="font-label text-label-md text-primary-navy tabular-nums">
            {selectedSubjectCount} {selectedSubjectCount === 1 ? 'course' : 'courses'} (
            {requiredWeeklyHours.toFixed(1)} hrs/wk)
          </dd>
        </div>
        <div className="flex items-center justify-between gap-2">
          <dt className="font-body text-body-sm text-text-secondary">Prioritized items</dt>
          <dd id="sum-items" className="font-label text-label-md text-primary-navy tabular-nums">
            {selectedTaskCount} {selectedTaskCount === 1 ? 'task' : 'tasks'} · {selectedExamCount}{' '}
            {selectedExamCount === 1 ? 'exam' : 'exams'}
          </dd>
        </div>
        <div className="flex items-center justify-between gap-2">
          <dt className="font-body text-body-sm text-text-secondary">Session cadence</dt>
          <dd id="sum-cadence" className="font-label text-label-md text-primary-navy tabular-nums">
            {sessionDurationMinutes} min · Max {capText}
          </dd>
        </div>
        <div className="flex items-center justify-between gap-2">
          <dt className="font-body text-body-sm text-text-secondary">Priority mode</dt>
          <dd id="sum-priority" className="font-label text-label-md text-primary-navy">
            {getPriorityLabel(priorityMode)}
          </dd>
        </div>
      </dl>

      {/* Missing Info / Infeasible Constraints Alert */}
      {issue && (
        <div
          id="constraint-alert"
          role="alert"
          className={`p-3.5 rounded flex items-start gap-2.5 ${
            issue.severity === 'error'
              ? 'bg-soft-red text-on-soft-red border border-error/25'
              : 'bg-soft-amber text-on-soft-amber border border-warning/30'
          }`}
        >
          <span
            className={`material-symbols-outlined text-[18px] shrink-0 mt-0.5 ${
              issue.severity === 'error' ? 'text-error' : 'text-warning'
            }`}
            aria-hidden="true"
          >
            {issue.severity === 'error' ? 'error' : 'warning'}
          </span>
          <div className="flex flex-col gap-0.5">
            <span id="constraint-title" className="font-label text-label-md font-semibold">
              {issue.title}
            </span>
            <span id="constraint-desc" className="font-body text-body-sm">
              {issue.description}
            </span>
          </div>
        </div>
      )}

      {/* Primary Generate CTA */}
      <button
        id="generate-plan-btn"
        type="button"
        disabled={!canGenerate || isGenerating}
        aria-busy={isGenerating}
        onClick={onGenerate}
        className="w-full inline-flex items-center justify-center gap-2 h-11 px-5 rounded bg-primary text-on-primary font-label text-label-lg hover:bg-primary-navy transition-colors duration-state-change cursor-pointer disabled:opacity-55 disabled:cursor-not-allowed"
      >
        <span
          className={`material-symbols-outlined text-[18px] ${isGenerating ? 'animate-spin' : ''}`}
          aria-hidden="true"
        >
          {isGenerating ? 'progress_activity' : 'auto_awesome'}
        </span>
        <span>{isGenerating ? 'Generating Study Plan Draft...' : 'Generate My Study Plan'}</span>
      </button>

      {/* AI Draft Explanation & Advisory Note */}
      <div className="p-3.5 rounded bg-surface-subtle border border-border flex items-start gap-2.5">
        <span
          className="material-symbols-outlined text-[18px] text-primary shrink-0 mt-0.5"
          aria-hidden="true"
        >
          info
        </span>
        <p className="font-body text-body-sm text-text-secondary text-pretty">
          AI recommendations will be presented as an editable draft and will not modify your saved
          schedules without your confirmation.
        </p>
      </div>
    </aside>
  );
}
