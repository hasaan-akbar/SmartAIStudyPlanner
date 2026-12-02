import { useEffect, useState } from 'react';
import { Link, useLocation, useNavigate, useSearchParams } from 'react-router-dom';
import {
  ADMIN_ROUTES,
  PUBLIC_ROUTES,
  WORKSPACE_ROUTES,
} from '../../../app/constants/routes';
import { useAuth } from '../hooks/useAuth';
import {
  resolveLoginRouteForPath,
  sanitizeReturnPath,
} from '../services/sessionGuard';

/**
 * Screen 66 — Session Expired / Unauthorized (`/session-expired`, `/unauthorized`).
 *
 * - Reproduces the exact Stitch access-notice layout and variants (`expired` & `unauthorized`).
 * - Safely clears invalid authentication state when arriving on `/session-expired`.
 * - Preserves valid student sessions on `/unauthorized` (handles insufficient permissions
 *   separately from expired sessions) and prevents login redirect loops when switching accounts.
 */
export default function SessionExpiredPage({ defaultVariant = 'expired' }) {
  const location = useLocation();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const { isAuthenticated, role, clearSession, logout } = useAuth();

  const routeState = location.state && typeof location.state === 'object' ? location.state : {};

  const initialVariant =
    defaultVariant === 'unauthorized' ||
    routeState.reason === 'unauthorized' ||
    searchParams.get('reason') === 'unauthorized'
      ? 'unauthorized'
      : 'expired';

  const [activeVariant, setActiveVariant] = useState(initialVariant);
  const [isSwitchingAccount, setIsSwitchingAccount] = useState(false);

  // Sync active tab when navigating directly between /session-expired and /unauthorized
  useEffect(() => {
    setActiveVariant(initialVariant);
  }, [initialVariant]);

  // On genuine session expiration (/session-expired), safely clear any stale client auth state
  // WITHOUT calling logout() on /unauthorized (where a student may have a valid session).
  useEffect(() => {
    if (initialVariant === 'expired' && isAuthenticated) {
      clearSession();
    }
  }, [initialVariant, isAuthenticated, clearSession]);

  const safeReturnPath = sanitizeReturnPath(
    routeState.from || searchParams.get('returnTo') || null
  );
  const requiredRole = routeState.requiredRole || searchParams.get('requiredRole') || null;
  const loginDestination = resolveLoginRouteForPath(safeReturnPath, requiredRole);

  const handleSignInAgain = async () => {
    if (isSwitchingAccount) return;
    setIsSwitchingAccount(true);

    try {
      // If an authenticated user clicks "Sign In Again" targeting the standard login route,
      // clear the incompatible session first so LoginPage never bounces them back in a loop.
      if (isAuthenticated && loginDestination !== ADMIN_ROUTES.LOGIN) {
        await logout();
      } else if (activeVariant === 'expired') {
        clearSession();
      }

      navigate(loginDestination, {
        replace: true,
        state: {
          from: safeReturnPath ? { pathname: safeReturnPath } : null,
          sessionExpired: activeVariant === 'expired',
        },
      });
    } finally {
      setIsSwitchingAccount(false);
    }
  };

  const isExpired = activeVariant === 'expired';
  const showStudentDashboardLink = !isExpired && isAuthenticated && role === 'STUDENT';

  return (
    <div className="min-h-screen bg-background text-on-background font-body antialiased flex flex-col items-center justify-center px-4 py-10">
      <div className="w-full max-w-md flex flex-col gap-6">
        {/* Brand Logo */}
        <div className="flex justify-center">
          <Link
            to={PUBLIC_ROUTES.HOME}
            className="flex items-center gap-2.5 text-primary-navy focus-visible:outline focus-visible:outline-2 focus-visible:outline-primary rounded"
          >
            <span className="inline-flex items-center justify-center w-9 h-9 rounded bg-primary-navy text-on-primary-navy shrink-0">
              <span className="material-symbols-outlined text-[20px]" aria-hidden="true">
                school
              </span>
            </span>
            <span className="font-headline text-title-md text-primary-navy whitespace-nowrap">
              Smart AI Study Planner
            </span>
          </Link>
        </div>

        {/* Variant Switcher */}
        <div
          role="tablist"
          aria-label="Access notice variants"
          className="bg-surface border border-border rounded-md p-1 grid grid-cols-2 gap-1"
        >
          <button
            type="button"
            role="tab"
            id="tab-expired"
            aria-selected={isExpired}
            aria-controls="panel-expired"
            onClick={() => setActiveVariant('expired')}
            className={
              isExpired
                ? 'px-3 py-1.5 rounded bg-primary-navy text-on-primary-navy font-label text-label-md transition-colors duration-state-change focus-visible:outline focus-visible:outline-2 focus-visible:outline-primary'
                : 'px-3 py-1.5 rounded text-text-secondary hover:text-on-surface font-label text-label-md transition-colors duration-state-change focus-visible:outline focus-visible:outline-2 focus-visible:outline-primary'
            }
          >
            Session Expired
          </button>
          <button
            type="button"
            role="tab"
            id="tab-unauthorized"
            aria-selected={!isExpired}
            aria-controls="panel-unauthorized"
            onClick={() => setActiveVariant('unauthorized')}
            className={
              !isExpired
                ? 'px-3 py-1.5 rounded bg-primary-navy text-on-primary-navy font-label text-label-md transition-colors duration-state-change focus-visible:outline focus-visible:outline-2 focus-visible:outline-primary'
                : 'px-3 py-1.5 rounded text-text-secondary hover:text-on-surface font-label text-label-md transition-colors duration-state-change focus-visible:outline focus-visible:outline-2 focus-visible:outline-primary'
            }
          >
            Unauthorized Access
          </button>
        </div>

        {/* Main Notice Card */}
        <main className="bg-surface border border-border rounded-md p-6 sm:p-8 flex flex-col gap-6">
          {isExpired ? (
            <section
              id="panel-expired"
              role="tabpanel"
              aria-labelledby="tab-expired"
              className="flex flex-col gap-5"
            >
              <div className="flex justify-center">
                <div className="inline-flex items-center justify-center w-14 h-14 rounded-full bg-soft-amber text-on-soft-amber">
                  <span className="material-symbols-outlined text-[28px]" aria-hidden="true">
                    lock_clock
                  </span>
                </div>
              </div>

              <header className="text-center flex flex-col gap-2">
                <h1 className="font-headline text-headline-md text-primary-navy">
                  Your Session Has Expired
                </h1>
                <p className="font-body text-body-md text-text-secondary text-pretty">
                  For your security, you were signed out after a period of inactivity. Your study
                  plans and saved progress remain intact—sign in again to continue.
                </p>
              </header>

              {safeReturnPath ? (
                <div className="px-3.5 py-2.5 rounded bg-background border border-border text-center font-body text-body-sm text-text-secondary">
                  After signing in, you will return to{' '}
                  <span className="font-medium text-primary-navy break-all">{safeReturnPath}</span>
                </div>
              ) : null}

              <div className="flex flex-col gap-3 pt-1">
                <button
                  type="button"
                  onClick={handleSignInAgain}
                  disabled={isSwitchingAccount}
                  className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded bg-primary text-on-primary hover:bg-primary-navy focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary transition-colors duration-state-change ease-state-change disabled:opacity-60"
                >
                  <span className="font-label text-label-lg">
                    {isSwitchingAccount ? 'Redirecting…' : 'Sign In Again'}
                  </span>
                </button>

                <Link
                  to={PUBLIC_ROUTES.HOME}
                  className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded bg-surface text-on-surface border border-border hover:bg-surface-subtle focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary transition-colors duration-state-change ease-state-change"
                >
                  <span className="font-label text-label-lg">Return to Home</span>
                </Link>
              </div>
            </section>
          ) : (
            <section
              id="panel-unauthorized"
              role="tabpanel"
              aria-labelledby="tab-unauthorized"
              className="flex flex-col gap-5"
            >
              <div className="flex justify-center">
                <div className="inline-flex items-center justify-center w-14 h-14 rounded-full bg-soft-red text-on-soft-red">
                  <span className="material-symbols-outlined text-[28px]" aria-hidden="true">
                    lock
                  </span>
                </div>
              </div>

              <header className="text-center flex flex-col gap-2">
                <h1 className="font-headline text-headline-md text-primary-navy">
                  Access Not Authorized
                </h1>
                <p className="font-body text-body-md text-text-secondary text-pretty">
                  Your current account does not have permission to view this page. Sign in with an
                  authorized account or return to the homepage.
                </p>
              </header>

              {requiredRole ? (
                <div className="px-3.5 py-2.5 rounded bg-background border border-border text-center font-body text-body-sm text-text-secondary">
                  Required access level:{' '}
                  <span className="font-medium text-primary-navy">{requiredRole}</span>
                </div>
              ) : null}

              <div className="flex flex-col gap-3 pt-1">
                <button
                  type="button"
                  onClick={handleSignInAgain}
                  disabled={isSwitchingAccount}
                  className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded bg-primary text-on-primary hover:bg-primary-navy focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary transition-colors duration-state-change ease-state-change disabled:opacity-60"
                >
                  <span className="font-label text-label-lg">
                    {isSwitchingAccount ? 'Redirecting…' : 'Sign In Again'}
                  </span>
                </button>

                {showStudentDashboardLink ? (
                  <Link
                    to={WORKSPACE_ROUTES.DASHBOARD}
                    className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded bg-surface text-on-surface border border-border hover:bg-surface-subtle focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary transition-colors duration-state-change ease-state-change"
                  >
                    <span className="font-label text-label-lg">Return to Student Dashboard</span>
                  </Link>
                ) : null}

                <Link
                  to={PUBLIC_ROUTES.HOME}
                  className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded bg-surface text-on-surface border border-border hover:bg-surface-subtle focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary transition-colors duration-state-change ease-state-change"
                >
                  <span className="font-label text-label-lg">Return to Home</span>
                </Link>
              </div>
            </section>
          )}

          {/* Support Link */}
          <footer className="pt-4 border-t border-border text-center">
            <p className="font-body text-body-sm text-text-secondary">
              Need help with account access?{' '}
              <Link
                to={PUBLIC_ROUTES.CONTACT}
                className="font-label text-label-md text-primary hover:underline"
              >
                Contact Support
              </Link>
            </p>
          </footer>
        </main>
      </div>
    </div>
  );
}
