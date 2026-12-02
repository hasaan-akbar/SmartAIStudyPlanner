import { normalizeApiError } from '../../../services/api/errorNormalizer.js';
import httpClient from '../../../services/api/httpClient.js';
import { emitBillingInvalidate } from '../../billing/services/billingService.js';
import {
  normalizeAdminPlanRecord,
  normalizeAdminPlansResponse,
  normalizePlanConfigHistoryItem,
} from '../validations/adminPlanPricingUtils.js';

function isCanceledError(error) {
  return (
    error?.code === 'ERR_CANCELED' ||
    error?.name === 'CanceledError' ||
    error?.name === 'AbortError'
  );
}

/**
 * Protected Admin Plan & Pricing Configuration API adapter (Screen 58):
 * - GET  /api/v1/admin/plans            (returns plans catalog + configuration audit history)
 * - POST /api/v1/admin/plans            (creates a new subscription plan + records audit log)
 * - PUT  /api/v1/admin/plans/:planId    (updates future pricing/status without mutating settled invoices)
 */
export const adminPlansService = {
  async fetchPlanConfiguration({ signal } = {}) {
    try {
      const response = await httpClient.get('/admin/plans', { signal });
      return normalizeAdminPlansResponse(response.data);
    } catch (error) {
      if (isCanceledError(error)) {
        const canceled = new Error('Admin plans request canceled');
        canceled.isCanceled = true;
        throw canceled;
      }
      throw normalizeApiError(error, 'admin');
    }
  },

  async createPlan(payload) {
    try {
      const response = await httpClient.post('/admin/plans', payload);
      const root = response.data?.data ?? response.data ?? {};
      emitBillingInvalidate();
      return {
        plan: normalizeAdminPlanRecord(root.plan ?? root),
        auditEntry: root.audit_entry ? normalizePlanConfigHistoryItem(root.audit_entry) : null,
      };
    } catch (error) {
      throw normalizeApiError(error, 'admin');
    }
  },

  async updatePlan(planId, payload) {
    try {
      const response = await httpClient.put(
        `/admin/plans/${encodeURIComponent(String(planId))}`,
        payload
      );
      const root = response.data?.data ?? response.data ?? {};
      emitBillingInvalidate();
      return {
        plan: normalizeAdminPlanRecord(root.plan ?? root),
        auditEntry: root.audit_entry ? normalizePlanConfigHistoryItem(root.audit_entry) : null,
      };
    } catch (error) {
      throw normalizeApiError(error, 'admin');
    }
  },
};
