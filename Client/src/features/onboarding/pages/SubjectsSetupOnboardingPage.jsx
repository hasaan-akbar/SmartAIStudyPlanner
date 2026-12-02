import { useEffect, useMemo, useRef, useState } from 'react';
import { Navigate, useLocation, useNavigate, useSearchParams } from 'react-router-dom';
import { ONBOARDING_ROUTES, WORKSPACE_ROUTES } from '../../../app/constants/routes';
import OnboardingLayout from '../../../components/layout/OnboardingLayout';
import { useAuth } from '../../auth/hooks/useAuth';
import { subjectsService } from '../../subjects/services/subjectsService';
import {
  computeSubjectsSummary,
  getDifficultyBadgeClass,
  MAX_WEEKLY_TARGET_HOURS,
  MIN_WEEKLY_TARGET_HOURS,
  SUBJECT_COLOR_OPTIONS,
  SUBJECT_DIFFICULTY_OPTIONS,
  validateSubjectForm,
} from '../../subjects/validations/subjectValidation';
import OnboardingStepper from '../components/OnboardingStepper';
import { useOnboardingProgress } from '../hooks/useOnboardingProgress';
import {
  onboardingProgressStorage,
  resolveOnboardingRedirect,
} from '../services/onboardingService';

const DEFAULT_SUBJECT_FORM = {
  name: '',
  code: '',
  targetHours: 6,
  difficulty: 'Challenging',
  color: 'teal',
};

/**
 * Onboarding Step 2 — Subjects Setup (`/onboarding/subjects`).
 * Matches Stitch reference `onboarding_subjects_setup/code.html` and persists subjects
 * through the canonical `subjectsService` API (`GET/POST/PATCH/DELETE /api/v1/subjects`).
 */
export default function SubjectsSetupOnboardingPage() {
  const navigate = useNavigate();
  const location = useLocation();
  const [searchParams] = useSearchParams();
  const { user, isAuthenticated, accessToken } = useAuth();
  const { backendStatus, completedSteps, skipOnboarding } = useOnboardingProgress();

  const [subjects, setSubjects] = useState([]);
  const [isLoadingSubjects, setIsLoadingSubjects] = useState(() =>
    Boolean(isAuthenticated && accessToken)
  );
  const [loadError, setLoadError] = useState(null);

  const [formValues, setFormValues] = useState(DEFAULT_SUBJECT_FORM);
  const [fieldErrors, setFieldErrors] = useState({});
  const [editingId, setEditingId] = useState(null);
  const [isSavingSubject, setIsSavingSubject] = useState(false);
  const [deletingId, setDeletingId] = useState(null);
  const [actionError, setActionError] = useState(null);
  const [continueError, setContinueError] = useState('');
  const [statusMessage, setStatusMessage] = useState('');

  const nameInputRef = useRef(null);
  const submittingLockRef = useRef(false);

  const allowRevisit =
    Boolean(location.state?.allowRevisit) || searchParams.get('revisit') === 'true';

  useEffect(() => {
    if (!isAuthenticated || !accessToken) {
      setIsLoadingSubjects(false);
      return undefined;
    }

    const controller = new AbortController();
    let active = true;

    async function loadSubjects() {
      setIsLoadingSubjects(true);
      setLoadError(null);
      try {
        const result = await subjectsService.fetchSubjects({ signal: controller.signal });
        if (!active) return;
        const activeSubjects = (result?.subjects || []).filter((s) => !s.archived);
        setSubjects(activeSubjects);
      } catch (err) {
        if (!active || err?.isCanceled) return;
        setLoadError(err);
      } finally {
        if (active) setIsLoadingSubjects(false);
      }
    }

    loadSubjects();
    return () => {
      active = false;
      controller.abort();
    };
  }, [isAuthenticated, accessToken]);

  const summary = useMemo(() => computeSubjectsSummary(subjects), [subjects]);

  const redirectPath = resolveOnboardingRedirect(user, backendStatus, allowRevisit);
  if (redirectPath) {
    return <Navigate to={redirectPath} replace />;
  }

  const stepperCompleted = completedSteps.length > 0 ? completedSteps : ['profile'];

  const resetForm = () => {
    setEditingId(null);
    setFormValues(DEFAULT_SUBJECT_FORM);
    setFieldErrors({});
    setActionError(null);
  };

  const updateField = (key, value) => {
    setFormValues((prev) => ({ ...prev, [key]: value }));
    setFieldErrors((prev) => {
      if (!prev[key]) return prev;
      const next = { ...prev };
      delete next[key];
      return next;
    });
    if (actionError) setActionError(null);
    if (statusMessage) setStatusMessage('');
  };

  const handleAdjustHours = (delta) => {
    const current = Number.parseInt(String(formValues.targetHours || 6), 10);
    const safeCurrent = Number.isFinite(current) ? current : 6;
    const next = Math.min(MAX_WEEKLY_TARGET_HOURS, Math.max(MIN_WEEKLY_TARGET_HOURS, safeCurrent + delta));
    updateField('targetHours', next);
  };

  const handleSubmitSubject = async (event) => {
    event.preventDefault();
    if (submittingLockRef.current || isSavingSubject) return;

    setActionError(null);
    setStatusMessage('');

    const validation = validateSubjectForm(formValues, {
      existingSubjects: subjects,
      excludeId: editingId,
    });
    setFieldErrors(validation.errors);
    if (!validation.isValid) {
      return;
    }

    submittingLockRef.current = true;
    setIsSavingSubject(true);

    try {
      if (editingId) {
        const updated = await subjectsService.updateSubject(editingId, formValues);
        if (updated) {
          setSubjects((prev) => prev.map((s) => (s.id === editingId ? updated : s)));
        }
        setStatusMessage(`Updated "${formValues.name.trim()}".`);
      } else {
        const created = await subjectsService.createSubject(formValues);
        if (created) {
          setSubjects((prev) => [...prev, created]);
        }
        setContinueError('');
        setStatusMessage(`Added "${formValues.name.trim()}" to your courses.`);
      }
      resetForm();
    } catch (normalizedError) {
      setActionError({
        title: normalizedError?.title || 'Could not save subject',
        message:
          normalizedError?.message ||
          'Unable to save this subject right now. Please try again.',
      });
    } finally {
      submittingLockRef.current = false;
      setIsSavingSubject(false);
    }
  };

  const handleStartEdit = (subject) => {
    setEditingId(subject.id);
    setFormValues({
      name: subject.name,
      code: subject.code || '',
      targetHours: Math.max(MIN_WEEKLY_TARGET_HOURS, Math.round(subject.targetHours || 6)),
      difficulty: subject.difficulty || 'Challenging',
      color: subject.color || 'teal',
    });
    setFieldErrors({});
    setActionError(null);
    requestAnimationFrame(() => {
      nameInputRef.current?.focus();
    });
  };

  const handleRemoveSubject = async (subject) => {
    if (deletingId) return;
    setDeletingId(subject.id);
    setActionError(null);
    setStatusMessage('');

    try {
      await subjectsService.deleteSubject(subject.id);
      setSubjects((prev) => prev.filter((item) => item.id !== subject.id));
      if (editingId === subject.id) {
        resetForm();
      }
    } catch (normalizedError) {
      setActionError({
        title: normalizedError?.title || 'Could not remove subject',
        message:
          normalizedError?.message ||
          `Unable to remove "${subject.name}" right now. Please try again.`,
      });
    } finally {
      setDeletingId(null);
    }
  };

  const handleSkip = async () => {
    if (isSavingSubject) return;
    await skipOnboarding();
    navigate(WORKSPACE_ROUTES.DASHBOARD);
  };

  const handleBack = () => {
    navigate(ONBOARDING_ROUTES.PROFILE);
  };

  const handleContinue = () => {
    if (subjects.length === 0) {
      setContinueError('Add at least one subject to continue, or use “Skip for now” above.');
      return;
    }
    setContinueError('');
    onboardingProgressStorage.markStepCompleted('subjects');
    navigate(ONBOARDING_ROUTES.GOALS);
  };

  return (
    <OnboardingLayout
      progressLabel="Step 2 of 4 · Subjects Setup"
      progressPercent={50}
      onSkip={handleSkip}
      mainClassName="flex-1 py-8 sm:py-10 px-4 sm:px-6 lg:px-8"
    >
      <div className="max-w-[1120px] mx-auto flex flex-col gap-6">
        {/* 4-Step Visual Stepper */}
        <OnboardingStepper currentStepKey="subjects" completedSteps={stepperCompleted} />

        {/* Step Heading */}
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
          <div className="flex flex-col gap-1">
            <span className="font-label text-label-md text-primary uppercase tracking-wider">
              Step 2 of 4
            </span>
            <h1 className="font-headline text-headline-md text-primary-navy">
              Add your current subjects
            </h1>
            <p className="font-body text-body-md text-text-secondary max-w-2xl text-pretty">
              List the courses you are taking this term along with their difficulty and weekly
              target hours so your study schedule stays balanced.
            </p>
          </div>
        </div>

        {/* Status Banner */}
        {statusMessage ? (
          <div
            id="step-status-banner"
            className="p-3.5 rounded bg-soft-green text-on-soft-green flex items-center gap-2.5"
            role="status"
            aria-live="polite"
          >
            <span className="material-symbols-outlined text-[18px] shrink-0" aria-hidden="true">
              check_circle
            </span>
            <span id="step-status-text" className="font-body text-body-sm font-medium">
              {statusMessage}
            </span>
          </div>
        ) : null}

        {/* API Error Banner */}
        {actionError || loadError ? (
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
              <span className="font-title text-title-sm">
                {(actionError || loadError)?.title || 'Unable to sync subjects'}
              </span>
              <span className="font-body text-body-sm">
                {(actionError || loadError)?.message ||
                  'Could not communicate with the subjects service right now.'}
              </span>
            </div>
          </div>
        ) : null}

        {/* 12-Column Split: Add Subject Form (Left) + Subject List (Right) */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* Left Column: Add / Edit Subject Form */}
          <section
            className="lg:col-span-5 bg-surface border border-border rounded-md p-6 flex flex-col gap-5"
            aria-labelledby="form-heading"
          >
            <div className="flex items-center justify-between gap-2 pb-3 border-b border-border">
              <h2 id="form-heading" className="font-headline text-title-md text-primary-navy">
                {editingId ? 'Edit subject' : 'Add a subject'}
              </h2>
              {editingId ? (
                <button
                  type="button"
                  id="cancel-edit-btn"
                  onClick={resetForm}
                  className="font-label text-label-md text-text-secondary hover:text-primary-navy transition-colors duration-state-change cursor-pointer"
                >
                  Cancel edit
                </button>
              ) : null}
            </div>

            <form
              id="subject-form"
              noValidate
              onSubmit={handleSubmitSubject}
              className="flex flex-col gap-4"
            >
              {/* Subject Name */}
              <div className="flex flex-col gap-1.5">
                <label htmlFor="subject-name" className="font-label text-label-md text-on-surface">
                  Subject name{' '}
                  <span className="text-error" aria-hidden="true">
                    *
                  </span>
                </label>
                <input
                  ref={nameInputRef}
                  id="subject-name"
                  name="subjectName"
                  type="text"
                  required
                  disabled={isSavingSubject}
                  value={formValues.name}
                  onChange={(e) => updateField('name', e.target.value)}
                  aria-required="true"
                  aria-invalid={fieldErrors.name ? 'true' : undefined}
                  aria-describedby={fieldErrors.name ? 'err-subject-name' : undefined}
                  placeholder="e.g., Operating Systems"
                  className={`w-full px-3 py-2 rounded border bg-surface font-body text-body-md text-on-surface placeholder:text-text-muted focus:outline-none focus:border-primary focus:ring-1 focus:ring-primary disabled:opacity-60 ${
                    fieldErrors.name ? 'border-error' : 'border-border'
                  }`}
                />
                {fieldErrors.name ? (
                  <p id="err-subject-name" className="font-body text-body-sm text-error">
                    {fieldErrors.name}
                  </p>
                ) : null}
              </div>

              {/* Optional Subject Code & Target Study Hours */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="flex flex-col gap-1.5">
                  <label
                    htmlFor="subject-code"
                    className="font-label text-label-md text-on-surface"
                  >
                    Subject code{' '}
                    <span className="font-body text-body-sm text-text-secondary">(optional)</span>
                  </label>
                  <input
                    id="subject-code"
                    name="subjectCode"
                    type="text"
                    disabled={isSavingSubject}
                    value={formValues.code}
                    onChange={(e) => updateField('code', e.target.value)}
                    aria-invalid={fieldErrors.code ? 'true' : undefined}
                    placeholder="e.g., CS 451"
                    className={`w-full px-3 py-2 rounded border bg-surface font-body text-body-md text-on-surface placeholder:text-text-muted focus:outline-none focus:border-primary focus:ring-1 focus:ring-primary disabled:opacity-60 ${
                      fieldErrors.code ? 'border-error' : 'border-border'
                    }`}
                  />
                  {fieldErrors.code ? (
                    <p className="font-body text-body-sm text-error">{fieldErrors.code}</p>
                  ) : null}
                </div>

                <div className="flex flex-col gap-1.5">
                  <label
                    htmlFor="target-hours"
                    className="font-label text-label-md text-on-surface"
                  >
                    Target hours / week{' '}
                    <span className="text-error" aria-hidden="true">
                      *
                    </span>
                  </label>
                  <div className="flex items-center">
                    <button
                      type="button"
                      id="hours-dec"
                      disabled={isSavingSubject}
                      onClick={() => handleAdjustHours(-1)}
                      aria-label="Decrease target hours"
                      className="w-9 h-10 rounded-l border border-r-0 border-border bg-surface-subtle text-primary-navy hover:bg-border/60 flex items-center justify-center transition-colors duration-state-change cursor-pointer disabled:opacity-60"
                    >
                      <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
                        remove
                      </span>
                    </button>
                    <input
                      id="target-hours"
                      name="targetHours"
                      type="number"
                      min={MIN_WEEKLY_TARGET_HOURS}
                      max={MAX_WEEKLY_TARGET_HOURS}
                      required
                      disabled={isSavingSubject}
                      value={formValues.targetHours}
                      onChange={(e) => updateField('targetHours', e.target.value)}
                      aria-invalid={fieldErrors.targetHours ? 'true' : undefined}
                      aria-describedby={fieldErrors.targetHours ? 'err-target-hours' : undefined}
                      className={`w-full h-10 px-2 text-center border bg-surface font-body text-body-md text-on-surface tabular-nums focus:outline-none focus:border-primary focus:ring-1 focus:ring-primary disabled:opacity-60 ${
                        fieldErrors.targetHours ? 'border-error' : 'border-border'
                      }`}
                    />
                    <button
                      type="button"
                      id="hours-inc"
                      disabled={isSavingSubject}
                      onClick={() => handleAdjustHours(1)}
                      aria-label="Increase target hours"
                      className="w-9 h-10 rounded-r border border-l-0 border-border bg-surface-subtle text-primary-navy hover:bg-border/60 flex items-center justify-center transition-colors duration-state-change cursor-pointer disabled:opacity-60"
                    >
                      <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
                        add
                      </span>
                    </button>
                  </div>
                  {fieldErrors.targetHours ? (
                    <p id="err-target-hours" className="font-body text-body-sm text-error">
                      {fieldErrors.targetHours}
                    </p>
                  ) : null}
                </div>
              </div>

              {/* Difficulty Level */}
              <div className="flex flex-col gap-1.5">
                <span className="font-label text-label-md text-on-surface">Difficulty level</span>
                <div
                  className="grid grid-cols-3 gap-2"
                  role="radiogroup"
                  aria-label="Difficulty level"
                >
                  {SUBJECT_DIFFICULTY_OPTIONS.map((option) => {
                    const isSelected = formValues.difficulty === option.value;
                    return (
                      <label
                        key={option.value}
                        className={`min-w-0 flex items-center justify-center py-2 px-1.5 rounded border cursor-pointer transition-colors duration-state-change ${
                          isSelected
                            ? 'border-primary bg-soft-teal/40'
                            : 'border-border bg-surface hover:border-primary'
                        }`}
                      >
                        <input
                          type="radio"
                          name="difficulty"
                          value={option.value}
                          disabled={isSavingSubject}
                          checked={isSelected}
                          onChange={() => updateField('difficulty', option.value)}
                          className="sr-only"
                        />
                        <span
                          className={`font-label text-label-md truncate ${
                            isSelected ? 'text-primary-navy' : 'text-on-surface'
                          }`}
                        >
                          {option.label}
                        </span>
                      </label>
                    );
                  })}
                </div>
              </div>

              {/* Subject Color */}
              <div className="flex flex-col gap-2">
                <span className="font-label text-label-md text-on-surface">Subject color</span>
                <div
                  className="flex items-center gap-2.5 flex-wrap"
                  role="radiogroup"
                  aria-label="Subject color"
                >
                  {SUBJECT_COLOR_OPTIONS.map((swatch) => {
                    const isSelected = formValues.color === swatch.key;
                    return (
                      <label
                        key={swatch.key}
                        className={`relative flex items-center justify-center w-8 h-8 rounded-full cursor-pointer transition-shadow ${
                          isSelected ? 'ring-2 ring-offset-2 ring-primary' : ''
                        }`}
                        style={{ backgroundColor: swatch.hex }}
                        title={swatch.label}
                      >
                        <input
                          type="radio"
                          name="subjectColor"
                          value={swatch.key}
                          disabled={isSavingSubject}
                          checked={isSelected}
                          onChange={() => updateField('color', swatch.key)}
                          className="sr-only"
                          aria-label={swatch.label}
                        />
                        {isSelected ? (
                          <span
                            className="material-symbols-outlined text-[16px] text-white"
                            aria-hidden="true"
                          >
                            check
                          </span>
                        ) : null}
                      </label>
                    );
                  })}
                </div>
              </div>

              {/* Add Subject CTA */}
              <div className="pt-2">
                <button
                  type="submit"
                  id="submit-subject-btn"
                  disabled={isSavingSubject}
                  aria-busy={isSavingSubject}
                  className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded bg-primary text-on-primary font-label text-label-lg hover:bg-primary-navy transition-colors duration-state-change cursor-pointer disabled:opacity-60 disabled:cursor-not-allowed"
                >
                  <span
                    className={`material-symbols-outlined text-[18px] ${
                      isSavingSubject ? 'animate-spin' : ''
                    }`}
                    aria-hidden="true"
                  >
                    {isSavingSubject ? 'progress_activity' : editingId ? 'check' : 'add'}
                  </span>
                  <span id="submit-subject-label">
                    {isSavingSubject
                      ? 'Saving...'
                      : editingId
                        ? 'Save Changes'
                        : 'Add Subject'}
                  </span>
                </button>
              </div>
            </form>
          </section>

          {/* Right Column: Added Subjects List */}
          <section
            className="lg:col-span-7 bg-surface border border-border rounded-md p-6 flex flex-col gap-4"
            aria-labelledby="list-heading"
          >
            <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-border">
              <div className="flex items-center gap-2.5 flex-wrap">
                <h2 id="list-heading" className="font-headline text-title-md text-primary-navy">
                  Added subjects
                </h2>
                <span
                  id="subject-count-pill"
                  className="px-2.5 py-0.5 rounded-full bg-surface-subtle text-primary-navy font-label text-label-md tabular-nums"
                >
                  {subjects.length === 1 ? '1 subject' : `${subjects.length} subjects`}
                </span>
              </div>
            </div>

            {isLoadingSubjects ? (
              <div
                role="status"
                aria-live="polite"
                className="py-10 flex items-center justify-center gap-3 text-text-secondary"
              >
                <span
                  className="material-symbols-outlined text-[20px] text-primary animate-spin"
                  aria-hidden="true"
                >
                  progress_activity
                </span>
                <span className="font-body text-body-md">Loading your subjects...</span>
              </div>
            ) : subjects.length === 0 ? (
              <div
                id="empty-state"
                className="py-10 px-4 rounded border border-dashed border-border bg-background flex flex-col items-center text-center gap-3"
              >
                <span className="w-11 h-11 rounded-full bg-surface border border-border flex items-center justify-center text-primary-navy">
                  <span className="material-symbols-outlined text-[22px]" aria-hidden="true">
                    menu_book
                  </span>
                </span>
                <div className="flex flex-col gap-1 max-w-sm">
                  <h3 className="font-headline text-title-md text-primary-navy">
                    No subjects added yet
                  </h3>
                  <p className="font-body text-body-sm text-text-secondary">
                    Add your first course using the form to set its difficulty and weekly study
                    target.
                  </p>
                </div>
              </div>
            ) : (
              <>
                <ul id="subjects-list" className="flex flex-col gap-2.5" aria-live="polite">
                  {subjects.map((subject) => {
                    const isDeleting = deletingId === subject.id;
                    return (
                      <li
                        key={subject.id}
                        className="flex items-center justify-between gap-3 p-3.5 rounded border border-border bg-surface hover:bg-background/60 transition-colors duration-state-change"
                      >
                        <div className="flex items-center gap-3 min-w-0">
                          <span
                            className="w-1.5 self-stretch rounded-full shrink-0"
                            style={{ backgroundColor: subject.colorHex }}
                            aria-hidden="true"
                          />
                          <div className="flex flex-col gap-1 min-w-0">
                            <div className="flex items-center gap-2 flex-wrap">
                              <span className="font-headline text-title-sm text-primary-navy truncate">
                                {subject.name}
                              </span>
                              {subject.code ? (
                                <span className="px-2 py-0.5 rounded bg-surface-subtle text-text-secondary font-label text-label-md">
                                  {subject.code}
                                </span>
                              ) : null}
                            </div>
                            <div className="flex items-center gap-2 flex-wrap">
                              <span
                                className={`px-2 py-0.5 rounded-full font-label text-label-md ${getDifficultyBadgeClass(
                                  subject.difficulty
                                )}`}
                              >
                                {subject.difficulty}
                              </span>
                              <span className="font-body text-body-sm text-text-secondary tabular-nums">
                                {subject.targetHours} hrs / week
                              </span>
                            </div>
                          </div>
                        </div>

                        <div className="flex items-center gap-1 shrink-0">
                          <button
                            type="button"
                            disabled={isDeleting || isSavingSubject}
                            onClick={() => handleStartEdit(subject)}
                            aria-label={`Edit ${subject.name}`}
                            className="p-2 rounded text-text-secondary hover:text-primary-navy hover:bg-surface-subtle transition-colors duration-state-change cursor-pointer disabled:opacity-50"
                          >
                            <span
                              className="material-symbols-outlined text-[18px]"
                              aria-hidden="true"
                            >
                              edit
                            </span>
                          </button>
                          <button
                            type="button"
                            disabled={isDeleting || isSavingSubject}
                            onClick={() => handleRemoveSubject(subject)}
                            aria-label={`Remove ${subject.name}`}
                            className="p-2 rounded text-text-secondary hover:text-error hover:bg-soft-red/50 transition-colors duration-state-change cursor-pointer disabled:opacity-50"
                          >
                            <span
                              className={`material-symbols-outlined text-[18px] ${
                                isDeleting ? 'animate-spin' : ''
                              }`}
                              aria-hidden="true"
                            >
                              {isDeleting ? 'progress_activity' : 'delete'}
                            </span>
                          </button>
                        </div>
                      </li>
                    );
                  })}
                </ul>

                {/* Weekly Allocation Summary */}
                <div
                  id="summary-bar"
                  className="pt-3 border-t border-border flex items-center justify-between gap-4"
                >
                  <span className="font-body text-body-sm text-text-secondary">
                    Total weekly study target
                  </span>
                  <span
                    id="total-hours-label"
                    className="font-headline text-title-md text-primary-navy tabular-nums"
                  >
                    {summary.totalWeeklyHours} hrs / week
                  </span>
                </div>
              </>
            )}
          </section>
        </div>

        {/* Inline Validation Alert if Continue clicked with 0 subjects */}
        {continueError ? (
          <p id="continue-error" className="font-body text-body-sm text-error text-right" role="alert">
            {continueError}
          </p>
        ) : null}

        {/* Wizard Footer Actions */}
        <div className="bg-surface border border-border rounded-md px-6 py-4 flex items-center justify-between gap-4">
          <button
            type="button"
            id="back-btn"
            disabled={isSavingSubject}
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
            disabled={isSavingSubject}
            onClick={handleContinue}
            className="inline-flex items-center gap-1.5 px-5 py-2.5 rounded bg-primary text-on-primary font-label text-label-lg hover:bg-primary-navy transition-colors duration-state-change cursor-pointer disabled:opacity-60"
          >
            <span>Continue</span>
            <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
              arrow_forward
            </span>
          </button>
        </div>
      </div>
    </OnboardingLayout>
  );
}
