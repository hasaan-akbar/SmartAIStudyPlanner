import { normalizeApiError } from '../../../services/api/errorNormalizer.js';
import httpClient from '../../../services/api/httpClient.js';
import {
  ADMIN_AI_LOGS_PAGE_SIZE,
  normalizeAILogRecord,
  normalizeAIUsageLogsResponse,
} from '../validations/adminAIUsageUtils.js';

function isCanceledError(error) {
  return (
    error?.code === 'ERR_CANCELED' ||
    error?.name === 'CanceledError' ||
    error?.name === 'AbortError'
  );
}

/**
 * Protected Admin AI Usage & Error Logs API adapter (Screen 61):
 * - GET /api/v1/admin/ai-logs              (sanitized telemetry summary, provider status, and paginated logs)
 * - GET /api/v1/admin/ai-logs/:requestId   (sanitized operational trace metadata; never exposes raw prompts/keys)
 */
export const adminAIUsageService = {
  async fetchAIUsageLogs({
    page = 1,
    pageSize = ADMIN_AI_LOGS_PAGE_SIZE,
    search = '',
    dateRange = '24h',
    status = 'all',
    category = 'all',
    signal,
  } = {}) {
    try {
      const params = {
        page,
        pageSize,
        range: dateRange,
        ...(search ? { search } : {}),
        ...(status !== 'all' ? { status } : {}),
        ...(category !== 'all' ? { failure_category: category } : {}),
      };
      const response = await httpClient.get('/admin/ai-logs', { params, signal });
      return normalizeAIUsageLogsResponse(response.data, {
        fallbackPage: page,
        fallbackPageSize: pageSize,
      });
    } catch (error) {
      if (isCanceledError(error)) {
        const canceled = new Error('AI logs request canceled');
        canceled.isCanceled = true;
        throw canceled;
      }
      throw normalizeApiError(error, 'admin');
    }
  },

  async fetchAILogDetail(requestId, { signal } = {}) {
    try {
      const response = await httpClient.get(
        `/admin/ai-logs/${encodeURIComponent(String(requestId))}`,
        { signal }
      );
      const root = response.data?.data ?? response.data ?? {};
      return normalizeAILogRecord(root.log ?? root.request ?? root);
    } catch (error) {
      if (isCanceledError(error)) {
        const canceled = new Error('AI log detail request canceled');
        canceled.isCanceled = true;
        throw canceled;
      }
      throw normalizeApiError(error, 'admin');
    }
  },
};
