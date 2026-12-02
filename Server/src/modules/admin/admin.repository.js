import { executeQuery } from '../../database/connection.js';
import { ApiError } from '../../utils/ApiError.js';

/**
 * Administration data-access layer (`users`, `subscription_plans`, `feature_entitlements`,
 * `ai_requests`, `payments`, `admin_audit_logs`, `support_requests`, `system_settings`).
 *
 * Security rule: NEVER select or expose `password_hash`, raw tokens, or provider secrets.
 */
export const adminRepository = {
  async findUsersPaginated({ limit = 10, offset = 0 } = {}) {
    const sql = `
      SELECT id, name, email, role, account_status, email_verified_at, timezone, created_at
      FROM users
      ORDER BY created_at DESC
      LIMIT ? OFFSET ?
    `;
    const [rows] = await executeQuery(sql, [limit, offset]);
    return rows;
  },

  async findUserDetailById(_userId) {
    throw ApiError.notImplemented('adminRepository.findUserDetailById is awaiting implementation.');
  },

  async updateUserAccountStatus(_userId, _status, _connection) {
    throw ApiError.notImplemented('adminRepository.updateUserAccountStatus is awaiting implementation.');
  },

  async insertAuditLog(_auditEntry, _connection) {
    throw ApiError.notImplemented('adminRepository.insertAuditLog is awaiting implementation.');
  },

  async listAuditLogs(_filters) {
    throw ApiError.notImplemented('adminRepository.listAuditLogs is awaiting implementation.');
  },

  async listAIRequestLogs(_filters) {
    throw ApiError.notImplemented('adminRepository.listAIRequestLogs is awaiting implementation.');
  },

  async listSubscriptionPaymentEvents(_filters) {
    throw ApiError.notImplemented('adminRepository.listSubscriptionPaymentEvents is awaiting implementation.');
  },
};

export default adminRepository;
