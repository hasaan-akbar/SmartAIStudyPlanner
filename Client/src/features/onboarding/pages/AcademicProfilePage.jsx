import { useEffect, useRef, useState } from 'react';
import { Link, Navigate, useLocation, useNavigate, useSearchParams } from 'react-router-dom';
import { ONBOARDING_ROUTES, WORKSPACE_ROUTES } from '../../../app/constants/routes';
import OnboardingLayout from '../../../components/layout/OnboardingLayout';
import { useAuth } from '../../auth/hooks/useAuth';
import OnboardingStepper from '../components/OnboardingStepper';
import { useOnboardingProgress } from '../hooks/useOnboardingProgress';
import {
  onboardingProgressStorage,
  onboardingService,
  resolveOnboardingRedirect,
} from '../services/onboardingService';
import {
  EDUCATION_LEVEL_OPTIONS,
  SEMESTER_OPTIONS,
  validateAcademicPeriod,
  validateAcademicProfileForm,
  validateCurrentSemester,
  validateDegreeProgram,
  validateEducationLevel,
  validateInstitutionName,
} from '../validations/academicProfileValidation';

const DEFAULT_FORM_VALUES = {
  educationLevel: 'undergraduate',
  institutionName: '',
  degreeProgram: '',
  currentSemester: '',
  academicPeriod: '',
};

export default function AcademicProfilePage() {
  const navigate = useNavigate();
  const location = useLocation();
  const [searchParams] = useSearchParams();
  const { user, isAuthenticated, accessToken } = useAuth();
  const { backendStatus, completedSteps, skipOnboarding } = useOnboardingProgress();

  const [formValues, setFormValues] = useState(
    () => onboardingProgressStorage.readAcademicProfileDraft() || DEFAULT_FORM_VALUES
  );
  const [fieldErrors, setFieldErrors] = useState({
    educationLevel: '',
    institutionName: '',
    degreeProgram: '',
    currentSemester: '',
    academicPeriod: '',
  });
  const [touched, setTouched] = useState({
    educationLevel: false,
    institutionName: false,
    degreeProgram: false,
    currentSemester: false,
    academicPeriod: false,
  });

  const [isLoadingProfile, setIsLoadingProfile] = useState(() =>
    Boolean(isAuthenticated && accessToken)
  );
  const [saveError, setSaveError] = useState(null);
  const [saveSuccess, setSaveSuccess] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const submittingLockRef = useRef(false);

  const allowRevisit =
    Boolean(location.state?.allowRevisit) || searchParams.get('revisit') === 'true';

  // Hydrate previously saved academic profile from backend when authenticated
  useEffect(() => {
    if (!isAuthenticated || !accessToken) return undefined;
    let active = true;

    async function loadSavedProfile() {
      setIsLoadingProfile(true);
      try {
        const saved = await onboardingService.fetchAcademicProfile();
        if (!active || !saved) return;

        const hasBackendValues =
          saved.institutionName || saved.degreeProgram || saved.currentSemester || saved.academicPeriod;

        if (hasBackendValues) {
          setFormValues(saved);
          onboardingProgressStorage.saveAcademicProfileDraft(saved);
        }
      } catch {
        // Keep local draft intact if backend onboarding profile endpoint is not yet live
      } finally {
        if (active) setIsLoadingProfile(false);
      }
    }

    loadSavedProfile();
    return () => {
      active = false;
    };
  }, [isAuthenticated, accessToken]);

  const redirectPath = resolveOnboardingRedirect(user, backendStatus, allowRevisit);
  if (redirectPath) {
    return <Navigate to={redirectPath} replace />;
  }

  const updateField = (fieldName, value) => {
    setFormValues((prev) => {
      const next = { ...prev, [fieldName]: value };
      onboardingProgressStorage.saveAcademicProfileDraft(next);
      return next;
    });

    if (saveError) setSaveError(null);
    if (saveSuccess) setSaveSuccess(false);

    if (touched[fieldName] || fieldErrors[fieldName]) {
      const validatorMap = {
        educationLevel: validateEducationLevel,
        institutionName: validateInstitutionName,
        degreeProgram: validateDegreeProgram,
        currentSemester: validateCurrentSemester,
        academicPeriod: validateAcademicPeriod,
      };
      const validator = validatorMap[fieldName];
      if (validator) {
        setFieldErrors((prev) => ({ ...prev, [fieldName]: validator(value) }));
      }
    }
  };

  const handleFieldBlur = (fieldName) => {
    setTouched((prev) => ({ ...prev, [fieldName]: true }));
    const validatorMap = {
      educationLevel: validateEducationLevel,
      institutionName: validateInstitutionName,
      degreeProgram: validateDegreeProgram,
      currentSemester: validateCurrentSemester,
      academicPeriod: validateAcademicPeriod,
    };
    const validator = validatorMap[fieldName];
    if (validator) {
      setFieldErrors((prev) => ({ ...prev, [fieldName]: validator(formValues[fieldName]) }));
    }
  };

  const handleSkip = async () => {
    if (isSubmitting) return;
    onboardingProgressStorage.saveAcademicProfileDraft(formValues);
    await skipOnboarding();
    navigate(WORKSPACE_ROUTES.DASHBOARD);
  };

  const handleSubmit = async (event) => {
    event.preventDefault();
    if (submittingLockRef.current || isSubmitting) {
      return;
    }

    setSaveError(null);
    setSaveSuccess(false);
    setTouched({
      educationLevel: true,
      institutionName: true,
      degreeProgram: true,
      currentSemester: true,
      academicPeriod: true,
    });

    const { isValid, errors } = validateAcademicProfileForm(formValues);
    setFieldErrors({
      educationLevel: errors.educationLevel || '',
      institutionName: errors.institutionName || '',
      degreeProgram: errors.degreeProgram || '',
      currentSemester: errors.currentSemester || '',
      academicPeriod: errors.academicPeriod || '',
    });

    if (!isValid) {
      return;
    }

    onboardingProgressStorage.saveAcademicProfileDraft(formValues);
    submittingLockRef.current = true;
    setIsSubmitting(true);

    try {
      await onboardingService.saveAcademicProfile(formValues);
      onboardingProgressStorage.markStepCompleted('profile');
      setSaveSuccess(true);
      navigate(ONBOARDING_ROUTES.SUBJECTS);
    } catch (normalizedError) {
      setSaveError({
        title: normalizedError?.title || 'Could not save academic profile',
        message:
          normalizedError?.message ||
          'Unable to persist your academic profile right now. Your inputs have been preserved locally.',
      });

      if (normalizedError?.fieldErrors) {
        setFieldErrors((prev) => ({
          educationLevel:
            normalizedError.fieldErrors.education_level ||
            normalizedError.fieldErrors.educationLevel ||
            prev.educationLevel,
          institutionName:
            normalizedError.fieldErrors.institution ||
            normalizedError.fieldErrors.institutionName ||
            prev.institutionName,
          degreeProgram:
            normalizedError.fieldErrors.program ||
            normalizedError.fieldErrors.degreeProgram ||
            prev.degreeProgram,
          currentSemester:
            normalizedError.fieldErrors.semester ||
            normalizedError.fieldErrors.currentSemester ||
            prev.currentSemester,
          academicPeriod:
            normalizedError.fieldErrors.academic_period ||
            normalizedError.fieldErrors.academicPeriod ||
            prev.academicPeriod,
        }));
      }
    } finally {
      submittingLockRef.current = false;
      setIsSubmitting(false);
    }
  };

  return (
    <OnboardingLayout
      progressLabel="Step 1 of 4 · Academic Profile"
      progressPercent={25}
      onSkip={handleSkip}
      mainClassName="flex-1 py-8 sm:py-12 px-4 sm:px-6"
    >
      <div className="max-w-2xl mx-auto flex flex-col gap-6">
        {/* 4-Step Visual Stepper */}
        <OnboardingStepper currentStepKey="profile" completedSteps={completedSteps} />

        {/* Form Card */}
        <section className="bg-surface border border-border rounded-md p-6 sm:p-8 flex flex-col gap-6">
          <header className="flex flex-col gap-1.5 pb-4 border-b border-border">
            <span className="font-label text-label-md text-primary uppercase tracking-wider">
              Step 1 of 4
            </span>
            <h1 className="font-headline text-headline-md text-primary-navy">
              Tell us about your academic profile
            </h1>
            <p className="font-body text-body-md text-text-secondary text-pretty">
              Your program and current term help frame your workspace, course labels, and semester
              timeline.
            </p>
          </header>

          {/* Loading Existing Saved Profile */}
          {isLoadingProfile ? (
            <div
              role="status"
              aria-live="polite"
              className="py-8 flex items-center justify-center gap-3 text-text-secondary"
            >
              <span
                className="material-symbols-outlined text-[20px] text-primary animate-spin"
                aria-hidden="true"
              >
                progress_activity
              </span>
              <span className="font-body text-body-md">Loading saved academic profile...</span>
            </div>
          ) : (
            <>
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

              {/* Verified Backend Save Confirmation Banner */}
              {saveSuccess && (
                <div
                  id="profile-saved-banner"
                  role="status"
                  aria-live="polite"
                  className="p-3.5 rounded bg-soft-green text-on-soft-green flex items-center gap-2.5"
                >
                  <span className="material-symbols-outlined text-[18px] shrink-0" aria-hidden="true">
                    check_circle
                  </span>
                  <span className="font-body text-body-sm font-medium">
                    Academic profile saved. Proceeding to Step 2: Subjects &amp; Topics...
                  </span>
                </div>
              )}

              <form
                id="academic-profile-form"
                noValidate
                onSubmit={handleSubmit}
                className="flex flex-col gap-8"
              >
                {/* Group 1: Institution & Program */}
                <fieldset className="flex flex-col gap-4" disabled={isSubmitting}>
                  <legend className="font-headline text-title-md text-primary-navy pb-1">
                    Institution &amp; Program
                  </legend>

                  {/* Education Level (Accessible Radio Group) */}
                  <div className="flex flex-col gap-2">
                    <span className="font-label text-label-md text-on-surface">
                      Education level{' '}
                      <span className="text-error" aria-hidden="true">
                        *
                      </span>
                    </span>
                    <div
                      className="grid grid-cols-1 sm:grid-cols-2 gap-2.5"
                      role="radiogroup"
                      aria-label="Education level"
                    >
                      {EDUCATION_LEVEL_OPTIONS.map((option) => {
                        const isSelected = formValues.educationLevel === option.value;
                        return (
                          <label
                            key={option.value}
                            className={`flex items-center gap-3 p-3 rounded border cursor-pointer transition-colors duration-state-change ${
                              isSelected
                                ? 'border-primary bg-soft-teal/40'
                                : 'border-border bg-surface hover:border-primary'
                            }`}
                          >
                            <input
                              type="radio"
                              name="educationLevel"
                              value={option.value}
                              checked={isSelected}
                              onChange={(event) =>
                                updateField('educationLevel', event.target.value)
                              }
                              className="w-4 h-4 text-primary accent-primary focus:ring-primary"
                            />
                            <div className="flex flex-col">
                              <span className="font-label text-label-lg text-on-surface">
                                {option.label}
                              </span>
                              <span className="font-body text-body-sm text-text-secondary">
                                {option.subtitle}
                              </span>
                            </div>
                          </label>
                        );
                      })}
                    </div>
                    {fieldErrors.educationLevel && (
                      <p className="font-body text-body-sm text-error">
                        {fieldErrors.educationLevel}
                      </p>
                    )}
                  </div>

                  {/* Institution Name & Degree/Program */}
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div className="flex flex-col gap-1.5">
                      <label
                        htmlFor="institution-name"
                        className="font-label text-label-md text-on-surface"
                      >
                        Institution name{' '}
                        <span className="text-error" aria-hidden="true">
                          *
                        </span>
                      </label>
                      <input
                        id="institution-name"
                        name="institutionName"
                        type="text"
                        required
                        aria-required="true"
                        aria-invalid={fieldErrors.institutionName ? 'true' : undefined}
                        aria-describedby={
                          fieldErrors.institutionName ? 'err-institution' : undefined
                        }
                        value={formValues.institutionName}
                        onChange={(event) => updateField('institutionName', event.target.value)}
                        onBlur={() => handleFieldBlur('institutionName')}
                        placeholder="e.g., University of Washington"
                        className={`w-full px-3 py-2 rounded border bg-surface font-body text-body-md text-on-surface placeholder:text-text-muted focus:outline-none focus:border-primary focus:ring-1 focus:ring-primary disabled:opacity-60 ${
                          fieldErrors.institutionName ? 'border-error' : 'border-border'
                        }`}
                      />
                      {fieldErrors.institutionName && (
                        <p id="err-institution" className="font-body text-body-sm text-error">
                          {fieldErrors.institutionName}
                        </p>
                      )}
                    </div>

                    <div className="flex flex-col gap-1.5">
                      <label
                        htmlFor="degree-program"
                        className="font-label text-label-md text-on-surface"
                      >
                        Degree / program{' '}
                        <span className="text-error" aria-hidden="true">
                          *
                        </span>
                      </label>
                      <input
                        id="degree-program"
                        name="degreeProgram"
                        type="text"
                        required
                        aria-required="true"
                        aria-invalid={fieldErrors.degreeProgram ? 'true' : undefined}
                        aria-describedby={fieldErrors.degreeProgram ? 'err-program' : undefined}
                        value={formValues.degreeProgram}
                        onChange={(event) => updateField('degreeProgram', event.target.value)}
                        onBlur={() => handleFieldBlur('degreeProgram')}
                        placeholder="e.g., B.S. Computer Science"
                        className={`w-full px-3 py-2 rounded border bg-surface font-body text-body-md text-on-surface placeholder:text-text-muted focus:outline-none focus:border-primary focus:ring-1 focus:ring-primary disabled:opacity-60 ${
                          fieldErrors.degreeProgram ? 'border-error' : 'border-border'
                        }`}
                      />
                      {fieldErrors.degreeProgram && (
                        <p id="err-program" className="font-body text-body-sm text-error">
                          {fieldErrors.degreeProgram}
                        </p>
                      )}
                    </div>
                  </div>
                </fieldset>

                {/* Group 2: Current Term & Academic Period */}
                <fieldset
                  className="flex flex-col gap-4 pt-6 border-t border-border"
                  disabled={isSubmitting}
                >
                  <legend className="font-headline text-title-md text-primary-navy pb-1">
                    Current Term &amp; Academic Period
                  </legend>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div className="flex flex-col gap-1.5">
                      <label
                        htmlFor="current-semester"
                        className="font-label text-label-md text-on-surface"
                      >
                        Current semester{' '}
                        <span className="text-error" aria-hidden="true">
                          *
                        </span>
                      </label>
                      <select
                        id="current-semester"
                        name="currentSemester"
                        required
                        aria-required="true"
                        aria-invalid={fieldErrors.currentSemester ? 'true' : undefined}
                        aria-describedby={fieldErrors.currentSemester ? 'err-semester' : undefined}
                        value={formValues.currentSemester}
                        onChange={(event) => updateField('currentSemester', event.target.value)}
                        onBlur={() => handleFieldBlur('currentSemester')}
                        className={`w-full px-3 py-2 rounded border bg-surface font-body text-body-md text-on-surface focus:outline-none focus:border-primary focus:ring-1 focus:ring-primary disabled:opacity-60 ${
                          fieldErrors.currentSemester ? 'border-error' : 'border-border'
                        }`}
                      >
                        <option value="">Select semester or term</option>
                        {SEMESTER_OPTIONS.map((semester) => (
                          <option key={semester.value} value={semester.value}>
                            {semester.label}
                          </option>
                        ))}
                      </select>
                      {fieldErrors.currentSemester && (
                        <p id="err-semester" className="font-body text-body-sm text-error">
                          {fieldErrors.currentSemester}
                        </p>
                      )}
                    </div>

                    <div className="flex flex-col gap-1.5">
                      <label
                        htmlFor="academic-period"
                        className="font-label text-label-md text-on-surface"
                      >
                        Academic period{' '}
                        <span className="text-error" aria-hidden="true">
                          *
                        </span>
                      </label>
                      <input
                        id="academic-period"
                        name="academicPeriod"
                        type="text"
                        required
                        aria-required="true"
                        aria-invalid={fieldErrors.academicPeriod ? 'true' : undefined}
                        aria-describedby={fieldErrors.academicPeriod ? 'err-period' : undefined}
                        value={formValues.academicPeriod}
                        onChange={(event) => updateField('academicPeriod', event.target.value)}
                        onBlur={() => handleFieldBlur('academicPeriod')}
                        placeholder="e.g., Sep 2026 – Dec 2026"
                        className={`w-full px-3 py-2 rounded border bg-surface font-body text-body-md text-on-surface placeholder:text-text-muted focus:outline-none focus:border-primary focus:ring-1 focus:ring-primary disabled:opacity-60 ${
                          fieldErrors.academicPeriod ? 'border-error' : 'border-border'
                        }`}
                      />
                      {fieldErrors.academicPeriod && (
                        <p id="err-period" className="font-body text-body-sm text-error">
                          {fieldErrors.academicPeriod}
                        </p>
                      )}
                    </div>
                  </div>
                </fieldset>

                {/* Navigation Footer: Back & Continue */}
                <footer className="pt-6 border-t border-border flex items-center justify-between gap-4">
                  <Link
                    to={ONBOARDING_ROUTES.WELCOME}
                    onClick={() => onboardingProgressStorage.saveAcademicProfileDraft(formValues)}
                    className="inline-flex items-center justify-center gap-2 px-4 py-2 rounded bg-surface text-on-surface border border-border hover:bg-surface-subtle focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary transition-colors duration-state-change ease-state-change"
                  >
                    <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
                      arrow_back
                    </span>
                    <span className="font-label text-label-lg">Back</span>
                  </Link>

                  <button
                    type="submit"
                    disabled={isSubmitting}
                    aria-busy={isSubmitting}
                    className="inline-flex items-center justify-center gap-2 px-5 py-2 rounded bg-primary text-on-primary hover:bg-primary-navy focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary transition-colors duration-state-change ease-state-change disabled:opacity-60 disabled:cursor-not-allowed cursor-pointer"
                  >
                    {isSubmitting && (
                      <span
                        className="material-symbols-outlined text-[18px] animate-spin"
                        aria-hidden="true"
                      >
                        progress_activity
                      </span>
                    )}
                    <span className="font-label text-label-lg">
                      {isSubmitting ? 'Saving...' : 'Continue'}
                    </span>
                    {!isSubmitting && (
                      <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
                        arrow_forward
                      </span>
                    )}
                  </button>
                </footer>
              </form>
            </>
          )}
        </section>
      </div>
    </OnboardingLayout>
  );
}
