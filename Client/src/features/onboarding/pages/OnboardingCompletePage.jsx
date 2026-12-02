import { useMemo, useRef, useState } from 'react';
import { Link, Navigate, useLocation, useNavigate, useSearchParams } from 'react-router-dom';
import { ONBOARDING_ROUTES, WORKSPACE_ROUTES } from '../../../app/constants/routes';
import OnboardingLayout from '../../../components/layout/OnboardingLayout';
import { useAuth } from '../../auth/hooks/useAuth';
import { availabilityDraftStorage } from '../../availability/services/availabilityService';
import { validateWeeklySchedule } from '../../availability/validations/availabilityValidation';
import {
  cloneNotificationPreferences,
  DEFAULT_NOTIFICATION_PREFERENCES,
  getBrowserNotificationPermission,
  NOTIFICATION_CATEGORIES,
  serializeNotificationPreferences,
  summarizeNotificationPreferences,
} from '../../notifications/validations/notificationPreferences';
import { useOnboardingProgress } from '../hooks/useOnboardingProgress';
import {
  onboardingProgressStorage,
  onboardingService,
  resolveOnboardingRedirect,
} from '../services/onboardingService';

export default function OnboardingCompletePage() {
  const navigate = useNavigate();
  const location = useLocation();
  const [searchParams] = useSearchParams();
  const { user, updateUser } = useAuth();
  const { backendStatus, skipOnboarding } = useOnboardingProgress();

  const [preferences, setPreferences] = useState(() =>
    cloneNotificationPreferences(
      onboardingProgressStorage.readNotificationPrefsDraft() || DEFAULT_NOTIFICATION_PREFERENCES
    )
  );
  const [browserPermission, setBrowserPermission] = useState(() =>
    getBrowserNotificationPermission()
  );
  const [isRequestingPermission, setIsRequestingPermission] = useState(false);

  // View state: 'preferences' | 'complete' (enters 'complete' ONLY after verified backend persistence)
  const [viewState, setViewState] = useState('preferences');
  const [completionSummary, setCompletionSummary] = useState(null);
  const [saveError, setSaveError] = useState(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const submittingLockRef = useRef(false);

  const allowRevisit =
    Boolean(location.state?.allowRevisit) || searchParams.get('revisit') === 'true';

  // Prevent repeated onboarding for accounts that already completed onboarding in a previous session
  const redirectPath = resolveOnboardingRedirect(
    user,
    backendStatus,
    allowRevisit || viewState === 'complete'
  );

  const notificationSummary = useMemo(
    () => summarizeNotificationPreferences(preferences),
    [preferences]
  );

  // Pull real local availability draft for accurate summary when backend summary isn't provided
  const availabilitySummary = useMemo(() => {
    if (completionSummary?.availability) {
      return completionSummary.availability;
    }
    const savedDraft = availabilityDraftStorage.read();
    if (!savedDraft) return null;
    const stats = validateWeeklySchedule(savedDraft);
    const activeNames = savedDraft.filter((d) => d.available).map((d) => d.short);
    return {
      headline: `${stats.activeDays} active days · ${stats.totalWeeklyCapacityHours.toFixed(1)} hrs capacity`,
      detail:
        activeNames.length > 0
          ? `Configured for ${activeNames.join(', ')}`
          : 'You can update weekly availability anytime from your workspace.',
    };
  }, [completionSummary]);

  const profileDraft = useMemo(() => onboardingProgressStorage.readAcademicProfileDraft(), []);

  if (redirectPath) {
    return <Navigate to={redirectPath} replace />;
  }

  const handleToggleChannel = (categoryKey, channel) => {
    setPreferences((prev) => {
      const next = {
        ...prev,
        [categoryKey]: {
          ...prev[categoryKey],
          [channel]: !prev[categoryKey][channel],
        },
      };
      onboardingProgressStorage.saveNotificationPrefsDraft(next);
      return next;
    });
    if (saveError) setSaveError(null);
  };

  // Browser notification permission is requested ONLY on explicit user click; denied permission never blocks onboarding
  const handleRequestBrowserPermission = async () => {
    if (
      isRequestingPermission ||
      typeof window === 'undefined' ||
      !('Notification' in window)
    ) {
      return;
    }

    setIsRequestingPermission(true);
    try {
      const result = await window.Notification.requestPermission();
      setBrowserPermission(result || 'default');
    } catch {
      setBrowserPermission(getBrowserNotificationPermission());
    } finally {
      setIsRequestingPermission(false);
    }
  };

  const handleSkip = async () => {
    if (isSubmitting) return;
    onboardingProgressStorage.saveNotificationPrefsDraft(preferences);
    await skipOnboarding();
    navigate(WORKSPACE_ROUTES.DASHBOARD);
  };

  const handleBack = () => {
    onboardingProgressStorage.saveNotificationPrefsDraft(preferences);
    navigate(ONBOARDING_ROUTES.AVAILABILITY);
  };

  const handleSaveAndFinish = async () => {
    if (submittingLockRef.current || isSubmitting) {
      return;
    }

    setSaveError(null);
    onboardingProgressStorage.saveNotificationPrefsDraft(preferences);
    submittingLockRef.current = true;
    setIsSubmitting(true);

    try {
      const serialized = serializeNotificationPreferences(preferences, browserPermission);
      const result = await onboardingService.completeOnboarding({
        notificationPreferences: serialized,
      });

      onboardingProgressStorage.markCompleted();
      updateUser({
        onboardingCompleted: true,
        onboarding_completed_at: result.onboardingCompletedAt || new Date().toISOString(),
      });
      setCompletionSummary(result.summary || null);
      setViewState('complete');
    } catch (normalizedError) {
      setSaveError({
        title: normalizedError?.title || 'Could not complete onboarding',
        message:
          normalizedError?.message ||
          'Unable to save your notification preferences and mark onboarding complete right now. Please try again.',
      });
    } finally {
      submittingLockRef.current = false;
      setIsSubmitting(false);
    }
  };

  const isComplete = viewState === 'complete';

  return (
    <OnboardingLayout
      progressLabel={isComplete ? 'Setup Complete' : 'Final Step · Notifications'}
      progressPercent={100}
      showSkip={!isComplete}
      onSkip={handleSkip}
      mainClassName="flex-1 py-8 sm:py-10 px-4 sm:px-6 lg:px-8"
    >
      <div className="max-w-3xl mx-auto flex flex-col gap-6">
        {/* STATE 1: Notification Preferences */}
        {!isComplete ? (
          <section
            id="view-preferences"
            className="bg-surface border border-border rounded-md p-6 sm:p-8 flex flex-col gap-6"
            aria-labelledby="notif-heading"
          >
            <header className="flex flex-col gap-1.5 pb-4 border-b border-border">
              <span className="font-label text-label-md text-primary uppercase tracking-wider">
                Final Step · Preferences
              </span>
              <h1 id="notif-heading" className="font-headline text-headline-md text-primary-navy">
                Choose how you want to stay on track
              </h1>
              <p className="font-body text-body-md text-text-secondary text-pretty">
                Enable reminders for upcoming study blocks, exams, and assignment deadlines across
                your preferred channels. You can update these anytime in Settings.
              </p>
            </header>

            {/* Backend Save Error Banner */}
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

            {/* Channel Matrix Header (Desktop) */}
            <div className="hidden sm:grid sm:grid-cols-12 gap-4 px-4 py-2.5 rounded bg-surface-subtle border border-border items-center">
              <div className="col-span-8 font-label text-label-md text-text-secondary">
                Notification Category
              </div>
              <div className="col-span-2 text-center font-label text-label-md text-primary-navy">
                In-App
              </div>
              <div className="col-span-2 text-center font-label text-label-md text-primary-navy">
                Email
              </div>
            </div>

            {/* 4 Notification Categories with Separate In-App / Email Channel Switches */}
            <div className="divide-y divide-border border border-border rounded-md overflow-hidden">
              {NOTIFICATION_CATEGORIES.map((category) => {
                const state = preferences[category.key];
                return (
                  <div
                    key={category.key}
                    className="grid grid-cols-1 sm:grid-cols-12 gap-4 p-4 items-center bg-surface"
                  >
                    <div className="sm:col-span-8 flex items-start gap-3">
                      <span
                        className={`w-9 h-9 rounded flex items-center justify-center shrink-0 mt-0.5 ${category.iconWrapperClass}`}
                      >
                        <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
                          {category.icon}
                        </span>
                      </span>
                      <div className="flex flex-col gap-0.5">
                        <span className="font-headline text-title-sm text-primary-navy">
                          {category.title}
                        </span>
                        <span className="font-body text-body-sm text-text-secondary">
                          {category.description}
                        </span>
                      </div>
                    </div>

                    {/* In-App Switch */}
                    <div className="sm:col-span-2 flex items-center justify-between sm:justify-center gap-2">
                      <span className="sm:hidden font-label text-label-md text-text-secondary">
                        In-App
                      </span>
                      <label className="relative inline-flex items-center cursor-pointer">
                        <input
                          type="checkbox"
                          role="switch"
                          disabled={isSubmitting}
                          checked={state.inApp}
                          onChange={() => handleToggleChannel(category.key, 'inApp')}
                          aria-label={`In-App notifications for ${category.title}`}
                          className="sr-only peer"
                        />
                        <span className="w-10 h-6 bg-surface-subtle border border-border rounded-full peer peer-checked:bg-primary peer-checked:border-primary peer-focus-visible:outline peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-primary transition-colors duration-state-change" />
                        <span className="absolute left-1 top-1 w-4 h-4 bg-surface border border-border rounded-full peer-checked:translate-x-4 peer-checked:border-transparent transition-transform duration-state-change" />
                      </label>
                    </div>

                    {/* Email Switch */}
                    <div className="sm:col-span-2 flex items-center justify-between sm:justify-center gap-2">
                      <span className="sm:hidden font-label text-label-md text-text-secondary">
                        Email
                      </span>
                      <label className="relative inline-flex items-center cursor-pointer">
                        <input
                          type="checkbox"
                          role="switch"
                          disabled={isSubmitting}
                          checked={state.email}
                          onChange={() => handleToggleChannel(category.key, 'email')}
                          aria-label={`Email notifications for ${category.title}`}
                          className="sr-only peer"
                        />
                        <span className="w-10 h-6 bg-surface-subtle border border-border rounded-full peer peer-checked:bg-primary peer-checked:border-primary peer-focus-visible:outline peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-primary transition-colors duration-state-change" />
                        <span className="absolute left-1 top-1 w-4 h-4 bg-surface border border-border rounded-full peer-checked:translate-x-4 peer-checked:border-transparent transition-transform duration-state-change" />
                      </label>
                    </div>
                  </div>
                );
              })}
            </div>

            {/* Optional Browser Notification Permission (Explicit User Action Only, Never Blocking) */}
            <div className="p-4 rounded-md bg-background border border-border flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="flex items-start gap-3">
                <span className="w-9 h-9 rounded bg-surface border border-border text-primary-navy flex items-center justify-center shrink-0 mt-0.5">
                  <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
                    notifications_active
                  </span>
                </span>
                <div className="flex flex-col gap-0.5">
                  <span className="font-headline text-title-sm text-primary-navy">
                    Browser study alerts (optional)
                  </span>
                  <span className="font-body text-body-sm text-text-secondary">
                    {browserPermission === 'granted'
                      ? 'Browser alerts are enabled for upcoming focus sessions.'
                      : browserPermission === 'denied'
                        ? 'Browser alerts are blocked in your browser settings. In-app and email reminders still work normally.'
                        : browserPermission === 'unsupported'
                          ? 'This browser does not support desktop notification prompts. In-app and email reminders remain available.'
                          : 'Receive desktop prompts when a scheduled focus session begins. You can continue without enabling this.'}
                  </span>
                </div>
              </div>

              {browserPermission === 'default' && (
                <button
                  type="button"
                  disabled={isRequestingPermission || isSubmitting}
                  onClick={handleRequestBrowserPermission}
                  className="px-3.5 py-2 rounded border border-border bg-surface text-primary-navy font-label text-label-md hover:bg-surface-subtle focus-visible:outline focus-visible:outline-2 focus-visible:outline-primary transition-colors duration-state-change whitespace-nowrap cursor-pointer disabled:opacity-60"
                >
                  {isRequestingPermission ? 'Requesting...' : 'Enable Browser Alerts'}
                </button>
              )}

              {browserPermission === 'granted' && (
                <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-soft-green text-on-soft-green font-label text-label-md whitespace-nowrap self-start sm:self-center">
                  <span className="material-symbols-outlined text-[15px]" aria-hidden="true">
                    check_circle
                  </span>
                  <span>Enabled</span>
                </span>
              )}

              {browserPermission === 'denied' && (
                <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-surface-subtle text-text-secondary font-label text-label-md whitespace-nowrap self-start sm:self-center">
                  <span>Blocked in browser</span>
                </span>
              )}
            </div>

            {/* Preferences Footer Actions */}
            <div className="flex items-center justify-between gap-4 pt-2">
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
                id="save-finish-btn"
                disabled={isSubmitting}
                aria-busy={isSubmitting}
                onClick={handleSaveAndFinish}
                className="inline-flex items-center gap-2 px-5 py-2.5 rounded bg-primary text-on-primary font-label text-label-lg hover:bg-primary-navy focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary transition-colors duration-state-change cursor-pointer disabled:opacity-60 disabled:cursor-not-allowed"
              >
                {isSubmitting && (
                  <span
                    className="material-symbols-outlined text-[18px] animate-spin"
                    aria-hidden="true"
                  >
                    progress_activity
                  </span>
                )}
                <span>{isSubmitting ? 'Finishing setup...' : 'Save & Finish Setup'}</span>
                {!isSubmitting && (
                  <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
                    check_circle
                  </span>
                )}
              </button>
            </div>
          </section>
        ) : (
          /* STATE 2: Verified Setup Completion State */
          <section
            id="view-complete"
            role="status"
            aria-live="polite"
            className="bg-surface border border-border rounded-md p-6 sm:p-10 flex flex-col gap-8"
            aria-labelledby="complete-heading"
          >
            {/* Celebration Header */}
            <div className="flex flex-col items-center text-center gap-3 max-w-xl mx-auto">
              <span className="w-14 h-14 rounded-full bg-soft-green text-on-soft-green flex items-center justify-center">
                <span className="material-symbols-outlined text-[28px]" aria-hidden="true">
                  task_alt
                </span>
              </span>
              <span className="px-3 py-1 rounded-full bg-soft-teal text-primary-navy font-label text-label-md">
                Onboarding complete
              </span>
              <h1 id="complete-heading" className="font-headline text-headline-lg text-primary-navy">
                Your Study Workspace Is Ready.
              </h1>
              <p className="font-body text-body-md text-text-secondary text-pretty">
                Your academic profile, weekly availability, and reminder preferences are saved. You
                can open your dashboard or adjust any setting anytime.
              </p>
            </div>

            {/* Summary Grid of Real Configured Data */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              {/* Academic Profile / Subjects Summary */}
              <div className="p-4 rounded-md bg-background border border-border flex flex-col gap-2">
                <div className="flex items-center justify-between gap-2">
                  <span className="font-label text-label-md text-text-secondary">
                    Academic profile
                  </span>
                  <span className="material-symbols-outlined text-[18px] text-primary" aria-hidden="true">
                    school
                  </span>
                </div>
                <span className="font-headline text-title-md text-primary-navy">
                  {completionSummary?.academicProfile?.program ||
                    profileDraft?.degreeProgram ||
                    'Configured in workspace'}
                </span>
                <p className="font-body text-body-sm text-text-secondary">
                  {completionSummary?.academicProfile?.institution ||
                    profileDraft?.institutionName ||
                    'Manage your institution, subjects, and term settings anytime.'}
                </p>
              </div>

              {/* Subjects / Study Goals Summary */}
              <div className="p-4 rounded-md bg-background border border-border flex flex-col gap-2">
                <div className="flex items-center justify-between gap-2">
                  <span className="font-label text-label-md text-text-secondary">
                    Subjects &amp; goals
                  </span>
                  <span className="material-symbols-outlined text-[18px] text-primary" aria-hidden="true">
                    menu_book
                  </span>
                </div>
                <span className="font-headline text-title-md text-primary-navy tabular-nums">
                  {typeof completionSummary?.subjectCount === 'number'
                    ? `${completionSummary.subjectCount} active ${
                        completionSummary.subjectCount === 1 ? 'course' : 'courses'
                      }`
                    : 'Ready to organize'}
                </span>
                <p className="font-body text-body-sm text-text-secondary">
                  {completionSummary?.goalsDescription ||
                    'Add or update subjects, assignments, and study goals directly in your workspace.'}
                </p>
              </div>

              {/* Weekly Availability Summary */}
              <div className="p-4 rounded-md bg-background border border-border flex flex-col gap-2">
                <div className="flex items-center justify-between gap-2">
                  <span className="font-label text-label-md text-text-secondary">
                    Weekly availability
                  </span>
                  <span className="material-symbols-outlined text-[18px] text-primary" aria-hidden="true">
                    calendar_month
                  </span>
                </div>
                <span className="font-headline text-title-md text-primary-navy tabular-nums">
                  {availabilitySummary?.headline || 'Saved to schedule'}
                </span>
                <p className="font-body text-body-sm text-text-secondary">
                  {availabilitySummary?.detail ||
                    'Available windows and daily caps are ready for study plan generation.'}
                </p>
              </div>

              {/* Notification Channels Summary */}
              <div className="p-4 rounded-md bg-background border border-border flex flex-col gap-2">
                <div className="flex items-center justify-between gap-2">
                  <span className="font-label text-label-md text-text-secondary">
                    Notification channels
                  </span>
                  <span className="material-symbols-outlined text-[18px] text-primary" aria-hidden="true">
                    notifications_active
                  </span>
                </div>
                <span
                  id="summary-notif-count"
                  className="font-headline text-title-md text-primary-navy tabular-nums"
                >
                  {notificationSummary.countLabel}
                </span>
                <p id="summary-notif-detail" className="font-body text-body-sm text-text-secondary">
                  {notificationSummary.detailLabel}
                </p>
              </div>
            </div>

            {/* Primary CTA: Go to Dashboard */}
            <div className="flex flex-col sm:flex-row items-center justify-center gap-3 pt-2">
              <Link
                to={WORKSPACE_ROUTES.DASHBOARD}
                replace
                id="go-dashboard-btn"
                className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-6 py-3 rounded bg-primary text-on-primary font-label text-label-lg hover:bg-primary-navy focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary transition-colors duration-state-change"
              >
                <span>Go to Dashboard</span>
                <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
                  arrow_forward
                </span>
              </Link>
              <button
                type="button"
                id="edit-prefs-btn"
                onClick={() => setViewState('preferences')}
                className="w-full sm:w-auto inline-flex items-center justify-center gap-1.5 px-4 py-3 rounded bg-surface border border-border font-label text-label-lg text-primary-navy hover:bg-surface-subtle focus-visible:outline focus-visible:outline-2 focus-visible:outline-primary transition-colors duration-state-change cursor-pointer"
              >
                <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
                  tune
                </span>
                <span>Edit notification preferences</span>
              </button>
            </div>
          </section>
        )}
      </div>
    </OnboardingLayout>
  );
}
