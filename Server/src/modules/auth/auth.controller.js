import { securityConfig } from '../../config/security.js';
import { ApiResponse } from '../../utils/ApiResponse.js';
import { asyncHandler } from '../../utils/asyncHandler.js';
import { authService as defaultAuthService } from './auth.service.js';

/**
 * Extracts a named cookie value from the raw `Cookie` header without requiring external middleware.
 * @param {import('express').Request} req
 * @param {string} cookieName
 * @returns {string | null}
 */
function readCookie(req, cookieName) {
  const header = req.headers?.cookie;
  if (typeof header !== 'string' || !header) return null;

  const pairs = header.split(';');
  for (const pair of pairs) {
    const idx = pair.indexOf('=');
    if (idx === -1) continue;
    const key = pair.slice(0, idx).trim();
    if (key === cookieName) {
      try {
        return decodeURIComponent(pair.slice(idx + 1).trim());
      } catch {
        return pair.slice(idx + 1).trim();
      }
    }
  }
  return null;
}

function setRefreshTokenCookie(res, refreshToken, maxAgeMs = securityConfig.refreshCookie.maxAgeMs) {
  res.cookie(securityConfig.refreshCookie.name, refreshToken, {
    httpOnly: securityConfig.refreshCookie.httpOnly,
    secure: securityConfig.refreshCookie.secure,
    sameSite: securityConfig.refreshCookie.sameSite,
    path: securityConfig.refreshCookie.path,
    maxAge: maxAgeMs,
  });
}

function clearRefreshTokenCookie(res) {
  res.clearCookie(securityConfig.refreshCookie.name, {
    httpOnly: securityConfig.refreshCookie.httpOnly,
    secure: securityConfig.refreshCookie.secure,
    sameSite: securityConfig.refreshCookie.sameSite,
    path: securityConfig.refreshCookie.path,
  });
}

/**
 * Factory creating the thin HTTP controller for authentication endpoints.
 */
export function createAuthController(service = defaultAuthService) {
  return {
    register: asyncHandler(async (req, res) => {
      const result = await service.register(req.validated?.body ?? req.body);
      return ApiResponse.created(res, result, 'Account registered successfully.');
    }),

    login: asyncHandler(async (req, res) => {
      const result = await service.login(req.validated?.body ?? req.body, {
        ip: req.ip,
        userAgent: req.get('user-agent') || '',
      });

      setRefreshTokenCookie(res, result.refreshToken, result.refreshMaxAgeMs);

      return ApiResponse.ok(
        res,
        {
          user: result.user,
          accessToken: result.accessToken,
          expiresIn: result.expiresIn,
        },
        'Signed in successfully.'
      );
    }),

    refresh: asyncHandler(async (req, res) => {
      const rawToken =
        readCookie(req, securityConfig.refreshCookie.name) || req.body?.refreshToken || null;

      const result = await service.refreshSession(rawToken, {
        ip: req.ip,
        userAgent: req.get('user-agent') || '',
      });

      setRefreshTokenCookie(res, result.refreshToken, result.refreshMaxAgeMs);

      return ApiResponse.ok(
        res,
        {
          user: result.user,
          accessToken: result.accessToken,
          expiresIn: result.expiresIn,
        },
        'Session refreshed.'
      );
    }),

    logout: asyncHandler(async (req, res) => {
      const rawRefreshToken =
        readCookie(req, securityConfig.refreshCookie.name) || req.body?.refreshToken || null;

      await service.logout({
        userId: req.user?.id ?? null,
        sessionId: req.user?.sessionId ?? null,
        refreshToken: rawRefreshToken,
      });

      clearRefreshTokenCookie(res);
      return ApiResponse.ok(res, { loggedOut: true }, 'Signed out successfully.');
    }),

    forgotPassword: asyncHandler(async (req, res) => {
      const result = await service.forgotPassword((req.validated?.body ?? req.body).email);
      return ApiResponse.ok(
        res,
        result,
        'If an account exists for that email, password reset instructions have been sent.'
      );
    }),

    verifyResetToken: asyncHandler(async (req, res) => {
      const result = await service.verifyResetToken((req.validated?.body ?? req.body).token);
      return ApiResponse.ok(res, result, 'Reset token validated.');
    }),

    resetPassword: asyncHandler(async (req, res) => {
      const result = await service.resetPassword(req.validated?.body ?? req.body);
      clearRefreshTokenCookie(res);
      return ApiResponse.ok(res, result, 'Password updated successfully.');
    }),

    verifyEmail: asyncHandler(async (req, res) => {
      const result = await service.verifyEmail((req.validated?.body ?? req.body).token);
      return ApiResponse.ok(res, result, 'Email verified successfully.');
    }),

    resendVerification: asyncHandler(async (req, res) => {
      const result = await service.resendVerification((req.validated?.body ?? req.body).email);
      return ApiResponse.ok(
        res,
        result,
        'If your account requires email verification, a fresh link has been sent.'
      );
    }),

    changePassword: asyncHandler(async (req, res) => {
      const rawRefreshToken = readCookie(req, securityConfig.refreshCookie.name) || null;
      const result = await service.changePassword(
        req.user.id,
        req.validated?.body ?? req.body,
        {
          currentSessionId: req.user.sessionId ?? null,
          refreshToken: rawRefreshToken,
        }
      );
      return ApiResponse.ok(res, result, 'Password changed successfully.');
    }),

    listSessions: asyncHandler(async (req, res) => {
      const rawRefreshToken = readCookie(req, securityConfig.refreshCookie.name) || null;
      const result = await service.listSessions(req.user.id, {
        currentSessionId: req.user.sessionId ?? null,
        refreshToken: rawRefreshToken,
      });
      return ApiResponse.ok(res, result, 'Active sessions retrieved.');
    }),

    revokeSession: asyncHandler(async (req, res) => {
      await service.revokeSession(req.user.id, req.params.id);
      return ApiResponse.noContent(res);
    }),

    revokeOtherSessions: asyncHandler(async (req, res) => {
      const rawRefreshToken = readCookie(req, securityConfig.refreshCookie.name) || null;
      const result = await service.revokeOtherSessions(req.user.id, {
        currentSessionId: req.user.sessionId ?? null,
        refreshToken: rawRefreshToken,
      });
      return ApiResponse.ok(res, result, 'Other active sessions revoked.');
    }),
  };
}

export const authController = createAuthController();

export default authController;
