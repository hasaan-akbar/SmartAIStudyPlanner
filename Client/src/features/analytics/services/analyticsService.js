import { normalizeApiError } from '../../../services/api/errorNormalizer.js';
import httpClient from '../../../services/api/httpClient.js';
import {
  computeAnalyticsDateRange,
  normalizeAnalyticsResponse,
} from '../validations/analyticsUtils.js';

function isCanceledError(error) {
  return (
    error?.code === 'ERR_CANCELED' ||
    error?.name === 'CanceledError' ||
    error?.name === 'AbortError'
  );
}

/**
 * Centralized Progress & Study Analytics API client (SRS §12.2):
 * - GET /api/v1/analytics/progress?range=7d|30d|sem&from=...&to=...
 */
export const analyticsService = {
  async fetchProgressAnalytics({ rangeKey = '30d', signal } = {}) {
    const rangeBounds = computeAnalyticsDateRange(rangeKey);
    try {
      const response = await httpClient.get('/analytics/progress', {
        params: {
          range: rangeBounds.key,
          from: rangeBounds.fromIso,
          to: rangeBounds.toIso,
        },
        signal,
      });
      return normalizeAnalyticsResponse(response.data, rangeBounds);
    } catch (error) {
      if (isCanceledError(error)) {
        const canceled = new Error('Analytics request canceled');
        canceled.isCanceled = true;
        throw canceled;
      }
      throw normalizeApiError(error, 'analytics');
    }
  },
};
