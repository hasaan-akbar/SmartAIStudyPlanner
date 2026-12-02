import { useState } from 'react';
import { Link } from 'react-router-dom';
import { WORKSPACE_ROUTES } from '../../../app/constants/routes';
import WorkspaceLayout from '../../../components/layout/WorkspaceLayout';
import {
  AvailabilityLoadNotice,
  AvailabilityLoadingSkeleton,
} from '../components/AvailabilityStates';
import ExceptionalUnavailableCard from '../components/ExceptionalUnavailableCard';
import RecurringDailyPeriodsCard from '../components/RecurringDailyPeriodsCard';
import WeeklyVisualTimetable from '../components/WeeklyVisualTimetable';
import { useWeeklyAvailability } from '../hooks/useWeeklyAvailability';

/**
 * Screen 25 — Weekly Availability (/availability)
 * Manages recurring Mon–Sun study windows, daily study capacities, exceptional unavailable periods,
 * and time display format; persists via availabilityService and syncs updates to the AI Study Planner.
 */
export default function WeeklyAvailabilityPage() {
  const {
    schedule,
    exceptions,
    timeFormat,
    timezone,
    validation,
    hasUnsavedChanges,
    isLoading,
    loadError,
    isSaving,
    submitAttempted,
    saveError,
    saveSuccessText,
    toggleDayUnavailable,
    updateWindow,
    addWindow,
    removeWindow,
    updateCapacity,
    addException,
    removeException,
    setTimeFormat,
    resetChanges,
    saveChanges,
    reloadAvailability,
  } = useWeeklyAvailability();

  const [activeMobileDay, setActiveMobileDay] = useState('mon');
  const [mobileShowAll, setMobileShowAll] = useState(false);

  const exceptionLabel =
    exceptions.length === 1 ? '1 exceptional block' : `${exceptions.length} exceptional blocks`;

  return (
    <WorkspaceLayout
      pageTitle="Weekly Availability"
      pageSubtitle={`Recurring Study Schedule · ${timezone}`}
      hideHeaderSearch
      mainClassName="max-w-[1200px] px-4 sm:px-6 lg:px-8 py-6 lg:py-8 gap-6"
    >
      {/* Page Heading, Capacity Summary & Save Changes CTA */}
      <section className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div className="flex flex-col gap-1">
          <div className="flex flex-wrap items-center gap-2.5">
            <h1 className="font-headline text-headline-lg text-primary-navy">
              Weekly Study Availability
            </h1>
            {hasUnsavedChanges && !isLoading && (
              <span className="px-2.5 py-0.5 rounded-full bg-soft-amber text-on-soft-amber font-label text-label-md">
                Unsaved changes
              </span>
            )}
          </div>
          <p
            id="availability-summary"
            className="font-body text-body-md text-text-secondary tabular-nums"
          >
            {validation.activeDays} active {validation.activeDays === 1 ? 'day' : 'days'} ·{' '}
            {validation.totalWeeklyCapacityHours.toFixed(1)} hrs/week study capacity ·{' '}
            {exceptionLabel}
          </p>
        </div>

        <div className="flex items-center gap-2.5 shrink-0">
          <button
            id="reset-btn"
            type="button"
            disabled={isLoading || isSaving || !hasUnsavedChanges}
            onClick={resetChanges}
            className="inline-flex items-center gap-1.5 h-10 px-4 rounded bg-surface border border-border font-label text-label-lg text-primary-navy hover:bg-surface-subtle transition-colors duration-state-change cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
          >
            <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
              restart_alt
            </span>
            <span>Reset</span>
          </button>

          <button
            id="save-changes-btn"
            type="button"
            disabled={isLoading || isSaving}
            aria-busy={isSaving}
            onClick={saveChanges}
            className="inline-flex items-center gap-1.5 h-10 px-5 rounded bg-primary text-on-primary font-label text-label-lg hover:bg-primary-navy transition-colors duration-state-change cursor-pointer disabled:opacity-60 disabled:cursor-not-allowed"
          >
            <span
              className={`material-symbols-outlined text-[18px] ${isSaving ? 'animate-spin' : ''}`}
              aria-hidden="true"
            >
              {isSaving ? 'progress_activity' : 'check'}
            </span>
            <span>{isSaving ? 'Saving...' : 'Save Changes'}</span>
          </button>
        </div>
      </section>

      {/* Honest Backend Load Notice (if initial GET failed) */}
      <AvailabilityLoadNotice error={loadError} onRetry={reloadAvailability} />

      {/* Verified Save Confirmation Banner */}
      {saveSuccessText && (
        <div
          id="save-banner"
          role="status"
          aria-live="polite"
          className="p-3.5 rounded bg-soft-green text-on-soft-green flex flex-col sm:flex-row sm:items-center justify-between gap-3"
        >
          <div className="flex items-center gap-2.5">
            <span className="material-symbols-outlined text-[18px] shrink-0" aria-hidden="true">
              check_circle
            </span>
            <span id="save-banner-text" className="font-body text-body-sm font-medium">
              {saveSuccessText}
            </span>
          </div>
          <div className="flex items-center gap-3 shrink-0">
            <Link
              to={WORKSPACE_ROUTES.PLANNER}
              className="font-label text-label-md underline hover:opacity-80"
            >
              Open Study Planner
            </Link>
            <Link
              to={WORKSPACE_ROUTES.CALENDAR}
              className="font-label text-label-md underline hover:opacity-80"
            >
              View Calendar
            </Link>
          </div>
        </div>
      )}

      {/* Validation Conflict Banner */}
      {submitAttempted && validation.formError && (
        <div
          id="conflict-banner"
          role="alert"
          className="p-3.5 rounded bg-soft-red text-on-soft-red flex items-center gap-2.5"
        >
          <span className="material-symbols-outlined text-[18px] shrink-0" aria-hidden="true">
            error
          </span>
          <span id="conflict-banner-text" className="font-body text-body-sm font-medium">
            {validation.formError}
          </span>
        </div>
      )}

      {/* Backend Persistence Error Banner */}
      {saveError && (
        <div
          role="alert"
          aria-live="assertive"
          className="p-3.5 rounded bg-soft-red text-on-soft-red border border-error/30 flex items-start gap-2.5"
        >
          <span
            className="material-symbols-outlined text-[18px] text-error shrink-0 mt-0.5"
            aria-hidden="true"
          >
            error
          </span>
          <div className="flex flex-col gap-0.5">
            <span className="font-title text-title-sm">{saveError.title}</span>
            <span className="font-body text-body-sm">{saveError.message}</span>
            {saveError.requestId && (
              <span className="font-label text-label-md opacity-80">
                Reference ID: <span className="font-mono">{saveError.requestId}</span>
              </span>
            )}
          </div>
        </div>
      )}

      {isLoading ? (
        <AvailabilityLoadingSkeleton />
      ) : (
        <>
          {/* Desktop Weekly Timetable Grid (Visual Overview) */}
          <WeeklyVisualTimetable
            schedule={schedule}
            dayResults={validation.dayResults}
            heading="Weekly timetable overview"
            showUnavailableLegend
            timeFormat={timeFormat}
          />

          {/* Adaptive Mobile Seven-Day Selector */}
          <div className="lg:hidden flex flex-col gap-2">
            <div className="flex items-center justify-between">
              <span className="font-label text-label-md text-primary-navy">Select day</span>
              <button
                id="mobile-show-all-btn"
                type="button"
                onClick={() => setMobileShowAll((prev) => !prev)}
                className="font-label text-label-md text-primary hover:text-primary-navy cursor-pointer"
              >
                {mobileShowAll ? 'Day view' : 'Show all days'}
              </button>
            </div>
            <div
              id="mobile-day-tabs"
              className="grid grid-cols-7 gap-1.5"
              role="tablist"
              aria-label="Seven-day weekly selector"
            >
              {schedule.map((day) => {
                const isSelected = !mobileShowAll && activeMobileDay === day.key;
                const hasErr = (validation.dayResults[day.key]?.errors?.length || 0) > 0;
                let toneClass = 'bg-surface text-primary-navy border-border';
                if (isSelected) toneClass = 'bg-primary text-on-primary border-primary';
                else if (hasErr) toneClass = 'bg-soft-red text-on-soft-red border-error';
                else if (!day.available) {
                  toneClass = 'bg-surface-subtle text-text-secondary border-border';
                }

                return (
                  <button
                    key={day.key}
                    type="button"
                    role="tab"
                    aria-selected={isSelected}
                    onClick={() => {
                      setActiveMobileDay(day.key);
                      setMobileShowAll(false);
                    }}
                    className={`py-2 px-1 rounded border font-label text-label-md text-center transition-colors cursor-pointer ${toneClass}`}
                  >
                    {day.short}
                  </button>
                );
              })}
            </div>
          </div>

          {/* 12-Column Split: Daily Time Blocks (8 cols) + Exceptional Unavailable Periods (4 cols) */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
            <RecurringDailyPeriodsCard
              schedule={schedule}
              dayResults={validation.dayResults}
              timeFormat={timeFormat}
              activeMobileDay={activeMobileDay}
              mobileShowAll={mobileShowAll}
              isSaving={isSaving}
              onSetTimeFormat={setTimeFormat}
              onToggleDayUnavailable={toggleDayUnavailable}
              onUpdateWindow={updateWindow}
              onAddWindow={addWindow}
              onRemoveWindow={removeWindow}
              onUpdateCapacity={updateCapacity}
            />

            <ExceptionalUnavailableCard
              exceptions={exceptions}
              timeFormat={timeFormat}
              isSaving={isSaving}
              onAddException={addException}
              onRemoveException={removeException}
            />
          </div>
        </>
      )}
    </WorkspaceLayout>
  );
}
