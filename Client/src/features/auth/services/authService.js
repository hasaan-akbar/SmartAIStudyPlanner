import {
  ADMIN_ROUTES,
  ONBOARDING_ROUTES,
  WORKSPACE_ROUTES,
} from '../../../app/constants/routes.js';
import { normalizeApiError } from '../../../services/api/errorNormalizer.js';
import httpClient from '../../../services/api/httpClient.js';

/**
 * Auth API integration boundary aligned with SRS §12.2:
 * - POST /api/v1/auth/login
 * - POST /api/v1/auth/logout
 * - POST /api/v1/auth/refresh
 * - GET  /api/v1/users/me
 */
export const authService = {
  async register({ fullName, email, password, acceptedTerms }) {
    try {
      // Never send a client-supplied role (SRS §4.1 enforces STUDENT on the server)
      const response = await httpClient.post('/auth/register', {
        name: fullName.trim(),
        email: email.trim().toLowerCase(),
        password,
        acceptedTerms: Boolean(acceptedTerms),
      });

      const payload = response.data?.data ?? response.data;
      const user = payload?.user ?? null;

      if (!payload || typeof payload !== 'object') {
        throw {
          response: {
            status: 502,
            data: {
              code: 'INVALID_REGISTER_RESPONSE',
              message:
                'The registration server returned an unexpected response format.',
            },
          },
        };
      }

      return {
        user,
        email: user?.email ?? email.trim().toLowerCase(),
        requiresEmailVerification: Boolean(
          payload?.requiresEmailVerification ?? !user?.email_verified_at
        ),
      };
    } catch (error) {
      throw normalizeApiError(error, 'register');
    }
  },

  async login({ email, password, rememberMe = false }) {
    try {
      const response = await httpClient.post('/auth/login', {
        email: email.trim().toLowerCase(),
        password,
        rememberMe: Boolean(rememberMe),
      });

      const payload = response.data?.data ?? response.data;
      const user = payload?.user;
      const accessToken = payload?.accessToken ?? payload?.token ?? null;

      if (!user || typeof user !== 'object') {
        throw {
          response: {
            status: 502,
            data: {
              code: 'INVALID_AUTH_RESPONSE',
              message:
                'The authentication server returned an unexpected response format.',
            },
          },
        };
      }

      return { user, accessToken };
    } catch (error) {
      throw normalizeApiError(error, 'login');
    }
  },

  async requestPasswordReset({ email }) {
    try {
      const normalizedEmail = email.trim().toLowerCase();
      const response = await httpClient.post('/auth/forgot-password', {
        email: normalizedEmail,
      });

      const payload = response.data?.data ?? response.data ?? {};
      return {
        email: normalizedEmail,
        retryAfterSeconds: Number(payload?.retryAfterSeconds) || 60,
      };
    } catch (error) {
      throw normalizeApiError(error, 'forgotPassword');
    }
  },

  async verifyResetToken(token) {
    try {
      // Send token in POST body (never query string) to avoid logging tokens in server/access logs
      const response = await httpClient.post('/auth/reset-password/verify', {
        token: String(token ?? '').trim(),
      });
      const payload = response.data?.data ?? response.data ?? {};
      if (payload.valid === false) {
        const statusCode = payload.reason === 'EXPIRED' ? 410 : 401;
        throw {
          response: {
            status: statusCode,
            data: {
              code:
                payload.reason === 'EXPIRED'
                  ? 'TOKEN_EXPIRED'
                  : payload.reason === 'USED'
                    ? 'TOKEN_USED'
                    : 'TOKEN_INVALID',
            },
          },
        };
      }
      return { valid: true };
    } catch (error) {
      throw normalizeApiError(error, 'resetPassword');
    }
  },

  async resetPassword({ token, password }) {
    try {
      const response = await httpClient.post('/auth/reset-password', {
        token: String(token ?? '').trim(),
        password,
      });
      return response.data?.data ?? response.data ?? { updated: true };
    } catch (error) {
      throw normalizeApiError(error, 'resetPassword');
    }
  },

  async verifyEmail(token) {
    try {
      const response = await httpClient.post('/auth/verify-email', {
        token: String(token ?? '').trim(),
      });
      return response.data?.data ?? response.data ?? { verified: true };
    } catch (error) {
      throw normalizeApiError(error, 'verifyEmail');
    }
  },

  async resendVerificationEmail({ email }) {
    try {
      const normalizedEmail = email.trim().toLowerCase();
      const response = await httpClient.post('/auth/resend-verification', {
        email: normalizedEmail,
      });
      const payload = response.data?.data ?? response.data ?? {};
      return {
        email: normalizedEmail,
        retryAfterSeconds: Number(payload?.retryAfterSeconds) || 60,
      };
    } catch (error) {
      throw normalizeApiError(error, 'verifyEmail');
    }
  },

  async logout() {
    try {
      await httpClient.post('/auth/logout');
    } catch {
      // Local auth state is still cleared even if the server session has already expired
    }
  },

  async fetchCurrentUser() {
    const response = await httpClient.get('/users/me');
    const payload = response.data?.data ?? response.data;
    return payload?.user ?? payload ?? null;
  },
};

/**
 * Resolves the post-authentication destination strictly according to the user's authorized role.
 */
export function getAuthorizedRedirectPath(user, requestedPath = null) {
  const normalizedRole = String(user?.role || 'STUDENT').toUpperCase();

  if (normalizedRole === 'ADMIN') {
    if (requestedPath && requestedPath.startsWith('/admin')) {
      return requestedPath;
    }
    return ADMIN_ROUTES.DASHBOARD;
  }

  const onboardingCompleted =
    user?.onboardingCompleted ?? user?.onboarding_completed_at ?? true;
  if (!onboardingCompleted) {
    return ONBOARDING_ROUTES.WELCOME;
  }

  if (
    requestedPath &&
    requestedPath.startsWith('/') &&
    !requestedPath.startsWith('//') &&
    !requestedPath.startsWith('/admin') &&
    !requestedPath.startsWith('/login') &&
    !requestedPath.startsWith('/register') &&
    !requestedPath.startsWith('/session-expired') &&
    !requestedPath.startsWith('/unauthorized')
  ) {
    return requestedPath;
  }

  return WORKSPACE_ROUTES.DASHBOARD;
}
