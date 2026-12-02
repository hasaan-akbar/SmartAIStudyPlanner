import { normalizeApiError } from '../../../services/api/errorNormalizer.js';
import httpClient from '../../../services/api/httpClient.js';
import { normalizeAdminDashboardOverview } from '../validations/adminDashboardUtils.js';

function isCanceledError(error) {
  return (
    error?.code === 'ERR_CANCELED' ||
    error?.name === 'CanceledError' ||
    error?.name === 'AbortError'
  );
}

/**
 * Protected Administration Dashboard API adapter (Screen 55):
 * - GET /api/v1/admin/dashboard/overview?range=7d|30d|90d
 *
 * Strictly enforces administrator authorization server-side via JWT + ADMIN role check.
 */
export const adminDashboardService = {
  async fetchOverview({ range = '7d', signal } = {}) {
    try {
      const response = await httpClient.get('/admin/dashboard/overview', {
        params: { range },
        signal,
      });
      return normalizeAdminDashboardOverview(response.data);
    } catch (error) {
      if (isCanceledError(error)) {
        const canceled = new Error('Admin dashboard request canceled');
        canceled.isCanceled = true;
        throw canceled;
      }
      throw normalizeApiError(error, 'admin');
    }
  },
};
