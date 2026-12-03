import { BILLING_CYCLES, QUOTA_PERIODS } from '../../constants/subscriptionPlans.js';
import { isValidIanaTimezone } from '../../utils/dateUtils.js';
import {
  idParamSchema,
  isNonEmptyString,
  isValidEmail,
  validatePaginationQuery,
} from '../../validators/common.validation.js';

export const ALLOWED_DASHBOARD_RANGES = Object.freeze(['7d', '30d', '90d']);
export const ALLOWED_AI_LOG_RANGES = Object.freeze(['24h', '7d', '30d', '90d', 'all']);
export const ALLOWED_SUPPORT_STATUSES = Object.freeze(['OPEN', 'IN_PROGRESS', 'RESOLVED']);
export const ALLOWED_SUPPORT_CATEGORIES = Object.freeze([
  'account',
  'planner',
  'subjects',
  'subscription',
  'technical',
  'general',
]);
export const ALLOWED_SYSTEM_SETTING_KEYS = Object.freeze([
  'platform_name',
  'support_email',
  'system_timezone',
  'maintenance_mode',
  'ai_plan_generation_enabled',
  'ai_study_assistant_enabled',
  'public_registration_enabled',
  'ai_timeout_ms',
  'audit_retention_days',
  'admin_mfa_policy',
]);

const ALLOWED_BILLING_CYCLES = Object.values(BILLING_CYCLES);
const ALLOWED_QUOTA_PERIODS = [...Object.values(QUOTA_PERIODS), 'unlimited', 'none'];
const SAFE_KEY_REGEX = /^[A-Za-z0-9_.:-]+$/;

function isSafeStringId(value, maxLen = 128) {
  const s = String(value ?? '').trim();
  return s.length >= 1 && s.length <= maxLen && SAFE_KEY_REGEX.test(s);
}

/**
 * Validation schemas for Administration Console endpoints (FR-ADMIN-01..04, BR-15).
 */
export const adminUserIdSchema = idParamSchema('userId');
export const adminPlanIdSchema = idParamSchema('planId');
export const adminTicketIdSchema = idParamSchema('ticketId');
export const adminAuditIdSchema = idParamSchema('auditId');

export const adminStringIdParamSchema = (paramName) => ({
  params(params = {}) {
    const errors = {};
    const val = String(params[paramName] ?? '').trim();
    if (!isSafeStringId(val, 160)) {
      errors[paramName] = `${paramName} must be a valid identifier.`;
    }
    return { errors, value: { [paramName]: val } };
  },
});

export const adminLoginSchema = {
  body(body = {}) {
    const errors = {};
    if (!body || typeof body !== 'object' || Array.isArray(body)) {
      return { errors: { body: 'Request body must be a JSON object.' } };
    }
    if (!isValidEmail(body.email)) {
      errors.email = 'Please provide a valid administrator email address.';
    }
    if (typeof body.password !== 'string' || body.password.length === 0) {
      errors.password = 'Password is required.';
    }
    return {
      errors,
      value: {
        email: typeof body.email === 'string' ? body.email.trim().toLowerCase() : '',
        password: typeof body.password === 'string' ? body.password : '',
      },
    };
  },
};

export const adminMfaVerifySchema = {
  body(body = {}) {
    const errors = {};
    if (!body || typeof body !== 'object' || Array.isArray(body)) {
      return { errors: { body: 'Request body must be a JSON object.' } };
    }
    if (!isNonEmptyString(body.challengeToken, { min: 10, max: 512 })) {
      errors.challengeToken = 'A valid MFA challenge token is required.';
    }
    if (!isNonEmptyString(body.code, { min: 6, max: 16 })) {
      errors.code = 'A valid verification code is required.';
    }
    return {
      errors,
      value: {
        challengeToken: typeof body.challengeToken === 'string' ? body.challengeToken.trim() : '',
        code: typeof body.code === 'string' ? body.code.trim() : '',
        method: body.method === 'backup_code' ? 'backup_code' : 'totp',
      },
    };
  },
};

export const adminDashboardQuerySchema = {
  query(query = {}) {
    const errors = {};
    const range = String(query.range ?? '7d').trim().toLowerCase();
    if (!ALLOWED_DASHBOARD_RANGES.includes(range)) {
      errors.range = `range must be one of: ${ALLOWED_DASHBOARD_RANGES.join(', ')}.`;
    }
    return { errors, value: { range } };
  },
};

export const suspendUserSchema = {
  params: adminUserIdSchema.params,
  body(body = {}) {
    const errors = {};
    if (!body || typeof body !== 'object' || Array.isArray(body)) {
      return { errors: { body: 'Request body must be a JSON object.' } };
    }
    if (!isNonEmptyString(body.reason, { min: 5, max: 300 })) {
      errors.reason = 'A suspension reason (5-300 characters) is mandatory for audit logging (BR-15).';
    }
    const category =
      typeof body.category === 'string' ? body.category.trim().slice(0, 100) || null : null;
    const reference =
      typeof body.reference === 'string' ? body.reference.trim().slice(0, 64) || null : null;

    return {
      errors,
      value: {
        reason: typeof body.reason === 'string' ? body.reason.trim() : '',
        category,
        reference,
      },
    };
  },
};

export const reactivateUserSchema = {
  params: adminUserIdSchema.params,
  body(body = {}) {
    const errors = {};
    const safeBody = body && typeof body === 'object' && !Array.isArray(body) ? body : {};
    const reasonRaw = typeof safeBody.reason === 'string' ? safeBody.reason.trim() : '';
    if (reasonRaw && (reasonRaw.length < 5 || reasonRaw.length > 300)) {
      errors.reason = 'Reactivation reason must be between 5 and 300 characters when provided.';
    }
    return {
      errors,
      value: {
        reason: reasonRaw || 'Administrator reactivated account after verification review.',
        category: typeof safeBody.category === 'string' ? safeBody.category.trim().slice(0, 100) || null : null,
        reference: typeof safeBody.reference === 'string' ? safeBody.reference.trim().slice(0, 64) || null : null,
      },
    };
  },
};

export const adminPlanUpsertSchema = {
  body(body = {}) {
    const errors = {};
    if (!body || typeof body !== 'object' || Array.isArray(body)) {
      return { errors: { body: 'Request body must be a JSON object.' } };
    }

    if (!isNonEmptyString(body.name, { min: 2, max: 100 })) {
      errors.name = 'Plan name must be between 2 and 100 characters.';
    }

    const rawCode = body.plan_code ?? body.planCode ?? body.code;
    if (!isNonEmptyString(rawCode, { min: 2, max: 64 })) {
      errors.plan_code = 'Plan code must be between 2 and 64 characters.';
    }

    const rawAmountCents = body.amount_cents ?? body.amountCents;
    const rawPrice = body.price;
    let price = null;
    if (rawAmountCents !== undefined && rawAmountCents !== null && rawAmountCents !== '') {
      const cents = Number(rawAmountCents);
      if (!Number.isFinite(cents) || cents < 0 || cents > 100_000_000) {
        errors.amount_cents = 'amount_cents must be a non-negative finite number.';
      } else {
        price = Math.round(cents) / 100;
      }
    } else if (rawPrice !== undefined && rawPrice !== null && rawPrice !== '') {
      const p = Number(rawPrice);
      if (!Number.isFinite(p) || p < 0 || p > 1_000_000) {
        errors.price = 'price must be a non-negative finite number.';
      } else {
        price = Math.round(p * 100) / 100;
      }
    } else {
      errors.amount_cents = 'Plan price or amount_cents is required.';
    }

    const currency = String(body.currency ?? 'USD').trim().toUpperCase();
    if (!/^[A-Z]{3}$/.test(currency)) {
      errors.currency = 'currency must be a 3-letter ISO currency code (e.g., USD).';
    }

    const rawInterval = String(
      body.billing_interval ?? body.billingInterval ?? body.billing_cycle ?? body.billingCycle ?? 'monthly'
    )
      .trim()
      .toLowerCase();
    if (!ALLOWED_BILLING_CYCLES.includes(rawInterval)) {
      errors.billing_interval = `billing_interval must be one of: ${ALLOWED_BILLING_CYCLES.join(', ')}.`;
    }

    const isActive =
      body.is_active !== undefined
        ? Boolean(body.is_active)
        : body.isActive !== undefined
          ? Boolean(body.isActive)
          : body.status !== undefined
            ? String(body.status).trim().toLowerCase() !== 'inactive'
            : true;

    const rawReason = String(
      body.audit_reason ?? body.auditReason ?? body.reason ?? body.audit_note ?? ''
    ).trim();
    if (rawReason && (rawReason.length < 5 || rawReason.length > 300)) {
      errors.audit_reason = 'Audit reason must be between 5 and 300 characters.';
    }

    return {
      errors,
      value: {
        code: typeof rawCode === 'string' ? rawCode.trim().toLowerCase() : '',
        name: typeof body.name === 'string' ? body.name.trim() : '',
        price,
        currency,
        billing_interval: rawInterval,
        is_active: isActive,
        audit_reason: rawReason || 'Administrator updated subscription plan configuration.',
      },
    };
  },
};

export const adminQuotaUpdateSchema = {
  body(body = {}) {
    const errors = {};
    if (!body || typeof body !== 'object' || Array.isArray(body)) {
      return { errors: { body: 'Request body must be a JSON object.' } };
    }

    const auditNote = String(body.audit_note ?? body.auditNote ?? '').trim();
    if (auditNote.length < 5 || auditNote.length > 300) {
      errors.audit_note = 'An audit note (5-300 characters) is required for quota changes (BR-15).';
    }

    if (!Array.isArray(body.changes) || body.changes.length === 0 || body.changes.length > 50) {
      errors.changes = 'Provide between 1 and 50 entitlement change entries.';
      return { errors };
    }

    const normalizedChanges = [];
    body.changes.forEach((change, idx) => {
      if (!change || typeof change !== 'object') {
        errors[`changes[${idx}]`] = 'Each change entry must be an object.';
        return;
      }

      const featureKey = String(change.feature_key ?? change.featureKey ?? '').trim();
      const planCode = String(change.plan_code ?? change.planCode ?? '').trim().toLowerCase();
      if (!isSafeStringId(featureKey, 80)) {
        errors[`changes[${idx}].feature_key`] = 'Valid feature_key is required.';
      }
      if (!isSafeStringId(planCode, 64)) {
        errors[`changes[${idx}].plan_code`] = 'Valid plan_code is required.';
      }

      const rawEnabled =
        change.is_enabled !== undefined
          ? change.is_enabled
          : change.isEnabled !== undefined
            ? change.isEnabled
            : change.status !== undefined
              ? String(change.status).trim().toLowerCase() !== 'disabled'
              : true;

      const rawPeriod = String(
        change.quota_period ?? change.quotaPeriod ?? change.period ?? 'monthly'
      )
        .trim()
        .toLowerCase();
      if (!ALLOWED_QUOTA_PERIODS.includes(rawPeriod)) {
        errors[`changes[${idx}].quota_period`] = `quota_period must be one of: ${ALLOWED_QUOTA_PERIODS.join(', ')}.`;
      }

      const rawLimit = change.quota_limit ?? change.quotaLimit ?? change.limit;
      let quotaLimit = null;
      if (
        rawLimit !== null &&
        rawLimit !== undefined &&
        String(rawLimit).trim() !== '' &&
        String(rawLimit).trim().toLowerCase() !== 'unlimited'
      ) {
        const num = Number(rawLimit);
        if (!Number.isInteger(num) || num < 0 || num > 1_000_000) {
          errors[`changes[${idx}].quota_limit`] = 'quota_limit must be null/unlimited or an integer between 0 and 1,000,000.';
        } else {
          quotaLimit = num;
        }
      }

      const dbPeriod = ['daily', 'weekly', 'monthly', 'lifetime'].includes(rawPeriod)
        ? rawPeriod
        : 'monthly';

      normalizedChanges.push({
        feature_key: featureKey,
        plan_code: planCode,
        is_enabled: Boolean(rawEnabled),
        quota_limit: Boolean(rawEnabled) ? quotaLimit : 0,
        quota_period: dbPeriod,
      });
    });

    return {
      errors,
      value: {
        audit_note: auditNote,
        base_policy_version:
          typeof body.base_policy_version === 'string' ? body.base_policy_version.trim() : null,
        changes: normalizedChanges,
      },
    };
  },
};

export const adminReconcilePaymentSchema = {
  params: adminStringIdParamSchema('transactionId').params,
  body(body = {}) {
    const errors = {};
    if (!body || typeof body !== 'object' || Array.isArray(body)) {
      return { errors: { body: 'Request body must be a JSON object.' } };
    }
    const auditNote = String(body.audit_note ?? body.auditNote ?? body.reason ?? '').trim();
    if (auditNote.length < 5 || auditNote.length > 300) {
      errors.audit_note = 'An audit note (5-300 characters) is required for payment reconciliation.';
    }
    // Reject any attempt to force-approve or override payment status manually
    if (body.force_paid !== undefined || body.status !== undefined || body.override_status !== undefined) {
      errors.action = 'Manual payment status overrides are prohibited; only provider-verified reconciliation is permitted.';
    }
    return {
      errors,
      value: {
        action: String(body.action || 'reconcile_with_provider').trim(),
        audit_note: auditNote,
      },
    };
  },
};

export const adminUpdateSupportSchema = {
  params: adminTicketIdSchema.params,
  body(body = {}) {
    const errors = {};
    if (!body || typeof body !== 'object' || Array.isArray(body)) {
      return { errors: { body: 'Request body must be a JSON object.' } };
    }

    let status = undefined;
    if (body.status !== undefined) {
      const normalized = String(body.status).trim().toUpperCase().replace(/[\s-]+/g, '_');
      if (!ALLOWED_SUPPORT_STATUSES.includes(normalized)) {
        errors.status = `status must be one of: ${ALLOWED_SUPPORT_STATUSES.join(', ')}.`;
      } else {
        status = normalized;
      }
    }

    let assignedAdminId = undefined;
    const rawAssigned = body.assigned_admin_id ?? body.assignedAdminId;
    if (rawAssigned !== undefined) {
      if (rawAssigned === null || rawAssigned === '') {
        assignedAdminId = null;
      } else if (/^\d+$/.test(String(rawAssigned)) && Number(rawAssigned) > 0) {
        assignedAdminId = Number(rawAssigned);
      } else {
        errors.assigned_admin_id = 'assigned_admin_id must be a positive numeric ID or null.';
      }
    }

    const rawNote = body.internal_note ?? body.internalNote ?? body.triage_note ?? body.triageNote;
    let internalNote = undefined;
    if (rawNote !== undefined) {
      if (typeof rawNote !== 'string' || rawNote.trim().length < 5 || rawNote.trim().length > 1000) {
        errors.internal_note = 'Triage note must be between 5 and 1000 characters.';
      } else {
        internalNote = rawNote.trim();
      }
    }

    if (status === undefined && assignedAdminId === undefined && internalNote === undefined) {
      errors.body = 'Provide at least one field (status, assigned_admin_id, or internal_note) to update.';
    }

    return {
      errors,
      value: {
        status,
        assigned_admin_id: assignedAdminId,
        internal_note: internalNote,
      },
    };
  },
};

export const adminPaginationQuerySchema = {
  query(query = {}) {
    const { errors, normalized } = validatePaginationQuery(query, {
      defaultLimit: 10,
      maxLimit: 100,
    });

    const search = typeof query.search === 'string' ? query.search.trim().slice(0, 120) : '';
    const status = typeof query.status === 'string' ? query.status.trim() : '';
    const subscription = typeof query.subscription === 'string' ? query.subscription.trim() : '';
    const paymentStatus = typeof query.payment_status === 'string' ? query.payment_status.trim() : '';
    const webhookStatus = typeof query.webhook_status === 'string' ? query.webhook_status.trim() : '';
    const provider = typeof query.provider === 'string' ? query.provider.trim() : '';
    const range = typeof query.range === 'string' ? query.range.trim().toLowerCase() : 'all';
    const failureCategory =
      typeof query.failure_category === 'string' ? query.failure_category.trim() : '';
    const targetType = typeof query.target_type === 'string' ? query.target_type.trim() : '';
    const actor = typeof query.actor === 'string' ? query.actor.trim() : '';
    const category = typeof query.category === 'string' ? query.category.trim().toLowerCase() : '';

    return {
      errors,
      value: {
        page: normalized.page,
        limit: normalized.limit,
        search,
        status,
        subscription,
        paymentStatus,
        webhookStatus,
        provider,
        range,
        failureCategory,
        targetType,
        actor,
        category,
      },
    };
  },
};

export const adminSystemSettingsSchema = {
  body(body = {}) {
    const errors = {};
    if (!body || typeof body !== 'object' || Array.isArray(body)) {
      return { errors: { body: 'Request body must be a JSON object.' } };
    }
    if (!body.settings || typeof body.settings !== 'object' || Array.isArray(body.settings)) {
      errors.settings = 'Settings payload must be a JSON object.';
      return { errors };
    }

    const auditReason = String(body.audit_reason ?? body.auditReason ?? '').trim();
    if (auditReason.length < 5 || auditReason.length > 300) {
      errors.audit_reason = 'An audit reason (5-300 characters) is mandatory for system settings changes.';
    }

    // Strict whitelist: reject any unknown key or infrastructure secret/env key!
    const normalizedSettings = {};
    for (const [key, val] of Object.entries(body.settings)) {
      if (!ALLOWED_SYSTEM_SETTING_KEYS.includes(key)) {
        errors[`settings.${key}`] = `Setting '${key}' is not an editable application setting.`;
        continue;
      }

      if (key === 'platform_name') {
        if (!isNonEmptyString(val, { min: 3, max: 80 })) {
          errors['settings.platform_name'] = 'platform_name must be between 3 and 80 characters.';
        } else {
          normalizedSettings.platform_name = String(val).trim();
        }
      } else if (key === 'support_email') {
        if (!isValidEmail(val)) {
          errors['settings.support_email'] = 'support_email must be a valid email address.';
        } else {
          normalizedSettings.support_email = String(val).trim().toLowerCase();
        }
      } else if (key === 'system_timezone') {
        if (!isValidIanaTimezone(String(val || ''))) {
          errors['settings.system_timezone'] = 'system_timezone must be a valid IANA timezone.';
        } else {
          normalizedSettings.system_timezone = String(val).trim();
        }
      } else if (key === 'maintenance_mode') {
        const lower = String(val ?? '').trim().toLowerCase();
        if (val === true || lower === 'enabled') normalizedSettings.maintenance_mode = 'Enabled';
        else if (val === false || lower === 'disabled') normalizedSettings.maintenance_mode = 'Disabled';
        else errors['settings.maintenance_mode'] = "maintenance_mode must be 'Enabled' or 'Disabled'.";
      } else if (
        key === 'ai_plan_generation_enabled' ||
        key === 'ai_study_assistant_enabled' ||
        key === 'public_registration_enabled'
      ) {
        if (typeof val !== 'boolean') {
          errors[`settings.${key}`] = `${key} must be a boolean.`;
        } else {
          normalizedSettings[key] = val;
        }
      } else if (key === 'ai_timeout_ms') {
        const num = Number(val);
        if (!Number.isInteger(num) || num < 3000 || num > 60000) {
          errors['settings.ai_timeout_ms'] = 'ai_timeout_ms must be an integer between 3000 and 60000.';
        } else {
          normalizedSettings.ai_timeout_ms = num;
        }
      } else if (key === 'audit_retention_days') {
        const num = Number(val);
        if (!Number.isInteger(num) || num < 90 || num > 3650) {
          errors['settings.audit_retention_days'] = 'audit_retention_days must be an integer between 90 and 3650.';
        } else {
          normalizedSettings.audit_retention_days = num;
        }
      } else if (key === 'admin_mfa_policy') {
        const str = String(val ?? '').trim();
        if (!['Enforced', 'Hardware'].includes(str)) {
          errors['settings.admin_mfa_policy'] = "admin_mfa_policy must be 'Enforced' or 'Hardware'.";
        } else {
          normalizedSettings.admin_mfa_policy = str;
        }
      }
    }

    if (Object.keys(normalizedSettings).length === 0 && Object.keys(errors).length === 0) {
      errors.settings = 'Provide at least one editable system setting.';
    }

    return {
      errors,
      value: {
        settings: normalizedSettings,
        audit_reason: auditReason,
        high_impact_confirmed: Boolean(body.high_impact_confirmed),
      },
    };
  },
};

export default {
  ALLOWED_DASHBOARD_RANGES,
  ALLOWED_AI_LOG_RANGES,
  ALLOWED_SUPPORT_STATUSES,
  ALLOWED_SUPPORT_CATEGORIES,
  ALLOWED_SYSTEM_SETTING_KEYS,
  adminUserIdSchema,
  adminPlanIdSchema,
  adminTicketIdSchema,
  adminAuditIdSchema,
  adminStringIdParamSchema,
  adminLoginSchema,
  adminMfaVerifySchema,
  adminDashboardQuerySchema,
  suspendUserSchema,
  reactivateUserSchema,
  adminPlanUpsertSchema,
  adminQuotaUpdateSchema,
  adminReconcilePaymentSchema,
  adminUpdateSupportSchema,
  adminPaginationQuerySchema,
  adminSystemSettingsSchema,
};
