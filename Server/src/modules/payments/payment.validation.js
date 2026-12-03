import { BILLING_CYCLES } from '../../constants/subscriptionPlans.js';
import { isNonEmptyString, validatePaginationQuery } from '../../validators/common.validation.js';

const ALLOWED_CYCLES = Object.values(BILLING_CYCLES);
const ALLOWED_TX_STATUSES = Object.freeze(['ALL', 'PAID', 'PENDING', 'FAILED', 'REFUNDED', 'CANCELLED']);

const FORBIDDEN_CHECKOUT_FIELDS = Object.freeze([
  'user_id',
  'userId',
  'amount',
  'amount_cents',
  'amountCents',
  'price',
  'currency',
  'status',
  'payment_status',
  'subscription_status',
  'is_premium',
  'isPremium',
  'card_number',
  'cardNumber',
  'cvv',
  'cvc',
  'pan',
  'card',
]);

/**
 * Validation schemas for checkout, billing history, receipt lookup, and webhooks (SRS §8.3, BR-10, BR-13).
 */
export const createCheckoutSessionSchema = {
  body(body = {}) {
    const errors = {};
    if (!body || typeof body !== 'object' || Array.isArray(body)) {
      return { errors: { body: 'Request body must be a JSON object.' } };
    }

    for (const field of FORBIDDEN_CHECKOUT_FIELDS) {
      if (Object.prototype.hasOwnProperty.call(body, field) && body[field] !== undefined) {
        errors[field] = `Field '${field}' is server-managed or prohibited and cannot be submitted by clients.`;
      }
    }

    const planCodeRaw = body.plan_code ?? body.planCode;
    const billingCycleRaw = body.billing_cycle ?? body.billingCycle;

    if (planCodeRaw === undefined && billingCycleRaw === undefined) {
      errors.plan_code = 'A valid subscription plan_code or billing_cycle is required.';
    }

    let planCode = null;
    if (planCodeRaw !== undefined) {
      if (!isNonEmptyString(planCodeRaw, { min: 2, max: 64 })) {
        errors.plan_code = 'plan_code must be a non-empty string up to 64 characters.';
      } else {
        planCode = String(planCodeRaw).trim().toLowerCase();
      }
    }

    let billingCycle = null;
    if (billingCycleRaw !== undefined) {
      const normalizedCycle = String(billingCycleRaw).trim().toLowerCase();
      if (!ALLOWED_CYCLES.includes(normalizedCycle)) {
        errors.billing_cycle = `billing_cycle must be one of: ${ALLOWED_CYCLES.join(', ')}.`;
      } else {
        billingCycle = normalizedCycle;
      }
    }

    let idempotencyKey = null;
    const rawIdemp = body.idempotency_key ?? body.idempotencyKey;
    if (rawIdemp !== undefined && rawIdemp !== null && String(rawIdemp).trim() !== '') {
      const key = String(rawIdemp).trim();
      if (key.length > 128) {
        errors.idempotency_key = 'idempotency_key must not exceed 128 characters.';
      } else {
        idempotencyKey = key;
      }
    }

    return {
      errors,
      value: {
        planCode,
        billingCycle,
        idempotencyKey,
      },
    };
  },
};

export const checkoutSessionParamSchema = {
  params(params = {}) {
    const errors = {};
    const sessionId = String(params.sessionId ?? '').trim();
    if (!sessionId || sessionId.length > 160 || !/^[A-Za-z0-9_.:-]+$/.test(sessionId)) {
      errors.sessionId = 'A valid checkout session identifier is required.';
    }
    return {
      errors,
      value: { sessionId },
    };
  },
};

export const transactionIdParamSchema = {
  params(params = {}) {
    const errors = {};
    const transactionId = String(params.transactionId ?? '').trim();
    if (!transactionId || transactionId.length > 160 || !/^[A-Za-z0-9_.:-]+$/.test(transactionId)) {
      errors.transactionId = 'A valid transaction identifier is required.';
    }
    return {
      errors,
      value: { transactionId },
    };
  },
};

export const listTransactionsQuerySchema = {
  query(query = {}) {
    const { errors, normalized } = validatePaginationQuery(query, {
      defaultLimit: 10,
      maxLimit: 50,
    });

    let status = 'ALL';
    if (query.status !== undefined && String(query.status).trim() !== '') {
      const normalizedStatus = String(query.status).trim().toUpperCase();
      if (!ALLOWED_TX_STATUSES.includes(normalizedStatus)) {
        errors.status = `status filter must be one of: ${ALLOWED_TX_STATUSES.join(', ')}.`;
      } else {
        status = normalizedStatus;
      }
    }

    return {
      errors,
      value: {
        page: normalized.page,
        limit: normalized.limit,
        status,
      },
    };
  },
};

export default {
  createCheckoutSessionSchema,
  checkoutSessionParamSchema,
  transactionIdParamSchema,
  listTransactionsQuerySchema,
};
