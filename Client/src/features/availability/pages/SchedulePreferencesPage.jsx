import { Link, NavLink } from 'react-router-dom';
import { WORKSPACE_ROUTES } from '../../../app/constants/routes';
import WorkspaceLayout from '../../../components/layout/WorkspaceLayout';
import { AvailabilityLoadNotice } from '../components/AvailabilityStates';
import SchedulePreferencesForm from '../components/SchedulePreferencesForm';
import { useSchedulePreferences } from '../hooks/useSchedulePreferences';

const SETTINGS_TABS = [
  { key: 'profile', label: 'Profile', to: WORKSPACE_ROUTES.SETTINGS },
  { key: 'academic', label: 'Academic Preferences', to: WORKSPACE_ROUTES.SETTINGS_ACADEMIC },
  { key: 'schedule', label: 'Schedule Preferences', to: WORKSPACE_ROUTES.SETTINGS_SCHEDULE },
  { key: 'notifications', label: 'Notifications', to: WORKSPACE_ROUTES.SETTINGS_NOTIFICATIONS },
  { key: 'subscription', label: 'Subscription', to: WORKSPACE_ROUTES.BILLING },
];

function SchedulePreferencesSkeleton() {
  return (
    <div
      className="flex flex-col gap-6 animate-pulse"
      role="status"
      aria-label="Loading schedule preferences"
    >
      <div className="h-24 rounded-md bg-surface border border-border" />
      <div className="bg-surface border border-border rounded-md p-6 flex flex-col gap-5">
        <div className="h-5 w-52 rounded bg-surface-subtle" />
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
          <div className="h-16 rounded bg-surface-subtle" />
          <div className="h-16 rounded bg-surface-subtle" />
          <div className="h-14 rounded bg-surface-subtle" />
          <div className="h-14 rounded bg-surface-subtle" />
        </div>
      </div>
      <div className="bg-surface border border-border rounded-md p-6 flex flex-col gap-4">
        <div className="h-5 w-44 rounded bg-surface-subtle" />
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div className="h-20 rounded bg-surface-subtle" />
          <div className="h-20 rounded bg-surface-subtle" />
          <div className="h-20 rounded bg-surface-subtle" />
          <div className="h-20 rounded bg-surface-subtle" />
        </div>
      </div>
    </div>
  );
}

/**
 * Screen 26 — Schedule Preferences (/settings/schedule)
 * Configures AI planner defaults (daily capacity cap, preferred session length, default planning
 * horizon, timezone, and priority strategy) strictly separate from weekly availability rules.
 */
export default function SchedulePreferencesPage() {
  const {
    preferences,
    availabilitySummary,
    availabilityAdvisories,
    validation,
    hasUnsavedChanges,
    isLoading,
    loadError,
    isSaving,
    submitAttempted,
    saveError,
    saveSuccessText,
    updateField,
    cancelChanges,
    savePreferences,
    reloadPreferences,
  } = useSchedulePreferences();

  return (
    <WorkspaceLayout
      pageTitle="Settings"
      pageSubtitle="Schedule Preferences & Planner Defaults"
      hideHeaderSearch
      mainClassName="max-w-4xl px-4 sm:px-6 lg:px-8 py-6 lg:py-8 gap-6"
    >
      {/* Page Heading & Settings Sub-Navigation */}
      <section className="flex flex-col gap-4">
        <div className="flex flex-col gap-1">
          <div className="flex flex-wrap items-center gap-2.5">
            <h1 className="font-headline text-headline-lg text-primary-navy">
              Schedule Preferences
            </h1>
            {hasUnsavedChanges && !isLoading && (
              <span className="px-2.5 py-0.5 rounded-full bg-soft-amber text-on-soft-amber font-label text-label-md">
                Unsaved changes
              </span>
            )}
          </div>
          <p className="font-body text-body-md text-text-secondary">
            Set default capacity, session length, and priority rules for AI-assisted plan
            generation.
          </p>
        </div>

        <nav
          aria-label="Settings sections"
          className="flex items-center gap-1 border-b border-border overflow-x-auto"
        >
          {SETTINGS_TABS.map((tab) => (
            <NavLink
              key={tab.key}
              to={tab.to}
              className={({ isActive }) =>
                `px-3.5 py-2.5 border-b-2 font-label text-label-md whitespace-nowrap transition-colors ${
                  isActive
                    ? 'border-primary text-primary-navy'
                    : 'border-transparent text-text-secondary hover:text-primary-navy'
                }`
              }
            >
              {tab.label}
            </NavLink>
          ))}
        </nav>
      </section>

      {/* Clear Distinction Banner: Preferences vs Confirmed Sessions */}
      <div className="p-4 rounded-md bg-soft-teal/45 border border-primary/25 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex items-start gap-3">
          <span
            className="material-symbols-outlined text-[20px] text-primary shrink-0 mt-0.5"
            aria-hidden="true"
          >
            info
          </span>
          <p className="font-body text-body-sm text-primary-navy text-pretty">
            <strong className="font-semibold">Preferences guide future draft plans only:</strong>{' '}
            Updating these rules changes how new AI study plan drafts are generated. Your already
            confirmed study sessions on the calendar will remain untouched.
          </p>
        </div>
        <Link
          to={WORKSPACE_ROUTES.CALENDAR}
          className="font-label text-label-md text-primary-navy underline hover:text-primary shrink-0 whitespace-nowrap"
        >
          View Confirmed Calendar
        </Link>
      </div>

      {/* Honest Backend Load Notice */}
      <AvailabilityLoadNotice error={loadError} onRetry={reloadPreferences} />

      {/* Verified Save Feedback Banner */}
      {saveSuccessText && (
        <div
          id="sched-save-banner"
          role="status"
          aria-live="polite"
          className="p-4 rounded bg-soft-green text-on-soft-green flex flex-col sm:flex-row sm:items-center justify-between gap-3"
        >
          <div className="flex items-center gap-3">
            <span className="material-symbols-outlined text-[20px] shrink-0" aria-hidden="true">
              check_circle
            </span>
            <span className="font-body text-body-sm font-medium">{saveSuccessText}</span>
          </div>
          <Link
            to={WORKSPACE_ROUTES.PLANNER}
            className="font-label text-label-md underline hover:opacity-80 shrink-0"
          >
            Open Study Planner
          </Link>
        </div>
      )}

      {/* Backend Persistence Error Banner */}
      {saveError && (
        <div
          role="alert"
          aria-live="assertive"
          className="p-4 rounded bg-soft-red text-on-soft-red border border-error/30 flex items-start gap-3"
        >
          <span
            className="material-symbols-outlined text-[20px] text-error shrink-0 mt-0.5"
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

      {/* Availability vs Preferences Conflict Advisories (Non-blocking) */}
      {!isLoading && availabilityAdvisories.length > 0 && (
        <div
          role="status"
          className="p-4 rounded-md bg-soft-amber border border-warning/40 text-on-soft-amber flex items-start gap-3"
        >
          <span
            className="material-symbols-outlined text-[20px] text-warning shrink-0 mt-0.5"
            aria-hidden="true"
          >
            warning
          </span>
          <div className="flex flex-col gap-1">
            <span className="font-title text-title-sm text-primary-navy">
              Availability constraint notice
            </span>
            {availabilityAdvisories.map((msg) => (
              <p key={msg} className="font-body text-body-sm text-on-soft-amber/90">
                {msg}
              </p>
            ))}
          </div>
        </div>
      )}

      {isLoading ? (
        <SchedulePreferencesSkeleton />
      ) : (
        <>
          {/* Weekly Availability Shortcut Card (Read-only summary; separate from preferences) */}
          <section
            className="bg-surface border border-border rounded-md p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
            aria-labelledby="avail-shortcut-heading"
          >
            <div className="flex flex-col gap-1">
              <div className="flex items-center gap-2">
                <span
                  className="material-symbols-outlined text-[18px] text-primary"
                  aria-hidden="true"
                >
                  event_available
                </span>
                <h2
                  id="avail-shortcut-heading"
                  className="font-headline text-title-md text-primary-navy"
                >
                  Weekly availability
                </h2>
              </div>
              <p className="font-body text-body-sm text-text-secondary tabular-nums">
                {availabilitySummary.loaded ? (
                  <>
                    Currently configured:{' '}
                    <strong className="font-medium text-primary-navy">
                      {availabilitySummary.weeklyCapacityHours.toFixed(1)} hrs/week
                    </strong>{' '}
                    across {availabilitySummary.activeDays} active{' '}
                    {availabilitySummary.activeDays === 1 ? 'day' : 'days'}
                    {availabilitySummary.exceptionCount > 0
                      ? ` (${availabilitySummary.exceptionCount} exceptional ${
                          availabilitySummary.exceptionCount === 1 ? 'block' : 'blocks'
                        })`
                      : ''}
                    .
                  </>
                ) : (
                  'Manage recurring daily study windows and blocked dates separately in Weekly Availability.'
                )}
              </p>
            </div>
            <Link
              to={WORKSPACE_ROUTES.AVAILABILITY}
              className="h-10 px-4 rounded border border-border bg-surface text-primary-navy hover:bg-surface-subtle font-label text-label-lg inline-flex items-center justify-center gap-2 shrink-0 whitespace-nowrap transition-colors"
            >
              <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
                edit_calendar
              </span>
              <span>Edit Weekly Availability</span>
            </Link>
          </section>

          {/* Schedule Preferences Form */}
          <SchedulePreferencesForm
            preferences={preferences}
            errors={validation.errors}
            submitAttempted={submitAttempted}
            hasUnsavedChanges={hasUnsavedChanges}
            isSaving={isSaving}
            onUpdateField={updateField}
            onCancel={cancelChanges}
            onSubmit={savePreferences}
          />
        </>
      )}
    </WorkspaceLayout>
  );
}
