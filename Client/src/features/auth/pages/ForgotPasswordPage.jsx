import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { AUTH_ROUTES } from '../../../app/constants/routes';
import AuthCenteredLayout from '../../../components/layout/AuthCenteredLayout';
import { authService } from '../services/authService';
import { validateLoginEmail } from '../validations/loginValidation';

export default function ForgotPasswordPage() {
  const [email, setEmail] = useState('');
  const [submittedEmail, setSubmittedEmail] = useState('');
  const [emailError, setEmailError] = useState('');
  const [touched, setTouched] = useState(false);

  const [requestError, setRequestError] = useState(null);
  const [isSubmitted, setIsSubmitted] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [resendCooldown, setResendCooldown] = useState(0);
  const [resendNotice, setResendNotice] = useState('');

  // Synchronous submission lock to prevent duplicate password recovery requests
  const submittingLockRef = useRef(false);

  useEffect(() => {
    if (resendCooldown <= 0) return undefined;
    const timer = window.setInterval(() => {
      setResendCooldown((prev) => (prev <= 1 ? 0 : prev - 1));
    }, 1000);
    return () => window.clearInterval(timer);
  }, [resendCooldown]);

  const validateEmail = (value) => {
    const err = validateLoginEmail(value);
    return err ? 'Please enter a valid email address.' : '';
  };

  const handleEmailChange = (event) => {
    const nextValue = event.target.value;
    setEmail(nextValue);
    if (requestError) setRequestError(null);
    if (touched || emailError) {
      setEmailError(validateEmail(nextValue));
    }
  };

  const handleEmailBlur = () => {
    setTouched(true);
    setEmailError(validateEmail(email));
  };

  const submitRecoveryRequest = async (targetEmail, isResend = false) => {
    if (submittingLockRef.current || isSubmitting) {
      return;
    }

    setRequestError(null);
    setResendNotice('');

    submittingLockRef.current = true;
    setIsSubmitting(true);

    try {
      const result = await authService.requestPasswordReset({ email: targetEmail });
      setSubmittedEmail(result.email);
      setIsSubmitted(true);
      setResendCooldown(result.retryAfterSeconds);
      if (isResend) {
        setResendNotice('A new password reset request has been submitted.');
      }
    } catch (normalizedError) {
      setRequestError({
        title: normalizedError?.title || 'Unable to send reset link',
        message:
          normalizedError?.message ||
          'We could not process your password recovery request right now. Please try again.',
      });
      if (normalizedError?.fieldErrors?.email) {
        setEmailError(normalizedError.fieldErrors.email);
      }
    } finally {
      submittingLockRef.current = false;
      setIsSubmitting(false);
    }
  };

  const handleSubmit = async (event) => {
    event.preventDefault();
    setTouched(true);
    const err = validateEmail(email);
    setEmailError(err);
    if (err) return;

    await submitRecoveryRequest(email, false);
  };

  const handleResend = async () => {
    if (!submittedEmail || resendCooldown > 0 || isSubmitting) return;
    await submitRecoveryRequest(submittedEmail, true);
  };

  const handleTryDifferentEmail = () => {
    setEmail('');
    setSubmittedEmail('');
    setEmailError('');
    setTouched(false);
    setRequestError(null);
    setResendNotice('');
    setResendCooldown(0);
    setIsSubmitted(false);
  };

  return (
    <AuthCenteredLayout>
      {!isSubmitted ? (
        /* Initial Form State */
        <div id="reset-form-state" className="flex flex-col gap-6">
          <header className="flex flex-col gap-1.5">
            <h1 className="font-headline text-headline-md text-primary-navy">
              Reset Your Password.
            </h1>
            <p className="font-body text-body-md text-text-secondary text-pretty">
              Enter the email address associated with your account and we will send you a link to
              reset your password.
            </p>
          </header>

          {requestError && (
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
                <span className="font-title text-title-sm">{requestError.title}</span>
                <span className="font-body text-body-sm">{requestError.message}</span>
              </div>
            </div>
          )}

          <form id="forgot-form" noValidate onSubmit={handleSubmit} className="flex flex-col gap-4">
            <div className="flex flex-col gap-1.5">
              <label htmlFor="reset-email" className="font-label text-label-md text-on-surface">
                Email address{' '}
                <span className="text-error" aria-hidden="true">
                  *
                </span>
              </label>
              <input
                id="reset-email"
                name="email"
                type="email"
                autoComplete="email"
                required
                aria-required="true"
                aria-invalid={emailError ? 'true' : undefined}
                aria-describedby={emailError ? 'err-reset-email' : undefined}
                disabled={isSubmitting}
                value={email}
                onChange={handleEmailChange}
                onBlur={handleEmailBlur}
                placeholder="elena.sato@university.edu"
                className={`w-full px-3 py-2 rounded border bg-surface font-body text-body-md text-on-surface placeholder:text-text-muted focus:outline-none focus:border-primary focus:ring-1 focus:ring-primary disabled:opacity-60 disabled:cursor-not-allowed ${
                  emailError ? 'border-error' : 'border-border'
                }`}
              />
              {emailError && (
                <p id="err-reset-email" className="font-body text-body-sm text-error">
                  {emailError}
                </p>
              )}
            </div>

            <button
              id="reset-submit-btn"
              type="submit"
              disabled={isSubmitting}
              aria-busy={isSubmitting}
              className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded bg-primary text-on-primary hover:bg-primary-navy focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary transition-colors duration-state-change ease-state-change disabled:opacity-60 disabled:cursor-not-allowed cursor-pointer"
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
                {isSubmitting ? 'Sending...' : 'Send Reset Link'}
              </span>
            </button>
          </form>
        </div>
      ) : (
        /* Privacy-safe Neutral Confirmation State (never reveals account existence) */
        <div
          id="reset-confirmation-state"
          className="flex flex-col gap-5"
          role="status"
          aria-live="polite"
        >
          <div className="inline-flex items-center justify-center w-10 h-10 rounded-full bg-soft-teal text-primary-navy">
            <span className="material-symbols-outlined text-[22px]" aria-hidden="true">
              mark_email_read
            </span>
          </div>

          <div className="flex flex-col gap-2">
            <h1 className="font-headline text-headline-md text-primary-navy">Check your email</h1>
            <p className="font-body text-body-md text-text-secondary text-pretty">
              If an account exists for{' '}
              <strong id="submitted-email" className="text-on-surface font-medium break-all">
                {submittedEmail}
              </strong>
              , we have sent password reset instructions.
            </p>
            <p className="font-body text-body-sm text-text-secondary text-pretty">
              Check your spam or junk folder if you do not see the message within a few minutes.
            </p>
          </div>

          {resendNotice && (
            <div className="p-3 rounded bg-soft-green text-on-soft-green font-body text-body-sm">
              {resendNotice}
            </div>
          )}

          {requestError && (
            <div
              role="alert"
              className="p-3 rounded bg-soft-red text-on-soft-red border border-error/30 font-body text-body-sm"
            >
              {requestError.message}
            </div>
          )}

          <div className="pt-1 flex flex-wrap items-center justify-between gap-3">
            <button
              id="resend-reset-btn"
              type="button"
              disabled={isSubmitting || resendCooldown > 0}
              onClick={handleResend}
              className="inline-flex items-center gap-1.5 font-label text-label-md text-primary hover:underline disabled:text-text-muted disabled:no-underline disabled:cursor-not-allowed cursor-pointer focus-visible:outline focus-visible:outline-2 focus-visible:outline-primary rounded tabular-nums"
            >
              {isSubmitting
                ? 'Sending again...'
                : resendCooldown > 0
                  ? `Resend available in ${resendCooldown}s`
                  : 'Resend reset link'}
            </button>

            <button
              id="try-another-btn"
              type="button"
              disabled={isSubmitting}
              onClick={handleTryDifferentEmail}
              className="font-label text-label-md text-primary hover:underline disabled:opacity-60 cursor-pointer focus-visible:outline focus-visible:outline-2 focus-visible:outline-primary rounded"
            >
              Try a different email address
            </button>
          </div>
        </div>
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
