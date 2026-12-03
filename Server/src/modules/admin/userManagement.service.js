import { ERROR_CODES } from '../../constants/errorCodes.js';
import { ACCOUNT_STATUSES, ROLES } from '../../constants/roles.js';
import { withTransaction } from '../../database/connection.js';
import { ApiError } from '../../utils/ApiError.js';
import { adminRepository as defaultAdminRepository } from './admin.repository.js';
import { auditLogService as defaultAuditLogService } from './auditLog.service.js';

function toIso(value) {
  if (!value) return null;
  const dt = value instanceof Date ? value : new Date(value);
  return Number.isNaN(dt.getTime()) ? null : dt.toISOString();
}

/**
 * Privacy-safe user summary serializer (NEVER includes password_hash, tokens, or coursework).
 */
function serializeAdminUserRow(row) {
  if (!row) return null;
  return {
    id: Number(row.id),
    name: row.name,
    full_name: row.name,
    email: row.email,
    role: String(row.role || ROLES.STUDENT).toUpperCase(),
    account_status: String(row.account_status || ACCOUNT_STATUSES.ACTIVE).toUpperCase(),
    email_verified: Boolean(row.email_verified_at),
    email_verified_at: toIso(row.email_verified_at),
    timezone: row.timezone || 'UTC',
    subscription_status: String(row.subscription_status || 'FREE').toUpperCase(),
    plan_code: row.plan_code || 'free',
    plan_name: row.plan_name || 'Free',
    created_at: toIso(row.created_at),
  };
}

/**
 * Factory creating the Admin User Management service (FR-ADMIN-01, BR-15).
 * Enforces least-privilege privacy boundaries and immutable audit trails on account status changes.
 */
export function createUserManagementService({
  repository = defaultAdminRepository,
  auditService = defaultAuditLogService,
  transactionRunner = withTransaction,
  nowProvider = () => new Date(),
} = {}) {
  return {
    repository,

    async listUsers(query = {}) {
      const result = await repository.findUsersPaginated({
        page: query.page ?? 1,
        limit: query.limit ?? 10,
        search: query.search || '',
        status: query.status || '',
        subscription: query.subscription || '',
      });
      const users = result.rows.map(serializeAdminUserRow);
      const totalPages = result.total > 0 ? Math.ceil(result.total / result.limit) : 1;

      return {
        users,
        pagination: {
          page: result.page,
          page_size: result.limit,
          total_items: result.total,
          total_pages: totalPages,
        },
      };
    },

    async getUserDetail(userId) {
      const detail = await repository.findUserDetailById(Number(userId));
      if (!detail || !detail.user) {
        throw ApiError.notFound('User account was not found.');
      }

      const u = detail.user;
      const sub = detail.subscription;
      const agg = detail.aggregates || {};

      return {
        user: {
          id: Number(u.id),
          name: u.name,
          full_name: u.name,
          email: u.email,
          role: String(u.role || ROLES.STUDENT).toUpperCase(),
          account_status: String(u.account_status || ACCOUNT_STATUSES.ACTIVE).toUpperCase(),
          email_verified: Boolean(u.email_verified_at),
          email_verified_at: toIso(u.email_verified_at),
          timezone: u.timezone || 'UTC',
          created_at: toIso(u.created_at),
          updated_at: toIso(u.updated_at),
        },
        subscription: sub
          ? {
              id: Number(sub.id),
              status: String(sub.status || 'FREE').toUpperCase(),
              plan_code: sub.plan_code,
              plan_name: sub.plan_name,
              billing_interval: sub.billing_interval,
              starts_at: toIso(sub.starts_at),
              ends_at: toIso(sub.ends_at),
              cancel_at_period_end: Boolean(sub.cancel_at_period_end),
              cancelled_at: toIso(sub.cancelled_at),
            }
          : {
              status: 'FREE',
              plan_code: 'free',
              plan_name: 'Free',
            },
        // Strictly aggregate counts only — never private student coursework, notes, or AI prompts!
        usage_summary: {
          active_subjects_count: Number(agg.active_subjects_count || 0),
          active_tasks_count: Number(agg.active_tasks_count || 0),
          completed_sessions_count: Number(agg.completed_sessions_count || 0),
          ai_requests_count: Number(agg.ai_requests_count || 0),
        },
        audit_history: (detail.auditHistory || []).map((a) => ({
          id: Number(a.id),
          admin_user_id: Number(a.admin_user_id),
          administrator: a.admin_name || 'Administrator',
          action: a.action,
          reason: a.reason,
          created_at: toIso(a.created_at),
        })),
      };
    },

    async suspendUser(adminUserId, targetUserId, payload = {}) {
      const targetId = Number(targetUserId);
      if (Number(adminUserId) === targetId) {
        throw ApiError.forbidden(
          'Administrators cannot suspend their own account.',
          ERROR_CODES.FORBIDDEN
        );
      }

      const detail = await repository.findUserDetailById(targetId);
      if (!detail || !detail.user) {
        throw ApiError.notFound('User account was not found.');
      }

      if (String(detail.user.role).toUpperCase() === ROLES.ADMIN) {
        throw ApiError.forbidden(
          'Administrator accounts cannot be suspended via learner moderation controls.',
          ERROR_CODES.FORBIDDEN
        );
      }

      if (detail.user.account_status === ACCOUNT_STATUSES.SUSPENDED) {
        throw ApiError.conflict('User account is already suspended.', ERROR_CODES.CONFLICT);
      }

      const now = nowProvider();
      return transactionRunner(async (connection) => {
        await repository.updateUserAccountStatus(targetId, ACCOUNT_STATUSES.SUSPENDED, connection);
        await repository.revokeAllUserSessions(targetId, now, connection);

        const auditEntry = await auditService.recordAuditEvent(
          {
            adminUserId,
            action: 'USER_SUSPENDED',
            targetType: 'user',
            targetId: String(targetId),
            reason: payload.reason,
            metadata: {
              previous_status: detail.user.account_status,
              new_status: ACCOUNT_STATUSES.SUSPENDED,
              category: payload.category || null,
              reference: payload.reference || null,
            },
          },
          connection
        );

        const refreshed = await repository.findUserDetailById(targetId, connection);
        return {
          user: serializeAdminUserRow({
            ...refreshed.user,
            subscription_status: refreshed.subscription?.status || 'FREE',
            plan_code: refreshed.subscription?.plan_code || 'free',
            plan_name: refreshed.subscription?.plan_name || 'Free',
          }),
          audit_log_id: auditEntry?.id ?? null,
        };
      });
    },

    async reactivateUser(adminUserId, targetUserId, payload = {}) {
      const targetId = Number(targetUserId);
      const detail = await repository.findUserDetailById(targetId);
      if (!detail || !detail.user) {
        throw ApiError.notFound('User account was not found.');
      }

      if (detail.user.account_status === ACCOUNT_STATUSES.ACTIVE) {
        throw ApiError.conflict('User account is already active.', ERROR_CODES.CONFLICT);
      }

      return transactionRunner(async (connection) => {
        await repository.updateUserAccountStatus(targetId, ACCOUNT_STATUSES.ACTIVE, connection);

        const auditEntry = await auditService.recordAuditEvent(
          {
            adminUserId,
            action: 'USER_REACTIVATED',
            targetType: 'user',
            targetId: String(targetId),
            reason: payload.reason || 'Administrator reactivated account.',
            metadata: {
              previous_status: detail.user.account_status,
              new_status: ACCOUNT_STATUSES.ACTIVE,
              category: payload.category || null,
              reference: payload.reference || null,
            },
          },
          connection
        );

        const refreshed = await repository.findUserDetailById(targetId, connection);
        return {
          user: serializeAdminUserRow({
            ...refreshed.user,
            subscription_status: refreshed.subscription?.status || 'FREE',
            plan_code: refreshed.subscription?.plan_code || 'free',
            plan_name: refreshed.subscription?.plan_name || 'Free',
          }),
          audit_log_id: auditEntry?.id ?? null,
        };
      });
    },
  };
}

export const userManagementService = createUserManagementService();

export default userManagementService;
