import { useEffect, useMemo, useRef, useState } from 'react';
import { Navigate, useLocation, useNavigate, useSearchParams } from 'react-router-dom';
import { ONBOARDING_ROUTES, WORKSPACE_ROUTES } from '../../../app/constants/routes';
import OnboardingLayout from '../../../components/layout/OnboardingLayout';
import { useAuth } from '../../auth/hooks/useAuth';
import WeeklyVisualTimetable from '../../availability/components/WeeklyVisualTimetable';
import {
  availabilityDraftStorage,
  availabilityService,
} from '../../availability/services/availabilityService';
import {
  cloneWeeklyAvailability,
  DEFAULT_WEEKLY_AVAILABILITY,
  suggestNextWindow,
  validateWeeklySchedule,
} from '../../availability/validations/availabilityValidation';
import OnboardingStepper from '../components/OnboardingStepper';
import { useOnboardingProgress } from '../hooks/useOnboardingProgress';
import {
  onboardingProgressStorage,
  resolveOnboardingRedirect,
} from '../services/onboardingService';

export default function WeeklyAvailabilityOnboardingPage() {
  const navigate = useNavigate();
  const location = useLocation();
  const [searchParams] = useSearchParams();
  const { user, isAuthenticated, accessToken } = useAuth();
  const { backendStatus, completedSteps, skipOnboarding } = useOnboardingProgress();

  const [schedule, setSchedule] = useState(
    () => availabilityDraftStorage.read() || cloneWeeklyAvailability(DEFAULT_WEEKLY_AVAILABILITY)
  );
  const [activeMobileDay, setActiveMobileDay] = useState('mon');
  const [mobileShowAll, setMobileShowAll] = useState(false);

  const [isLoadingRules, setIsLoadingRules] = useState(() =>
    Boolean(isAuthenticated && accessToken)
  );
  const [submitAttempted, setSubmitAttempted] = useState(false);
  const [saveError, setSaveError] = useState(null);
  const [saveSuccessText, setSaveSuccessText] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);

  const submittingLockRef = useRef(false);

  const allowRevisit =
    Boolean(location.state?.allowRevisit) || searchParams.get('revisit') === 'true';

  // Hydrate previously saved availability rules from backend when authenticated
  useEffect(() => {
    if (!isAuthenticated || !accessToken) return undefined;
    let active = true;

    async function loadSavedRules() {
      setIsLoadingRules(true);
      try {
        const hydrated = await availabilityService.fetchRules();
        if (active && hydrated) {
          setSchedule(hydrated);
          availabilityDraftStorage.save(hydrated);
        }
      } catch {
        // Keep local draft / defaults intact if backend /api/v1/availability/rules is not yet live
      } finally {
        if (active) setIsLoadingRules(false);
      }
    }

    loadSavedRules();
    return () => {
      active = false;
    };
  }, [isAuthenticated, accessToken]);

  const validation = useMemo(() => validateWeeklySchedule(schedule), [schedule]);

  const redirectPath = resolveOnboardingRedirect(user, backendStatus, allowRevisit);
  if (redirectPath) {
    return <Navigate to={redirectPath} replace />;
  }

  const updateSchedule = (updater) => {
    setSchedule((prev) => {
      const next = updater(prev);
      availabilityDraftStorage.save(next);
      return next;
    });
    if (saveError) setSaveError(null);
    if (saveSuccessText) setSaveSuccessText('');
  };

  const handleToggleDayUnavailable = (dayKey, markedUnavailable) => {
    updateSchedule((prev) =>
      prev.map((day) => {
        if (day.key !== dayKey) return day;
        const available = !markedUnavailable;
        if (available && day.windows.length === 0) {
          return {
            ...day,
            available: true,
            capacity: 3.0,
            windows: [{ start: '10:00', end: '13:00' }],
          };
        }
        return {
          ...day,
          available,
          capacity: available ? Math.max(0.5, day.capacity || 3.0) : 0,
        };
      })
    );
  };

  const handleWindowChange = (dayKey, windowIdx, field, value) => {
    updateSchedule((prev) =>
      prev.map((day) => {
        if (day.key !== dayKey) return day;
        const nextWindows = day.windows.map((win, idx) =>
          idx === windowIdx ? { ...win, [field]: value } : win
        );
        return { ...day, windows: nextWindows };
      })
    );
  };

  const handleAddWindow = (dayKey) => {
    updateSchedule((prev) =>
      prev.map((day) => {
        if (day.key !== dayKey) return day;
        const nextWin = suggestNextWindow(day.windows);
        return { ...day, windows: [...day.windows, nextWin] };
      })
    );
  };

  const handleRemoveWindow = (dayKey, windowIdx) => {
    updateSchedule((prev) =>
      prev.map((day) => {
        if (day.key !== dayKey) return day;
        return {
          ...day,
          windows: day.windows.filter((_, idx) => idx !== windowIdx),
        };
      })
    );
  };

  const handleCapacityChange = (dayKey, rawValue) => {
    const parsed = parseFloat(rawValue);
    const clamped = Number.isNaN(parsed) ? 0.5 : Math.max(0.5, Math.min(12, parsed));
    updateSchedule((prev) =>
      prev.map((day) => (day.key === dayKey ? { ...day, capacity: clamped } : day))
    );
  };

  const handleResetDefaults = () => {
    const reset = cloneWeeklyAvailability(DEFAULT_WEEKLY_AVAILABILITY);
    setSchedule(reset);
    availabilityDraftStorage.save(reset);
    setSubmitAttempted(false);
    setSaveError(null);
    setSaveSuccessText('');
  };

  const handleSkip = async () => {
    if (isSubmitting) return;
    availabilityDraftStorage.save(schedule);
    await skipOnboarding();
    navigate(WORKSPACE_ROUTES.DASHBOARD);
  };

  const handleBack = () => {
    availabilityDraftStorage.save(schedule);
    navigate(ONBOARDING_ROUTES.GOALS);
  };

  const handleContinue = async () => {
    if (submittingLockRef.current || isSubmitting) {
      return;
    }

    setSubmitAttempted(true);
    setSaveError(null);
    setSaveSuccessText('');

    if (!validation.isValid) {
      return;
    }

    availabilityDraftStorage.save(schedule);
    submittingLockRef.current = true;
    setIsSubmitting(true);

    try {
      await availabilityService.saveRules(schedule);
      onboardingProgressStorage.markStepCompleted('availability');
      setSaveSuccessText(
        `Weekly availability saved (${validation.activeDays} active days). Proceeding to final setup...`
      );
      navigate(ONBOARDING_ROUTES.COMPLETE);
    } catch (normalizedError) {
      setSaveError({
        title: normalizedError?.title || 'Could not save weekly availability',
        message:
          normalizedError?.message ||
          'Unable to persist your weekly availability right now. Your schedule draft has been preserved locally.',
      });
    } finally {
      submittingLockRef.current = false;
      setIsSubmitting(false);
    }
  };

  // Show steps 1–3 as completed if already completed, otherwise reflect real progression
  const stepperCompleted = completedSteps.length > 0 ? completedSteps : ['profile', 'subjects', 'goals'];

  return (
    <OnboardingLayout
      progressLabel="Step 4 of 4 · Weekly Availability"
      progressPercent={100}
      onSkip={handleSkip}
      mainClassName="flex-1 py-8 sm:py-10 px-4 sm:px-6 lg:px-8"
    >
      <div className="max-w-[1120px] mx-auto flex flex-col gap-6">
        {/* 4-Step Visual Stepper */}
        <OnboardingStepper currentStepKey="availability" completedSteps={stepperCompleted} />

        {/* Page Heading + Weekly Capacity Summary */}
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
          <div className="flex flex-col gap-1">
            <span className="font-label text-label-md text-primary uppercase tracking-wider">
              Step 4 of 4
            </span>
            <h1 className="font-headline text-headline-md text-primary-navy">
              Configure your weekly study availability
            </h1>
            <p className="font-body text-body-md text-text-secondary max-w-2xl text-pretty">
              Set the time windows when you are free to study each day and your daily study
              capacity. Overlapping or invalid intervals are flagged automatically.
            </p>
          </div>

          <div className="bg-surface border border-border rounded-md px-4 py-3 flex items-center gap-5 shrink-0">
            <div className="flex flex-col">
              <span className="font-label text-label-md text-text-secondary">Active days</span>
              <span
                id="summary-active-days"
                className="font-headline text-title-md text-primary-navy tabular-nums"
              >
                {validation.activeDays} / 7 days
              </span>
            </div>
            <div className="w-px h-8 bg-border" aria-hidden="true" />
            <div className="flex flex-col">
              <span className="font-label text-label-md text-text-secondary">Weekly capacity</span>
              <span
                id="summary-weekly-hours"
                className="font-headline text-title-md text-primary tabular-nums"
              >
                {validation.totalWeeklyCapacityHours.toFixed(1)} hrs
              </span>
            </div>
          </div>
        </div>

        {/* Loading Saved Rules State */}
        {isLoadingRules ? (
          <div
            role="status"
            aria-live="polite"
            className="bg-surface border border-border rounded-md p-8 flex items-center justify-center gap-3 text-text-secondary"
          >
            <span
              className="material-symbols-outlined text-[20px] text-primary animate-spin"
              aria-hidden="true"
            >
              progress_activity
            </span>
            <span className="font-body text-body-md">Loading saved availability rules...</span>
          </div>
        ) : (
          <>
            {/* Verified Backend Save Confirmation Banner */}
            {saveSuccessText && (
              <div
                id="step-status-banner"
                role="status"
                aria-live="polite"
                className="p-3.5 rounded bg-soft-green text-on-soft-green flex items-center gap-2.5"
              >
                <span className="material-symbols-outlined text-[18px] shrink-0" aria-hidden="true">
                  check_circle
                </span>
                <span id="step-status-text" className="font-body text-body-sm font-medium">
                  {saveSuccessText}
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
                </div>
              </div>
            )}

            {/* Visual Weekly Overview Timetable (Desktop Grid) */}
            <WeeklyVisualTimetable schedule={schedule} dayResults={validation.dayResults} />

            {/* Mobile Day Selector Tabs */}
            <div className="lg:hidden flex flex-col gap-2">
              <div className="flex items-center justify-between">
                <span className="font-label text-label-md text-primary-navy">
                  Select day to configure
                </span>
                <button
                  type="button"
                  id="mobile-show-all-btn"
                  onClick={() => setMobileShowAll((prev) => !prev)}
                  className="font-label text-label-md text-primary hover:text-primary-navy transition-colors duration-state-change cursor-pointer"
                >
                  {mobileShowAll ? 'Day-by-day view' : 'Show all days'}
                </button>
              </div>
              <div
                id="mobile-day-tabs"
                className="grid grid-cols-7 gap-1.5"
                role="tablist"
                aria-label="Days of the week"
              >
                {schedule.map((day) => {
                  const isSelected = !mobileShowAll && activeMobileDay === day.key;
                  const hasErr = (validation.dayResults[day.key]?.errors?.length || 0) > 0;
                  let toneClass = 'bg-surface text-primary-navy border-border';
                  if (isSelected) {
                    toneClass = 'bg-primary text-on-primary border-primary';
                  } else if (hasErr) {
                    toneClass = 'bg-soft-red text-on-soft-red border-error';
                  } else if (!day.available) {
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
                      className={`py-2 px-1 rounded border font-label text-label-md text-center transition-colors duration-state-change cursor-pointer ${toneClass}`}
                    >
                      {day.short}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Structured Timetable Configuration Table / Grid (Mon–Sun) */}
            <section
              className="bg-surface border border-border rounded-md overflow-hidden"
              aria-labelledby="schedule-config-heading"
            >
              <div className="px-5 py-4 border-b border-border flex flex-wrap items-center justify-between gap-3">
                <h2
                  id="schedule-config-heading"
                  className="font-headline text-title-md text-primary-navy"
                >
                  Daily availability &amp; study capacity
                </h2>
                <button
                  type="button"
                  id="reset-defaults-btn"
                  disabled={isSubmitting}
                  onClick={handleResetDefaults}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded border border-border bg-surface font-label text-label-md text-primary-navy hover:bg-surface-subtle transition-colors duration-state-change cursor-pointer disabled:opacity-60"
                >
                  <span className="material-symbols-outlined text-[16px]" aria-hidden="true">
                    restart_alt
                  </span>
                  <span>Reset defaults</span>
                </button>
              </div>

              {/* Desktop Column Headers */}
              <div className="hidden lg:grid lg:grid-cols-12 gap-4 px-5 py-2.5 bg-surface-subtle border-b border-border">
                <div className="col-span-3 font-label text-label-md text-text-secondary">
                  Day &amp; Status
                </div>
                <div className="col-span-6 font-label text-label-md text-text-secondary">
                  Available Time Windows
                </div>
                <div className="col-span-3 font-label text-label-md text-text-secondary text-right">
                  Daily Study Capacity
                </div>
              </div>

              {/* Monday to Sunday Rows */}
              <div id="days-container" className="divide-y divide-border">
                {schedule.map((day) => {
                  const dayValidation = validation.dayResults[day.key] || {
                    errors: [],
                    invalidIndices: {},
                    totalWindowHours: 0,
                  };
                  const hiddenOnMobile =
                    !mobileShowAll && activeMobileDay !== day.key ? 'hidden lg:grid' : 'grid';

                  return (
                    <div
                      key={day.key}
                      className={`${hiddenOnMobile} lg:grid-cols-12 gap-4 px-5 py-4 items-start`}
                    >
                      {/* Day & Unavailable Toggle */}
                      <div className="lg:col-span-3 flex items-center justify-between lg:flex-col lg:items-start gap-2">
                        <div className="flex items-center gap-2">
                          <span className="font-headline text-title-sm text-primary-navy">
                            {day.label}
                          </span>
                          {day.available ? (
                            <span className="px-2 py-0.5 rounded-full bg-soft-teal text-primary-navy font-label text-label-md tabular-nums">
                              {dayValidation.totalWindowHours.toFixed(1)}h free
                            </span>
                          ) : (
                            <span className="px-2 py-0.5 rounded-full bg-surface-subtle text-text-secondary font-label text-label-md">
                              Unavailable
                            </span>
                          )}
                        </div>
                        <label className="inline-flex items-center gap-2 cursor-pointer select-none">
                          <input
                            type="checkbox"
                            disabled={isSubmitting}
                            checked={!day.available}
                            onChange={(event) =>
                              handleToggleDayUnavailable(day.key, event.target.checked)
                            }
                            className="w-4 h-4 rounded-sm border border-border text-primary accent-primary focus:ring-primary"
                          />
                          <span className="font-body text-body-sm text-text-secondary">
                            Mark unavailable
                          </span>
                        </label>
                      </div>

                      {/* Available Time Windows */}
                      <div className="lg:col-span-6">
                        {!day.available ? (
                          <div className="flex items-center gap-2 py-2 px-3 rounded bg-surface-subtle text-text-secondary">
                            <span
                              className="material-symbols-outlined text-[16px]"
                              aria-hidden="true"
                            >
                              event_busy
                            </span>
                            <span className="font-body text-body-sm">
                              Marked unavailable — no study blocks will be scheduled.
                            </span>
                          </div>
                        ) : (
                          <div className="flex flex-col gap-2">
                            {day.windows.map((win, idx) => {
                              const isInvalid = Boolean(dayValidation.invalidIndices[idx]);
                              const inputTone = isInvalid
                                ? 'border-error bg-soft-red/30'
                                : 'border-border bg-surface';

                              return (
                                <div
                                  key={`${day.key}-win-${idx}`}
                                  className="flex flex-wrap items-center gap-2"
                                >
                                  <div className="flex items-center gap-1.5">
                                    <label
                                      className="sr-only"
                                      htmlFor={`${day.key}-start-${idx}`}
                                    >
                                      {day.label} window {idx + 1} start time
                                    </label>
                                    <input
                                      id={`${day.key}-start-${idx}`}
                                      type="time"
                                      disabled={isSubmitting}
                                      value={win.start}
                                      aria-invalid={isInvalid ? 'true' : undefined}
                                      onChange={(event) =>
                                        handleWindowChange(day.key, idx, 'start', event.target.value)
                                      }
                                      className={`h-9 px-2.5 rounded border font-body text-body-sm text-on-surface tabular-nums focus:outline-none focus:border-primary focus:ring-1 focus:ring-primary ${inputTone}`}
                                    />
                                    <span className="font-body text-body-sm text-text-secondary">
                                      to
                                    </span>
                                    <label className="sr-only" htmlFor={`${day.key}-end-${idx}`}>
                                      {day.label} window {idx + 1} end time
                                    </label>
                                    <input
                                      id={`${day.key}-end-${idx}`}
                                      type="time"
                                      disabled={isSubmitting}
                                      value={win.end}
                                      aria-invalid={isInvalid ? 'true' : undefined}
                                      onChange={(event) =>
                                        handleWindowChange(day.key, idx, 'end', event.target.value)
                                      }
                                      className={`h-9 px-2.5 rounded border font-body text-body-sm text-on-surface tabular-nums focus:outline-none focus:border-primary focus:ring-1 focus:ring-primary ${inputTone}`}
                                    />
                                  </div>
                                  <button
                                    type="button"
                                    disabled={isSubmitting}
                                    onClick={() => handleRemoveWindow(day.key, idx)}
                                    aria-label={`Remove window ${idx + 1} on ${day.label}`}
                                    className="p-1.5 rounded text-text-secondary hover:text-error hover:bg-soft-red/50 transition-colors duration-state-change cursor-pointer disabled:opacity-50"
                                  >
                                    <span
                                      className="material-symbols-outlined text-[18px]"
                                      aria-hidden="true"
                                    >
                                      close
                                    </span>
                                  </button>
                                </div>
                              );
                            })}

                            <div>
                              <button
                                type="button"
                                disabled={isSubmitting}
                                onClick={() => handleAddWindow(day.key)}
                                className="inline-flex items-center gap-1 font-label text-label-md text-primary hover:text-primary-navy transition-colors duration-state-change cursor-pointer disabled:opacity-50 focus-visible:outline focus-visible:outline-2 focus-visible:outline-primary rounded"
                              >
                                <span
                                  className="material-symbols-outlined text-[16px]"
                                  aria-hidden="true"
                                >
                                  add
                                </span>
                                <span>Add time window</span>
                              </button>
                            </div>

                            {dayValidation.errors.length > 0 && (
                              <div className="flex flex-col gap-0.5 pt-1" role="alert">
                                {dayValidation.errors.map((err) => (
                                  <p key={err} className="font-body text-body-sm text-error">
                                    {err}
                                  </p>
                                ))}
                              </div>
                            )}
                          </div>
                        )}
                      </div>

                      {/* Daily Study Capacity */}
                      <div className="lg:col-span-3 flex flex-col lg:items-end gap-1">
                        {!day.available ? (
                          <span className="font-body text-body-sm text-text-secondary tabular-nums">
                            0 hrs / day
                          </span>
                        ) : (
                          <div className="flex items-center lg:justify-end gap-2">
                            <label
                              htmlFor={`${day.key}-cap`}
                              className="font-body text-body-sm text-text-secondary"
                            >
                              Max
                            </label>
                            <input
                              id={`${day.key}-cap`}
                              type="number"
                              min="0.5"
                              max="12"
                              step="0.5"
                              disabled={isSubmitting}
                              value={day.capacity}
                              onChange={(event) =>
                                handleCapacityChange(day.key, event.target.value)
                              }
                              className="w-16 h-9 px-2 text-center rounded border border-border bg-surface font-body text-body-sm text-on-surface tabular-nums focus:outline-none focus:border-primary focus:ring-1 focus:ring-primary"
                            />
                            <span className="font-body text-body-sm text-text-secondary">
                              hrs/day
                            </span>
                          </div>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            </section>

            {/* Form-level Validation Alert */}
            {submitAttempted && validation.formError && (
              <div
                id="form-error-banner"
                role="alert"
                className="p-3.5 rounded bg-soft-red text-on-soft-red flex items-center gap-2.5"
              >
                <span className="material-symbols-outlined text-[18px] shrink-0" aria-hidden="true">
                  error
                </span>
                <span id="form-error-text" className="font-body text-body-sm font-medium">
                  {validation.formError}
                </span>
              </div>
            )}

            {/* Wizard Footer Actions */}
            <div className="bg-surface border border-border rounded-md px-6 py-4 flex items-center justify-between gap-4">
              <button
                type="button"
                id="back-btn"
                disabled={isSubmitting}
                onClick={handleBack}
                className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded bg-surface border border-border font-label text-label-lg text-primary-navy hover:bg-surface-subtle focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary transition-colors duration-state-change cursor-pointer disabled:opacity-60"
              >
                <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
                  arrow_back
                </span>
                <span>Back</span>
              </button>

              <button
                type="button"
                id="continue-btn"
                disabled={isSubmitting}
                aria-busy={isSubmitting}
                onClick={handleContinue}
                className="inline-flex items-center gap-1.5 px-5 py-2.5 rounded bg-primary text-on-primary font-label text-label-lg hover:bg-primary-navy focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary transition-colors duration-state-change cursor-pointer disabled:opacity-60 disabled:cursor-not-allowed"
              >
                {isSubmitting && (
                  <span
                    className="material-symbols-outlined text-[18px] animate-spin"
                    aria-hidden="true"
                  >
                    progress_activity
                  </span>
                )}
                <span>{isSubmitting ? 'Saving...' : 'Continue'}</span>
                {!isSubmitting && (
                  <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
                    arrow_forward
                  </span>
                )}
              </button>
            </div>
          </>
        )}
      </div>
    </OnboardingLayout>
  );
}
