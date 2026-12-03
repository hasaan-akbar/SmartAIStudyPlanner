import { ERROR_CODES } from '../../constants/errorCodes.js';
import { PLAN_CODES } from '../../constants/subscriptionPlans.js';
import { withTransaction } from '../../database/connection.js';
import { ApiError } from '../../utils/ApiError.js';
import { adminRepository as defaultAdminRepository } from './admin.repository.js';
import { auditLogService as defaultAuditLogService } from './auditLog.service.js';

function toIso(value) {
  if (!value) return null;
  const dt = value instanceof Date ? value : new Date(value);
  return Number.isNaN(dt.getTime()) ? null : dt.toISOString();
}

function serializePlanRow(plan) {
  if (!plan) return null;
  const priceMajor = Number(plan.price ?? 0);
  return {
    id: Number(plan.id),
    code: plan.code,
    plan_code: plan.code,
    name: plan.name,
    price: priceMajor,
    amount_cents: Math.round(priceMajor * 100),
    currency: String(plan.currency || 'USD').toUpperCase(),
    billing_interval: plan.billing_interval,
    billing_cycle: plan.billing_interval,
    is_active: Boolean(plan.is_active),
    status: plan.is_active ? 'active' : 'inactive',
    active_subscribers: Number(plan.active_subscribers || 0),
    created_at: toIso(plan.created_at),
    updated_at: toIso(plan.updated_at),
  };
}

function serializeEntitlementRow(row) {
  return {
    id: Number(row.id),
    plan_id: Number(row.plan_id),
    plan_code: row.plan_code,
    plan_name: row.plan_name,
    feature_key: row.feature_key,
    quota_limit:
      row.quota_limit === null || row.quota_limit === undefined ? null : Number(row.quota_limit),
    quota_period: row.quota_period,
    is_enabled: Boolean(row.is_enabled),
    status: row.is_enabled ? 'Enabled' : 'Disabled',
    updated_at: toIso(row.updated_at),
  };
}

/**
 * Factory creating the Admin Plan Pricing & Feature Quota service (FR-ADMIN-02, BR-15).
 * Pricing updates affect future checkouts only and never retroactively alter settled invoices.
 */
export function createPlanManagementService({
  repository = defaultAdminRepository,
  auditService = defaultAuditLogService,
  transactionRunner = withTransaction,
  nowProvider = () => new Date(),
} = {}) {
  return {
    repository,

    async listPlans() {
      const [plans, auditHistory] = await Promise.all([
        repository.listAllPlans(),
        auditService.listAuditLogs({ page: 1, limit: 20, targetType: 'plan' }),
      ]);

      return {
        plans: plans.map(serializePlanRow),
        history: auditHistory.records,
      };
    },

    async createPlan(adminUserId, payload) {
      const existing = await repository.findPlanByCode(payload.code);
      if (existing) {
        throw ApiError.conflict(
          `A subscription plan with code '${payload.code}' already exists.`,
          ERROR_CODES.CONFLICT
        );
      }

      return transactionRunner(async (connection) => {
        const created = await repository.createPlan(payload, connection);
        const auditEntry = await auditService.recordAuditEvent(
          {
            adminUserId,
            action: 'PLAN_CREATED',
            targetType: 'plan',
            targetId: String(created.id),
            reason: payload.audit_reason,
            metadata: {
              plan_code: created.code,
              price: Number(created.price),
              currency: created.currency,
              billing_interval: created.billing_interval,
              is_active: Boolean(created.is_active),
            },
          },
          connection
        );

        return {
          plan: serializePlanRow(created),
          audit_entry: auditEntry,
        };
      });
    },

    async updatePlan(adminUserId, planId, payload) {
      const targetId = Number(planId);
      const existing = await repository.findPlanById(targetId);
      if (!existing) {
        throw ApiError.notFound('Subscription plan was not found.');
      }

      // Business rule: Free plan must remain active and $0.00
      if (existing.code === PLAN_CODES.FREE && (Number(payload.price) > 0 || !payload.is_active)) {
        throw ApiError.badRequest(
          'The core Free plan must remain active with price 0.00.',
          ERROR_CODES.BAD_REQUEST
        );
      }

      if (payload.code !== existing.code) {
        const codeConflict = await repository.findPlanByCode(payload.code);
        if (codeConflict && Number(codeConflict.id) !== targetId) {
          throw ApiError.conflict(
            `Another plan already uses code '${payload.code}'.`,
            ERROR_CODES.CONFLICT
          );
        }
      }

      return transactionRunner(async (connection) => {
        const updated = await repository.updatePlan(targetId, payload, connection);
        const auditEntry = await auditService.recordAuditEvent(
          {
            adminUserId,
            action: 'PLAN_UPDATED',
            targetType: 'plan',
            targetId: String(targetId),
            reason: payload.audit_reason,
            metadata: {
              plan_code: updated.code,
              previous_price: Number(existing.price),
              new_price: Number(updated.price),
              previous_active: Boolean(existing.is_active),
              new_active: Boolean(updated.is_active),
            },
          },
          connection
        );

        return {
          plan: serializePlanRow(updated),
          audit_entry: auditEntry,
        };
      });
    },

    async getFeaturesAndQuotas() {
      const [rules, auditHistory] = await Promise.all([
        repository.listAllFeatureEntitlements(),
        auditService.listAuditLogs({ page: 1, limit: 20, targetType: 'feature_quota' }),
      ]);

      const latestAudit = auditHistory.records[0] || null;
      const policyVersion = latestAudit ? `v${latestAudit.id}` : 'v1';

      return {
        policy_version: policyVersion,
        rules: rules.map(serializeEntitlementRow),
        audit_log: auditHistory.records,
      };
    },

    async updateFeaturesAndQuotas(adminUserId, payload) {
      const allPlans = await repository.listAllPlans();
      const planByCode = new Map(allPlans.map((p) => [String(p.code).toLowerCase(), p]));

      for (const change of payload.changes) {
        if (!planByCode.has(change.plan_code)) {
          throw ApiError.badRequest(
            `Unknown plan_code '${change.plan_code}' in quota update.`,
            ERROR_CODES.BAD_REQUEST
          );
        }
      }

      return transactionRunner(async (connection) => {
        for (const change of payload.changes) {
          const plan = planByCode.get(change.plan_code);
          await repository.upsertFeatureEntitlement(
            {
              planId: Number(plan.id),
              featureKey: change.feature_key,
              quotaLimit: change.quota_limit,
              quotaPeriod: change.quota_period,
              isEnabled: change.is_enabled,
            },
            connection
          );
        }

        const auditEntry = await auditService.recordAuditEvent(
          {
            adminUserId,
            action: 'FEATURE_QUOTAS_UPDATED',
            targetType: 'feature_quota',
            targetId: `policy_${nowProvider().getTime()}`,
            reason: payload.audit_note,
            metadata: {
              changed_count: payload.changes.length,
              changes: payload.changes,
            },
          },
          connection
        );

        const refreshed = await this.getFeaturesAndQuotas();
        return {
          ...refreshed,
          policy_version: auditEntry ? `v${auditEntry.id}` : refreshed.policy_version,
          audit_entry: auditEntry,
        };
      });
    },
  };
}

export const planManagementService = createPlanManagementService();

export default planManagementService;
