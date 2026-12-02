import { normalizeApiError } from '../../../services/api/errorNormalizer.js';
import httpClient from '../../../services/api/httpClient.js';
import {
  ADMIN_SUPPORT_PAGE_SIZE,
  normalizeAdminSupportResponse,
  normalizeSupportTicketRecord,
} from '../validations/adminSupportUtils.js';

function isCanceledError(error) {
  return (
    error?.code === 'ERR_CANCELED' ||
    error?.name === 'CanceledError' ||
    error?.name === 'AbortError'
  );
}

/**
 * Protected Admin Support Requests API adapter (Screen 63):
 * Operates on the same underlying `support_requests` table created by Screen 50
 * (`POST /api/v1/support/requests`):
 * - GET   /api/v1/admin/support/requests             (paginated & filterable queue + status counts)
 * - GET   /api/v1/admin/support/requests/:ticketId   (full ticket inquiry & triage notes)
 * - PATCH /api/v1/admin/support/requests/:ticketId   (audited status update, assignment & triage note)
 */
export const adminSupportService = {
  async fetchSupportRequests({
    page = 1,
    pageSize = ADMIN_SUPPORT_PAGE_SIZE,
    search = '',
    status = 'all',
    category = 'all',
    signal,
  } = {}) {
    try {
      const params = {
        page,
        pageSize,
        ...(search ? { search } : {}),
        ...(status !== 'all' ? { status: status.toUpperCase().replace(/\s+/g, '_') } : {}),
        ...(category !== 'all' ? { category } : {}),
      };
      const response = await httpClient.get('/admin/support/requests', { params, signal });
      return normalizeAdminSupportResponse(response.data, {
        fallbackPage: page,
        fallbackPageSize: pageSize,
      });
    } catch (error) {
      if (isCanceledError(error)) {
        const canceled = new Error('Support queue request canceled');
        canceled.isCanceled = true;
        throw canceled;
      }
      throw normalizeApiError(error, 'admin');
    }
  },

  async fetchSupportRequestDetail(ticketId, { signal } = {}) {
    try {
      const response = await httpClient.get(
        `/admin/support/requests/${encodeURIComponent(String(ticketId))}`,
        { signal }
      );
      const root = response.data?.data ?? response.data ?? {};
      return normalizeSupportTicketRecord(root.request ?? root.ticket ?? root);
    } catch (error) {
      if (isCanceledError(error)) {
        const canceled = new Error('Support detail request canceled');
        canceled.isCanceled = true;
        throw canceled;
      }
      throw normalizeApiError(error, 'admin');
    }
  },

  async updateSupportRequest(ticketId, payload) {
    try {
      const response = await httpClient.patch(
        `/admin/support/requests/${encodeURIComponent(String(ticketId))}`,
        payload
      );
      const root = response.data?.data ?? response.data ?? {};
      return normalizeSupportTicketRecord(root.request ?? root.ticket ?? root);
    } catch (error) {
      throw normalizeApiError(error, 'admin');
    }
  },
};
