import { useRef, useState } from 'react';
import { Link, Navigate, useNavigate } from 'react-router-dom';
import { AUTH_ROUTES, PUBLIC_ROUTES } from '../../../app/constants/routes';
import AuthSplitLayout from '../../../components/layout/AuthSplitLayout';
import PasswordStrengthMeter from '../components/PasswordStrengthMeter';
import { useAuth } from '../hooks/useAuth';
import { getAuthorizedRedirectPath } from '../services/authService';
import {
  validateConfirmPassword,
  validateFullName,
  validateRegisterEmail,
  validateRegisterForm,
  validateRegisterPassword,
  validateTermsConsent,
} from '../validations/registerValidation';

function RegisterWorkspacePreview() {
  return (
    <div
      aria-label="Illustrative student workspace preview"
      className="hidden sm:flex bg-surface text-on-surface border border-border rounded-md p-5 flex-col gap-4 shadow-sm"
    >
      <div className="flex items-center justify-between pb-3 border-b border-border">
        <div className="flex flex-col">
          <span className="font-title text-title-sm text-on-surface">Today&apos;s Study Plan</span>
          <span className="font-body text-body-sm text-text-secondary">
            Fall Semester · Week 11
          </span>
        </div>
        <span className="px-2.5 py-0.5 rounded-full bg-soft-teal text-primary-navy font-label text-label-md tabular-nums">
          14.5 / 20 hrs
        </span>
      </div>

      <div className="flex flex-col gap-2.5">
        <div className="flex items-center justify-between gap-3 p-2.5 rounded bg-background border border-border">
          <div className="flex items-center gap-3 min-w-0">
            <span className="font-label text-label-md text-text-secondary tabular-nums whitespace-nowrap">
              09:00
            </span>
            <span className="font-body text-body-sm text-on-surface truncate">
              MATH 240 · Eigenvalues
            </span>
          </div>
          <span className="px-2 py-0.5 rounded-full bg-soft-green text-on-soft-green font-label text-label-sm whitespace-nowrap">
            Done
          </span>
        </div>

        <div className="flex items-center justify-between gap-3 p-2.5 rounded bg-background border border-primary">
          <div className="flex items-center gap-3 min-w-0">
            <span className="font-label text-label-md text-primary tabular-nums whitespace-nowrap">
              14:00
            </span>
            <span className="font-body text-body-sm text-on-surface font-medium truncate">
              CS 301 · Dynamic Programming
            </span>
          </div>
          <span className="px-2 py-0.5 rounded-full bg-soft-teal text-primary-navy font-label text-label-sm whitespace-nowrap">
            Up next
          </span>
        </div>
      </div>
    </div>
  );
}

export default function RegisterPage() {
  const navigate = useNavigate();
  const { user, isAuthenticated, register } = useAuth();

  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [acceptedTerms, setAcceptedTerms] = useState(false);

  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);

  const [fieldErrors, setFieldErrors] = useState({
    fullName: '',
    email: '',
    password: '',
    confirmPassword: '',
    acceptedTerms: '',
  });
  const [touched, setTouched] = useState({
    fullName: false,
    email: false,
    password: false,
    confirmPassword: false,
    acceptedTerms: false,
  });

  const [serverError, setServerError] = useState(null);
  const [registerSuccess, setRegisterSuccess] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);

  // Synchronous submission lock to prevent duplicate account creation requests
  const submittingLockRef = useRef(false);

  if (isAuthenticated && user && !registerSuccess) {
    return <Navigate to={getAuthorizedRedirectPath(user)} replace />;
  }

  const handleFullNameChange = (event) => {
    const value = event.target.value;
    setFullName(value);
    if (serverError) setServerError(null);
    if (touched.fullName || fieldErrors.fullName) {
      setFieldErrors((prev) => ({ ...prev, fullName: validateFullName(value) }));
    }
  };

  const handleEmailChange = (event) => {
    const value = event.target.value;
    setEmail(value);
    if (serverError) setServerError(null);
    if (touched.email || fieldErrors.email) {
      setFieldErrors((prev) => ({ ...prev, email: validateRegisterEmail(value) }));
    }
  };

  const handlePasswordChange = (event) => {
    const value = event.target.value;
    setPassword(value);
    if (serverError) setServerError(null);
    if (touched.password || fieldErrors.password) {
      setFieldErrors((prev) => ({ ...prev, password: validateRegisterPassword(value) }));
    }
    if (touched.confirmPassword || fieldErrors.confirmPassword) {
      setFieldErrors((prev) => ({
        ...prev,
        confirmPassword: validateConfirmPassword(value, confirmPassword),
      }));
    }
  };

  const handleConfirmPasswordChange = (event) => {
    const value = event.target.value;
    setConfirmPassword(value);
    if (serverError) setServerError(null);
    if (touched.confirmPassword || fieldErrors.confirmPassword) {
      setFieldErrors((prev) => ({
        ...prev,
        confirmPassword: validateConfirmPassword(password, value),
      }));
    }
  };

  const handleConsentChange = (event) => {
    const checked = event.target.checked;
    setAcceptedTerms(checked);
    setTouched((prev) => ({ ...prev, acceptedTerms: true }));
    setFieldErrors((prev) => ({ ...prev, acceptedTerms: validateTermsConsent(checked) }));
  };

  const handleSubmit = async (event) => {
    event.preventDefault();
    if (submittingLockRef.current || isSubmitting) {
      return;
    }

    setServerError(null);
    setRegisterSuccess(false);
    setTouched({
      fullName: true,
      email: true,
      password: true,
      confirmPassword: true,
      acceptedTerms: true,
    });

    const { isValid, errors } = validateRegisterForm({
      fullName,
      email,
      password,
      confirmPassword,
      acceptedTerms,
    });

    setFieldErrors({
      fullName: errors.fullName || '',
      email: errors.email || '',
      password: errors.password || '',
      confirmPassword: errors.confirmPassword || '',
      acceptedTerms: errors.acceptedTerms || '',
    });

    if (!isValid) {
      return;
    }

    submittingLockRef.current = true;
    setIsSubmitting(true);

    try {
      const result = await register({
        fullName,
        email,
        password,
        acceptedTerms,
      });

      setRegisterSuccess(true);
      navigate(AUTH_ROUTES.VERIFY_EMAIL, {
        replace: true,
        state: {
          email: result.email,
          fromRegistration: true,
        },
      });
    } catch (normalizedError) {
      setServerError({
        code: normalizedError?.code || 'REGISTER_FAILED',
        title: normalizedError?.title || 'Could not create account',
        message:
          normalizedError?.message ||
          'Unable to complete registration right now. Please try again.',
      });

      if (normalizedError?.fieldErrors) {
        setFieldErrors((prev) => ({
          fullName:
            normalizedError.fieldErrors.name ||
            normalizedError.fieldErrors.fullName ||
            prev.fullName,
          email: normalizedError.fieldErrors.email || prev.email,
          password: normalizedError.fieldErrors.password || prev.password,
          confirmPassword: prev.confirmPassword,
          acceptedTerms:
            normalizedError.fieldErrors.acceptedTerms || prev.acceptedTerms,
        }));
      }
    } finally {
      submittingLockRef.current = false;
      setIsSubmitting(false);
    }
  };

  return (
    <AuthSplitLayout
      headline="Build a Study Routine That Works for You."
      subtitle="Organize your semester courses, track upcoming assignments and exams, and generate balanced weekly study plans you stay in control of."
      previewCard={<RegisterWorkspacePreview />}
      mobileActionLabel="Log in"
      mobileActionTo={AUTH_ROUTES.LOGIN}
      footerNote={
        <p>Free student account · Upgrade to Premium anytime on the same account</p>
      }
    >
      <header className="flex flex-col gap-1">
        <h2 className="font-headline text-headline-md text-primary-navy">Create Account</h2>
        <p className="font-body text-body-md text-text-secondary">
          Start organizing your subjects, deadlines, and weekly study plan.
        </p>
      </header>

      {/* Server / Duplicate Email Error Alert */}
      {serverError && (
        <div
          id="register-error-banner"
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
          <div className="flex flex-col gap-1">
            <span className="font-title text-title-sm">{serverError.title}</span>
            <span className="font-body text-body-sm">{serverError.message}</span>
            {serverError.code === 'EMAIL_ALREADY_EXISTS' && (
              <div className="flex flex-wrap items-center gap-3 pt-1">
                <Link
                  to={AUTH_ROUTES.LOGIN}
                  className="font-label text-label-md text-primary hover:underline"
                >
                  Go to Sign In
                </Link>
                <Link
                  to={AUTH_ROUTES.FORGOT_PASSWORD}
                  className="font-label text-label-md text-primary hover:underline"
                >
                  Reset Password
                </Link>
              </div>
            )}
          </div>
        </div>
      )}

      {/* Verified Backend Registration Confirmation */}
      {registerSuccess && (
        <div
          id="register-success"
          role="status"
          aria-live="polite"
          className="p-4 rounded bg-soft-green text-on-soft-green flex flex-col gap-2"
        >
          <div className="flex items-center gap-2">
            <span className="material-symbols-outlined text-[20px]" aria-hidden="true">
              check_circle
            </span>
            <span className="font-title text-title-sm">Account created</span>
          </div>
          <p className="font-body text-body-sm">
            Redirecting you to email verification...
          </p>
        </div>
      )}

      <form id="register-form" noValidate onSubmit={handleSubmit} className="flex flex-col gap-4">
        {/* Full Name */}
        <div className="flex flex-col gap-1.5">
          <label htmlFor="reg-name" className="font-label text-label-md text-on-surface">
            Full name{' '}
            <span className="text-error" aria-hidden="true">
              *
            </span>
          </label>
          <input
            id="reg-name"
            name="fullName"
            type="text"
            autoComplete="name"
            required
            aria-required="true"
            aria-invalid={fieldErrors.fullName ? 'true' : undefined}
            aria-describedby={fieldErrors.fullName ? 'err-name' : undefined}
            disabled={isSubmitting}
            value={fullName}
            onChange={handleFullNameChange}
            onBlur={() => {
              setTouched((prev) => ({ ...prev, fullName: true }));
              setFieldErrors((prev) => ({ ...prev, fullName: validateFullName(fullName) }));
            }}
            placeholder="Elena Sato"
            className={`w-full px-3 py-2 rounded border bg-surface font-body text-body-md text-on-surface placeholder:text-text-muted focus:outline-none focus:border-primary focus:ring-1 focus:ring-primary disabled:opacity-60 disabled:cursor-not-allowed ${
              fieldErrors.fullName ? 'border-error' : 'border-border'
            }`}
          />
          {fieldErrors.fullName && (
            <p id="err-name" className="font-body text-body-sm text-error">
              {fieldErrors.fullName}
            </p>
          )}
        </div>

        {/* Email Address */}
        <div className="flex flex-col gap-1.5">
          <label htmlFor="reg-email" className="font-label text-label-md text-on-surface">
            Email address{' '}
            <span className="text-error" aria-hidden="true">
              *
            </span>
          </label>
          <input
            id="reg-email"
            name="email"
            type="email"
            autoComplete="email"
            required
            aria-required="true"
            aria-invalid={fieldErrors.email ? 'true' : undefined}
            aria-describedby={fieldErrors.email ? 'err-email' : undefined}
            disabled={isSubmitting}
            value={email}
            onChange={handleEmailChange}
            onBlur={() => {
              setTouched((prev) => ({ ...prev, email: true }));
              setFieldErrors((prev) => ({ ...prev, email: validateRegisterEmail(email) }));
            }}
            placeholder="elena.sato@university.edu"
            className={`w-full px-3 py-2 rounded border bg-surface font-body text-body-md text-on-surface placeholder:text-text-muted focus:outline-none focus:border-primary focus:ring-1 focus:ring-primary disabled:opacity-60 disabled:cursor-not-allowed ${
              fieldErrors.email ? 'border-error' : 'border-border'
            }`}
          />
          {fieldErrors.email && (
            <p id="err-email" className="font-body text-body-sm text-error">
              {fieldErrors.email}
            </p>
          )}
        </div>

        {/* Password + Live Strength Indicator */}
        <div className="flex flex-col gap-1.5">
          <label htmlFor="reg-password" className="font-label text-label-md text-on-surface">
            Password{' '}
            <span className="text-error" aria-hidden="true">
              *
            </span>
          </label>
          <div className="relative">
            <input
              id="reg-password"
              name="password"
              type={showPassword ? 'text' : 'password'}
              autoComplete="new-password"
              required
              aria-required="true"
              aria-invalid={fieldErrors.password ? 'true' : undefined}
              aria-describedby={fieldErrors.password ? 'err-password str-label' : 'str-label'}
              disabled={isSubmitting}
              value={password}
              onChange={handlePasswordChange}
              onBlur={() => {
                setTouched((prev) => ({ ...prev, password: true }));
                setFieldErrors((prev) => ({
                  ...prev,
                  password: validateRegisterPassword(password),
                }));
              }}
              placeholder="At least 8 characters"
              className={`w-full pl-3 pr-10 py-2 rounded border bg-surface font-body text-body-md text-on-surface placeholder:text-text-muted focus:outline-none focus:border-primary focus:ring-1 focus:ring-primary disabled:opacity-60 disabled:cursor-not-allowed ${
                fieldErrors.password ? 'border-error' : 'border-border'
              }`}
            />
            <button
              type="button"
              id="toggle-password"
              aria-label={showPassword ? 'Hide password' : 'Show password'}
              aria-pressed={showPassword}
              disabled={isSubmitting}
              onClick={() => setShowPassword((prev) => !prev)}
              className="absolute right-2.5 top-1/2 -translate-y-1/2 text-text-secondary hover:text-on-surface p-1 rounded focus-visible:outline focus-visible:outline-2 focus-visible:outline-primary disabled:opacity-50"
            >
              <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
                {showPassword ? 'visibility_off' : 'visibility'}
              </span>
            </button>
          </div>

          <PasswordStrengthMeter password={password} id="str-label" />

          {fieldErrors.password && (
            <p id="err-password" className="font-body text-body-sm text-error">
              {fieldErrors.password}
            </p>
          )}
        </div>

        {/* Confirm Password */}
        <div className="flex flex-col gap-1.5">
          <label htmlFor="reg-confirm" className="font-label text-label-md text-on-surface">
            Confirm password{' '}
            <span className="text-error" aria-hidden="true">
              *
            </span>
          </label>
          <div className="relative">
            <input
              id="reg-confirm"
              name="confirmPassword"
              type={showConfirmPassword ? 'text' : 'password'}
              autoComplete="new-password"
              required
              aria-required="true"
              aria-invalid={fieldErrors.confirmPassword ? 'true' : undefined}
              aria-describedby={fieldErrors.confirmPassword ? 'err-confirm' : undefined}
              disabled={isSubmitting}
              value={confirmPassword}
              onChange={handleConfirmPasswordChange}
              onBlur={() => {
                setTouched((prev) => ({ ...prev, confirmPassword: true }));
                setFieldErrors((prev) => ({
                  ...prev,
                  confirmPassword: validateConfirmPassword(password, confirmPassword),
                }));
              }}
              placeholder="Re-enter your password"
              className={`w-full pl-3 pr-10 py-2 rounded border bg-surface font-body text-body-md text-on-surface placeholder:text-text-muted focus:outline-none focus:border-primary focus:ring-1 focus:ring-primary disabled:opacity-60 disabled:cursor-not-allowed ${
                fieldErrors.confirmPassword ? 'border-error' : 'border-border'
              }`}
            />
            <button
              type="button"
              id="toggle-confirm"
              aria-label={showConfirmPassword ? 'Hide confirm password' : 'Show confirm password'}
              aria-pressed={showConfirmPassword}
              disabled={isSubmitting}
              onClick={() => setShowConfirmPassword((prev) => !prev)}
              className="absolute right-2.5 top-1/2 -translate-y-1/2 text-text-secondary hover:text-on-surface p-1 rounded focus-visible:outline focus-visible:outline-2 focus-visible:outline-primary disabled:opacity-50"
            >
              <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
                {showConfirmPassword ? 'visibility_off' : 'visibility'}
              </span>
            </button>
          </div>
          {fieldErrors.confirmPassword && (
            <p id="err-confirm" className="font-body text-body-sm text-error">
              {fieldErrors.confirmPassword}
            </p>
          )}
        </div>

        {/* Terms & Privacy Consent Checkbox */}
        <div className="flex flex-col gap-1 pt-1">
          <label htmlFor="reg-consent" className="flex items-start gap-2.5 cursor-pointer select-none">
            <input
              id="reg-consent"
              name="acceptedTerms"
              type="checkbox"
              required
              aria-required="true"
              aria-invalid={fieldErrors.acceptedTerms ? 'true' : undefined}
              aria-describedby={fieldErrors.acceptedTerms ? 'err-consent' : undefined}
              disabled={isSubmitting}
              checked={acceptedTerms}
              onChange={handleConsentChange}
              className="mt-0.5 w-4 h-4 rounded-sm border border-border text-primary accent-primary focus:ring-primary shrink-0 disabled:opacity-60"
            />
            <span className="font-body text-body-sm text-text-secondary">
              I agree to the{' '}
              <Link
                to={PUBLIC_ROUTES.TERMS}
                className="text-primary hover:underline focus-visible:outline focus-visible:outline-2 focus-visible:outline-primary rounded"
              >
                Terms of Service
              </Link>{' '}
              and{' '}
              <Link
                to={PUBLIC_ROUTES.PRIVACY}
                className="text-primary hover:underline focus-visible:outline focus-visible:outline-2 focus-visible:outline-primary rounded"
              >
                Privacy Policy
              </Link>
              .
            </span>
          </label>
          {fieldErrors.acceptedTerms && (
            <p id="err-consent" className="font-body text-body-sm text-error">
              {fieldErrors.acceptedTerms}
            </p>
          )}
        </div>

        {/* Create Account CTA (with Loading & Duplicate-Submit Protection) */}
        <button
          id="submit-btn"
          type="submit"
          disabled={isSubmitting}
          aria-busy={isSubmitting}
          className="w-full mt-1 inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded bg-primary text-on-primary hover:bg-primary-navy focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary transition-colors duration-state-change ease-state-change disabled:opacity-60 disabled:cursor-not-allowed cursor-pointer"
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
            {isSubmitting ? 'Creating account...' : 'Create Account'}
          </span>
        </button>
      </form>

      {/* Existing Account Login Link */}
      <footer className="pt-4 border-t border-border text-center">
        <p className="font-body text-body-md text-text-secondary">
          Already have an account?{' '}
          <Link
            to={AUTH_ROUTES.LOGIN}
            className="font-label text-label-lg text-primary hover:underline focus-visible:outline focus-visible:outline-2 focus-visible:outline-primary rounded"
          >
            Log in
          </Link>
        </p>
      </footer>
    </AuthSplitLayout>
  );
}
