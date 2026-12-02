import { ApiError } from '../../utils/ApiError.js';
import { adminRepository } from './admin.repository.js';

/**
 * Immutable admin audit trail service (FR-ADMIN-02..03, BR-15).
 * Every privileged action affecting user access, plans, quotas, overrides, or system settings
 * MUST write an append-only record to `admin_audit_logs`.
 */
export const auditLogService = {
  repository: adminRepository,

  async recordAction(_entry, _connection) {
    throw ApiError.notImplemented('auditLogService.recordAction is awaiting implementation.');
  },

  async listAuditLogs(_query) {
    throw ApiError.notImplemented('Audit logs listing (GET /api/v1/admin/audit-logs) is awaiting implementation.');
  },

  async getAuditLogById(_auditId) {
    throw ApiError.notImplemented('Audit log detail (GET /api/v1/admin/audit-logs/:auditId) is awaiting implementation.');
  },
};

export default auditLogService;
