import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Link, NavLink } from 'react-router-dom';
import { WORKSPACE_ROUTES } from '../../../app/constants/routes';
import WorkspaceLayout from '../../../components/layout/WorkspaceLayout';
import {
  schedulePreferencesService,
  schedulePreferencesStorage,
} from '../../availability/services/schedulePreferencesService';
import {
  onboardingProgressStorage,
  onboardingService,
} from '../../onboarding/services/onboardingService';
import { subjectsService } from '../../subjects/services/subjectsService';
import { profileService } from '../services/profileService';
import {
  ACADEMIC_HORIZON_OPTIONS,
  ACADEMIC_PRIORITY_WEIGHTING_OPTIONS,
  ACADEMIC_SEMESTER_OPTIONS,
  ACADEMIC_SESSION_LENGTH_OPTIONS,
  buildInitialAcademicPreferences,
  formatAcademicPeriodRange,
  validateAcademicPreferencesForm,
} from '../validations/academicPreferencesUtils';

const SETTINGS_TABS = [
  { key: 'profile', label: 'Profile', to: WORKSPACE_ROUTES.SETTINGS },
  { key: 'academic', label: 'Academic Preferences', to: WORKSPACE_ROUTES.SETTINGS_ACADEMIC },
  { key: 'schedule', label: 'Schedule Preferences', to: WORKSPACE_ROUTES.SETTINGS_SCHEDULE },
  { key: 'notifications', label: 'Notifications', to: WORKSPACE_ROUTES.SETTINGS_NOTIFICATIONS },
  { key: 'security', label: 'Security', to: WORKSPACE_ROUTES.SETTINGS_SECURITY },
  { key: 'connected', label: 'Connected Services', to: WORKSPACE_ROUTES.SETTINGS_CONNECTED },
  { key: 'data-privacy', label: 'Data & Privacy', to: WORKSPACE_ROUTES.SETTINGS_DATA_PRIVACY },
  { key: 'subscription', label: 'Subscription', to: WORKSPACE_ROUTES.BILLING },
];

function AcademicPreferencesSkeleton() {
  return (
    <div className="flex flex-col gap-6" aria-busy="true" aria-label="Loading academic preferences">
      {[1, 2, 3].map((item) => (
        <div
          key={item}
          className="bg-surface border border-border rounded-md p-6 flex flex-col gap-4 animate-pulse"
        >
          <div className="h-5 w-48 rounded bg-surface-subtle" />
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="h-10 rounded bg-surface-subtle" />
            <div className="h-10 rounded bg-surface-subtle" />
          </div>
        </div>
      ))}
    </div>
  );
}

/**
 * Academic Preferences (`/settings/academic`).
 * Implemented faithfully to Stitch reference `academic_preferences/code.html` inside WorkspaceLayout,
 * backed by existing SRS endpoints:
 * - GET/PUT /api/v1/onboarding/academic-profile (with fallback hydration from GET /api/v1/users/me/profile)
 * - GET/PATCH /api/v1/users/me/preferences
 * - GET /api/v1/subjects
 */
export default function AcademicPreferencesPage() {
  const initialDefaults = useMemo(
    () =>
      buildInitialAcademicPreferences({
        academicProfile: onboardingProgressStorage.readAcademicProfileDraft(),
        schedulePreferences: schedulePreferencesStorage.read(),
      }),
    []
  );

  const [formValues, setFormValues] = useState(initialDefaults);
  const [savedSnapshot, setSavedSnapshot] = useState(initialDefaults);
  const [subjects, setSubjects] = useState([]);
  const [isLoading, setIsLoading] = useState(true);
  const [loadNotice, setLoadNotice] = useState('');
  const [fieldErrors, setFieldErrors] = useState({});
  const [isSaving, setIsSaving] = useState(false);
  const [saveError, setSaveError] = useState(null);
  const [saveSuccess, setSaveSuccess] = useState(false);

  const bannerRef = useRef(null);
  const savingLockRef = useRef(false);

  const loadPreferences = useCallback(async (signal) => {
    setIsLoading(true);
    setLoadNotice('');

    const [academicRes, profileRes, prefsRes, subjectsRes] = await Promise.allSettled([
      onboardingService.fetchAcademicProfile(),
      profileService.fetchProfile({ signal }),
      schedulePreferencesService.fetchPreferences({ signal }),
      subjectsService.fetchSubjects({ signal }),
    ]);

    if (signal?.aborted) return;

    let academicProfile =
      academicRes.status === 'fulfilled' && academicRes.value ? academicRes.value : null;

    if (!academicProfile && profileRes.status === 'fulfilled' && profileRes.value) {
      academicProfile = {
        educationLevel: profileRes.value.educationLevel || 'undergraduate',
        institutionName: profileRes.value.institution || '',
        degreeProgram: profileRes.value.program || '',
        currentSemester: profileRes.value.semester || 'Fall 2026',
        academicPeriod: profileRes.value.academicPeriod || '',
      };
    }

    if (!academicProfile) {
      academicProfile = onboardingProgressStorage.readAcademicProfileDraft();
    }

    const schedulePreferences =
      prefsRes.status === 'fulfilled' && prefsRes.value
        ? prefsRes.value
        : schedulePreferencesStorage.read();

    const loadedSubjects =
      subjectsRes.status === 'fulfilled' && Array.isArray(subjectsRes.value?.subjects)
        ? subjectsRes.value.subjects.filter((s) => !s.archived)
        : [];

    const hydrated = buildInitialAcademicPreferences({
      academicProfile,
      schedulePreferences,
    });

    // Ensure every active subject has an explicit boolean preference (defaulting to included=true)
    const mergedSubjectPrefs = { ...hydrated.subjectPreferences };
    for (const subject of loadedSubjects) {
      if (mergedSubjectPrefs[subject.id] === undefined) {
        mergedSubjectPrefs[subject.id] = true;
      }
    }
    hydrated.subjectPreferences = mergedSubjectPrefs;

    setSubjects(loadedSubjects);
    setFormValues(hydrated);
    setSavedSnapshot(hydrated);

    if (
      academicRes.status === 'rejected' &&
      profileRes.status === 'rejected' &&
      prefsRes.status === 'rejected'
    ) {
      setLoadNotice(
        'Could not load your saved academic preferences from the server. Showing local defaults — you can retry or save updated values once connected.'
      );
    }

    setIsLoading(false);
  }, []);

  useEffect(() => {
    const controller = new AbortController();
    loadPreferences(controller.signal);
    return () => controller.abort();
  }, [loadPreferences]);

  const semesterOptions = useMemo(() => {
    const list = [...ACADEMIC_SEMESTER_OPTIONS];
    if (formValues.currentSemester && !list.includes(formValues.currentSemester)) {
      list.unshift(formValues.currentSemester);
    }
    return list;
  }, [formValues.currentSemester]);

  const updateField = (key, value) => {
    setFormValues((prev) => ({ ...prev, [key]: value }));
    setFieldErrors((prev) => {
      if (!prev[key] && !(key === 'periodStart' || key === 'periodEnd')) return prev;
      const next = { ...prev };
      delete next[key];
      if (key === 'periodStart' || key === 'periodEnd') {
        delete next.period;
      }
      if (key === 'dailyCapacityHours') {
        delete next.preferredDurationMinutes;
      }
      return next;
    });
    if (saveError) setSaveError(null);
    if (saveSuccess) setSaveSuccess(false);
  };

  const handleToggleSubjectPreference = (subjectId, checked) => {
    setFormValues((prev) => ({
      ...prev,
      subjectPreferences: {
        ...prev.subjectPreferences,
        [subjectId]: checked,
      },
    }));
    if (saveError) setSaveError(null);
    if (saveSuccess) setSaveSuccess(false);
  };

  const handleReset = () => {
    setFormValues(savedSnapshot);
    setFieldErrors({});
    setSaveError(null);
    setSaveSuccess(false);
  };

  const handleSubmit = async (event) => {
    event.preventDefault();
    if (savingLockRef.current || isSaving) return;

    setSaveError(null);
    setSaveSuccess(false);

    const validation = validateAcademicPreferencesForm(formValues);
    setFieldErrors(validation.errors);
    if (!validation.isValid) {
      return;
    }

    savingLockRef.current = true;
    setIsSaving(true);

    const academicPeriod = formatAcademicPeriodRange(
      formValues.periodStart,
      formValues.periodEnd,
      formValues.rawAcademicPeriod
    );

    const academicPayload = {
      educationLevel: formValues.educationLevel || 'undergraduate',
      institutionName: formValues.institutionName.trim(),
      degreeProgram: formValues.degreeProgram.trim(),
      currentSemester: formValues.currentSemester,
      academicPeriod,
    };

    const preferencesPayload = {
      dailyCapacityHours: Number(formValues.dailyCapacityHours),
      weeklyGoalHours: Number(formValues.weeklyGoalHours),
      preferredDurationMinutes: Number(formValues.preferredDurationMinutes),
      defaultHorizonDays: Number(formValues.defaultHorizonDays),
      priorityStrategy: formValues.priorityStrategy,
      timezone: formValues.timezone,
      subjectPreferences: formValues.subjectPreferences,
    };

    try {
      await Promise.all([
        onboardingService.saveAcademicProfile(academicPayload),
        schedulePreferencesService.updatePreferences(preferencesPayload),
      ]);

      onboardingProgressStorage.saveAcademicProfileDraft(academicPayload);
      schedulePreferencesStorage.save(preferencesPayload);

      const nextSaved = {
        ...formValues,
        institutionName: academicPayload.institutionName,
        degreeProgram: academicPayload.degreeProgram,
        rawAcademicPeriod: academicPeriod,
      };
      setFormValues(nextSaved);
      setSavedSnapshot(nextSaved);
      setSaveSuccess(true);
      requestAnimationFrame(() => {
        bannerRef.current?.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
      });
    } catch (normalizedError) {
      setSaveError({
        title: normalizedError?.title || 'Could not save academic preferences',
        message:
          normalizedError?.message ||
          'Unable to persist your academic preferences right now. Please try again.',
        requestId: normalizedError?.requestId || null,
      });
    } finally {
      savingLockRef.current = false;
      setIsSaving(false);
    }
  };

  return (
    <WorkspaceLayout
      pageTitle="Settings"
      pageSubtitle="Academic & Study Preferences"
      hideHeaderSearch
      mainClassName="max-w-4xl px-4 sm:px-6 lg:px-8 py-6 lg:py-8 gap-6"
    >
      {/* Page Heading & Settings Tabs */}
      <section className="flex flex-col gap-4">
        <div className="flex flex-col gap-1">
          <h1 className="font-headline text-headline-lg text-primary-navy">Academic Preferences</h1>
          <p className="font-body text-body-md text-text-secondary">
            Update your term details, weekly study targets, subject preferences, and default
            planner horizon.
          </p>
        </div>

        {/* Settings Sub-Navigation */}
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

      {/* Non-blocking Server Hydration Notice */}
      {loadNotice ? (
        <div
          role="status"
          className="p-4 rounded bg-soft-amber text-on-soft-amber border border-warning/30 flex items-start justify-between gap-3"
        >
          <div className="flex items-start gap-2.5">
            <span
              className="material-symbols-outlined text-[20px] text-warning shrink-0 mt-0.5"
              aria-hidden="true"
            >
              info
            </span>
            <span className="font-body text-body-sm">{loadNotice}</span>
          </div>
          <button
            type="button"
            onClick={() => loadPreferences()}
            className="font-label text-label-md text-primary-navy underline shrink-0 cursor-pointer"
          >
            Retry
          </button>
        </div>
      ) : null}

      {/* Save Feedback Banner */}
      {saveSuccess ? (
        <div
          ref={bannerRef}
          id="prefs-save-banner"
          className="p-4 rounded bg-soft-green text-on-soft-green flex items-center gap-3"
          role="status"
          aria-live="polite"
        >
          <span className="material-symbols-outlined text-[20px] shrink-0" aria-hidden="true">
            check_circle
          </span>
          <span className="font-body text-body-sm font-medium">
            Academic preferences updated. New study plans will use these defaults.
          </span>
        </div>
      ) : null}

      {/* Honest Backend Save Failure Banner */}
      {saveError ? (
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
            {saveError.requestId ? (
              <span className="font-label text-label-md opacity-80">
                Reference ID: <span className="font-mono">{saveError.requestId}</span>
              </span>
            ) : null}
          </div>
        </div>
      ) : null}

      {isLoading ? (
        <AcademicPreferencesSkeleton />
      ) : (
        <form
          id="academic-prefs-form"
          className="flex flex-col gap-6"
          onSubmit={handleSubmit}
          noValidate
        >
          {/* Section 1: Institution, Degree & Academic Term */}
          <section
            className="bg-surface border border-border rounded-md p-6 flex flex-col gap-5"
            aria-labelledby="term-heading"
          >
            <div className="flex flex-col gap-0.5 pb-3 border-b border-border">
              <h2 id="term-heading" className="font-headline text-title-md text-primary-navy">
                1. Institution &amp; academic term
              </h2>
              <p className="font-body text-body-sm text-text-secondary">
                Synced from your onboarding profile.
              </p>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="flex flex-col gap-1.5">
                <label htmlFor="inst-input" className="font-label text-label-md text-primary-navy">
                  Institution
                </label>
                <input
                  id="inst-input"
                  type="text"
                  disabled={isSaving}
                  value={formValues.institutionName}
                  onChange={(e) => updateField('institutionName', e.target.value)}
                  placeholder="e.g., University of Washington"
                  aria-invalid={fieldErrors.institutionName ? 'true' : undefined}
                  aria-describedby={fieldErrors.institutionName ? 'err-inst' : undefined}
                  className={`w-full h-10 px-3 rounded border bg-surface font-body text-body-md text-primary-navy focus:outline-none focus:border-primary focus:ring-1 focus:ring-primary disabled:opacity-60 ${
                    fieldErrors.institutionName ? 'border-error' : 'border-border'
                  }`}
                />
                {fieldErrors.institutionName ? (
                  <span id="err-inst" className="font-body text-body-sm text-error" role="alert">
                    {fieldErrors.institutionName}
                  </span>
                ) : null}
              </div>

              <div className="flex flex-col gap-1.5">
                <label
                  htmlFor="degree-input"
                  className="font-label text-label-md text-primary-navy"
                >
                  Degree / program
                </label>
                <input
                  id="degree-input"
                  type="text"
                  disabled={isSaving}
                  value={formValues.degreeProgram}
                  onChange={(e) => updateField('degreeProgram', e.target.value)}
                  placeholder="e.g., B.S. Computer Science"
                  aria-invalid={fieldErrors.degreeProgram ? 'true' : undefined}
                  aria-describedby={fieldErrors.degreeProgram ? 'err-degree' : undefined}
                  className={`w-full h-10 px-3 rounded border bg-surface font-body text-body-md text-primary-navy focus:outline-none focus:border-primary focus:ring-1 focus:ring-primary disabled:opacity-60 ${
                    fieldErrors.degreeProgram ? 'border-error' : 'border-border'
                  }`}
                />
                {fieldErrors.degreeProgram ? (
                  <span id="err-degree" className="font-body text-body-sm text-error" role="alert">
                    {fieldErrors.degreeProgram}
                  </span>
                ) : null}
              </div>

              <div className="flex flex-col gap-1.5">
                <label
                  htmlFor="semester-select"
                  className="font-label text-label-md text-primary-navy"
                >
                  Current semester
                </label>
                <select
                  id="semester-select"
                  disabled={isSaving}
                  value={formValues.currentSemester}
                  onChange={(e) => updateField('currentSemester', e.target.value)}
                  className="w-full h-10 px-3 rounded border border-border bg-surface font-body text-body-md text-primary-navy focus:outline-none focus:border-primary focus:ring-1 focus:ring-primary disabled:opacity-60"
                >
                  {semesterOptions.map((sem) => (
                    <option key={sem} value={sem}>
                      {sem}
                    </option>
                  ))}
                </select>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div className="flex flex-col gap-1.5">
                  <label
                    htmlFor="term-start"
                    className="font-label text-label-md text-primary-navy"
                  >
                    Period start
                  </label>
                  <input
                    id="term-start"
                    type="date"
                    disabled={isSaving}
                    value={formValues.periodStart}
                    onChange={(e) => updateField('periodStart', e.target.value)}
                    aria-invalid={fieldErrors.period ? 'true' : undefined}
                    className={`w-full h-10 px-2.5 rounded border bg-surface font-body text-body-sm text-primary-navy tabular-nums focus:outline-none focus:border-primary focus:ring-1 focus:ring-primary disabled:opacity-60 ${
                      fieldErrors.period ? 'border-error' : 'border-border'
                    }`}
                  />
                </div>
                <div className="flex flex-col gap-1.5">
                  <label htmlFor="term-end" className="font-label text-label-md text-primary-navy">
                    Period end
                  </label>
                  <input
                    id="term-end"
                    type="date"
                    disabled={isSaving}
                    value={formValues.periodEnd}
                    onChange={(e) => updateField('periodEnd', e.target.value)}
                    aria-invalid={fieldErrors.period ? 'true' : undefined}
                    className={`w-full h-10 px-2.5 rounded border bg-surface font-body text-body-sm text-primary-navy tabular-nums focus:outline-none focus:border-primary focus:ring-1 focus:ring-primary disabled:opacity-60 ${
                      fieldErrors.period ? 'border-error' : 'border-border'
                    }`}
                  />
                </div>
                {fieldErrors.period ? (
                  <span
                    id="err-period"
                    className="col-span-2 font-body text-body-sm text-error"
                    role="alert"
                  >
                    {fieldErrors.period}
                  </span>
                ) : null}
              </div>
            </div>
          </section>

          {/* Section 2: Study Goals */}
          <section
            className="bg-surface border border-border rounded-md p-6 flex flex-col gap-5"
            aria-labelledby="goals-heading"
          >
            <div className="flex flex-col gap-0.5 pb-3 border-b border-border">
              <h2 id="goals-heading" className="font-headline text-title-md text-primary-navy">
                2. Study goals &amp; session defaults
              </h2>
              <p className="font-body text-body-sm text-text-secondary">
                Targets used to balance your weekly workload.
              </p>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <div className="flex flex-col gap-1.5">
                <label
                  htmlFor="weekly-goal"
                  className="font-label text-label-md text-primary-navy"
                >
                  Weekly study goal (hrs)
                </label>
                <input
                  id="weekly-goal"
                  type="number"
                  min="1"
                  max="70"
                  step="0.5"
                  disabled={isSaving}
                  value={formValues.weeklyGoalHours}
                  onChange={(e) => updateField('weeklyGoalHours', e.target.value)}
                  aria-invalid={fieldErrors.weeklyGoalHours ? 'true' : undefined}
                  aria-describedby={fieldErrors.weeklyGoalHours ? 'err-weekly' : undefined}
                  className={`w-full h-10 px-3 rounded border bg-surface font-body text-body-md text-primary-navy tabular-nums focus:outline-none focus:border-primary focus:ring-1 focus:ring-primary disabled:opacity-60 ${
                    fieldErrors.weeklyGoalHours ? 'border-error' : 'border-border'
                  }`}
                />
                {fieldErrors.weeklyGoalHours ? (
                  <span id="err-weekly" className="font-body text-body-sm text-error" role="alert">
                    {fieldErrors.weeklyGoalHours}
                  </span>
                ) : null}
              </div>

              <div className="flex flex-col gap-1.5">
                <label htmlFor="daily-cap" className="font-label text-label-md text-primary-navy">
                  Daily capacity cap (hrs)
                </label>
                <input
                  id="daily-cap"
                  type="number"
                  min="0.5"
                  max="12"
                  step="0.5"
                  disabled={isSaving}
                  value={formValues.dailyCapacityHours}
                  onChange={(e) => updateField('dailyCapacityHours', e.target.value)}
                  aria-invalid={fieldErrors.dailyCapacityHours ? 'true' : undefined}
                  className={`w-full h-10 px-3 rounded border bg-surface font-body text-body-md text-primary-navy tabular-nums focus:outline-none focus:border-primary focus:ring-1 focus:ring-primary disabled:opacity-60 ${
                    fieldErrors.dailyCapacityHours ? 'border-error' : 'border-border'
                  }`}
                />
                {fieldErrors.dailyCapacityHours ? (
                  <span className="font-body text-body-sm text-error" role="alert">
                    {fieldErrors.dailyCapacityHours}
                  </span>
                ) : null}
              </div>

              <div className="flex flex-col gap-1.5">
                <label
                  htmlFor="session-len"
                  className="font-label text-label-md text-primary-navy"
                >
                  Preferred session length
                </label>
                <select
                  id="session-len"
                  disabled={isSaving}
                  value={formValues.preferredDurationMinutes}
                  onChange={(e) => updateField('preferredDurationMinutes', Number(e.target.value))}
                  aria-invalid={fieldErrors.preferredDurationMinutes ? 'true' : undefined}
                  className={`w-full h-10 px-3 rounded border bg-surface font-body text-body-md text-primary-navy focus:outline-none focus:border-primary focus:ring-1 focus:ring-primary disabled:opacity-60 ${
                    fieldErrors.preferredDurationMinutes ? 'border-error' : 'border-border'
                  }`}
                >
                  {ACADEMIC_SESSION_LENGTH_OPTIONS.map((opt) => (
                    <option key={opt.value} value={opt.value}>
                      {opt.label}
                    </option>
                  ))}
                </select>
                {fieldErrors.preferredDurationMinutes ? (
                  <span className="font-body text-body-sm text-error" role="alert">
                    {fieldErrors.preferredDurationMinutes}
                  </span>
                ) : null}
              </div>
            </div>
          </section>

          {/* Section 3: Subject Preferences & Default Planning Horizon */}
          <section
            className="bg-surface border border-border rounded-md p-6 flex flex-col gap-5"
            aria-labelledby="planner-defaults-heading"
          >
            <div className="flex flex-col gap-0.5 pb-3 border-b border-border">
              <h2
                id="planner-defaults-heading"
                className="font-headline text-title-md text-primary-navy"
              >
                3. Subject preferences &amp; default horizon
              </h2>
              <p className="font-body text-body-sm text-text-secondary">
                Pre-filled whenever you open Study Planner Configuration.
              </p>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
              <div className="flex flex-col gap-2">
                <span className="font-label text-label-md text-primary-navy">
                  Default planning horizon
                </span>
                <div
                  className="grid grid-cols-3 gap-2"
                  role="radiogroup"
                  aria-label="Default planning horizon"
                >
                  {ACADEMIC_HORIZON_OPTIONS.map((option) => {
                    const isSelected = Number(formValues.defaultHorizonDays) === option.value;
                    return (
                      <label
                        key={option.value}
                        className={`flex items-center justify-center h-10 px-2 rounded border cursor-pointer transition-colors duration-state-change ${
                          isSelected
                            ? 'border-primary bg-soft-teal/40'
                            : 'border-border bg-surface hover:border-primary'
                        }`}
                      >
                        <input
                          type="radio"
                          name="default-horizon"
                          value={option.value}
                          disabled={isSaving}
                          checked={isSelected}
                          onChange={() => updateField('defaultHorizonDays', option.value)}
                          className="sr-only"
                        />
                        <span className="font-label text-label-md text-primary-navy">
                          {option.label}
                        </span>
                      </label>
                    );
                  })}
                </div>
              </div>

              <div className="flex flex-col gap-1.5">
                <label
                  htmlFor="subject-weighting"
                  className="font-label text-label-md text-primary-navy"
                >
                  Subject priority weighting
                </label>
                <select
                  id="subject-weighting"
                  disabled={isSaving}
                  value={formValues.priorityStrategy}
                  onChange={(e) => updateField('priorityStrategy', e.target.value)}
                  className="w-full h-10 px-3 rounded border border-border bg-surface font-body text-body-md text-primary-navy focus:outline-none focus:border-primary focus:ring-1 focus:ring-primary disabled:opacity-60"
                >
                  {ACADEMIC_PRIORITY_WEIGHTING_OPTIONS.map((opt) => (
                    <option key={opt.value} value={opt.value}>
                      {opt.label}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div className="flex flex-col gap-2.5 pt-1">
              <span className="font-label text-label-md text-primary-navy">
                Subject study preferences
              </span>

              {subjects.length === 0 ? (
                <div className="p-4 rounded border border-dashed border-border bg-background/60 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div className="flex flex-col gap-0.5">
                    <span className="font-title text-title-sm text-primary-navy">
                      No active subjects configured yet
                    </span>
                    <span className="font-body text-body-sm text-text-secondary">
                      Add your active courses to control which subjects are included in auto-plans.
                    </span>
                  </div>
                  <Link
                    to={WORKSPACE_ROUTES.SUBJECTS_NEW}
                    className="inline-flex items-center justify-center gap-1.5 h-9 px-3.5 rounded border border-border bg-surface text-primary-navy hover:bg-surface-subtle font-label text-label-md whitespace-nowrap shrink-0 transition-colors"
                  >
                    <span className="material-symbols-outlined text-[16px]" aria-hidden="true">
                      add
                    </span>
                    <span>Add Subject</span>
                  </Link>
                </div>
              ) : (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  {subjects.map((subject) => {
                    const isChecked = formValues.subjectPreferences[subject.id] !== false;
                    const labelPrefix = subject.code ? `${subject.code} · ` : '';
                    return (
                      <label
                        key={subject.id}
                        className="flex items-center justify-between gap-2 p-3 rounded border border-border bg-background/50 cursor-pointer hover:border-primary/60 transition-colors"
                      >
                        <span className="flex items-center gap-2.5 min-w-0">
                          <input
                            type="checkbox"
                            disabled={isSaving}
                            checked={isChecked}
                            onChange={(e) =>
                              handleToggleSubjectPreference(subject.id, e.target.checked)
                            }
                            className="rounded border-border text-primary accent-primary focus:ring-primary"
                          />
                          <span className="font-body text-body-sm text-primary-navy truncate">
                            {labelPrefix}
                            {subject.name} · Include in auto-plans
                          </span>
                        </span>
                        <span
                          className="w-2.5 h-2.5 rounded-full shrink-0"
                          style={{ backgroundColor: subject.colorHex }}
                          aria-hidden="true"
                        />
                      </label>
                    );
                  })}
                </div>
              )}
            </div>
          </section>

          {/* Form Actions */}
          <div className="flex items-center justify-end gap-3">
            <button
              id="reset-prefs-btn"
              type="button"
              disabled={isSaving}
              onClick={handleReset}
              className="h-10 px-4 rounded border border-border bg-surface text-primary-navy hover:bg-surface-subtle font-label text-label-lg cursor-pointer disabled:opacity-60 transition-colors"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={isSaving}
              aria-busy={isSaving}
              className="h-10 px-5 rounded bg-primary text-on-primary hover:bg-primary-navy font-label text-label-lg inline-flex items-center justify-center gap-2 cursor-pointer disabled:opacity-60 disabled:cursor-not-allowed transition-colors duration-state-change"
            >
              {isSaving ? (
                <span
                  className="material-symbols-outlined text-[18px] animate-spin"
                  aria-hidden="true"
                >
                  progress_activity
                </span>
              ) : null}
              <span>{isSaving ? 'Saving...' : 'Save Preferences'}</span>
            </button>
          </div>
        </form>
      )}
    </WorkspaceLayout>
  );
}
