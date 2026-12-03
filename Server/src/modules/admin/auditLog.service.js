import { ApiError } from '../../utils/ApiError.js';
import { adminRepository as defaultAdminRepository } from './admin.repository.js';

const SENSITIVE_KEY_PATTERN = /(password|secret|token|key|cvv|card_number|pan|authorization|hash)/i;

function safeParseJson(raw, fallback = null) {
  if (!raw) return fallback;
  if (typeof raw === 'object') return raw;
  try {
    return JSON.parse(String(raw));
  } catch {
    return fallback;
  }
}

/**
 * Recursively strips any accidental sensitive field before writing to immutable audit history.
 */
export function sanitizeAuditMetadata(input) {
  if (!input || typeof input !== 'object') return null;
  if (Array.isArray(input)) {
    return input.map((item) =>
      item && typeof item === 'object' ? sanitizeAuditMetadata(item) : item
    );
  }
  const clean = {};
  for (const [key, val] of Object.entries(input)) {
    if (SENSITIVE_KEY_PATTERN.test(key)) continue;
    clean[key] = val && typeof val === 'object' ? sanitizeAuditMetadata(val) : val;
  }
  return clean;
}

function serializeAuditRow(row) {
  if (!row) return null;
  return {
    id: Number(row.id),
    admin_user_id: Number(row.admin_user_id),
    admin_name: row.admin_name || 'Administrator',
    administrator: row.admin_name || 'Administrator',
    admin_email: row.admin_email || null,
    action: row.action,
    target_type: row.target_type,
    target_id: String(row.target_id),
    reason: row.reason,
    metadata: safeParseJson(row.metadata_json, {}),
    created_at: row.created_at ? new Date(row.created_at).toISOString() : null,
  };
}

/**
 * Append-only Administration Audit Log service (FR-ADMIN-04, BR-15).
 * Intentionally exposes ONLY append (`recordAuditEvent`) and read (`listAuditLogs`, `getAuditLogById`);
 * modifying or deleting audit entries is prohibited by design.
 */
export function createAuditLogService({ repository = defaultAdminRepository } = {}) {
  return Object.freeze({
    repository,

    async recordAuditEvent(
      { adminUserId, action, targetType, targetId, reason, metadata = null },
      connection = null
    ) {
      const sanitizedMetadata = sanitizeAuditMetadata(metadata);
      const inserted = await repository.insertAuditLog(
        {
          adminUserId,
          action: String(action || 'ADMIN_ACTION').slice(0, 100),
          targetType: String(targetType || 'system').toLowerCase().slice(0, 64),
          targetId: String(targetId ?? 'system').slice(0, 64),
          reason: String(reason || 'Administrative action recorded.').slice(0, 300),
          metadata: sanitizedMetadata,
        },
        connection
      );
      return serializeAuditRow(inserted);
    },

    async listAuditLogs(query = {}) {
      const result = await repository.listAuditLogs({
        page: query.page ?? 1,
        limit: query.limit ?? 10,
        search: query.search || '',
        targetType: query.targetType || '',
        actor: query.actor || '',
      });
      const records = result.rows.map(serializeAuditRow);
      const totalPages = result.total > 0 ? Math.ceil(result.total / result.limit) : 1;

      return {
        records,
        logs: records,
        pagination: {
          page: result.page,
          page_size: result.limit,
          total_items: result.total,
          total_pages: totalPages,
        },
      };
    },

    async getAuditLogById(auditId) {
      const row = await repository.findAuditLogById(Number(auditId));
      if (!row) {
        throw ApiError.notFound('Audit log record was not found.');
      }
      return {
        record: serializeAuditRow(row),
      };
    },
  });
}

export const auditLogService = createAuditLogService();

export default auditLogService;
