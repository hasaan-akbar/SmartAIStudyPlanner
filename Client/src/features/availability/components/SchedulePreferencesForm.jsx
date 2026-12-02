import { useMemo } from 'react';
import {
  PLANNING_HORIZON_OPTIONS,
  SCHEDULING_PRIORITY_OPTIONS,
  SESSION_DURATION_OPTIONS,
  buildTimezoneOptions,
} from '../validations/schedulePreferencesValidation';

/**
 * Schedule Preferences Form matching the Stitch Schedule Preferences reference:
 * - Card 1: Capacity, duration & timezone
 * - Card 2: 4-option Scheduling priorities radiogroup
 * - Footer: Cancel + Save Schedule Preferences actions
 */
export default function SchedulePreferencesForm({
  preferences,
  errors,
  submitAttempted,
  hasUnsavedChanges,
  isSaving,
  onUpdateField,
  onCancel,
  onSubmit,
}) {
  const timezoneOptions = useMemo(
    () => buildTimezoneOptions(preferences.timezone),
    [preferences.timezone]
  );

  const showError = (field) => Boolean((submitAttempted || field === 'preferredDurationMinutes') && errors[field]);

  const handleSubmit = (event) => {
    event.preventDefault();
    onSubmit();
  };

  return (
    <form id="schedule-prefs-form" onSubmit={handleSubmit} className="flex flex-col gap-6" noValidate>
      {/* Capacity, Duration & Timezone Card */}
      <section
        className="bg-surface border border-border rounded-md p-6 flex flex-col gap-5"
        aria-labelledby="capacity-heading"
      >
        <div className="flex flex-col gap-0.5 pb-3 border-b border-border">
          <h2 id="capacity-heading" className="font-headline text-title-md text-primary-navy">
            Capacity, duration &amp; timezone
          </h2>
          <p className="font-body text-body-sm text-text-secondary">
            Controls how many hours the planner schedules per day and how long each focus block
            lasts.
          </p>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
          {/* Daily Study Capacity */}
          <div className="flex flex-col gap-1.5">
            <label htmlFor="daily-capacity" className="font-label text-label-md text-primary-navy">
              Daily study capacity (hours)
            </label>
            <input
              id="daily-capacity"
              type="number"
              min="0.5"
              max="12"
              step="0.5"
              disabled={isSaving}
              value={preferences.dailyCapacityHours}
              aria-describedby="daily-capacity-help"
              aria-invalid={showError('dailyCapacityHours') ? 'true' : undefined}
              onChange={(event) => onUpdateField('dailyCapacityHours', event.target.value)}
              className={`w-full h-10 px-3 rounded border bg-surface font-body text-body-md text-primary-navy tabular-nums focus:outline-none focus:border-primary focus:ring-1 focus:ring-primary ${
                showError('dailyCapacityHours') ? 'border-error bg-soft-red/25' : 'border-border'
              }`}
            />
            <span id="daily-capacity-help" className="font-body text-body-sm text-text-secondary">
              Caps total AI-scheduled study hours per day even if more availability exists.
            </span>
            {showError('dailyCapacityHours') && (
              <span id="err-cap" className="font-body text-body-sm text-error" role="alert">
                {errors.dailyCapacityHours}
              </span>
            )}
          </div>

          {/* Preferred Study Duration */}
          <div className="flex flex-col gap-1.5">
            <label
              htmlFor="preferred-duration"
              className="font-label text-label-md text-primary-navy"
            >
              Preferred study duration
            </label>
            <select
              id="preferred-duration"
              disabled={isSaving}
              value={preferences.preferredDurationMinutes}
              aria-describedby="duration-help"
              aria-invalid={showError('preferredDurationMinutes') ? 'true' : undefined}
              onChange={(event) =>
                onUpdateField('preferredDurationMinutes', Number(event.target.value))
              }
              className={`w-full h-10 px-3 rounded border bg-surface font-body text-body-md text-primary-navy focus:outline-none focus:border-primary focus:ring-1 focus:ring-primary cursor-pointer ${
                showError('preferredDurationMinutes')
                  ? 'border-error bg-soft-red/25'
                  : 'border-border'
              }`}
            >
              {SESSION_DURATION_OPTIONS.map((opt) => (
                <option key={opt.value} value={opt.value}>
                  {opt.label}
                </option>
              ))}
            </select>
            <span id="duration-help" className="font-body text-body-sm text-text-secondary">
              Tasks longer than this are split into multiple blocks with 15 min breaks.
            </span>
            {showError('preferredDurationMinutes') && (
              <span className="font-body text-body-sm text-error" role="alert">
                {errors.preferredDurationMinutes}
              </span>
            )}
          </div>

          {/* Planning Horizon Default */}
          <div className="flex flex-col gap-1.5">
            <label
              htmlFor="default-horizon"
              className="font-label text-label-md text-primary-navy"
            >
              Default planning horizon
            </label>
            <select
              id="default-horizon"
              disabled={isSaving}
              value={preferences.defaultHorizonDays}
              aria-invalid={showError('defaultHorizonDays') ? 'true' : undefined}
              onChange={(event) => onUpdateField('defaultHorizonDays', Number(event.target.value))}
              className={`w-full h-10 px-3 rounded border bg-surface font-body text-body-md text-primary-navy focus:outline-none focus:border-primary focus:ring-1 focus:ring-primary cursor-pointer ${
                showError('defaultHorizonDays') ? 'border-error bg-soft-red/25' : 'border-border'
              }`}
            >
              {PLANNING_HORIZON_OPTIONS.map((opt) => (
                <option key={opt.value} value={opt.value}>
                  {opt.label}
                </option>
              ))}
            </select>
            {showError('defaultHorizonDays') && (
              <span className="font-body text-body-sm text-error" role="alert">
                {errors.defaultHorizonDays}
              </span>
            )}
          </div>

          {/* Timezone */}
          <div className="flex flex-col gap-1.5">
            <label htmlFor="sched-timezone" className="font-label text-label-md text-primary-navy">
              Timezone
            </label>
            <select
              id="sched-timezone"
              disabled={isSaving}
              value={preferences.timezone}
              aria-invalid={showError('timezone') ? 'true' : undefined}
              onChange={(event) => onUpdateField('timezone', event.target.value)}
              className={`w-full h-10 px-3 rounded border bg-surface font-body text-body-md text-primary-navy focus:outline-none focus:border-primary focus:ring-1 focus:ring-primary cursor-pointer ${
                showError('timezone') ? 'border-error bg-soft-red/25' : 'border-border'
              }`}
            >
              {timezoneOptions.map((tz) => (
                <option key={tz.value} value={tz.value}>
                  {tz.label}
                </option>
              ))}
            </select>
            {showError('timezone') && (
              <span className="font-body text-body-sm text-error" role="alert">
                {errors.timezone}
              </span>
            )}
          </div>
        </div>
      </section>

      {/* Scheduling Priorities Card */}
      <section
        className="bg-surface border border-border rounded-md p-6 flex flex-col gap-4"
        aria-labelledby="priorities-heading"
      >
        <div className="flex flex-col gap-0.5 pb-3 border-b border-border">
          <h2 id="priorities-heading" className="font-headline text-title-md text-primary-navy">
            Scheduling priorities
          </h2>
          <p className="font-body text-body-sm text-text-secondary">
            Determines which tasks and exam prep blocks receive the earliest available slots in a
            generated draft.
          </p>
        </div>

        <div
          className="grid grid-cols-1 sm:grid-cols-2 gap-3"
          role="radiogroup"
          aria-label="Scheduling priority strategy"
        >
          {SCHEDULING_PRIORITY_OPTIONS.map((option) => {
            const isSelected = preferences.priorityStrategy === option.value;
            return (
              <label
                key={option.value}
                className={`p-4 rounded border cursor-pointer flex items-start gap-3 transition-colors duration-state-change ${
                  isSelected
                    ? 'border-primary bg-soft-teal/35'
                    : 'border-border bg-surface hover:border-primary'
                }`}
              >
                <input
                  type="radio"
                  name="sched-priority"
                  value={option.value}
                  disabled={isSaving}
                  checked={isSelected}
                  onChange={() => onUpdateField('priorityStrategy', option.value)}
                  className="mt-1 text-primary accent-primary focus:ring-primary"
                />
                <div className="flex flex-col gap-0.5">
                  <span className="font-label text-label-lg text-primary-navy">{option.label}</span>
                  <span className="font-body text-body-sm text-text-secondary">
                    {option.description}
                  </span>
                </div>
              </label>
            );
          })}
        </div>

        {showError('priorityStrategy') && (
          <p className="font-body text-body-sm text-error" role="alert">
            {errors.priorityStrategy}
          </p>
        )}
      </section>

      {/* Footer Actions */}
      <div className="flex items-center justify-end gap-3">
        <button
          id="cancel-sched-btn"
          type="button"
          disabled={isSaving || !hasUnsavedChanges}
          onClick={onCancel}
          className="h-10 px-4 rounded border border-border bg-surface text-primary-navy hover:bg-surface-subtle font-label text-label-lg transition-colors duration-state-change cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
        >
          Cancel
        </button>
        <button
          type="submit"
          disabled={isSaving}
          aria-busy={isSaving}
          className="h-10 px-5 rounded bg-primary text-on-primary hover:bg-primary-navy font-label text-label-lg inline-flex items-center gap-2 transition-colors duration-state-change cursor-pointer disabled:opacity-60 disabled:cursor-not-allowed"
        >
          {isSaving && (
            <span
              className="material-symbols-outlined text-[18px] animate-spin"
              aria-hidden="true"
            >
              progress_activity
            </span>
          )}
          <span>{isSaving ? 'Saving...' : 'Save Schedule Preferences'}</span>
        </button>
      </div>
    </form>
  );
}
