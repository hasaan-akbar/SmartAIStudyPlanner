import { useEffect, useMemo, useRef, useState } from 'react';
import { Navigate, useLocation, useNavigate, useSearchParams } from 'react-router-dom';
import { ONBOARDING_ROUTES, WORKSPACE_ROUTES } from '../../../app/constants/routes';
import OnboardingLayout from '../../../components/layout/OnboardingLayout';
import { useAuth } from '../../auth/hooks/useAuth';
import {
  schedulePreferencesService,
  schedulePreferencesStorage,
} from '../../availability/services/schedulePreferencesService';
import {
  DEFAULT_SCHEDULE_PREFERENCES,
  detectLocalTimezone,
} from '../../availability/validations/schedulePreferencesValidation';
import OnboardingStepper from '../components/OnboardingStepper';
import { useOnboardingProgress } from '../hooks/useOnboardingProgress';
import {
  onboardingProgressStorage,
  resolveOnboardingRedirect,
} from '../services/onboardingService';
import {
  clampDailyTargetHours,
  clampWeeklyTargetHours,
  computeStudyGoalSummary,
  DEFAULT_STUDY_GOALS,
  normalizeStudyGoalsFromPreferences,
  ONBOARDING_BREAK_DURATION_OPTIONS,
  ONBOARDING_PRIORITY_OPTIONS,
  ONBOARDING_SESSION_DURATION_OPTIONS,
} from '../validations/onboardingStepsUtils';

/**
 * Onboarding Step 3 — Study Goals (`/onboarding/goals`).
 * Matches Stitch reference `onboarding_study_goals/code.html` while preserving the existing
 * onboarding wizard sequence (`profile` → `subjects` → `goals` → `availability` → `complete`)
 * and persisting preferences through `schedulePreferencesService` (`GET/PATCH /api/v1/users/me/preferences`).
 */
export default function StudyGoalsOnboardingPage() {
  const navigate = useNavigate();
  const location = useLocation();
  const [searchParams] = useSearchParams();
  const { user, isAuthenticated, accessToken } = useAuth();
  const { backendStatus, completedSteps, skipOnboarding } = useOnboardingProgress();

  const [goals, setGoals] = useState(() => {
    const draft = schedulePreferencesStorage.read();
    return draft ? normalizeStudyGoalsFromPreferences(draft) : { ...DEFAULT_STUDY_GOALS };
  });
  const [loadedPreferencesMeta, setLoadedPreferencesMeta] = useState({
    defaultHorizonDays: DEFAULT_SCHEDULE_PREFERENCES.defaultHorizonDays,
    timezone: detectLocalTimezone(),
  });
  const [isLoadingGoals, setIsLoadingGoals] = useState(() =>
    Boolean(isAuthenticated && accessToken)
  );
  const [saveError, setSaveError] = useState(null);
  const [saveSuccessText, setSaveSuccessText] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);

  const submittingLockRef = useRef(false);

  const allowRevisit =
    Boolean(location.state?.allowRevisit) || searchParams.get('revisit') === 'true';

  useEffect(() => {
    if (!isAuthenticated || !accessToken) {
      setIsLoadingGoals(false);
      return undefined;
    }

    const controller = new AbortController();
    let active = true;

    async function hydrateGoals() {
      setIsLoadingGoals(true);
      try {
        const fetched = await schedulePreferencesService.fetchPreferences({
          signal: controller.signal,
        });
        if (!active || !fetched) return;
        setGoals(normalizeStudyGoalsFromPreferences(fetched));
        setLoadedPreferencesMeta({
          defaultHorizonDays:
            fetched.defaultHorizonDays || DEFAULT_SCHEDULE_PREFERENCES.defaultHorizonDays,
          timezone: fetched.timezone || detectLocalTimezone(),
        });
      } catch {
        // Keep local draft / defaults intact if preferences are not yet initialized
      } finally {
        if (active) setIsLoadingGoals(false);
      }
    }

    hydrateGoals();
    return () => {
      active = false;
      controller.abort();
    };
  }, [isAuthenticated, accessToken]);

  const summary = useMemo(() => computeStudyGoalSummary(goals), [goals]);

  const redirectPath = resolveOnboardingRedirect(user, backendStatus, allowRevisit);
  if (redirectPath) {
    return <Navigate to={redirectPath} replace />;
  }

  const stepperCompleted =
    completedSteps.length > 0 ? completedSteps : ['profile', 'subjects'];

  const buildPreferencesPayload = (currentGoals) => ({
    dailyCapacityHours: clampDailyTargetHours(currentGoals.dailyTargetHours),
    weeklyGoalHours: clampWeeklyTargetHours(currentGoals.weeklyTargetHours),
    preferredDurationMinutes: Number(currentGoals.sessionDurationMinutes),
    breakDurationMinutes: Number(currentGoals.breakDurationMinutes),
    breakRemindersEnabled: Boolean(currentGoals.breakRemindersEnabled),
    priorityStrategy: currentGoals.priorityStrategy,
    defaultHorizonDays: loadedPreferencesMeta.defaultHorizonDays,
    timezone: loadedPreferencesMeta.timezone,
  });

  const updateGoal = (key, value) => {
    setGoals((prev) => {
      const next = { ...prev, [key]: value };
      schedulePreferencesStorage.save(buildPreferencesPayload(next));
      return next;
    });
    if (saveError) setSaveError(null);
    if (saveSuccessText) setSaveSuccessText('');
  };

  const handleSkip = async () => {
    if (isSubmitting) return;
    schedulePreferencesStorage.save(buildPreferencesPayload(goals));
    await skipOnboarding();
    navigate(WORKSPACE_ROUTES.DASHBOARD);
  };

  const handleBack = () => {
    schedulePreferencesStorage.save(buildPreferencesPayload(goals));
    navigate(ONBOARDING_ROUTES.SUBJECTS);
  };

  const handleContinue = async () => {
    if (submittingLockRef.current || isSubmitting) return;

    setSaveError(null);
    setSaveSuccessText('');

    const payload = buildPreferencesPayload(goals);
    schedulePreferencesStorage.save(payload);
    submittingLockRef.current = true;
    setIsSubmitting(true);

    try {
      await schedulePreferencesService.updatePreferences(payload);
      onboardingProgressStorage.markStepCompleted('goals');
      setSaveSuccessText(
        `Study goals saved (${payload.weeklyGoalHours} hrs/week). Proceeding to Step 4: Weekly Availability...`
      );
      navigate(ONBOARDING_ROUTES.AVAILABILITY);
    } catch (normalizedError) {
      setSaveError({
        title: normalizedError?.title || 'Could not save study goals',
        message:
          normalizedError?.message ||
          'Unable to persist your study goals right now. Your selections have been preserved locally.',
      });
    } finally {
      submittingLockRef.current = false;
      setIsSubmitting(false);
    }
  };

  return (
    <OnboardingLayout
      progressLabel="Step 3 of 4 · Study Goals"
      progressPercent={75}
      onSkip={handleSkip}
      mainClassName="flex-1 py-8 sm:py-10 px-4 sm:px-6 lg:px-8"
    >
      <div className="max-w-[1120px] mx-auto flex flex-col gap-6">
        {/* 4-Step Visual Stepper */}
        <OnboardingStepper currentStepKey="goals" completedSteps={stepperCompleted} />

        {/* Step Heading */}
        <div className="flex flex-col gap-1">
          <span className="font-label text-label-md text-primary uppercase tracking-wider">
            Step 3 of 4
          </span>
          <h1 className="font-headline text-headline-md text-primary-navy">
            Set your study goals and pacing
          </h1>
          <p className="font-body text-body-md text-text-secondary max-w-2xl text-pretty">
            Choose realistic daily and weekly targets, session lengths, and planning priorities so
            your schedule fits how you focus best.
          </p>
        </div>

        {isLoadingGoals ? (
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
            <span className="font-body text-body-md">Loading saved study goals...</span>
          </div>
        ) : (
          <>
            {/* Verified Save Banner */}
            {saveSuccessText ? (
              <div
                id="step-status-banner"
                className="p-3.5 rounded bg-soft-green text-on-soft-green flex items-center gap-2.5"
                role="status"
                aria-live="polite"
              >
                <span
                  className="material-symbols-outlined text-[18px] shrink-0"
                  aria-hidden="true"
                >
                  check_circle
                </span>
                <span id="step-status-text" className="font-body text-body-sm font-medium">
                  {saveSuccessText}
                </span>
              </div>
            ) : null}

            {/* Honest Persistence Failure Banner */}
            {saveError ? (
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
            ) : null}

            {/* 12-Column Split: Goals Controls (Left) + Visual Summary (Right) */}
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
              {/* Left Column: Goal Configuration Controls */}
              <section
                className="lg:col-span-7 bg-surface border border-border rounded-md p-6 flex flex-col gap-6"
                aria-labelledby="goals-form-heading"
              >
                <div className="pb-3 border-b border-border">
                  <h2
                    id="goals-form-heading"
                    className="font-headline text-title-md text-primary-navy"
                  >
                    Study targets &amp; session preferences
                  </h2>
                </div>

                {/* 1. Daily Study Target */}
                <div className="flex flex-col gap-2.5">
                  <div className="flex items-center justify-between gap-3">
                    <label
                      htmlFor="daily-target-range"
                      className="font-label text-label-lg text-primary-navy"
                    >
                      Daily study target
                    </label>
                    <div className="flex items-center gap-1.5">
                      <input
                        id="daily-target-num"
                        type="number"
                        min="0.5"
                        max="10"
                        step="0.5"
                        disabled={isSubmitting}
                        value={goals.dailyTargetHours}
                        onChange={(e) =>
                          updateGoal('dailyTargetHours', clampDailyTargetHours(e.target.value))
                        }
                        aria-label="Daily study target in hours"
                        className="w-16 h-9 px-2 text-center rounded border border-border bg-surface font-headline text-title-sm text-primary-navy tabular-nums focus:outline-none focus:border-primary focus:ring-1 focus:ring-primary"
                      />
                      <span className="font-body text-body-sm text-text-secondary">hrs / day</span>
                    </div>
                  </div>
                  <input
                    id="daily-target-range"
                    type="range"
                    min="0.5"
                    max="10"
                    step="0.5"
                    disabled={isSubmitting}
                    value={goals.dailyTargetHours}
                    onChange={(e) =>
                      updateGoal('dailyTargetHours', clampDailyTargetHours(e.target.value))
                    }
                    className="w-full accent-primary cursor-pointer"
                  />
                  <div className="flex items-center justify-between font-body text-body-sm text-text-secondary tabular-nums">
                    <span>0.5 hr</span>
                    <span>5.0 hrs</span>
                    <span>10.0 hrs</span>
                  </div>
                </div>

                {/* 2. Weekly Study Target */}
                <div className="flex flex-col gap-2.5 pt-5 border-t border-border">
                  <div className="flex items-center justify-between gap-3">
                    <label
                      htmlFor="weekly-target-range"
                      className="font-label text-label-lg text-primary-navy"
                    >
                      Weekly study target
                    </label>
                    <div className="flex items-center gap-1.5">
                      <input
                        id="weekly-target-num"
                        type="number"
                        min="2"
                        max="50"
                        step="1"
                        disabled={isSubmitting}
                        value={goals.weeklyTargetHours}
                        onChange={(e) =>
                          updateGoal('weeklyTargetHours', clampWeeklyTargetHours(e.target.value))
                        }
                        aria-label="Weekly study target in hours"
                        className="w-16 h-9 px-2 text-center rounded border border-border bg-surface font-headline text-title-sm text-primary-navy tabular-nums focus:outline-none focus:border-primary focus:ring-1 focus:ring-primary"
                      />
                      <span className="font-body text-body-sm text-text-secondary">
                        hrs / week
                      </span>
                    </div>
                  </div>
                  <input
                    id="weekly-target-range"
                    type="range"
                    min="2"
                    max="50"
                    step="1"
                    disabled={isSubmitting}
                    value={goals.weeklyTargetHours}
                    onChange={(e) =>
                      updateGoal('weeklyTargetHours', clampWeeklyTargetHours(e.target.value))
                    }
                    className="w-full accent-primary cursor-pointer"
                  />
                  <div className="flex items-center justify-between font-body text-body-sm text-text-secondary tabular-nums">
                    <span>2 hrs</span>
                    <span>25 hrs</span>
                    <span>50 hrs</span>
                  </div>
                </div>

                {/* 3. Preferred Study Session Duration */}
                <div className="flex flex-col gap-2.5 pt-5 border-t border-border">
                  <div className="flex flex-col gap-0.5">
                    <span className="font-label text-label-lg text-primary-navy">
                      Preferred study session duration
                    </span>
                    <span className="font-body text-body-sm text-text-secondary">
                      Length of each focused study block before a break.
                    </span>
                  </div>
                  <div
                    className="grid grid-cols-2 sm:grid-cols-4 gap-2"
                    role="radiogroup"
                    aria-label="Preferred study session duration"
                  >
                    {ONBOARDING_SESSION_DURATION_OPTIONS.map((option) => {
                      const isSelected = Number(goals.sessionDurationMinutes) === option.value;
                      return (
                        <label
                          key={option.value}
                          className={`min-w-0 flex flex-col items-center justify-center py-2.5 px-2 rounded border cursor-pointer transition-colors duration-state-change ${
                            isSelected
                              ? 'border-primary bg-soft-teal/40'
                              : 'border-border bg-surface hover:border-primary'
                          }`}
                        >
                          <input
                            type="radio"
                            name="sessionDuration"
                            value={option.value}
                            disabled={isSubmitting}
                            checked={isSelected}
                            onChange={() => updateGoal('sessionDurationMinutes', option.value)}
                            className="sr-only"
                          />
                          <span className="font-headline text-title-sm text-primary-navy tabular-nums">
                            {option.label}
                          </span>
                          <span
                            className={`font-body text-body-sm truncate ${
                              isSelected ? 'text-primary-navy' : 'text-text-secondary'
                            }`}
                          >
                            {option.subtitle}
                          </span>
                        </label>
                      );
                    })}
                  </div>
                </div>

                {/* 4. Break Preferences */}
                <div className="flex flex-col gap-3 pt-5 border-t border-border">
                  <div className="flex flex-col gap-0.5">
                    <span className="font-label text-label-lg text-primary-navy">
                      Break preferences
                    </span>
                    <span className="font-body text-body-sm text-text-secondary">
                      Rest interval scheduled between consecutive study blocks.
                    </span>
                  </div>
                  <div
                    className="grid grid-cols-3 gap-2"
                    role="radiogroup"
                    aria-label="Break duration"
                  >
                    {ONBOARDING_BREAK_DURATION_OPTIONS.map((option) => {
                      const isSelected = Number(goals.breakDurationMinutes) === option.value;
                      return (
                        <label
                          key={option.value}
                          className={`min-w-0 flex items-center justify-center py-2 px-2 rounded border cursor-pointer transition-colors duration-state-change ${
                            isSelected
                              ? 'border-primary bg-soft-teal/40'
                              : 'border-border bg-surface hover:border-primary'
                          }`}
                        >
                          <input
                            type="radio"
                            name="breakDuration"
                            value={option.value}
                            disabled={isSubmitting}
                            checked={isSelected}
                            onChange={() => updateGoal('breakDurationMinutes', option.value)}
                            className="sr-only"
                          />
                          <span
                            className={`font-label text-label-md truncate tabular-nums ${
                              isSelected ? 'text-primary-navy' : 'text-on-surface'
                            }`}
                          >
                            {option.label}
                          </span>
                        </label>
                      );
                    })}
                  </div>
                  <label className="inline-flex items-center gap-2.5 cursor-pointer pt-1">
                    <input
                      id="break-reminders-toggle"
                      type="checkbox"
                      disabled={isSubmitting}
                      checked={goals.breakRemindersEnabled}
                      onChange={(e) => updateGoal('breakRemindersEnabled', e.target.checked)}
                      className="rounded border-border text-primary accent-primary focus:ring-primary"
                    />
                    <span className="font-body text-body-sm text-text-secondary">
                      Include automatic break reminders between back-to-back sessions
                    </span>
                  </label>
                </div>

                {/* 5. Planning Priorities */}
                <div className="flex flex-col gap-2.5 pt-5 border-t border-border">
                  <div className="flex flex-col gap-0.5">
                    <span className="font-label text-label-lg text-primary-navy">
                      Planning priorities
                    </span>
                    <span className="font-body text-body-sm text-text-secondary">
                      How the planner should sequence your tasks when your week fills up.
                    </span>
                  </div>
                  <div
                    className="flex flex-col gap-2.5"
                    role="radiogroup"
                    aria-label="Planning priorities"
                  >
                    {ONBOARDING_PRIORITY_OPTIONS.map((option) => {
                      const isSelected = goals.priorityStrategy === option.value;
                      return (
                        <label
                          key={option.value}
                          className={`flex items-start gap-3 p-3.5 rounded border cursor-pointer transition-colors duration-state-change ${
                            isSelected
                              ? 'border-primary bg-soft-teal/40'
                              : 'border-border bg-surface hover:border-primary'
                          }`}
                        >
                          <input
                            type="radio"
                            name="priorityMode"
                            value={option.value}
                            disabled={isSubmitting}
                            checked={isSelected}
                            onChange={() => updateGoal('priorityStrategy', option.value)}
                            className="mt-0.5 text-primary accent-primary focus:ring-primary"
                          />
                          <div className="flex flex-col gap-0.5">
                            <span className="font-label text-label-lg text-primary-navy">
                              {option.label}
                            </span>
                            <span className="font-body text-body-sm text-text-secondary">
                              {option.description}
                            </span>
                          </div>
                        </label>
                      );
                    })}
                  </div>
                </div>
              </section>

              {/* Right Column: Visual Summary of Selected Study Goals */}
              <aside
                className="lg:col-span-5 bg-surface border border-border rounded-md p-6 flex flex-col gap-5"
                aria-labelledby="summary-heading"
              >
                <div className="flex items-center justify-between gap-2 pb-3 border-b border-border">
                  <h2 id="summary-heading" className="font-headline text-title-md text-primary-navy">
                    Your study goal summary
                  </h2>
                  <span className="px-2.5 py-0.5 rounded-full bg-soft-teal text-primary-navy font-label text-label-md">
                    Live preview
                  </span>
                </div>

                {/* Key Metrics Grid */}
                <div className="grid grid-cols-2 gap-3">
                  <div className="p-3.5 rounded bg-background border border-border flex flex-col gap-1">
                    <span className="font-label text-label-md text-text-secondary">
                      Daily target
                    </span>
                    <span
                      id="sum-daily"
                      className="font-headline text-headline-sm text-primary-navy tabular-nums"
                    >
                      {summary.dailyFormatted}
                    </span>
                  </div>
                  <div className="p-3.5 rounded bg-background border border-border flex flex-col gap-1">
                    <span className="font-label text-label-md text-text-secondary">
                      Weekly target
                    </span>
                    <span
                      id="sum-weekly"
                      className="font-headline text-headline-sm text-primary tabular-nums"
                    >
                      {summary.weeklyFormatted}
                    </span>
                  </div>
                  <div className="p-3.5 rounded bg-background border border-border flex flex-col gap-1">
                    <span className="font-label text-label-md text-text-secondary">
                      Focus / Break
                    </span>
                    <span
                      id="sum-cadence"
                      className="font-headline text-title-md text-primary-navy tabular-nums"
                    >
                      {summary.cadenceFormatted}
                    </span>
                  </div>
                  <div className="p-3.5 rounded bg-background border border-border flex flex-col gap-1">
                    <span className="font-label text-label-md text-text-secondary">
                      Est. weekly blocks
                    </span>
                    <span
                      id="sum-sessions"
                      className="font-headline text-title-md text-primary-navy tabular-nums"
                    >
                      {summary.estimatedWeeklySessions} sessions
                    </span>
                  </div>
                </div>

                {/* Visual Cadence Bar */}
                <div className="flex flex-col gap-2 pt-1">
                  <div className="flex items-center justify-between">
                    <span className="font-label text-label-md text-primary-navy">
                      Sample study cycle
                    </span>
                    <span
                      id="sum-cycle-total"
                      className="font-body text-body-sm text-text-secondary tabular-nums"
                    >
                      {summary.totalCycleMinutes} min per cycle
                    </span>
                  </div>
                  <div
                    className="h-3 w-full rounded-full bg-surface-subtle overflow-hidden flex"
                    aria-hidden="true"
                  >
                    <div
                      id="bar-focus"
                      className="h-full bg-primary transition-all duration-state-change"
                      style={{ width: `${summary.focusPercent}%` }}
                    />
                    <div
                      id="bar-break"
                      className="h-full bg-soft-amber border-l border-surface transition-all duration-state-change"
                      style={{ width: `${summary.breakPercent}%` }}
                    />
                  </div>
                  <div className="flex items-center justify-between font-body text-body-sm text-text-secondary">
                    <span id="bar-focus-label" className="inline-flex items-center gap-1.5">
                      <span
                        className="w-2.5 h-2.5 rounded-full bg-primary inline-block"
                        aria-hidden="true"
                      />
                      {goals.sessionDurationMinutes} min focus
                    </span>
                    <span id="bar-break-label" className="inline-flex items-center gap-1.5">
                      <span
                        className="w-2.5 h-2.5 rounded-full bg-warning inline-block"
                        aria-hidden="true"
                      />
                      {goals.breakDurationMinutes} min break
                    </span>
                  </div>
                </div>

                {/* Active Priority & Pace Readout */}
                <div className="p-4 rounded bg-surface-subtle border border-border flex flex-col gap-2">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-label text-label-md text-text-secondary">
                      Scheduling priority
                    </span>
                    <span
                      id="sum-priority"
                      className="px-2.5 py-0.5 rounded-full bg-surface border border-border font-label text-label-md text-primary-navy"
                    >
                      {summary.priorityLabel}
                    </span>
                  </div>
                  <p id="sum-pace-note" className="font-body text-body-sm text-text-secondary">
                    {summary.paceNote}
                  </p>
                </div>

                {/* Grounded Expectation Note */}
                <div className="flex items-start gap-2.5 pt-2 border-t border-border">
                  <span
                    className="material-symbols-outlined text-[18px] text-primary shrink-0 mt-0.5"
                    aria-hidden="true"
                  >
                    info
                  </span>
                  <p className="font-body text-body-sm text-text-secondary text-pretty">
                    These targets guide how your weekly study blocks are structured. Consistency
                    helps build steady habits, and you can adjust your goals anytime as your
                    coursework changes.
                  </p>
                </div>
              </aside>
            </div>

            {/* Wizard Footer Actions */}
            <div className="bg-surface border border-border rounded-md px-6 py-4 flex items-center justify-between gap-4">
              <button
                type="button"
                id="back-btn"
                disabled={isSubmitting}
                onClick={handleBack}
                className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded bg-surface border border-border font-label text-label-lg text-primary-navy hover:bg-surface-subtle transition-colors duration-state-change cursor-pointer disabled:opacity-60"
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
                className="inline-flex items-center gap-1.5 px-5 py-2.5 rounded bg-primary text-on-primary font-label text-label-lg hover:bg-primary-navy transition-colors duration-state-change cursor-pointer disabled:opacity-60 disabled:cursor-not-allowed"
              >
                {isSubmitting ? (
                  <span
                    className="material-symbols-outlined text-[18px] animate-spin"
                    aria-hidden="true"
                  >
                    progress_activity
                  </span>
                ) : null}
                <span>{isSubmitting ? 'Saving...' : 'Continue'}</span>
                {!isSubmitting ? (
                  <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
                    arrow_forward
                  </span>
                ) : null}
              </button>
            </div>
          </>
        )}
      </div>
    </OnboardingLayout>
  );
}
