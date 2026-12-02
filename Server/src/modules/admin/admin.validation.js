import { idParamSchema, isNonEmptyString, isValidEmail, validatePaginationQuery } from '../../validators/common.validation.js';

/**
 * Validation schemas for Administration Console endpoints (FR-ADMIN-01..04, BR-15).
 */
export const adminUserIdSchema = idParamSchema('userId');
export const adminPlanIdSchema = idParamSchema('planId');

export const adminLoginSchema = {
  body(body = {}) {
    const errors = {};
    if (!isValidEmail(body.email)) {
      errors.email = 'Please provide a valid administrator email address.';
    }
    if (typeof body.password !== 'string' || body.password.length === 0) {
      errors.password = 'Password is required.';
    }
    return errors;
  },
};

export const adminMfaVerifySchema = {
  body(body = {}) {
    const errors = {};
    if (!isNonEmptyString(body.challengeToken, { min: 10, max: 512 })) {
      errors.challengeToken = 'A valid MFA challenge token is required.';
    }
    if (!isNonEmptyString(body.code, { min: 6, max: 16 })) {
      errors.code = 'A valid verification code is required.';
    }
    return errors;
  },
};

export const suspendUserSchema = {
  params: adminUserIdSchema.params,
  body(body = {}) {
    const errors = {};
    if (!isNonEmptyString(body.reason, { min: 5, max: 300 })) {
      errors.reason = 'A suspension reason (5-300 characters) is mandatory for audit logging (BR-15).';
    }
    return errors;
  },
};

export const adminPlanUpsertSchema = {
  body(body = {}) {
    const errors = {};
    if (!isNonEmptyString(body.name, { min: 2, max: 100 })) {
      errors.name = 'Plan name must be between 2 and 100 characters.';
    }
    if (!isNonEmptyString(body.plan_code ?? body.code, { min: 2, max: 64 })) {
      errors.plan_code = 'Plan code must be between 2 and 64 characters.';
    }
    const amountCents = body.amount_cents ?? body.price;
    if (amountCents === undefined || !Number.isFinite(Number(amountCents)) || Number(amountCents) < 0) {
      errors.amount_cents = 'Plan price must be a non-negative number.';
    }
    return errors;
  },
};

export const adminQuotaUpdateSchema = {
  body(body = {}) {
    const errors = {};
    if (!isNonEmptyString(body.audit_note, { min: 5, max: 300 })) {
      errors.audit_note = 'An audit note (5-300 characters) is required for quota changes (BR-15).';
    }
    if (!Array.isArray(body.changes) || body.changes.length === 0) {
      errors.changes = 'At least one entitlement change entry is required.';
    }
    return errors;
  },
};

export const adminPaginationQuerySchema = {
  query(query = {}) {
    const { errors, normalized } = validatePaginationQuery(query, { maxLimit: 100 });
    return { errors, value: { ...query, ...normalized } };
  },
};

export const adminSystemSettingsSchema = {
  body(body = {}) {
    const errors = {};
    if (!body.settings || typeof body.settings !== 'object') {
      errors.settings = 'Settings payload must be an object.';
    }
    if (!isNonEmptyString(body.audit_reason, { min: 5, max: 300 })) {
      errors.audit_reason = 'An audit reason (5-300 characters) is mandatory for system settings changes.';
    }
    return errors;
  },
};

export default {
  adminUserIdSchema,
  adminPlanIdSchema,
  adminLoginSchema,
  adminMfaVerifySchema,
  suspendUserSchema,
  adminPlanUpsertSchema,
  adminQuotaUpdateSchema,
  adminPaginationQuerySchema,
  adminSystemSettingsSchema,
};
