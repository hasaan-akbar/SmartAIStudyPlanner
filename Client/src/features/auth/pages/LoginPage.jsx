import { useRef, useState } from 'react';
import { Link, Navigate, useLocation, useNavigate } from 'react-router-dom';
import { AUTH_ROUTES, PUBLIC_ROUTES } from '../../../app/constants/routes';
import AuthSplitLayout from '../../../components/layout/AuthSplitLayout';
import { authStorage } from '../../../services/storage/authStorage';
import { useAuth } from '../hooks/useAuth';
import { getAuthorizedRedirectPath } from '../services/authService';
import {
  validateLoginEmail,
  validateLoginForm,
  validateLoginPassword,
} from '../validations/loginValidation';

function LoginSemesterPreview() {
  return (
    <div
      aria-label="Illustrative semester overview"
      className="hidden sm:flex bg-surface text-on-surface border border-border rounded-md p-5 flex-col gap-4 shadow-sm"
    >
      <div className="flex items-center justify-between pb-3 border-b border-border">
        <span className="font-title text-title-sm text-on-surface">Semester Overview</span>
        <span className="font-label text-label-md text-text-secondary tabular-nums">Week 11</span>
      </div>
      <div className="grid grid-cols-2 gap-3">
        <div className="p-3 rounded bg-background border border-border flex flex-col gap-1">
          <span className="font-label text-label-sm text-text-secondary">Weekly goal</span>
          <span className="font-headline text-title-md text-primary-navy tabular-nums">
            14.5 / 20 hrs
          </span>
        </div>
        <div className="p-3 rounded bg-background border border-border flex flex-col gap-1">
          <span className="font-label text-label-sm text-text-secondary">Next examination</span>
          <span className="font-headline text-title-md text-primary-navy tabular-nums">
            Dec 2 · CS 301
          </span>
        </div>
      </div>
    </div>
  );
}

export default function LoginPage() {
  const navigate = useNavigate();
  const location = useLocation();
  const { user, isAuthenticated, login } = useAuth();

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [rememberMe, setRememberMe] = useState(() => authStorage.getRememberPreference());
  const [showPassword, setShowPassword] = useState(false);

  const [fieldErrors, setFieldErrors] = useState({ email: '', password: '' });
  const [touched, setTouched] = useState({ email: false, password: false });
  const [authError, setAuthError] = useState(null);
  const [authSuccess, setAuthSuccess] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);

  // Synchronous submission lock to prevent duplicate requests on rapid clicks or Enter presses
  const submittingLockRef = useRef(false);

  const requestedFrom = location.state?.from?.pathname || null;

  if (isAuthenticated && user && !authSuccess) {
    return <Navigate to={getAuthorizedRedirectPath(user, requestedFrom)} replace />;
  }

  const handleEmailChange = (event) => {
    const nextValue = event.target.value;
    setEmail(nextValue);
    if (authError) setAuthError(null);
    if (touched.email || fieldErrors.email) {
      setFieldErrors((prev) => ({ ...prev, email: validateLoginEmail(nextValue) }));
    }
  };

  const handlePasswordChange = (event) => {
    const nextValue = event.target.value;
    setPassword(nextValue);
    if (authError) setAuthError(null);
    if (touched.password || fieldErrors.password) {
      setFieldErrors((prev) => ({ ...prev, password: validateLoginPassword(nextValue) }));
    }
  };

  const handleEmailBlur = () => {
    setTouched((prev) => ({ ...prev, email: true }));
    setFieldErrors((prev) => ({ ...prev, email: validateLoginEmail(email) }));
  };

  const handlePasswordBlur = () => {
    setTouched((prev) => ({ ...prev, password: true }));
    setFieldErrors((prev) => ({ ...prev, password: validateLoginPassword(password) }));
  };

  const handleSubmit = async (event) => {
    event.preventDefault();
    if (submittingLockRef.current || isSubmitting) {
      return;
    }

    setAuthError(null);
    setAuthSuccess(false);
    setTouched({ email: true, password: true });

    const { isValid, errors } = validateLoginForm({ email, password });
    setFieldErrors({
      email: errors.email || '',
      password: errors.password || '',
    });

    if (!isValid) {
      return;
    }

    submittingLockRef.current = true;
    setIsSubmitting(true);

    try {
      const authenticatedUser = await login({
        email,
        password,
        rememberMe,
      });

      setAuthSuccess(true);
      const destination = getAuthorizedRedirectPath(authenticatedUser, requestedFrom);
      navigate(destination, { replace: true });
    } catch (normalizedError) {
      setAuthError({
        title: normalizedError?.title || 'Sign-in failed',
        message:
          normalizedError?.message ||
          'Unable to sign in right now. Please check your credentials and try again.',
      });

      if (normalizedError?.fieldErrors) {
        setFieldErrors((prev) => ({
          email: normalizedError.fieldErrors.email || prev.email,
          password: normalizedError.fieldErrors.password || prev.password,
        }));
      }
    } finally {
      submittingLockRef.current = false;
      setIsSubmitting(false);
    }
  };

  const footerNote = (
    <p>
      Protected student workspace ·{' '}
      <Link
        to={PUBLIC_ROUTES.PRIVACY}
        className="hover:text-on-primary-navy underline underline-offset-2"
      >
        Privacy Policy
      </Link>{' '}
      &amp;{' '}
      <Link
        to={PUBLIC_ROUTES.TERMS}
        className="hover:text-on-primary-navy underline underline-offset-2"
      >
        Terms of Service
      </Link>
    </p>
  );

  return (
    <AuthSplitLayout
      headline="Pick Up Right Where You Left Off."
      subtitle="Return to your weekly study schedule, upcoming deadlines, and focus session progress."
      previewCard={<LoginSemesterPreview />}
      mobileActionLabel="Create account"
      mobileActionTo={AUTH_ROUTES.REGISTER}
      footerNote={footerNote}
    >
      <header className="flex flex-col gap-1">
        <h2 className="font-headline text-headline-md text-primary-navy">Welcome Back</h2>
        <p className="font-body text-body-md text-text-secondary">
          Sign in to your Smart AI Study Planner workspace.
        </p>
      </header>

      {/* Authentication Error Alert */}
      {authError && (
        <div
          id="login-error-banner"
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
            <span className="font-title text-title-sm">{authError.title}</span>
            <span className="font-body text-body-sm">{authError.message}</span>
          </div>
        </div>
      )}

      {/* Verified Backend Sign-In Confirmation */}
      {authSuccess && (
        <div
          id="login-success-banner"
          role="status"
          aria-live="polite"
          className="p-3.5 rounded bg-soft-green text-on-soft-green flex items-center gap-2.5"
        >
          <span className="material-symbols-outlined text-[18px] shrink-0" aria-hidden="true">
            check_circle
          </span>
          <span className="font-body text-body-sm font-medium">
            Signed in. Opening your workspace...
          </span>
        </div>
      )}

      <form id="login-form" noValidate onSubmit={handleSubmit} className="flex flex-col gap-4">
        {/* Email Address */}
        <div className="flex flex-col gap-1.5">
          <label htmlFor="login-email" className="font-label text-label-md text-on-surface">
            Email address{' '}
            <span className="text-error" aria-hidden="true">
              *
            </span>
          </label>
          <input
            id="login-email"
            name="email"
            type="email"
            autoComplete="email"
            required
            aria-required="true"
            aria-invalid={fieldErrors.email ? 'true' : undefined}
            aria-describedby={fieldErrors.email ? 'err-login-email' : undefined}
            disabled={isSubmitting}
            value={email}
            onChange={handleEmailChange}
            onBlur={handleEmailBlur}
            placeholder="elena.sato@university.edu"
            className={`w-full px-3 py-2 rounded border bg-surface font-body text-body-md text-on-surface placeholder:text-text-muted focus:outline-none focus:border-primary focus:ring-1 focus:ring-primary disabled:opacity-60 disabled:cursor-not-allowed ${
              fieldErrors.email ? 'border-error' : 'border-border'
            }`}
          />
          {fieldErrors.email && (
            <p id="err-login-email" className="font-body text-body-sm text-error">
              {fieldErrors.email}
            </p>
          )}
        </div>

        {/* Password with Visibility Toggle */}
        <div className="flex flex-col gap-1.5">
          <div className="flex items-center justify-between gap-2">
            <label htmlFor="login-password" className="font-label text-label-md text-on-surface">
              Password{' '}
              <span className="text-error" aria-hidden="true">
                *
              </span>
            </label>
            <Link
              to={AUTH_ROUTES.FORGOT_PASSWORD}
              className="font-label text-label-md text-primary hover:underline focus-visible:outline focus-visible:outline-2 focus-visible:outline-primary rounded"
            >
              Forgot Password?
            </Link>
          </div>
          <div className="relative">
            <input
              id="login-password"
              name="password"
              type={showPassword ? 'text' : 'password'}
              autoComplete="current-password"
              required
              aria-required="true"
              aria-invalid={fieldErrors.password ? 'true' : undefined}
              aria-describedby={fieldErrors.password ? 'err-login-password' : undefined}
              disabled={isSubmitting}
              value={password}
              onChange={handlePasswordChange}
              onBlur={handlePasswordBlur}
              placeholder="Enter your password"
              className={`w-full pl-3 pr-10 py-2 rounded border bg-surface font-body text-body-md text-on-surface placeholder:text-text-muted focus:outline-none focus:border-primary focus:ring-1 focus:ring-primary disabled:opacity-60 disabled:cursor-not-allowed ${
                fieldErrors.password ? 'border-error' : 'border-border'
              }`}
            />
            <button
              type="button"
              id="toggle-login-password"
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
          {fieldErrors.password && (
            <p id="err-login-password" className="font-body text-body-sm text-error">
              {fieldErrors.password}
            </p>
          )}
        </div>

        {/* Remember Me */}
        <div className="flex items-center justify-between gap-2 pt-0.5">
          <label
            htmlFor="remember-me"
            className="flex items-center gap-2 cursor-pointer select-none"
          >
            <input
              id="remember-me"
              name="rememberMe"
              type="checkbox"
              disabled={isSubmitting}
              checked={rememberMe}
              onChange={(event) => setRememberMe(event.target.checked)}
              className="w-4 h-4 rounded-sm border border-border text-primary accent-primary focus:ring-primary disabled:opacity-60"
            />
            <span className="font-body text-body-sm text-text-secondary">
              Remember me on this device
            </span>
          </label>
        </div>

        {/* Sign In Primary CTA (with Loading & Duplicate-Submit Protection) */}
        <button
          id="login-submit-btn"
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
            {isSubmitting ? 'Signing in...' : 'Sign In'}
          </span>
        </button>
      </form>

      {/* Link to Create Account */}
      <footer className="pt-4 border-t border-border text-center flex flex-col gap-2">
        <p className="font-body text-body-md text-text-secondary">
          New to Smart AI Study Planner?{' '}
          <Link
            to={AUTH_ROUTES.REGISTER}
            className="font-label text-label-lg text-primary hover:underline focus-visible:outline focus-visible:outline-2 focus-visible:outline-primary rounded"
          >
            Create Account
          </Link>
        </p>
      </footer>
    </AuthSplitLayout>
  );
}
