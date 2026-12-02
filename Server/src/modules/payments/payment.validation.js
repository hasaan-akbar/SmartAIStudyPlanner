import { BILLING_CYCLES } from '../../constants/subscriptionPlans.js';
import { isNonEmptyString, validatePaginationQuery } from '../../validators/common.validation.js';

const ALLOWED_CYCLES = Object.values(BILLING_CYCLES);
const ALLOWED_TX_STATUSES = ['PAID', 'PENDING', 'FAILED', 'REFUNDED'];

/**
 * Validation schemas for checkout, billing history, and webhook endpoints (SRS §8.3, BR-10, BR-13).
 */
export const createCheckoutSessionSchema = {
  body(body = {}) {
    const errors = {};
    const planCode = body.plan_code ?? body.planCode;
    const billingCycle = body.billing_cycle ?? body.billingCycle;

    if (!isNonEmptyString(planCode, { min: 2, max: 64 })) {
      errors.plan_code = 'A valid subscription plan_code is required.';
    }
    if (billingCycle !== undefined && !ALLOWED_CYCLES.includes(String(billingCycle).toLowerCase())) {
      errors.billing_cycle = `Billing cycle must be one of: ${ALLOWED_CYCLES.join(', ')}.`;
    }
    return errors;
  },
};

export const listTransactionsQuerySchema = {
  query(query = {}) {
    const { errors, normalized } = validatePaginationQuery(query, { maxLimit: 50 });
    if (query.status !== undefined && !ALLOWED_TX_STATUSES.includes(String(query.status).toUpperCase())) {
      errors.status = `Status filter must be one of: ${ALLOWED_TX_STATUSES.join(', ')}.`;
    }
    return { errors, value: { ...query, ...normalized } };
  },
};

export default {
  createCheckoutSessionSchema,
  listTransactionsQuerySchema,
};
