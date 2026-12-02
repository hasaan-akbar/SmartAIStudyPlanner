import { Navigate, useLocation } from 'react-router-dom';
import { AUTH_ROUTES } from '../constants/routes';
import { useAuth } from '../../features/auth/hooks/useAuth';
import { sanitizeReturnPath } from '../../features/auth/services/sessionGuard';

/**
 * Reusable protected route guard for authenticated application screens.
 * Separates unauthenticated visits (redirected to Login with safe return path)
 * from insufficient role permissions (redirected to Unauthorized without clearing session).
 */
export default function ProtectedRoute({ children, allowedRoles = null }) {
  const location = useLocation();
  const { isAuthenticated, accessToken, role } = useAuth();

  const safeFrom = sanitizeReturnPath(`${location.pathname}${location.search}`);
  const fromState = safeFrom ? { pathname: safeFrom } : null;

  if (!isAuthenticated || !accessToken) {
    return (
      <Navigate
        to={AUTH_ROUTES.LOGIN}
        state={{ from: fromState }}
        replace
      />
    );
  }

  if (Array.isArray(allowedRoles) && allowedRoles.length > 0) {
    const normalizedAllowed = allowedRoles.map((r) => String(r).toUpperCase());
    if (!role || !normalizedAllowed.includes(role)) {
      return (
        <Navigate
          to={AUTH_ROUTES.UNAUTHORIZED}
          state={{
            from: fromState,
            requiredRole: normalizedAllowed[0],
            reason: 'unauthorized',
          }}
          replace
        />
      );
    }
  }

  return children;
}
