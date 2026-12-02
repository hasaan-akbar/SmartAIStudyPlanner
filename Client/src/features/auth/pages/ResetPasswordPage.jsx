import { useCallback, useEffect, useRef, useState } from 'react';
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { AUTH_ROUTES } from '../../../app/constants/routes';
import AuthCenteredLayout from '../../../components/layout/AuthCenteredLayout';
import PasswordStrengthMeter from '../components/PasswordStrengthMeter';
import { authService } from '../services/authService';
import {
  evaluatePasswordStrength,
  validateConfirmPassword,
  validateResetPasswordForm,
} from '../validations/registerValidation';

const REDIRECT_DELAY_SECONDS = 4;

const PASSWORD_REQUIREMENT_ITEMS = [
  { key: 'minLength', label: 'At least 8 characters' },
  { key: 'mixedCase', label: 'Both uppercase and lowercase letters' },
  { key: 'hasNumber', label: 'At least one number' },
  { key: 'hasSymbol', label: 'At least one special character' },
];

export default function ResetPasswordPage() {
  const navigate = useNavigate();
  const { token: paramToken } = useParams();
  const [searchParams] = useSearchParams();

  const rawToken = (paramToken || searchParams.get('token') || '').trim();

  // Token verification state: 'verifying' | 'valid' | 'expired' | 'invalid' | 'service_error' | 'success'
  const [viewState, setViewState] = useState(() => (rawToken ? 'verifying' : 'invalid'));
  const [verificationError, setVerificationError] = useState(null);

  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);

  const [fieldErrors, setFieldErrors] = useState({ password: '', confirmPassword: '' });
  const [touched, setTouched] = useState({ password: false, confirmPassword: false });
  const [submitError, setSubmitError] = useState(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [redirectCountdown, setRedirectCountdown] = useState(REDIRECT_DELAY_SECONDS);

  const submittingLockRef = useRef(false);

  const verifyTokenWithBackend = useCallback(async () => {
    if (!rawToken) {
      setViewState('invalid');
      return;
    }

    setViewState('verifying');
    setVerificationError(null);

    try {
      await authService.verifyResetToken(rawToken);
      setViewState('valid');
    } catch (normalizedError) {
      if (normalizedError?.code === 'TOKEN_EXPIRED') {
        setViewState('expired');
      } else if (
        normalizedError?.code === 'TOKEN_INVALID' ||
        normalizedError?.code === 'TOKEN_USED'
      ) {
        setViewState('invalid');
      } else {
        setVerificationError({
          title: normalizedError?.title || 'Unable to verify reset link',
          message:
            normalizedError?.message ||
            'The backend verification service could not be reached. Please try again.',
        });
        setViewState('service_error');
      }
    }
  }, [rawToken]);

  useEffect(() => {
    let active = true;

    async function runVerification() {
      if (!rawToken) {
        setViewState('invalid');
        return;
      }

      setViewState('verifying');
      setVerificationError(null);

      try {
        await authService.verifyResetToken(rawToken);
        if (active) setViewState('valid');
      } catch (normalizedError) {
        if (!active) return;
        if (normalizedError?.code === 'TOKEN_EXPIRED') {
          setViewState('expired');
        } else if (
          normalizedError?.code === 'TOKEN_INVALID' ||
          normalizedError?.code === 'TOKEN_USED'
        ) {
          setViewState('invalid');
        } else {
          setVerificationError({
            title: normalizedError?.title || 'Unable to verify reset link',
            message:
              normalizedError?.message ||
              'The backend verification service could not be reached. Please try again.',
          });
          setViewState('service_error');
        }
      }
    }

    runVerification();
    return () => {
      active = false;
    };
  }, [rawToken]);

  // Redirect to login after genuine backend password reset completion
  useEffect(() => {
    if (viewState !== 'success') return undefined;
    if (redirectCountdown <= 0) {
      navigate(AUTH_ROUTES.LOGIN, { replace: true });
      return undefined;
    }
    const timer = window.setTimeout(() => {
      setRedirectCountdown((prev) => prev - 1);
    }, 1000);
    return () => window.clearTimeout(timer);
  }, [viewState, redirectCountdown, navigate]);

  const strength = evaluatePasswordStrength(password);

  const handlePasswordChange = (event) => {
    const nextValue = event.target.value;
    setPassword(nextValue);
    if (submitError) setSubmitError(null);
    if (touched.password || fieldErrors.password) {
      const nextStrength = evaluatePasswordStrength(nextValue);
      setFieldErrors((prev) => ({
        ...prev,
        password: nextStrength.meetsAll ? '' : 'Please meet all password requirements above.',
      }));
    }
    if (touched.confirmPassword || fieldErrors.confirmPassword) {
      setFieldErrors((prev) => ({
        ...prev,
        confirmPassword: validateConfirmPassword(nextValue, confirmPassword),
      }));
    }
  };

  const handleConfirmChange = (event) => {
    const nextValue = event.target.value;
    setConfirmPassword(nextValue);
    if (submitError) setSubmitError(null);
    if (touched.confirmPassword || fieldErrors.confirmPassword) {
      setFieldErrors((prev) => ({
        ...prev,
        confirmPassword: validateConfirmPassword(password, nextValue),
      }));
    }
  };

  const handleSubmit = async (event) => {
    event.preventDefault();
    if (submittingLockRef.current || isSubmitting || viewState !== 'valid') {
      return;
    }

    setSubmitError(null);
    setTouched({ password: true, confirmPassword: true });

    const { isValid, errors } = validateResetPasswordForm({ password, confirmPassword });
    setFieldErrors({
      password: errors.password || '',
      confirmPassword: errors.confirmPassword || '',
    });

    if (!isValid) {
      return;
    }

    submittingLockRef.current = true;
    setIsSubmitting(true);

    try {
      await authService.resetPassword({ token: rawToken, password });
      setPassword('');
      setConfirmPassword('');
      setRedirectCountdown(REDIRECT_DELAY_SECONDS);
      setViewState('success');
    } catch (normalizedError) {
      if (normalizedError?.code === 'TOKEN_EXPIRED') {
        setViewState('expired');
      } else if (
        normalizedError?.code === 'TOKEN_INVALID' ||
        normalizedError?.code === 'TOKEN_USED'
      ) {
        setViewState('invalid');
      } else {
        setSubmitError({
          title: normalizedError?.title || 'Unable to reset password',
          message:
            normalizedError?.message ||
            'Could not update your password right now. Please try again.',
        });
      }
    } finally {
      submittingLockRef.current = false;
      setIsSubmitting(false);
    }
  };

  return (
    <AuthCenteredLayout>
      {/* STATE 0: VERIFYING TOKEN WITH BACKEND */}
      {viewState === 'verifying' && (
        <section
          aria-live="polite"
          aria-busy="true"
          className="flex flex-col items-center text-center gap-4 py-4"
        >
          <div className="inline-flex items-center justify-center w-11 h-11 rounded-full bg-soft-teal text-primary-navy">
            <span
              className="material-symbols-outlined text-[22px] animate-spin"
              aria-hidden="true"
            >
              progress_activity
            </span>
          </div>
          <div className="flex flex-col gap-1.5">
            <h1 className="font-headline text-headline-md text-primary-navy">
              Verifying reset link
            </h1>
            <p className="font-body text-body-md text-text-secondary text-pretty">
              Confirming your password recovery token with the server...
            </p>
          </div>
        </section>
      )}

      {/* STATE 1: BACKEND-VERIFIED VALID RESET LINK (Form) */}
      {viewState === 'valid' && (
        <section id="panel-valid" className="flex flex-col gap-5">
          <header className="flex flex-col gap-1">
            <h1 className="font-headline text-headline-md text-primary-navy">Set New Password</h1>
            <p className="font-body text-body-md text-text-secondary text-pretty">
              Choose a strong password for your Smart AI Study Planner account.
            </p>
          </header>

          {submitError && (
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
                <span className="font-title text-title-sm">{submitError.title}</span>
                <span className="font-body text-body-sm">{submitError.message}</span>
              </div>
            </div>
          )}

          <form
            id="reset-pw-form"
            noValidate
            onSubmit={handleSubmit}
            className="flex flex-col gap-4"
          >
            {/* New Password */}
            <div className="flex flex-col gap-1.5">
              <label htmlFor="new-password" className="font-label text-label-md text-on-surface">
                New password{' '}
                <span className="text-error" aria-hidden="true">
                  *
                </span>
              </label>
              <div className="relative">
                <input
                  id="new-password"
                  name="password"
                  type={showPassword ? 'text' : 'password'}
                  autoComplete="new-password"
                  required
                  aria-required="true"
                  aria-invalid={fieldErrors.password ? 'true' : undefined}
                  aria-describedby={
                    fieldErrors.password ? 'err-new-pw pw-strength-text' : 'pw-strength-text'
                  }
                  disabled={isSubmitting}
                  value={password}
                  onChange={handlePasswordChange}
                  onBlur={() => {
                    setTouched((prev) => ({ ...prev, password: true }));
                    setFieldErrors((prev) => ({
                      ...prev,
                      password: strength.meetsAll
                        ? ''
                        : 'Please meet all password requirements above.',
                    }));
                  }}
                  placeholder="Enter new password"
                  className={`w-full pl-3 pr-10 py-2 rounded border bg-surface font-body text-body-md text-on-surface placeholder:text-text-muted focus:outline-none focus:border-primary focus:ring-1 focus:ring-primary disabled:opacity-60 disabled:cursor-not-allowed ${
                    fieldErrors.password ? 'border-error' : 'border-border'
                  }`}
                />
                <button
                  type="button"
                  id="toggle-new-pw"
                  aria-label={showPassword ? 'Hide new password' : 'Show new password'}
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

              <PasswordStrengthMeter
                password={password}
                id="pw-strength-text"
                labelVariant="compact"
              />
            </div>

            {/* Password Requirements Checklist */}
            <ul
              className="bg-background border border-border rounded p-3.5 flex flex-col gap-1.5"
              aria-label="Password requirements"
            >
              {PASSWORD_REQUIREMENT_ITEMS.map((item) => {
                const passed = strength.requirements[item.key];
                return (
                  <li
                    key={item.key}
                    className={`flex items-center gap-2 font-body text-body-sm transition-colors duration-state-change ${
                      passed ? 'text-success' : 'text-text-secondary'
                    }`}
                  >
                    <span
                      className={`material-symbols-outlined text-[16px] ${
                        passed ? 'text-success' : 'text-text-secondary'
                      }`}
                      aria-hidden="true"
                    >
                      {passed ? 'check_circle' : 'radio_button_unchecked'}
                    </span>
                    <span>{item.label}</span>
                  </li>
                );
              })}
            </ul>

            {/* Confirm New Password */}
            <div className="flex flex-col gap-1.5">
              <label
                htmlFor="confirm-new-password"
                className="font-label text-label-md text-on-surface"
              >
                Confirm new password{' '}
                <span className="text-error" aria-hidden="true">
                  *
                </span>
              </label>
              <div className="relative">
                <input
                  id="confirm-new-password"
                  name="confirmPassword"
                  type={showConfirmPassword ? 'text' : 'password'}
                  autoComplete="new-password"
                  required
                  aria-required="true"
                  aria-invalid={fieldErrors.confirmPassword ? 'true' : undefined}
                  aria-describedby={fieldErrors.confirmPassword ? 'err-confirm-pw' : undefined}
                  disabled={isSubmitting}
                  value={confirmPassword}
                  onChange={handleConfirmChange}
                  onBlur={() => {
                    setTouched((prev) => ({ ...prev, confirmPassword: true }));
                    setFieldErrors((prev) => ({
                      ...prev,
                      confirmPassword: validateConfirmPassword(password, confirmPassword),
                    }));
                  }}
                  placeholder="Re-enter new password"
                  className={`w-full pl-3 pr-10 py-2 rounded border bg-surface font-body text-body-md text-on-surface placeholder:text-text-muted focus:outline-none focus:border-primary focus:ring-1 focus:ring-primary disabled:opacity-60 disabled:cursor-not-allowed ${
                    fieldErrors.confirmPassword ? 'border-error' : 'border-border'
                  }`}
                />
                <button
                  type="button"
                  id="toggle-confirm-pw"
                  aria-label={
                    showConfirmPassword ? 'Hide confirm password' : 'Show confirm password'
                  }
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
                <p id="err-confirm-pw" className="font-body text-body-sm text-error">
                  {fieldErrors.confirmPassword}
                </p>
              )}
              {fieldErrors.password && (
                <p id="err-new-pw" className="font-body text-body-sm text-error">
                  {fieldErrors.password}
                </p>
              )}
            </div>

            {/* Reset Password Primary CTA */}
            <button
              id="pw-submit-btn"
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
                {isSubmitting ? 'Updating password...' : 'Reset Password'}
              </span>
            </button>
          </form>
        </section>
      )}

      {/* STATE 2: EXPIRED LINK */}
      {viewState === 'expired' && (
        <section id="panel-expired" role="alert" className="flex flex-col gap-5">
          <div className="inline-flex items-center justify-center w-10 h-10 rounded-full bg-soft-amber text-on-soft-amber">
            <span className="material-symbols-outlined text-[22px]" aria-hidden="true">
              schedule
            </span>
          </div>
          <div className="flex flex-col gap-2">
            <h1 className="font-headline text-headline-md text-primary-navy">
              Reset link expired
            </h1>
            <p className="font-body text-body-md text-text-secondary text-pretty">
              For your security, password reset links expire after a limited time. Request a fresh
              link to set a new password.
            </p>
          </div>
          <Link
            to={AUTH_ROUTES.FORGOT_PASSWORD}
            className="w-full inline-flex items-center justify-center px-4 py-2.5 rounded bg-primary text-on-primary font-label text-label-lg hover:bg-primary-navy focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary transition-colors duration-state-change"
          >
            Request a New Reset Link
          </Link>
        </section>
      )}

      {/* STATE 3: INVALID OR ALREADY-USED LINK */}
      {viewState === 'invalid' && (
        <section id="panel-invalid" role="alert" className="flex flex-col gap-5">
          <div className="inline-flex items-center justify-center w-10 h-10 rounded-full bg-soft-red text-on-soft-red">
            <span className="material-symbols-outlined text-[22px]" aria-hidden="true">
              link_off
            </span>
          </div>
          <div className="flex flex-col gap-2">
            <h1 className="font-headline text-headline-md text-primary-navy">
              Invalid reset link
            </h1>
            <p className="font-body text-body-md text-text-secondary text-pretty">
              This password reset link is invalid or has already been used. Please request a new
              recovery email to continue.
            </p>
          </div>
          <Link
            to={AUTH_ROUTES.FORGOT_PASSWORD}
            className="w-full inline-flex items-center justify-center px-4 py-2.5 rounded bg-primary text-on-primary font-label text-label-lg hover:bg-primary-navy focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary transition-colors duration-state-change"
          >
            Request a New Reset Link
          </Link>
        </section>
      )}

      {/* STATE 4: VERIFICATION SERVICE UNAVAILABLE (Never trusts unverified token) */}
      {viewState === 'service_error' && (
        <section id="panel-service-error" role="alert" className="flex flex-col gap-5">
          <div className="inline-flex items-center justify-center w-10 h-10 rounded-full bg-soft-red text-on-soft-red">
            <span className="material-symbols-outlined text-[22px]" aria-hidden="true">
              error
            </span>
          </div>
          <div className="flex flex-col gap-2">
            <h1 className="font-headline text-headline-md text-primary-navy">
              {verificationError?.title || 'Unable to verify reset link'}
            </h1>
            <p className="font-body text-body-md text-text-secondary text-pretty">
              {verificationError?.message ||
                'Your reset link could not be verified with the backend right now. Please try again.'}
            </p>
          </div>
          <div className="flex flex-col gap-2.5">
            <button
              type="button"
              onClick={verifyTokenWithBackend}
              className="w-full inline-flex items-center justify-center px-4 py-2.5 rounded bg-primary text-on-primary font-label text-label-lg hover:bg-primary-navy focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary transition-colors duration-state-change cursor-pointer"
            >
              Retry Verification
            </button>
            <Link
              to={AUTH_ROUTES.FORGOT_PASSWORD}
              className="w-full inline-flex items-center justify-center px-4 py-2.5 rounded border border-border bg-surface text-on-surface font-label text-label-lg hover:bg-surface-subtle focus-visible:outline focus-visible:outline-2 focus-visible:outline-primary transition-colors duration-state-change"
            >
              Request a New Reset Link
            </Link>
          </div>
        </section>
      )}

      {/* STATE 5: SUCCESSFUL PASSWORD RESET */}
      {viewState === 'success' && (
        <section id="panel-success" role="status" aria-live="polite" className="flex flex-col gap-5">
          <div className="inline-flex items-center justify-center w-10 h-10 rounded-full bg-soft-green text-on-soft-green">
            <span className="material-symbols-outlined text-[22px]" aria-hidden="true">
              check_circle
            </span>
          </div>
          <div className="flex flex-col gap-2">
            <h1 className="font-headline text-headline-md text-primary-navy">Password updated</h1>
            <p className="font-body text-body-md text-text-secondary text-pretty">
              Your password has been reset successfully. You can now sign in to your Smart AI Study
              Planner workspace with your new password.
            </p>
            <p className="font-body text-body-sm text-text-muted tabular-nums">
              Redirecting to Sign In in {redirectCountdown}s...
            </p>
          </div>
          <Link
            to={AUTH_ROUTES.LOGIN}
            className="w-full inline-flex items-center justify-center px-4 py-2.5 rounded bg-primary text-on-primary font-label text-label-lg hover:bg-primary-navy focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary transition-colors duration-state-change"
          >
            Continue to Login
          </Link>
        </section>
      )}

      {/* Back to Login Link */}
      <footer className="pt-4 border-t border-border flex items-center justify-center">
        <Link
          to={AUTH_ROUTES.LOGIN}
          className="inline-flex items-center gap-1.5 font-label text-label-lg text-text-secondary hover:text-primary transition-colors duration-state-change focus-visible:outline focus-visible:outline-2 focus-visible:outline-primary rounded"
        >
          <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
            arrow_back
          </span>
          <span>Back to Login</span>
        </Link>
      </footer>
    </AuthCenteredLayout>
  );
}
