import { Link } from 'react-router-dom';
import { WORKSPACE_ROUTES } from '../../../app/constants/routes';
import {
  HORIZON_PRESET_OPTIONS,
  PLANNER_PRIORITY_OPTIONS,
  PLANNER_SESSION_DURATION_OPTIONS,
  formatShortDate,
} from '../validations/plannerConfigValidation';

function formatTaskDueBadge(task) {
  if (task.isOverdue) {
    return {
      label: 'Overdue',
      className: 'px-2 py-0.5 rounded-full bg-soft-red text-on-soft-red font-label text-label-md shrink-0',
    };
  }
  const iso = task.dueAt ? String(task.dueAt).slice(0, 10) : '';
  return {
    label: iso ? `Due ${formatShortDate(iso)}` : 'No due date',
    className: 'font-body text-body-sm text-text-secondary tabular-nums shrink-0',
  };
}

function formatExamCountdownBadge(exam) {
  const iso = exam.startsAt ? String(exam.startsAt).slice(0, 10) : '';
  const days = typeof exam.daysRemaining === 'number' ? exam.daysRemaining : null;
  const datePart = iso ? formatShortDate(iso) : 'TBD';
  const label = days !== null ? `${datePart} · ${days}d` : datePart;
  const isUrgent = days !== null && days <= 7;
  return {
    label,
    className: isUrgent
      ? 'px-2 py-0.5 rounded-full bg-soft-red text-on-soft-red font-label text-label-md shrink-0 tabular-nums'
      : 'px-2 py-0.5 rounded-full bg-soft-amber text-on-soft-amber font-label text-label-md shrink-0 tabular-nums',
  };
}

/**
 * Left 7-column Study Planner Configuration inputs matching the 4 numbered Stitch cards.
 */
export default function PlannerConfigInputs({
  subjects,
  tasks,
  exams,
  availabilitySummary,
  horizonPreset,
  startDate,
  endDate,
  selectedSubjectIds,
  selectedTaskIds,
  selectedExamIds,
  dailyCapacityHours,
  sessionDurationMinutes,
  priorityMode,
  isGenerating,
  onSelectHorizonPreset,
  onStartDateChange,
  onEndDateChange,
  onToggleSubject,
  onToggleAllSubjects,
  onToggleTask,
  onToggleExam,
  onDailyCapacityChange,
  onSessionDurationChange,
  onPriorityModeChange,
}) {
  const selectedSubjectSet = new Set(selectedSubjectIds.map(String));
  const selectedTaskSet = new Set(selectedTaskIds.map(String));
  const selectedExamSet = new Set(selectedExamIds.map(String));

  const anySubjectSelected = selectedSubjectIds.length > 0;

  return (
    <div className="lg:col-span-7 flex flex-col gap-6">
      {/* 1. Planning Horizon & Dates */}
      <section
        className="bg-surface border border-border rounded-md p-6 flex flex-col gap-4"
        aria-labelledby="horizon-heading"
      >
        <h2 id="horizon-heading" className="font-headline text-title-md text-primary-navy">
          1. Planning horizon &amp; dates
        </h2>

        <div className="grid grid-cols-3 gap-2" role="radiogroup" aria-label="Planning horizon">
          {HORIZON_PRESET_OPTIONS.map((opt) => {
            const isSelected = horizonPreset === opt.value;
            return (
              <label
                key={opt.value}
                className={`min-w-0 flex items-center justify-center h-10 px-2 rounded border cursor-pointer transition-colors duration-state-change ${
                  isSelected
                    ? 'border-primary bg-soft-teal/40'
                    : 'border-border bg-surface hover:border-primary'
                }`}
              >
                <input
                  type="radio"
                  name="horizon"
                  value={opt.value}
                  disabled={isGenerating}
                  checked={isSelected}
                  onChange={() => onSelectHorizonPreset(opt.value)}
                  className="sr-only"
                />
                <span
                  className={`font-label text-label-md truncate ${
                    isSelected ? 'text-primary-navy' : 'text-on-surface'
                  }`}
                >
                  {opt.label}
                </span>
              </label>
            );
          })}
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div className="flex flex-col gap-1.5">
            <label htmlFor="plan-start" className="font-label text-label-md text-on-surface">
              Start date
            </label>
            <input
              id="plan-start"
              type="date"
              disabled={isGenerating}
              value={startDate}
              onChange={(event) => onStartDateChange(event.target.value)}
              className="w-full h-10 px-3 rounded border border-border bg-surface font-body text-body-md text-on-surface tabular-nums focus:outline-none focus:border-primary focus:ring-1 focus:ring-primary"
            />
          </div>
          <div className="flex flex-col gap-1.5">
            <label htmlFor="plan-end" className="font-label text-label-md text-on-surface">
              End date
            </label>
            <input
              id="plan-end"
              type="date"
              disabled={isGenerating}
              value={endDate}
              onChange={(event) => onEndDateChange(event.target.value)}
              className="w-full h-10 px-3 rounded border border-border bg-surface font-body text-body-md text-on-surface tabular-nums focus:outline-none focus:border-primary focus:ring-1 focus:ring-primary"
            />
          </div>
        </div>
      </section>

      {/* 2. Subjects to Include */}
      <section
        className="bg-surface border border-border rounded-md p-6 flex flex-col gap-4"
        aria-labelledby="subjects-select-heading"
      >
        <div className="flex items-center justify-between gap-2">
          <h2 id="subjects-select-heading" className="font-headline text-title-md text-primary-navy">
            2. Subjects to include
          </h2>
          {subjects.length > 0 && (
            <button
              id="toggle-all-subjects"
              type="button"
              disabled={isGenerating}
              onClick={onToggleAllSubjects}
              className="font-label text-label-md text-primary hover:text-primary-navy cursor-pointer disabled:opacity-50"
            >
              {anySubjectSelected ? 'Deselect all' : 'Select all'}
            </button>
          )}
        </div>

        {subjects.length === 0 ? (
          <div className="p-4 rounded bg-background border border-border flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <p className="font-body text-body-sm text-text-secondary">
              No active subjects found in your academic profile yet. Add at least one subject so the
              planner knows what to schedule.
            </p>
            <Link
              to={WORKSPACE_ROUTES.SUBJECTS_NEW}
              className="h-9 px-3.5 rounded bg-primary text-on-primary font-label text-label-md inline-flex items-center gap-1.5 shrink-0 hover:opacity-95"
            >
              <span className="material-symbols-outlined text-[16px]" aria-hidden="true">
                add
              </span>
              Add Subject
            </Link>
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            {subjects.map((subj) => {
              const id = String(subj.id);
              const checked = selectedSubjectSet.has(id);
              const hours = Number(subj.weeklyTargetHours ?? (subj.targetMinutes || 0) / 60) || 0;
              const label = subj.code ? `${subj.code} · ${subj.name}` : subj.name;

              return (
                <label
                  key={id}
                  className={`flex items-center justify-between gap-2 p-3 rounded border cursor-pointer transition-colors ${
                    checked
                      ? 'border-primary/50 bg-soft-teal/20'
                      : 'border-border bg-background/50 hover:border-primary'
                  }`}
                >
                  <span className="flex items-center gap-2.5 min-w-0">
                    <input
                      type="checkbox"
                      disabled={isGenerating}
                      checked={checked}
                      onChange={() => onToggleSubject(id)}
                      className="rounded border-border text-primary accent-primary focus:ring-primary"
                    />
                    <span className="font-body text-body-sm text-primary-navy truncate">
                      {label}
                    </span>
                  </span>
                  <span className="font-label text-label-md text-text-secondary tabular-nums shrink-0">
                    {hours.toFixed(1)}h/wk
                  </span>
                </label>
              );
            })}
          </div>
        )}
      </section>

      {/* 3. Tasks & Upcoming Exams to Prioritize */}
      <section
        className="bg-surface border border-border rounded-md p-6 flex flex-col gap-5"
        aria-labelledby="tasks-exams-heading"
      >
        <h2 id="tasks-exams-heading" className="font-headline text-title-md text-primary-navy">
          3. Tasks &amp; upcoming exams to prioritize
        </h2>

        {/* Tasks List */}
        <div className="flex flex-col gap-2">
          <div className="flex items-center justify-between">
            <span className="font-label text-label-md text-text-secondary">Tasks</span>
            <Link
              to={WORKSPACE_ROUTES.TASKS_NEW}
              className="font-label text-label-md text-primary hover:underline"
            >
              + Add task
            </Link>
          </div>

          {tasks.length === 0 ? (
            <div className="px-3.5 py-3 rounded border border-border bg-background/50 font-body text-body-sm text-text-secondary">
              No pending tasks found. The planner can still allocate weekly study hours across your
              selected subjects.
            </div>
          ) : (
            <ul className="divide-y divide-border border border-border rounded max-h-60 overflow-y-auto">
              {tasks.map((task) => {
                const id = String(task.id);
                const checked = selectedTaskSet.has(id);
                const badge = formatTaskDueBadge(task);
                return (
                  <li key={id} className="px-3.5 py-2.5 flex items-center justify-between gap-3">
                    <label className="flex items-center gap-2.5 cursor-pointer min-w-0">
                      <input
                        type="checkbox"
                        disabled={isGenerating}
                        checked={checked}
                        onChange={() => onToggleTask(id)}
                        className="rounded border-border text-primary accent-primary focus:ring-primary"
                      />
                      <span className="font-body text-body-sm text-primary-navy truncate">
                        {task.title}
                        {task.subjectLabel ? ` (${task.subjectLabel})` : ''}
                      </span>
                    </label>
                    <span className={badge.className}>{badge.label}</span>
                  </li>
                );
              })}
            </ul>
          )}
        </div>

        {/* Upcoming Exams List */}
        <div className="flex flex-col gap-2">
          <div className="flex items-center justify-between">
            <span className="font-label text-label-md text-text-secondary">
              Upcoming exams in horizon
            </span>
            <Link
              to={WORKSPACE_ROUTES.EXAMS_NEW}
              className="font-label text-label-md text-primary hover:underline"
            >
              + Add exam
            </Link>
          </div>

          {exams.length === 0 ? (
            <div className="px-3.5 py-3 rounded border border-border bg-background/50 font-body text-body-sm text-text-secondary">
              No upcoming exams scheduled. Add exams if you want exam-prep sessions front-loaded.
            </div>
          ) : (
            <ul className="divide-y divide-border border border-border rounded max-h-52 overflow-y-auto">
              {exams.map((exam) => {
                const id = String(exam.id);
                const checked = selectedExamSet.has(id);
                const badge = formatExamCountdownBadge(exam);
                const label = exam.subjectLabel
                  ? `${exam.subjectLabel} · ${exam.title}`
                  : exam.title;
                return (
                  <li key={id} className="px-3.5 py-2.5 flex items-center justify-between gap-3">
                    <label className="flex items-center gap-2.5 cursor-pointer min-w-0">
                      <input
                        type="checkbox"
                        disabled={isGenerating}
                        checked={checked}
                        onChange={() => onToggleExam(id)}
                        className="rounded border-border text-primary accent-primary focus:ring-primary"
                      />
                      <span className="font-body text-body-sm text-primary-navy truncate">
                        {label}
                      </span>
                    </label>
                    <span className={badge.className}>{badge.label}</span>
                  </li>
                );
              })}
            </ul>
          )}
        </div>
      </section>

      {/* 4. Capacity, Duration & Priority */}
      <section
        className="bg-surface border border-border rounded-md p-6 flex flex-col gap-5"
        aria-labelledby="prefs-heading"
      >
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 id="prefs-heading" className="font-headline text-title-md text-primary-navy">
            4. Capacity, duration &amp; priority
          </h2>
          <div className="flex items-center gap-3">
            <Link
              to={WORKSPACE_ROUTES.AVAILABILITY}
              className="font-label text-label-md text-primary hover:underline"
            >
              Edit availability
            </Link>
            <Link
              to={WORKSPACE_ROUTES.SETTINGS_SCHEDULE}
              className="font-label text-label-md text-text-secondary hover:text-primary-navy hover:underline"
            >
              Defaults
            </Link>
          </div>
        </div>

        {/* Weekly Availability Summary Strip */}
        <div className="p-3.5 rounded bg-background border border-border flex flex-wrap items-center justify-between gap-2">
          <span className="font-body text-body-sm text-text-secondary">
            Recurring weekly availability
          </span>
          <span
            className={`font-label text-label-md tabular-nums ${
              availabilitySummary.loaded && availabilitySummary.activeDays === 0
                ? 'text-error'
                : 'text-primary-navy'
            }`}
          >
            {availabilitySummary.summaryText}
          </span>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div className="flex flex-col gap-1.5">
            <label htmlFor="daily-cap" className="font-label text-label-md text-on-surface">
              Daily study capacity (hrs/day)
            </label>
            <input
              id="daily-cap"
              type="number"
              min="0.5"
              max="12"
              step="0.5"
              disabled={isGenerating}
              value={dailyCapacityHours}
              onChange={(event) => onDailyCapacityChange(event.target.value)}
              className="w-full h-10 px-3 rounded border border-border bg-surface font-body text-body-md text-on-surface tabular-nums focus:outline-none focus:border-primary focus:ring-1 focus:ring-primary"
            />
          </div>

          <div className="flex flex-col gap-1.5">
            <label htmlFor="session-dur" className="font-label text-label-md text-on-surface">
              Preferred session duration
            </label>
            <select
              id="session-dur"
              disabled={isGenerating}
              value={sessionDurationMinutes}
              onChange={(event) => onSessionDurationChange(event.target.value)}
              className="w-full h-10 px-3 rounded border border-border bg-surface font-body text-body-md text-on-surface focus:outline-none focus:border-primary focus:ring-1 focus:ring-primary cursor-pointer"
            >
              {PLANNER_SESSION_DURATION_OPTIONS.map((opt) => (
                <option key={opt.value} value={opt.value}>
                  {opt.label}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div className="flex flex-col gap-1.5">
          <label htmlFor="priority-pref" className="font-label text-label-md text-on-surface">
            Planning priority preference
          </label>
          <select
            id="priority-pref"
            disabled={isGenerating}
            value={priorityMode}
            onChange={(event) => onPriorityModeChange(event.target.value)}
            className="w-full h-10 px-3 rounded border border-border bg-surface font-body text-body-md text-on-surface focus:outline-none focus:border-primary focus:ring-1 focus:ring-primary cursor-pointer"
          >
            {PLANNER_PRIORITY_OPTIONS.map((opt) => (
              <option key={opt.value} value={opt.value}>
                {opt.optionLabel}
              </option>
            ))}
          </select>
        </div>
      </section>
    </div>
  );
}
