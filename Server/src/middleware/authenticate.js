import { securityConfig } from '../config/security.js';
import { ERROR_CODES } from '../constants/errorCodes.js';
import { ACCOUNT_STATUSES, ROLES } from '../constants/roles.js';
import { ApiError } from '../utils/ApiError.js';
import { verifyAccessToken } from '../utils/tokenUtils.js';

/**
 * Extracts a Bearer token from the Authorization header.
 * @param {import('express').Request} req
 * @returns {string | null}
 */
function extractBearerToken(req) {
  const header = req.headers.authorization;
  if (typeof header !== 'string' || !header.startsWith('Bearer ')) {
    return null;
  }
  const token = header.slice(7).trim();
  return token.length > 0 ? token : null;
}

/**
 * Strict JWT authentication middleware (FR-AUTH-04, NFR-SEC-01, BR-01).
 * Populates `req.user` from the verified token payload—never trusting client-supplied `user_id`.
 */
export function authenticate(req, _res, next) {
  const token = extractBearerToken(req);
  if (!token) {
    return next(
      ApiError.unauthorized('Authentication token is missing.', ERROR_CODES.UNAUTHORIZED)
    );
  }

  const accessSecret = securityConfig.jwt.accessSecret || process.env.JWT_SECRET || '';
  if (!accessSecret) {
    return next(
      ApiError.serviceUnavailable(
        'Authentication service is not fully configured.',
        ERROR_CODES.SERVICE_UNAVAILABLE
      )
    );
  }

  try {
    const decoded = verifyAccessToken(token, accessSecret);
    const userId = decoded.sub ?? decoded.id;
    if (!userId) {
      return next(
        ApiError.unauthorized('Invalid authentication token payload.', ERROR_CODES.TOKEN_INVALID)
      );
    }

    if (decoded.accountStatus === ACCOUNT_STATUSES.SUSPENDED) {
      return next(
        ApiError.forbidden('This account is currently suspended.', ERROR_CODES.ACCOUNT_SUSPENDED)
      );
    }

    req.user = Object.freeze({
      id: userId,
      email: decoded.email || null,
      role: String(decoded.role || ROLES.STUDENT).toUpperCase(),
      accountStatus: decoded.accountStatus || ACCOUNT_STATUSES.ACTIVE,
      sessionId: decoded.sid || null,
    });

    return next();
  } catch (error) {
    if (error?.name === 'TokenExpiredError') {
      return next(
        ApiError.unauthorized('Authentication session has expired.', ERROR_CODES.SESSION_EXPIRED)
      );
    }
    return next(
      ApiError.unauthorized('Authentication token is invalid.', ERROR_CODES.TOKEN_INVALID)
    );
  }
}

/**
 * Optional authentication middleware for hybrid endpoints (e.g., public pricing catalog or support form)
 * that enrich responses when a valid Bearer token is present without rejecting visitors.
 */
export function optionalAuthenticate(req, _res, next) {
  const token = extractBearerToken(req);
  const accessSecret = securityConfig.jwt.accessSecret || process.env.JWT_SECRET || '';
  if (!token || !accessSecret) {
    req.user = null;
    return next();
  }

  try {
    const decoded = verifyAccessToken(token, accessSecret);
    const userId = decoded.sub ?? decoded.id;
    req.user = userId
      ? Object.freeze({
          id: userId,
          email: decoded.email || null,
          role: String(decoded.role || ROLES.STUDENT).toUpperCase(),
          accountStatus: decoded.accountStatus || ACCOUNT_STATUSES.ACTIVE,
          sessionId: decoded.sid || null,
        })
      : null;
  } catch {
    req.user = null;
  }

  return next();
}

export default authenticate;
