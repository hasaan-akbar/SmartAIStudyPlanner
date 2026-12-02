import { normalizeApiError } from '../../../services/api/errorNormalizer.js';
import httpClient from '../../../services/api/httpClient.js';
import {
  ADMIN_EVENTS_PAGE_SIZE,
  normalizePaymentEventRecord,
  normalizeSubscriptionsEventsResponse,
} from '../validations/adminSubscriptionsUtils.js';

function isCanceledError(error) {
  return (
    error?.code === 'ERR_CANCELED' ||
    error?.name === 'CanceledError' ||
    error?.name === 'AbortError'
  );
}

/**
 * Protected Admin Subscriptions & Payment Events API adapter (Screen 60):
 * - GET  /api/v1/admin/subscriptions/events          (paginated & filterable ledger + KPI summary)
 * - GET  /api/v1/admin/payments/:transactionId       (authorized sanitized lifecycle trace detail)
 * - POST /api/v1/admin/payments/:transactionId/reconcile (audited provider verification / webhook replay)
 *
 * Security invariant: This client NEVER exposes a manual override to mark transactions succeeded;
 * only server-verified provider reconciliation is permitted, with an audited reason.
 */
export const adminSubscriptionsService = {
  async fetchSubscriptionsAndEvents({
    page = 1,
    pageSize = ADMIN_EVENTS_PAGE_SIZE,
    search = '',
    paymentStatus = 'all',
    webhookStatus = 'all',
    provider = 'all',
    signal,
  } = {}) {
    try {
      const params = {
        page,
        pageSize,
        ...(search ? { search } : {}),
        ...(paymentStatus !== 'all' ? { payment_status: paymentStatus.toLowerCase() } : {}),
        ...(webhookStatus !== 'all' ? { webhook_status: webhookStatus.toLowerCase() } : {}),
        ...(provider !== 'all' ? { provider } : {}),
      };
      const response = await httpClient.get('/admin/subscriptions/events', { params, signal });
      return normalizeSubscriptionsEventsResponse(response.data, {
        fallbackPage: page,
        fallbackPageSize: pageSize,
      });
    } catch (error) {
      if (isCanceledError(error)) {
        const canceled = new Error('Subscriptions events request canceled');
        canceled.isCanceled = true;
        throw canceled;
      }
      throw normalizeApiError(error, 'admin');
    }
  },

  async fetchPaymentEventDetail(transactionId, { signal } = {}) {
    try {
      const response = await httpClient.get(
        `/admin/payments/${encodeURIComponent(String(transactionId))}`,
        { signal }
      );
      const root = response.data?.data ?? response.data ?? {};
      return normalizePaymentEventRecord(root.event ?? root.transaction ?? root);
    } catch (error) {
      if (isCanceledError(error)) {
        const canceled = new Error('Payment detail request canceled');
        canceled.isCanceled = true;
        throw canceled;
      }
      throw normalizeApiError(error, 'admin');
    }
  },

  async requestProviderVerification(transactionId, { auditNote, action = 'reconcile_with_provider' }) {
    try {
      const response = await httpClient.post(
        `/admin/payments/${encodeURIComponent(String(transactionId))}/reconcile`,
        {
          action,
          audit_note: auditNote,
        }
      );
      const root = response.data?.data ?? response.data ?? {};
      return {
        message:
          String(root.message ?? '').trim() ||
          'Provider verification requested and recorded in the administrative audit log.',
        event: root.event ? normalizePaymentEventRecord(root.event) : null,
      };
    } catch (error) {
      throw normalizeApiError(error, 'admin');
    }
  },
};
