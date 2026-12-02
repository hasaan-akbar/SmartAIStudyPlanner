import { normalizeApiError } from '../../../services/api/errorNormalizer.js';
import httpClient from '../../../services/api/httpClient.js';
import {
  ADMIN_AUDIT_PAGE_SIZE,
  normalizeAuditLogsResponse,
  normalizeAuditRecord,
} from '../validations/adminAuditLogUtils.js';

function isCanceledError(error) {
  return (
    error?.code === 'ERR_CANCELED' ||
    error?.name === 'CanceledError' ||
    error?.name === 'AbortError'
  );
}

/**
 * Protected Read-Only Admin Audit Log API adapter (Screen 62):
 * - GET /api/v1/admin/audit-logs          (chronological paginated & filterable audit ledger)
 * - GET /api/v1/admin/audit-logs/:auditId (authorized read-only metadata detail inspection)
 *
 * Integrity invariant: Intentionally exposes ONLY read endpoints; editing or deleting audit
 * history is prohibited by design and must remain enforced by backend append-only persistence.
 */
export const adminAuditLogService = Object.freeze({
  async fetchAuditLogs({
    page = 1,
    pageSize = ADMIN_AUDIT_PAGE_SIZE,
    search = '',
    targetType = 'all',
    actor = 'all',
    signal,
  } = {}) {
    try {
      const params = {
        page,
        pageSize,
        ...(search ? { search } : {}),
        ...(targetType !== 'all' ? { target_type: targetType } : {}),
        ...(actor !== 'all' ? { actor } : {}),
      };
      const response = await httpClient.get('/admin/audit-logs', { params, signal });
      return normalizeAuditLogsResponse(response.data, {
        fallbackPage: page,
        fallbackPageSize: pageSize,
      });
    } catch (error) {
      if (isCanceledError(error)) {
        const canceled = new Error('Audit logs request canceled');
        canceled.isCanceled = true;
        throw canceled;
      }
      throw normalizeApiError(error, 'admin');
    }
  },

  async fetchAuditRecordDetail(auditId, { signal } = {}) {
    try {
      const response = await httpClient.get(
        `/admin/audit-logs/${encodeURIComponent(String(auditId))}`,
        { signal }
      );
      const root = response.data?.data ?? response.data ?? {};
      return normalizeAuditRecord(root.record ?? root.audit ?? root);
    } catch (error) {
      if (isCanceledError(error)) {
        const canceled = new Error('Audit detail request canceled');
        canceled.isCanceled = true;
        throw canceled;
      }
      throw normalizeApiError(error, 'admin');
    }
  },
});
