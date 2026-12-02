import { useEffect } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { AUTH_ROUTES } from '../constants/routes';
import {
  AUTH_SESSION_EXPIRED_EVENT,
  AUTH_UNAUTHORIZED_EVENT,
  isAuthOrRecoveryRoute,
  sanitizeReturnPath,
} from '../../features/auth/services/sessionGuard';

/**
 * Centralized router-level listener mounted once inside <BrowserRouter> (Screen 66).
 * Handles global 401 session-expiration events and 403 unauthorized-access events
 * from httpClient or feature guards without duplicating redirect logic across pages
 * and without creating redirect loops.
 */
export default function AuthSessionListener() {
  const navigate = useNavigate();
  const location = useLocation();

  useEffect(() => {
    if (typeof window === 'undefined') return undefined;

    const handleSessionExpired = (event) => {
      if (isAuthOrRecoveryRoute(location.pathname)) {
        return;
      }

      const detail = event?.detail || {};
      const safeFrom = sanitizeReturnPath(
        detail.from || `${location.pathname}${location.search}`
      );

      navigate(AUTH_ROUTES.SESSION_EXPIRED, {
        replace: true,
        state: {
          from: safeFrom ? { pathname: safeFrom } : null,
          reason: 'expired',
          requiredRole: safeFrom?.startsWith('/admin') ? 'ADMIN' : null,
        },
      });
    };

    const handleUnauthorized = (event) => {
      if (location.pathname === AUTH_ROUTES.UNAUTHORIZED) {
        return;
      }

      const detail = event?.detail || {};
      const safeFrom = sanitizeReturnPath(
        detail.from || `${location.pathname}${location.search}`
      );

      navigate(AUTH_ROUTES.UNAUTHORIZED, {
        replace: true,
        state: {
          from: safeFrom ? { pathname: safeFrom } : null,
          reason: 'unauthorized',
          requiredRole: detail.requiredRole || (safeFrom?.startsWith('/admin') ? 'ADMIN' : null),
        },
      });
    };

    window.addEventListener(AUTH_SESSION_EXPIRED_EVENT, handleSessionExpired);
    window.addEventListener(AUTH_UNAUTHORIZED_EVENT, handleUnauthorized);
    return () => {
      window.removeEventListener(AUTH_SESSION_EXPIRED_EVENT, handleSessionExpired);
      window.removeEventListener(AUTH_UNAUTHORIZED_EVENT, handleUnauthorized);
    };
  }, [navigate, location.pathname, location.search]);

  return null;
}
