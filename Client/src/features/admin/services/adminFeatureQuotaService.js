import { normalizeApiError } from '../../../services/api/errorNormalizer.js';
import httpClient from '../../../services/api/httpClient.js';
import { emitBillingInvalidate } from '../../billing/services/billingService.js';
import { normalizeFeatureQuotaResponse } from '../validations/adminFeatureQuotaUtils.js';

function isCanceledError(error) {
  return (
    error?.code === 'ERR_CANCELED' ||
    error?.name === 'CanceledError' ||
    error?.name === 'AbortError'
  );
}

/**
 * Protected Admin Feature & Quota Configuration API adapter (Screen 59):
 * - GET /api/v1/admin/features-quotas  (returns server policy version, rules, and immutable audit log)
 * - PUT /api/v1/admin/features-quotas  (persists validated entitlement changes + audit note server-side)
 *
 * Security invariant: Frontend configuration never overrides backend quota enforcement;
 * after confirmed server persistence, `emitBillingInvalidate()` notifies client billing/AI views
 * to re-fetch authoritative entitlements from the server.
 */
export const adminFeatureQuotaService = {
  async fetchConfiguration({ signal } = {}) {
    try {
      const response = await httpClient.get('/admin/features-quotas', { signal });
      return normalizeFeatureQuotaResponse(response.data);
    } catch (error) {
      if (isCanceledError(error)) {
        const canceled = new Error('Feature quota configuration request canceled');
        canceled.isCanceled = true;
        throw canceled;
      }
      throw normalizeApiError(error, 'admin');
    }
  },

  async publishPolicyUpdate({ policyVersion, auditNote, changes }) {
    try {
      const response = await httpClient.put('/admin/features-quotas', {
        ...(policyVersion ? { base_policy_version: policyVersion } : {}),
        audit_note: auditNote,
        changes,
      });
      emitBillingInvalidate();
      const root = response.data?.data ?? response.data ?? {};
      return {
        policyVersion:
          String(root.policy_version ?? root.policyVersion ?? root.version ?? '').trim() || null,
        snapshot: normalizeFeatureQuotaResponse(response.data),
      };
    } catch (error) {
      throw normalizeApiError(error, 'admin');
    }
  },
};
