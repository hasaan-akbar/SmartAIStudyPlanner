import { normalizeApiError } from '../../../services/api/errorNormalizer.js';
import httpClient from '../../../services/api/httpClient.js';

export function isAuthorizedAdminUser(user) {
  return Boolean(user && String(user.role || '').toUpperCase() === 'ADMIN');
}

export function validateAdminMfaCode(code, isBackupCode = false) {
  const trimmed = String(code ?? '').trim();
  if (!trimmed) {
    return isBackupCode
      ? 'Please enter your backup recovery code.'
      : 'Please enter the 6-digit verification code.';
  }
  if (!isBackupCode && !/^\d{6}$/.test(trimmed)) {
    return 'Verification code must be exactly 6 digits.';
  }
  if (isBackupCode && trimmed.length < 6) {
    return 'Please enter a valid backup recovery code.';
  }
  return '';
}

/**
 * Isolated administrator authentication integration boundary.
 * Backend endpoints required (SRS §4.1, §9, §12.2, §15):
 * - POST /api/v1/admin/auth/login
 * - POST /api/v1/admin/auth/mfa/verify
 * - GET  /api/v1/admin/auth/me
 */
export const adminAuthService = {
  async login({ email, password }) {
    try {
      const response = await httpClient.post('/admin/auth/login', {
        email: email.trim().toLowerCase(),
        password,
      });

      const payload = response.data?.data ?? response.data ?? {};

      // Two-step MFA challenge supported when backend enforces MFA
      if (payload.mfaRequired && payload.challengeToken) {
        return {
          mfaRequired: true,
          challengeToken: payload.challengeToken,
          email: payload.email ?? email.trim().toLowerCase(),
          user: null,
          accessToken: null,
        };
      }

      const user = payload.user;
      const accessToken = payload.accessToken ?? payload.token ?? null;

      if (!isAuthorizedAdminUser(user)) {
        throw {
          response: {
            status: 403,
            data: {
              code: 'ADMIN_ACCESS_DENIED',
              message:
                'This account does not have administrator privileges. Use Student Sign In to access the learner workspace.',
            },
          },
        };
      }

      return {
        mfaRequired: false,
        challengeToken: null,
        email: user.email ?? email.trim().toLowerCase(),
        user,
        accessToken,
      };
    } catch (error) {
      throw normalizeApiError(error, 'adminLogin');
    }
  },

  async verifyMfa({ challengeToken, code, isBackupCode = false }) {
    try {
      const response = await httpClient.post('/admin/auth/mfa/verify', {
        challengeToken,
        code: String(code ?? '').trim(),
        method: isBackupCode ? 'backup_code' : 'totp',
      });

      const payload = response.data?.data ?? response.data ?? {};
      const user = payload.user;
      const accessToken = payload.accessToken ?? payload.token ?? null;

      if (!isAuthorizedAdminUser(user)) {
        throw {
          response: {
            status: 403,
            data: {
              code: 'ADMIN_ACCESS_DENIED',
            },
          },
        };
      }

      return { user, accessToken };
    } catch (error) {
      throw normalizeApiError(error, 'adminLogin');
    }
  },

  async verifyAdminSession() {
    try {
      const response = await httpClient.get('/admin/auth/me');
      const payload = response.data?.data ?? response.data ?? {};
      const user = payload.user ?? payload;

      if (!isAuthorizedAdminUser(user)) {
        throw {
          response: {
            status: 403,
            data: { code: 'ADMIN_ACCESS_DENIED' },
          },
        };
      }

      return user;
    } catch (error) {
      throw normalizeApiError(error, 'adminLogin');
    }
  },
};
