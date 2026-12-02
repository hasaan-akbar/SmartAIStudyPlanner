import { useEffect, useState } from 'react';
import { Navigate, useLocation } from 'react-router-dom';
import { ADMIN_ROUTES, AUTH_ROUTES } from '../constants/routes';
import {
  adminAuthService,
  isAuthorizedAdminUser,
} from '../../features/admin/services/adminAuthService';
import { useAuth } from '../../features/auth/hooks/useAuth';

/**
 * Protects all /admin/* routes.
 * Never relies on frontend role state alone: re-verifies active administrator authorization
 * against GET /api/v1/admin/auth/me before rendering privileged console screens.
 */
export default function AdminRoute({ children }) {
  const location = useLocation();
  const { user, isAuthenticated, accessToken, clearSession } = useAuth();

  const hasLocalAdminSession = isAuthenticated && Boolean(accessToken) && isAuthorizedAdminUser(user);
  const [verificationState, setVerificationState] = useState(() =>
    hasLocalAdminSession ? 'verifying' : 'denied'
  );

  useEffect(() => {
    if (!hasLocalAdminSession) return undefined;
    let active = true;

    async function verifyWithServer() {
      setVerificationState('verifying');
      try {
        await adminAuthService.verifyAdminSession();
        if (active) setVerificationState('authorized');
      } catch (error) {
        if (!active) return;
        if (error?.status === 401) {
          clearSession();
          setVerificationState('expired');
        } else {
          setVerificationState('denied');
        }
      }
    }

    verifyWithServer();
    return () => {
      active = false;
    };
  }, [hasLocalAdminSession, clearSession]);

  // Expired admin session routes through the centralized Session Expired notice
  if (verificationState === 'expired') {
    return (
      <Navigate
        to={AUTH_ROUTES.SESSION_EXPIRED}
        state={{ from: location, requiredRole: 'ADMIN', reason: 'expired' }}
        replace
      />
    );
  }

  // Unauthenticated visitors are sent to the dedicated Administrator Sign In page
  if (!isAuthenticated || !accessToken) {
    return <Navigate to={ADMIN_ROUTES.LOGIN} state={{ from: location }} replace />;
  }

  // Standard student accounts are explicitly blocked from administration routes
  if (!isAuthorizedAdminUser(user) || verificationState === 'denied') {
    return (
      <Navigate
        to={AUTH_ROUTES.UNAUTHORIZED}
        state={{ from: location, requiredRole: 'ADMIN' }}
        replace
      />
    );
  }

  if (verificationState === 'verifying') {
    return (
      <div className="min-h-screen flex items-center justify-center bg-background text-on-background px-4">
        <div
          role="status"
          aria-live="polite"
          className="bg-surface border border-border rounded-md px-6 py-5 flex items-center gap-3"
        >
          <span
            className="material-symbols-outlined text-[20px] text-primary animate-spin"
            aria-hidden="true"
          >
            progress_activity
          </span>
          <span className="font-body text-body-md text-text-secondary">
            Verifying administrator authorization...
          </span>
        </div>
      </div>
    );
  }

  return children;
}
