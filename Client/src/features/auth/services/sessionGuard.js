import { ADMIN_ROUTES, AUTH_ROUTES, PUBLIC_ROUTES } from '../../../app/constants/routes.js';

/**
 * Centralized authentication expiration and authorization event bus + redirect loop guards
 * for Screen 66 — Session Expired / Unauthorized (`/session-expired`, `/unauthorized`).
 */

export const AUTH_SESSION_EXPIRED_EVENT = 'sasp:auth-session-expired';
export const AUTH_UNAUTHORIZED_EVENT = 'sasp:auth-unauthorized';

const AUTH_AND_RECOVERY_PATHS = new Set([
  AUTH_ROUTES.LOGIN,
  AUTH_ROUTES.REGISTER,
  AUTH_ROUTES.FORGOT_PASSWORD,
  AUTH_ROUTES.RESET_PASSWORD,
  AUTH_ROUTES.VERIFY_EMAIL,
  AUTH_ROUTES.SESSION_EXPIRED,
  AUTH_ROUTES.UNAUTHORIZED,
  ADMIN_ROUTES.LOGIN,
]);

const PUBLIC_ONLY_PATHS = new Set([
  PUBLIC_ROUTES.HOME,
  PUBLIC_ROUTES.FEATURES,
  PUBLIC_ROUTES.HOW_IT_WORKS,
  PUBLIC_ROUTES.PRICING,
  PUBLIC_ROUTES.FAQ,
  '/help',
  PUBLIC_ROUTES.CONTACT,
  '/support',
  PUBLIC_ROUTES.LEGAL,
  '/privacy',
  '/terms',
]);

// Auth API endpoints where HTTP 401 represents bad credentials / invalid token rather than an expired active session
const AUTH_API_EXEMPT_PREFIXES = [
  '/auth/login',
  '/auth/register',
  '/auth/forgot-password',
  '/auth/reset-password',
  '/auth/verify-email',
  '/auth/resend-verification',
  '/admin/auth/login',
  '/admin/auth/mfa',
];

// Business-logic 403 codes handled by Screen 65 (Premium Feature Locked), NOT generic Unauthorized Access
const ENTITLEMENT_403_CODES = new Set([
  'PREMIUM_REQUIRED',
  'PLAN_UPGRADE_REQUIRED',
  'FEATURE_LOCKED',
  'QUOTA_EXCEEDED',
  'AI_QUOTA_EXCEEDED',
]);

let lastExpiredEmitMs = 0;
let lastUnauthorizedEmitMs = 0;
const EMIT_DEBOUNCE_MS = 1200;

export function isAuthOrRecoveryRoute(pathname) {
  const path = String(pathname ?? '').split('?')[0].split('#')[0].trim();
  if (!path) return false;
  if (AUTH_AND_RECOVERY_PATHS.has(path)) return true;
  if (path.startsWith(`${AUTH_ROUTES.RESET_PASSWORD}/`)) return true;
  if (path.startsWith(`${AUTH_ROUTES.VERIFY_EMAIL}/`)) return true;
  return false;
}

export function isPublicMarketingRoute(pathname) {
  const path = String(pathname ?? '').split('?')[0].split('#')[0].trim();
  return PUBLIC_ONLY_PATHS.has(path);
}

/**
 * Validates and sanitizes an internal return path so redirects never point to external
 * origins, auth/recovery loops, or malformed URLs.
 */
export function sanitizeReturnPath(rawPath, { fallback = null } = {}) {
  const candidate =
    typeof rawPath === 'string'
      ? rawPath.trim()
      : rawPath && typeof rawPath === 'object' && typeof rawPath.pathname === 'string'
        ? `${rawPath.pathname}${rawPath.search || ''}`.trim()
        : '';

  if (
    !candidate ||
    !candidate.startsWith('/') ||
    candidate.startsWith('//') ||
    candidate.includes('://') ||
    /[\r\n]/.test(candidate)
  ) {
    return fallback;
  }

  const pathnameOnly = candidate.split('?')[0].split('#')[0];
  if (isAuthOrRecoveryRoute(pathnameOnly)) {
    return fallback;
  }

  return candidate;
}

/**
 * Resolves the correct sign-in page based on the requested route or required role.
 */
export function resolveLoginRouteForPath(returnPath, requiredRole = null) {
  const normalizedRole = String(requiredRole ?? '').trim().toUpperCase();
  const safePath = sanitizeReturnPath(returnPath);
  if (normalizedRole === 'ADMIN' || (safePath && safePath.startsWith('/admin'))) {
    return ADMIN_ROUTES.LOGIN;
  }
  return AUTH_ROUTES.LOGIN;
}

/**
 * Determines whether an Axios HTTP 401 error should trigger centralized session-expiration handling.
 * Prevents redirect loops on login/auth pages and avoids firing for unauthenticated public probes.
 */
export function shouldTriggerSessionExpiryInterceptor(
  error,
  { currentPathname = '/', hadActiveSession = false } = {}
) {
  const status = error?.response?.status;
  if (status !== 401) return false;
  if (error?.config?.skipAuthRedirect) return false;
  if (!hadActiveSession) return false;

  if (isAuthOrRecoveryRoute(currentPathname)) {
    return false;
  }

  const reqUrl = String(error?.config?.url ?? '').trim().toLowerCase();
  const normalizedUrl = reqUrl.replace(/^\/?api\/v1/, '');
  if (AUTH_API_EXEMPT_PREFIXES.some((prefix) => normalizedUrl.startsWith(prefix))) {
    return false;
  }

  return true;
}

/**
 * Determines whether an Axios HTTP 403 error represents a route/role authorization denial
 * (excluding plan/entitlement 403s handled by Screen 65).
 */
export function shouldTriggerUnauthorizedEvent(error, { currentPathname = '/' } = {}) {
  if (error?.response?.status !== 403) return false;
  if (error?.config?.skipAuthRedirect) return false;
  if (isAuthOrRecoveryRoute(currentPathname)) return false;

  const code = String(error?.response?.data?.code ?? '').trim().toUpperCase();
  if (ENTITLEMENT_403_CODES.has(code)) return false;

  return true;
}

export function emitSessionExpired(detail = {}) {
  if (typeof window === 'undefined') return false;
  const now = Date.now();
  if (now - lastExpiredEmitMs < EMIT_DEBOUNCE_MS) return false;
  lastExpiredEmitMs = now;
  window.dispatchEvent(new CustomEvent(AUTH_SESSION_EXPIRED_EVENT, { detail }));
  return true;
}

export function emitUnauthorizedAccess(detail = {}) {
  if (typeof window === 'undefined') return false;
  const now = Date.now();
  if (now - lastUnauthorizedEmitMs < EMIT_DEBOUNCE_MS) return false;
  lastUnauthorizedEmitMs = now;
  window.dispatchEvent(new CustomEvent(AUTH_UNAUTHORIZED_EVENT, { detail }));
  return true;
}
