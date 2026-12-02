import { useCallback, useEffect, useRef, useState } from 'react';
import { Link, useLocation, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { AUTH_ROUTES } from '../../../app/constants/routes';
import AuthCenteredLayout from '../../../components/layout/AuthCenteredLayout';
import { useAuth } from '../hooks/useAuth';
import { authService } from '../services/authService';
import { maskEmailAddress, validateLoginEmail } from '../validations/loginValidation';

export default function EmailVerificationPage() {
  const navigate = useNavigate();
  const location = useLocation();
  const { token: paramToken } = useParams();
  const [searchParams] = useSearchParams();
  const { user } = useAuth();

  const rawToken = (paramToken || searchParams.get('token') || '').trim();
  const initialEmail = (
    location.state?.email ||
    searchParams.get('email') ||
    user?.email ||
    ''
  ).trim();

  // Status: 'verifying' | 'pending' | 'resent' | 'expired' | 'invalid' | 'verified' | 'service_error'
  const [status, setStatus] = useState(() => (rawToken ? 'verifying' : 'pending'));
  const [targetEmail, setTargetEmail] = useState(initialEmail);
  const [showChangeEmailForm, setShowChangeEmailForm] = useState(() => !initialEmail && !rawToken);
  const [newEmailInput, setNewEmailInput] = useState(initialEmail);
  const [newEmailError, setNewEmailError] = useState('');

  const [actionError, setActionError] = useState(null);
  const [isResending, setIsResending] = useState(false);
  const [resendCooldown, setResendCooldown] = useState(0);

  const resendLockRef = useRef(false);

  const runTokenVerification = useCallback(async () => {
    if (!rawToken) {
      setStatus('pending');
      return;
    }

    setStatus('verifying');
    setActionError(null);

    try {
      await authService.verifyEmail(rawToken);
      setStatus('verified');
    } catch (normalizedError) {
      if (normalizedError?.code === 'TOKEN_EXPIRED') {
        setStatus('expired');
      } else if (
        normalizedError?.code === 'TOKEN_INVALID' ||
        normalizedError?.code === 'TOKEN_USED'
      ) {
        setStatus('invalid');
      } else {
        setActionError({
          title: normalizedError?.title || 'Verification service unavailable',
          message:
            normalizedError?.message ||
            'Unable to verify your email link right now. Please try again.',
        });
        setStatus('service_error');
      }
    }
  }, [rawToken]);

  useEffect(() => {
    if (!rawToken) return undefined;
    let active = true;

    async function verifyOnMount() {
      setStatus('verifying');
      setActionError(null);

      try {
        await authService.verifyEmail(rawToken);
        if (active) setStatus('verified');
      } catch (normalizedError) {
        if (!active) return;
        if (normalizedError?.code === 'TOKEN_EXPIRED') {
          setStatus('expired');
        } else if (
          normalizedError?.code === 'TOKEN_INVALID' ||
          normalizedError?.code === 'TOKEN_USED'
        ) {
          setStatus('invalid');
        } else {
          setActionError({
            title: normalizedError?.title || 'Verification service unavailable',
            message:
              normalizedError?.message ||
              'Unable to verify your email link right now. Please try again.',
          });
          setStatus('service_error');
        }
      }
    }

    verifyOnMount();
    return () => {
      active = false;
    };
  }, [rawToken]);

  useEffect(() => {
    if (resendCooldown <= 0) return undefined;
    const timer = window.setInterval(() => {
      setResendCooldown((prev) => (prev <= 1 ? 0 : prev - 1));
    }, 1000);
    return () => window.clearInterval(timer);
  }, [resendCooldown]);

  const sendVerificationEmail = async (emailToUse) => {
    if (resendLockRef.current || isResending || resendCooldown > 0) {
      return;
    }

    const emailErr = validateLoginEmail(emailToUse);
    if (emailErr) {
      setShowChangeEmailForm(true);
      setNewEmailError('Please enter a valid email address.');
      return;
    }

    setActionError(null);
    setNewEmailError('');
    resendLockRef.current = true;
    setIsResending(true);

    try {
      const result = await authService.resendVerificationEmail({ email: emailToUse });
      setTargetEmail(result.email);
      setNewEmailInput(result.email);
      setShowChangeEmailForm(false);
      setResendCooldown(result.retryAfterSeconds);
      setStatus('resent');
    } catch (normalizedError) {
      if (normalizedError?.code === 'RATE_LIMITED' && normalizedError?.retryAfterSeconds) {
        setResendCooldown(normalizedError.retryAfterSeconds);
      }
      setActionError({
        title: normalizedError?.title || 'Unable to resend verification email',
        message:
          normalizedError?.message ||
          'We could not send a verification email right now. Please try again shortly.',
      });
    } finally {
      resendLockRef.current = false;
      setIsResending(false);
    }
  };

  const handleResendClick = async () => {
    if (!targetEmail) {
      setShowChangeEmailForm(true);
      setNewEmailError('Please enter your email address so we can send a verification link.');
      return;
    }
    await sendVerificationEmail(targetEmail);
  };

  const handleChangeEmailSubmit = async (event) => {
    event.preventDefault();
    const trimmed = newEmailInput.trim();
    const err = validateLoginEmail(trimmed);
    if (err) {
      setNewEmailError('Please enter a valid email address.');
      return;
    }
    setNewEmailError('');
    await sendVerificationEmail(trimmed);
  };

  const maskedEmail = maskEmailAddress(targetEmail);
  const isVerified = status === 'verified';
  const isVerifying = status === 'verifying';

  const visualConfig = isVerified
    ? {
        wrapperClass: 'bg-soft-green text-on-soft-green',
        icon: 'mark_email_read',
        badgeIcon: 'check_circle',
        badgeClass: 'text-success',
        spin: false,
      }
    : isVerifying
      ? {
          wrapperClass: 'bg-soft-teal text-primary-navy',
          icon: 'progress_activity',
          badgeIcon: null,
          badgeClass: '',
          spin: true,
        }
      : status === 'expired'
        ? {
            wrapperClass: 'bg-soft-amber text-on-soft-amber',
            icon: 'mail',
            badgeIcon: 'schedule',
            badgeClass: 'text-warning',
            spin: false,
          }
        : status === 'invalid' || status === 'service_error'
          ? {
              wrapperClass: 'bg-soft-red text-on-soft-red',
              icon: 'mail',
              badgeIcon: 'link_off',
              badgeClass: 'text-error',
              spin: false,
            }
          : {
              wrapperClass: 'bg-soft-teal text-primary-navy',
              icon: 'mail',
              badgeIcon: 'mark_email_unread',
              badgeClass: 'text-primary',
              spin: false,
            };

  const headingText = isVerified
    ? 'Email Verified.'
    : isVerifying
      ? 'Verifying Your Email Address...'
      : status === 'expired'
        ? 'Verification Link Expired.'
        : status === 'invalid'
          ? 'Invalid Verification Link.'
          : 'Verify Your Email Address.';

  const subtitleText = isVerified
    ? 'Your email address has been confirmed and your account is ready.'
    : isVerifying
      ? 'Please wait while we confirm your verification token with the server.'
      : 'We sent a verification link to your email address. Open the link in your inbox to activate your student workspace.';

  return (
    <AuthCenteredLayout>
      {/* Restrained Envelope / Checkmark Visual */}
      <div className="flex justify-center">
        <div
          id="verify-visual"
          className={`relative inline-flex items-center justify-center w-14 h-14 rounded-full ${visualConfig.wrapperClass}`}
        >
          <span
            id="verify-icon"
            className={`material-symbols-outlined text-[28px] ${
              visualConfig.spin ? 'animate-spin' : ''
            }`}
            aria-hidden="true"
          >
            {visualConfig.icon}
          </span>
          {visualConfig.badgeIcon && (
            <span
              id="verify-badge"
              className={`absolute -bottom-0.5 -right-0.5 w-6 h-6 rounded-full bg-surface border border-border flex items-center justify-center ${visualConfig.badgeClass}`}
            >
              <span
                id="verify-badge-icon"
                className="material-symbols-outlined text-[15px]"
                aria-hidden="true"
              >
                {visualConfig.badgeIcon}
              </span>
            </span>
          )}
        </div>
      </div>

      {/* Heading & Explanation */}
      <header className="text-center flex flex-col gap-2">
        <h1 id="verify-heading" className="font-headline text-headline-md text-primary-navy">
          {headingText}
        </h1>
        <p id="verify-subtitle" className="font-body text-body-md text-text-secondary text-pretty">
          {subtitleText}
        </p>
      </header>

      {/* Masked Destination Email (shown when not verified and not currently verifying token) */}
      {!isVerified && !isVerifying && (
        <div
          id="masked-email-box"
          className="px-4 py-3 rounded bg-background border border-border flex items-center justify-between gap-3"
        >
          <div className="flex items-center gap-2.5 min-w-0">
            <span
              className="material-symbols-outlined text-[18px] text-text-secondary shrink-0"
              aria-hidden="true"
            >
              alternate_email
            </span>
            <span id="masked-email-text" className="font-label text-label-lg text-on-surface truncate">
              {maskedEmail || 'No email address selected'}
            </span>
          </div>
          <button
            type="button"
            id="change-email-toggle"
            disabled={isResending}
            onClick={() => {
              setShowChangeEmailForm((prev) => !prev);
              setNewEmailError('');
            }}
            className="font-label text-label-md text-primary hover:underline shrink-0 cursor-pointer focus-visible:outline focus-visible:outline-2 focus-visible:outline-primary rounded disabled:opacity-50"
          >
            {showChangeEmailForm ? 'Cancel' : maskedEmail ? 'Change Email' : 'Enter Email'}
          </button>
        </div>
      )}

      {/* Inline Change / Enter Email Form */}
      {!isVerified && !isVerifying && showChangeEmailForm && (
        <form
          id="change-email-form"
          noValidate
          onSubmit={handleChangeEmailSubmit}
          className="bg-background border border-border rounded p-4 flex flex-col gap-3"
        >
          <label htmlFor="new-email-input" className="font-label text-label-md text-on-surface">
            {maskedEmail ? 'Update email address' : 'Enter your registered email address'}
          </label>
          <div className="flex flex-col sm:flex-row gap-2">
            <input
              id="new-email-input"
              name="email"
              type="email"
              autoComplete="email"
              disabled={isResending}
              value={newEmailInput}
              onChange={(event) => {
                setNewEmailInput(event.target.value);
                if (newEmailError) setNewEmailError('');
              }}
              aria-invalid={newEmailError ? 'true' : undefined}
              aria-describedby={newEmailError ? 'err-new-email' : undefined}
              placeholder="name@university.edu"
              className={`flex-1 px-3 py-1.5 rounded border bg-surface font-body text-body-md text-on-surface placeholder:text-text-muted focus:outline-none focus:border-primary focus:ring-1 focus:ring-primary disabled:opacity-60 ${
                newEmailError ? 'border-error' : 'border-border'
              }`}
            />
            <button
              type="submit"
              disabled={isResending || resendCooldown > 0}
              className="px-3 py-1.5 rounded bg-primary-navy text-on-primary-navy font-label text-label-md hover:bg-primary focus-visible:outline focus-visible:outline-2 focus-visible:outline-primary transition-colors duration-state-change whitespace-nowrap disabled:opacity-60 disabled:cursor-not-allowed cursor-pointer"
            >
              {isResending ? 'Sending...' : 'Update & Resend'}
            </button>
          </div>
          {newEmailError && (
            <p id="err-new-email" className="font-body text-body-sm text-error">
              {newEmailError}
            </p>
          )}
        </form>
      )}

      {/* State Feedback Banners */}
      {status === 'resent' && (
        <div
          id="banner-resent"
          className="p-3.5 rounded bg-soft-teal text-primary-navy flex items-start gap-2.5"
          role="status"
          aria-live="polite"
        >
          <span
            className="material-symbols-outlined text-[18px] text-primary shrink-0 mt-0.5"
            aria-hidden="true"
          >
            check_circle
          </span>
          <span className="font-body text-body-sm">
            A new verification email has been sent to{' '}
            <strong id="resent-email-label">{maskedEmail || targetEmail}</strong>.
          </span>
        </div>
      )}

      {status === 'expired' && (
        <div
          id="banner-expired"
          className="p-3.5 rounded bg-soft-amber text-on-soft-amber flex items-start gap-2.5"
          role="alert"
        >
          <span
            className="material-symbols-outlined text-[18px] text-warning shrink-0 mt-0.5"
            aria-hidden="true"
          >
            schedule
          </span>
          <span className="font-body text-body-sm">
            Your previous verification link has expired. Request a new email below to verify your
            account.
          </span>
        </div>
      )}

      {status === 'invalid' && (
        <div
          id="banner-invalid"
          className="p-3.5 rounded bg-soft-red text-on-soft-red border border-error/30 flex items-start gap-2.5"
          role="alert"
        >
          <span
            className="material-symbols-outlined text-[18px] text-error shrink-0 mt-0.5"
            aria-hidden="true"
          >
            link_off
          </span>
          <span className="font-body text-body-sm">
            This verification link is invalid or has already been used. Request a new verification
            email below or sign in if your account is already verified.
          </span>
        </div>
      )}

      {actionError && (
        <div
          id="banner-error"
          className="p-3.5 rounded bg-soft-red text-on-soft-red border border-error/30 flex items-start gap-2.5"
          role="alert"
          aria-live="assertive"
        >
          <span
            className="material-symbols-outlined text-[18px] text-error shrink-0 mt-0.5"
            aria-hidden="true"
          >
            error
          </span>
          <div className="flex flex-col gap-0.5">
            <span className="font-title text-title-sm">{actionError.title}</span>
            <span className="font-body text-body-sm">{actionError.message}</span>
          </div>
        </div>
      )}

      {isVerified && (
        <div
          id="banner-verified"
          className="p-3.5 rounded bg-soft-green text-on-soft-green flex items-start gap-2.5"
          role="status"
          aria-live="polite"
        >
          <span className="material-symbols-outlined text-[18px] shrink-0 mt-0.5" aria-hidden="true">
            verified
          </span>
          <span className="font-body text-body-sm">
            Your email address is verified. You can now sign in to your Smart AI Study Planner
            workspace.
          </span>
        </div>
      )}

      {/* Primary & Secondary Actions */}
      {!isVerifying && (
        <div className="flex flex-col gap-3">
          {status === 'service_error' && rawToken ? (
            <button
              type="button"
              onClick={runTokenVerification}
              className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded bg-primary text-on-primary hover:bg-primary-navy focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary transition-colors duration-state-change ease-state-change cursor-pointer"
            >
              <span className="font-label text-label-lg">Retry Verification</span>
            </button>
          ) : (
            <button
              id="continue-btn"
              type="button"
              disabled={!isVerified}
              onClick={() => navigate(AUTH_ROUTES.LOGIN, { replace: true })}
              className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded bg-primary text-on-primary hover:bg-primary-navy focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary transition-colors duration-state-change ease-state-change disabled:bg-surface-subtle disabled:text-text-secondary disabled:border disabled:border-border disabled:cursor-not-allowed cursor-pointer"
            >
              <span className="font-label text-label-lg">
                {isVerified ? 'Continue to Login' : 'Continue'}
              </span>
            </button>
          )}

          {!isVerified && (
            <button
              id="resend-btn"
              type="button"
              disabled={isResending || resendCooldown > 0}
              aria-busy={isResending}
              onClick={handleResendClick}
              className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded bg-surface text-on-surface border border-border hover:bg-surface-subtle focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary transition-colors duration-state-change ease-state-change disabled:opacity-60 disabled:cursor-not-allowed cursor-pointer"
            >
              {isResending && (
                <span
                  className="material-symbols-outlined text-[18px] animate-spin"
                  aria-hidden="true"
                >
                  progress_activity
                </span>
              )}
              <span className="font-label text-label-lg tabular-nums">
                {isResending
                  ? 'Sending...'
                  : resendCooldown > 0
                    ? `Resend available in ${resendCooldown}s`
                    : 'Resend Verification Email'}
              </span>
            </button>
          )}
        </div>
      )}

      {/* Back to Login */}
      <footer className="pt-4 border-t border-border text-center">
        <Link
          to={AUTH_ROUTES.LOGIN}
          className="font-label text-label-md text-text-secondary hover:text-primary transition-colors duration-state-change focus-visible:outline focus-visible:outline-2 focus-visible:outline-primary rounded"
        >
          Back to Login
        </Link>
      </footer>
    </AuthCenteredLayout>
  );
}
