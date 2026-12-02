import { normalizeApiError } from '../../../services/api/errorNormalizer.js';
import httpClient from '../../../services/api/httpClient.js';
import { normalizeSystemSettingsResponse } from '../validations/adminSystemSettingsUtils.js';

function isCanceledError(error) {
  return (
    error?.code === 'ERR_CANCELED' ||
    error?.name === 'CanceledError' ||
    error?.name === 'AbortError'
  );
}

/**
 * Protected Admin System Settings API adapter (Screen 64):
 * - GET /api/v1/admin/system-settings  (safe editable platform settings + read-only health telemetry + history)
 * - PUT /api/v1/admin/system-settings  (persists validated platform settings with mandatory audit reason)
 *
 * Security invariant: Never fetches, accepts, or exposes environment variables, database
 * credentials, or third-party provider secrets.
 */
export const adminSystemSettingsService = {
  async fetchSystemSettings({ signal } = {}) {
    try {
      const response = await httpClient.get('/admin/system-settings', { signal });
      return normalizeSystemSettingsResponse(response.data);
    } catch (error) {
      if (isCanceledError(error)) {
        const canceled = new Error('System settings request canceled');
        canceled.isCanceled = true;
        throw canceled;
      }
      throw normalizeApiError(error, 'admin');
    }
  },

  async updateSystemSettings({ settings, auditReason, highImpactConfirmed = false }) {
    try {
      const response = await httpClient.put('/admin/system-settings', {
        settings,
        audit_reason: auditReason,
        high_impact_confirmed: Boolean(highImpactConfirmed),
      });
      return normalizeSystemSettingsResponse(response.data);
    } catch (error) {
      throw normalizeApiError(error, 'admin');
    }
  },
};
