import { useRef, useState } from 'react';
import { Link, Navigate, useLocation, useNavigate } from 'react-router-dom';
import {
  ADMIN_ROUTES,
  AUTH_ROUTES,
  WORKSPACE_ROUTES,
} from '../../../app/constants/routes';
import { useAuth } from '../../auth/hooks/useAuth';
import {
  validateLoginEmail,
  validateLoginForm,
  validateLoginPassword,
} from '../../auth/validations/loginValidation';
import {
  adminAuthService,
  isAuthorizedAdminUser,
  validateAdminMfaCode,
} from '../services/adminAuthService';

const SECURITY_CONTROLS = [
  'Separate from the student learning workspace',
  'Multi-factor authentication required for console sessions',
  'All sign-in attempts and administrative actions are audited',
];

export default function AdminLoginPage() {
  const navigate = useNavigate();
  const location = useLocation();
  const { user, isAuthenticated, setSession, logout } = useAuth();

  // Step 1: 'credentials' | Step 2: 'mfa'
  const [authStep, setAuthStep] = useState('credentials');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);

  const [challengeToken, setChallengeToken] = useState('');
  const [challengeEmail, setChallengeEmail] = useState('');
  const [mfaCode, setMfaCode] = useState('');
  const [useBackupCode, setUseBackupCode] = useState(false);

  const [fieldErrors, setFieldErrors] = useState({ email: '', password: '', mfaCode: '' });
  const [touched, setTouched] = useState({ email: false, password: false, mfaCode: false });
  const [authError, setAuthError] = useState(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isSwitchingAccount, setIsSwitchingAccount] = useState(false);

  const submittingLockRef = useRef(false);

  const requestedFrom = location.state?.from?.pathname || null;
  const adminDestination =
    requestedFrom && requestedFrom.startsWith('/admin') && requestedFrom !== ADMIN_ROUTES.LOGIN
      ? requestedFrom
      : ADMIN_ROUTES.DASHBOARD;

  // Already-authenticated administrators go straight to the admin console
  if (isAuthenticated && isAuthorizedAdminUser(user)) {
    return <Navigate to={adminDestination} replace />;
  }

  const isStudentSessionActive = isAuthenticated && !isAuthorizedAdminUser(user);

  const handleSignOutStudentSession = async () => {
    setIsSwitchingAccount(true);
    try {
      await logout();
      setAuthError(null);
    } finally {
      setIsSwitchingAccount(false);
    }
  };

  const handleCredentialsSubmit = async (event) => {
    event.preventDefault();
    if (submittingLockRef.current || isSubmitting) {
      return;
    }

    setAuthError(null);
    setTouched((prev) => ({ ...prev, email: true, password: true }));

    const { isValid, errors } = validateLoginForm({ email, password });
    setFieldErrors((prev) => ({
      ...prev,
      email: errors.email || '',
      password: errors.password || '',
    }));

    if (!isValid) {
      return;
    }

    submittingLockRef.current = true;
    setIsSubmitting(true);

    try {
      const result = await adminAuthService.login({ email, password });

      if (result.mfaRequired && result.challengeToken) {
        setChallengeToken(result.challengeToken);
        setChallengeEmail(result.email);
        setPassword('');
        setMfaCode('');
        setUseBackupCode(false);
        setFieldErrors({ email: '', password: '', mfaCode: '' });
        setAuthStep('mfa');
        return;
      }

      setSession({
        user: result.user,
        accessToken: result.accessToken,
        rememberMe: false,
      });
      setPassword('');
      navigate(adminDestination, { replace: true });
    } catch (normalizedError) {
      setAuthError({
        title: normalizedError?.title || 'Authentication failed',
        message:
          normalizedError?.message ||
          'The email or password could not be verified. Check your credentials or contact security operations if your account is locked.',
      });
    } finally {
      submittingLockRef.current = false;
      setIsSubmitting(false);
    }
  };

  const handleMfaSubmit = async (event) => {
    event.preventDefault();
    if (submittingLockRef.current || isSubmitting) {
      return;
    }

    setAuthError(null);
    setTouched((prev) => ({ ...prev, mfaCode: true }));

    const codeError = validateAdminMfaCode(mfaCode, useBackupCode);
    setFieldErrors((prev) => ({ ...prev, mfaCode: codeError }));
    if (codeError) {
      return;
    }

    submittingLockRef.current = true;
    setIsSubmitting(true);

    try {
      const result = await adminAuthService.verifyMfa({
        challengeToken,
        code: mfaCode,
        isBackupCode: useBackupCode,
      });

      setSession({
        user: result.user,
        accessToken: result.accessToken,
        rememberMe: false,
      });
      setChallengeToken('');
      setMfaCode('');
      navigate(adminDestination, { replace: true });
    } catch (normalizedError) {
      setAuthError({
        title: normalizedError?.title || 'Verification failed',
        message:
          normalizedError?.message ||
          'The verification code could not be confirmed. Check your authenticator app and try again.',
      });
    } finally {
      submittingLockRef.current = false;
      setIsSubmitting(false);
    }
  };

  const handleBackToCredentials = () => {
    setAuthStep('credentials');
    setChallengeToken('');
    setMfaCode('');
    setUseBackupCode(false);
    setAuthError(null);
    setFieldErrors((prev) => ({ ...prev, mfaCode: '' }));
  };

  return (
    <div className="min-h-screen grid grid-cols-1 lg:grid-cols-12 bg-background text-on-background font-body">
      {/* Left Administrative Identity Panel (5 cols on desktop) */}
      <aside className="lg:col-span-5 bg-primary-navy text-on-primary-navy p-6 sm:p-10 lg:p-12 flex flex-col justify-between gap-10 border-b lg:border-b-0 lg:border-r border-border">
        <div className="flex flex-col gap-6">
          {/* Administrative Brand Header */}
          <div className="flex items-center justify-between gap-4">
            <div className="flex items-center gap-3">
              <span className="inline-flex items-center justify-center w-9 h-9 rounded bg-primary text-on-primary shrink-0">
                <span className="material-symbols-outlined text-[20px]" aria-hidden="true">
                  admin_panel_settings
                </span>
              </span>
              <div className="flex flex-col">
                <span className="font-headline text-title-sm text-on-primary-navy leading-tight">
                  Smart AI Study Planner
                </span>
                <span className="font-label text-label-sm text-on-primary-navy/80 uppercase tracking-wider">
                  Administration Console
                </span>
              </div>
            </div>
            <span className="px-2.5 py-0.5 rounded-full bg-primary text-on-primary font-label text-label-sm shrink-0">
              Internal
            </span>
          </div>

          {/* Authoritative Context */}
          <div className="flex flex-col gap-3 pt-4 lg:pt-8 max-w-md">
            <span className="inline-flex items-center gap-1.5 w-fit px-2.5 py-1 rounded bg-surface/10 text-on-primary-navy font-label text-label-sm uppercase tracking-wider">
              <span className="material-symbols-outlined text-[15px]" aria-hidden="true">
                shield_lock
              </span>
              <span>Restricted Access</span>
            </span>
            <h1 className="font-display text-display-lg-mobile sm:text-headline-lg text-on-primary-navy text-balance">
              Platform Operations &amp; Governance Portal
            </h1>
            <p className="font-body text-body-md text-on-primary-navy/85 text-pretty">
              Sign in with your provisioned administrator credentials to manage system
              configuration, subscription policies, and platform audit logs.
            </p>
          </div>

          {/* Security & Separation Notice */}
          <div className="p-4 rounded-md bg-surface text-on-surface border border-border flex flex-col gap-3 max-w-md">
            <div className="flex items-center gap-2 pb-2 border-b border-border">
              <span className="material-symbols-outlined text-[18px] text-primary" aria-hidden="true">
                verified_user
              </span>
              <span className="font-title text-title-sm text-primary-navy">
                Administrative Security Controls
              </span>
            </div>
            <ul className="flex flex-col gap-2 font-body text-body-sm text-text-secondary">
              {SECURITY_CONTROLS.map((control) => (
                <li key={control} className="flex items-start gap-2">
                  <span
                    className="material-symbols-outlined text-[16px] text-primary shrink-0 mt-0.5"
                    aria-hidden="true"
                  >
                    check
                  </span>
                  <span>{control}</span>
                </li>
              ))}
            </ul>
          </div>
        </div>

        {/* Distinct Student Portal Redirect (No Public Admin Registration) */}
        <div className="pt-4 border-t border-on-primary-navy/15 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <span className="font-body text-body-sm text-on-primary-navy/80">
            Looking for your study schedule?
          </span>
          <Link
            to={AUTH_ROUTES.LOGIN}
            className="inline-flex items-center gap-1.5 font-label text-label-md text-on-primary-navy underline hover:text-on-primary-navy/80 focus-visible:outline focus-visible:outline-2 focus-visible:outline-primary rounded"
          >
            <span>Go to Student Sign In</span>
            <span className="material-symbols-outlined text-[16px]" aria-hidden="true">
              arrow_forward
            </span>
          </Link>
        </div>
      </aside>

      {/* Right Administrative Authentication Panel (7 cols on desktop) */}
      <main className="lg:col-span-7 flex flex-col items-center justify-center p-6 sm:p-10 lg:p-14">
        <div className="w-full max-w-md flex flex-col gap-4">
          <section
            className="bg-surface border border-border rounded-lg shadow-sm p-6 sm:p-8 flex flex-col gap-6"
            aria-labelledby="admin-auth-heading"
          >
            <header className="flex flex-col gap-1">
              <div className="flex items-center justify-between gap-2">
                <span
                  id="step-eyebrow"
                  className="font-label text-label-sm text-primary uppercase tracking-wider"
                >
                  {authStep === 'mfa'
                    ? 'Step 2 of 2 · Multi-Factor Verification'
                    : 'Administrator Authentication'}
                </span>
                <span className="px-2 py-0.5 rounded bg-surface-subtle text-primary-navy font-label text-label-sm whitespace-nowrap">
                  MFA Enforced
                </span>
              </div>
              <h2 id="admin-auth-heading" className="font-headline text-headline-md text-primary-navy">
                {authStep === 'mfa' ? 'Verify Your Identity' : 'Administrator Sign In'}
              </h2>
              <p id="admin-auth-subtitle" className="font-body text-body-md text-text-secondary">
                {authStep === 'mfa'
                  ? 'Complete second-factor authentication to open the Administration Console.'
                  : 'Enter your provisioned administrator email and password.'}
              </p>
            </header>

            {/* Active Student Account Isolation Notice */}
            {isStudentSessionActive && (
              <div
                role="alert"
                className="p-4 rounded bg-soft-amber text-on-soft-amber border border-warning/30 flex flex-col gap-3"
              >
                <div className="flex items-start gap-2.5">
                  <span
                    className="material-symbols-outlined text-[18px] text-warning shrink-0 mt-0.5"
                    aria-hidden="true"
                  >
                    gpp_maybe
                  </span>
                  <div className="flex flex-col gap-0.5">
                    <span className="font-title text-title-sm">Student session active</span>
                    <span className="font-body text-body-sm">
                      You are currently signed in as a student account ({user?.email || 'student'}).
                      Student accounts cannot access the Administration Console.
                    </span>
                  </div>
                </div>
                <div className="flex flex-col sm:flex-row gap-2">
                  <Link
                    to={WORKSPACE_ROUTES.DASHBOARD}
                    className="flex-1 text-center px-3 py-2 rounded bg-primary-navy text-on-primary-navy font-label text-label-md hover:bg-primary transition-colors duration-state-change"
                  >
                    Return to Workspace
                  </Link>
                  <button
                    type="button"
                    disabled={isSwitchingAccount}
                    onClick={handleSignOutStudentSession}
                    className="flex-1 px-3 py-2 rounded border border-border bg-surface text-on-surface font-label text-label-md hover:bg-surface-subtle transition-colors duration-state-change cursor-pointer disabled:opacity-60"
                  >
                    {isSwitchingAccount ? 'Signing out...' : 'Sign Out to Switch'}
                  </button>
                </div>
              </div>
            )}

            {/* Error Alert Banner */}
            {authError && (
              <div
                id="admin-error-banner"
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
                  <span id="error-title" className="font-title text-title-sm">
                    {authError.title}
                  </span>
                  <span id="error-detail" className="font-body text-body-sm">
                    {authError.message}
                  </span>
                </div>
              </div>
            )}

            {/* STEP 1: Primary Administrator Credentials Form */}
            {!isStudentSessionActive && authStep === 'credentials' && (
              <form
                id="admin-credentials-form"
                noValidate
                onSubmit={handleCredentialsSubmit}
                className="flex flex-col gap-4"
              >
                <div className="flex flex-col gap-1.5">
                  <label htmlFor="admin-email" className="font-label text-label-md text-on-surface">
                    Administrator email{' '}
                    <span className="text-error" aria-hidden="true">
                      *
                    </span>
                  </label>
                  <input
                    id="admin-email"
                    name="email"
                    type="email"
                    autoComplete="username"
                    required
                    aria-required="true"
                    aria-invalid={fieldErrors.email ? 'true' : undefined}
                    aria-describedby={fieldErrors.email ? 'err-admin-email' : undefined}
                    disabled={isSubmitting}
                    value={email}
                    onChange={(event) => {
                      const nextValue = event.target.value;
                      setEmail(nextValue);
                      if (authError) setAuthError(null);
                      if (touched.email || fieldErrors.email) {
                        setFieldErrors((prev) => ({
                          ...prev,
                          email: validateLoginEmail(nextValue),
                        }));
                      }
                    }}
                    onBlur={() => {
                      setTouched((prev) => ({ ...prev, email: true }));
                      setFieldErrors((prev) => ({
                        ...prev,
                        email: validateLoginEmail(email),
                      }));
                    }}
                    placeholder="name@smartstudyplanner.edu"
                    className={`w-full px-3 py-2 rounded border bg-surface font-body text-body-md text-on-surface placeholder:text-text-muted focus:outline-none focus:border-primary focus:ring-1 focus:ring-primary disabled:opacity-60 disabled:cursor-not-allowed ${
                      fieldErrors.email ? 'border-error' : 'border-border'
                    }`}
                  />
                  {fieldErrors.email && (
                    <p id="err-admin-email" className="font-body text-body-sm text-error">
                      {fieldErrors.email}
                    </p>
                  )}
                </div>

                <div className="flex flex-col gap-1.5">
                  <div className="flex items-center justify-between gap-2">
                    <label
                      htmlFor="admin-password"
                      className="font-label text-label-md text-on-surface"
                    >
                      Password{' '}
                      <span className="text-error" aria-hidden="true">
                        *
                      </span>
                    </label>
                    <Link
                      to={AUTH_ROUTES.FORGOT_PASSWORD}
                      className="font-label text-label-md text-primary hover:underline focus-visible:outline focus-visible:outline-2 focus-visible:outline-primary rounded"
                    >
                      Reset instructions
                    </Link>
                  </div>
                  <div className="relative">
                    <input
                      id="admin-password"
                      name="password"
                      type={showPassword ? 'text' : 'password'}
                      autoComplete="current-password"
                      required
                      aria-required="true"
                      aria-invalid={fieldErrors.password ? 'true' : undefined}
                      aria-describedby={fieldErrors.password ? 'err-admin-password' : undefined}
                      disabled={isSubmitting}
                      value={password}
                      onChange={(event) => {
                        const nextValue = event.target.value;
                        setPassword(nextValue);
                        if (authError) setAuthError(null);
                        if (touched.password || fieldErrors.password) {
                          setFieldErrors((prev) => ({
                            ...prev,
                            password: validateLoginPassword(nextValue),
                          }));
                        }
                      }}
                      onBlur={() => {
                        setTouched((prev) => ({ ...prev, password: true }));
                        setFieldErrors((prev) => ({
                          ...prev,
                          password: validateLoginPassword(password),
                        }));
                      }}
                      placeholder="Enter administrator password"
                      className={`w-full pl-3 pr-10 py-2 rounded border bg-surface font-body text-body-md text-on-surface placeholder:text-text-muted focus:outline-none focus:border-primary focus:ring-1 focus:ring-primary disabled:opacity-60 disabled:cursor-not-allowed ${
                        fieldErrors.password ? 'border-error' : 'border-border'
                      }`}
                    />
                    <button
                      type="button"
                      id="toggle-admin-password"
                      aria-label={showPassword ? 'Hide password' : 'Show password'}
                      aria-pressed={showPassword}
                      disabled={isSubmitting}
                      onClick={() => setShowPassword((prev) => !prev)}
                      className="absolute right-2.5 top-1/2 -translate-y-1/2 text-text-secondary hover:text-on-surface p-1 rounded focus-visible:outline focus-visible:outline-2 focus-visible:outline-primary disabled:opacity-50"
                    >
                      <span
                        id="password-eye-icon"
                        className="material-symbols-outlined text-[18px]"
                        aria-hidden="true"
                      >
                        {showPassword ? 'visibility_off' : 'visibility'}
                      </span>
                    </button>
                  </div>
                  {fieldErrors.password && (
                    <p id="err-admin-password" className="font-body text-body-sm text-error">
                      {fieldErrors.password}
                    </p>
                  )}
                </div>

                <button
                  id="admin-submit-btn"
                  type="submit"
                  disabled={isSubmitting}
                  aria-busy={isSubmitting}
                  className="w-full mt-1 h-10 px-4 inline-flex items-center justify-center gap-2 rounded bg-primary text-on-primary hover:bg-primary-navy disabled:bg-surface-subtle disabled:text-text-secondary disabled:cursor-not-allowed font-label text-label-lg transition-colors duration-state-change focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary cursor-pointer"
                >
                  {isSubmitting && (
                    <span
                      id="admin-spinner"
                      className="material-symbols-outlined text-[18px] animate-spin"
                      aria-hidden="true"
                    >
                      progress_activity
                    </span>
                  )}
                  <span id="admin-submit-label">
                    {isSubmitting ? 'Verifying credentials...' : 'Continue to Verification'}
                  </span>
                </button>
              </form>
            )}

            {/* STEP 2: Backend-Issued MFA Verification Form */}
            {!isStudentSessionActive && authStep === 'mfa' && (
              <form
                id="admin-mfa-form"
                noValidate
                onSubmit={handleMfaSubmit}
                className="flex flex-col gap-4"
              >
                <div className="p-3.5 rounded bg-surface-subtle border border-border flex items-start gap-2.5">
                  <span
                    className="material-symbols-outlined text-[18px] text-primary shrink-0 mt-0.5"
                    aria-hidden="true"
                  >
                    phonelink_lock
                  </span>
                  <div className="flex flex-col gap-0.5">
                    <span className="font-title text-title-sm text-primary-navy">
                      {useBackupCode ? 'Backup Recovery Code' : 'Authenticator Verification'}
                    </span>
                    <span className="font-body text-body-sm text-text-secondary">
                      Signed in as{' '}
                      <span className="font-medium text-primary-navy break-all">
                        {challengeEmail || email}
                      </span>
                      .{' '}
                      {useBackupCode
                        ? 'Enter one of your single-use administrator recovery codes.'
                        : 'Enter the 6-digit code from your authenticator app.'}
                    </span>
                  </div>
                </div>

                <div className="flex flex-col gap-1.5">
                  <label htmlFor="mfa-code" className="font-label text-label-md text-on-surface">
                    {useBackupCode ? 'Backup recovery code' : '6-digit verification code'}{' '}
                    <span className="text-error" aria-hidden="true">
                      *
                    </span>
                  </label>
                  <input
                    id="mfa-code"
                    name="mfa_code"
                    type="text"
                    inputMode={useBackupCode ? 'text' : 'numeric'}
                    autoComplete="one-time-code"
                    maxLength={useBackupCode ? 32 : 6}
                    required
                    aria-required="true"
                    aria-invalid={fieldErrors.mfaCode ? 'true' : undefined}
                    aria-describedby={fieldErrors.mfaCode ? 'err-mfa-code' : undefined}
                    disabled={isSubmitting}
                    value={mfaCode}
                    onChange={(event) => {
                      const raw = event.target.value;
                      const nextValue = useBackupCode ? raw : raw.replace(/\D/g, '').slice(0, 6);
                      setMfaCode(nextValue);
                      if (authError) setAuthError(null);
                      if (touched.mfaCode || fieldErrors.mfaCode) {
                        setFieldErrors((prev) => ({
                          ...prev,
                          mfaCode: validateAdminMfaCode(nextValue, useBackupCode),
                        }));
                      }
                    }}
                    placeholder={useBackupCode ? 'XXXX-XXXX-XXXX' : '000000'}
                    className={`w-full px-3 py-2.5 rounded border bg-surface font-headline text-title-md tracking-widest text-center text-primary-navy placeholder:text-text-muted focus:outline-none focus:border-primary focus:ring-1 focus:ring-primary tabular-nums disabled:opacity-60 ${
                      fieldErrors.mfaCode ? 'border-error' : 'border-border'
                    }`}
                  />
                  {fieldErrors.mfaCode && (
                    <p id="err-mfa-code" className="font-body text-body-sm text-error">
                      {fieldErrors.mfaCode}
                    </p>
                  )}
                </div>

                <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5 pt-1">
                  <button
                    type="button"
                    id="mfa-back-btn"
                    disabled={isSubmitting}
                    onClick={handleBackToCredentials}
                    className="h-10 px-4 inline-flex items-center justify-center rounded border border-border bg-surface text-primary-navy hover:bg-surface-subtle font-label text-label-md focus-visible:outline focus-visible:outline-2 focus-visible:outline-primary cursor-pointer disabled:opacity-60"
                  >
                    Back
                  </button>
                  <button
                    type="submit"
                    id="mfa-verify-btn"
                    disabled={isSubmitting}
                    aria-busy={isSubmitting}
                    className="flex-1 h-10 px-4 inline-flex items-center justify-center gap-2 rounded bg-primary text-on-primary hover:bg-primary-navy disabled:bg-surface-subtle disabled:text-text-secondary disabled:cursor-not-allowed font-label text-label-lg transition-colors duration-state-change focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary cursor-pointer"
                  >
                    {isSubmitting ? (
                      <>
                        <span
                          className="material-symbols-outlined text-[18px] animate-spin"
                          aria-hidden="true"
                        >
                          progress_activity
                        </span>
                        <span>Verifying...</span>
                      </>
                    ) : (
                      <>
                        <span>Verify &amp; Enter Console</span>
                        <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
                          arrow_forward
                        </span>
                      </>
                    )}
                  </button>
                </div>

                <div className="text-center pt-1">
                  <button
                    type="button"
                    disabled={isSubmitting}
                    onClick={() => {
                      setUseBackupCode((prev) => !prev);
                      setMfaCode('');
                      setFieldErrors((prev) => ({ ...prev, mfaCode: '' }));
                    }}
                    className="font-label text-label-md text-primary hover:underline cursor-pointer focus-visible:outline focus-visible:outline-2 focus-visible:outline-primary rounded"
                  >
                    {useBackupCode
                      ? 'Use 6-digit authenticator code instead'
                      : 'Use a hardware key or backup recovery code'}
                  </button>
                </div>
              </form>
            )}

            {/* Internal Provisioning Notice (Explicitly NO public registration) */}
            <footer className="pt-4 border-t border-border flex items-start gap-2">
              <span
                className="material-symbols-outlined text-[16px] text-text-secondary shrink-0 mt-0.5"
                aria-hidden="true"
              >
                lock
              </span>
              <p className="font-body text-body-sm text-text-secondary">
                Administrator accounts are provisioned internally. Public registration is disabled
                for this portal.
              </p>
            </footer>
          </section>
        </div>
      </main>
    </div>
  );
}
