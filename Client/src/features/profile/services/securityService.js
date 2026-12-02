import { normalizeApiError } from '../../../services/api/errorNormalizer.js';
import httpClient from '../../../services/api/httpClient.js';
import { normalizeActiveSessionsResponse } from '../validations/securityValidation.js';

function isCanceledError(error) {
  return (
    error?.code === 'ERR_CANCELED' ||
    error?.name === 'CanceledError' ||
    error?.name === 'AbortError'
  );
}

/**
 * Centralized Account Security API client (SRS §12.2):
 * - POST   /api/v1/auth/change-password
 * - GET    /api/v1/auth/sessions
 * - DELETE /api/v1/auth/sessions/:id
 * - POST   /api/v1/auth/sessions/revoke-others
 */
export const securityService = {
  async changePassword({ currentPassword, newPassword, confirmPassword }) {
    try {
      const response = await httpClient.post('/auth/change-password', {
        current_password: currentPassword,
        new_password: newPassword,
        confirm_password: confirmPassword,
      });
      return response.data?.data ?? response.data ?? { updated: true };
    } catch (error) {
      throw normalizeApiError(error, 'accountSecurity');
    }
  },

  async listActiveSessions({ signal } = {}) {
    try {
      const response = await httpClient.get('/auth/sessions', { signal });
      return normalizeActiveSessionsResponse(response.data);
    } catch (error) {
      if (isCanceledError(error)) {
        const canceled = new Error('Sessions request canceled');
        canceled.isCanceled = true;
        throw canceled;
      }
      throw normalizeApiError(error, 'accountSecurity');
    }
  },

  async revokeSession(sessionId) {
    try {
      await httpClient.delete(`/auth/sessions/${encodeURIComponent(String(sessionId))}`);
      return { revokedId: String(sessionId) };
    } catch (error) {
      throw normalizeApiError(error, 'accountSecurity');
    }
  },

  async revokeOtherSessions() {
    try {
      const response = await httpClient.post('/auth/sessions/revoke-others');
      return response.data?.data ?? response.data ?? { revoked: true };
    } catch (error) {
      throw normalizeApiError(error, 'accountSecurity');
    }
  },
};
