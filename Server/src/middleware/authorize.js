import { ERROR_CODES } from '../constants/errorCodes.js';
import { getPermissionsForRole } from '../constants/permissions.js';
import { ROLES } from '../constants/roles.js';
import { ApiError } from '../utils/ApiError.js';

/**
 * Role-based authorization middleware factory (SRS §4.1, NFR-SEC-01).
 * Must run after `authenticate`.
 *
 * @param {...string} allowedRoles
 * @returns {import('express').RequestHandler}
 */
export function authorize(...allowedRoles) {
  const normalizedAllowed = allowedRoles.map((role) => String(role).toUpperCase());

  return function authorizeMiddleware(req, _res, next) {
    if (!req.user) {
      return next(ApiError.unauthorized('Authentication required.', ERROR_CODES.UNAUTHORIZED));
    }

    const userRole = String(req.user.role || '').toUpperCase();
    if (normalizedAllowed.length > 0 && !normalizedAllowed.includes(userRole)) {
      const requiresAdminOnly =
        normalizedAllowed.length === 1 && normalizedAllowed[0] === ROLES.ADMIN;
      return next(
        ApiError.forbidden(
          requiresAdminOnly
            ? 'Administrator privileges are required to access this resource.'
            : 'You do not have permission to perform this action.',
          requiresAdminOnly ? ERROR_CODES.ADMIN_ACCESS_DENIED : ERROR_CODES.FORBIDDEN
        )
      );
    }

    return next();
  };
}

/**
 * Permission-based authorization middleware factory.
 * @param {...string} requiredPermissions
 * @returns {import('express').RequestHandler}
 */
export function requirePermissions(...requiredPermissions) {
  return function permissionMiddleware(req, _res, next) {
    if (!req.user) {
      return next(ApiError.unauthorized('Authentication required.', ERROR_CODES.UNAUTHORIZED));
    }

    const granted = new Set(getPermissionsForRole(req.user.role));
    const missing = requiredPermissions.filter((perm) => !granted.has(perm));

    if (missing.length > 0) {
      return next(
        ApiError.forbidden(
          'Your account lacks the required permission for this operation.',
          ERROR_CODES.FORBIDDEN
        )
      );
    }

    return next();
  };
}

export default authorize;
