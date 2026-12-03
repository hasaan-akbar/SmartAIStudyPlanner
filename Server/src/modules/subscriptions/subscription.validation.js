/**
 * Validation schemas for subscription lifecycle endpoints (SRS §8, FR-PLAN-TIER-01).
 */
const FORBIDDEN_FIELDS = Object.freeze([
  'user_id',
  'userId',
  'status',
  'plan_id',
  'planId',
  'is_premium',
  'isPremium',
]);

export const cancelSubscriptionSchema = {
  body(body = {}) {
    const errors = {};
    if (body !== undefined && body !== null && (typeof body !== 'object' || Array.isArray(body))) {
      return { errors: { body: 'Request body must be a JSON object.' } };
    }
    const safeBody = body || {};

    for (const field of FORBIDDEN_FIELDS) {
      if (Object.prototype.hasOwnProperty.call(safeBody, field) && safeBody[field] !== undefined) {
        errors[field] = `Field '${field}' is server-managed and cannot be supplied by clients.`;
      }
    }

    let reason = null;
    if (safeBody.reason !== undefined && safeBody.reason !== null) {
      if (typeof safeBody.reason !== 'string' || safeBody.reason.trim().length > 250) {
        errors.reason = 'Cancellation reason must be a string up to 250 characters.';
      } else {
        reason = safeBody.reason.trim() || null;
      }
    }

    let feedback = null;
    if (safeBody.feedback !== undefined && safeBody.feedback !== null) {
      if (typeof safeBody.feedback !== 'string' || safeBody.feedback.trim().length > 1000) {
        errors.feedback = 'Cancellation feedback must be a string up to 1000 characters.';
      } else {
        feedback = safeBody.feedback.trim() || null;
      }
    }

    return {
      errors,
      value: { reason, feedback },
    };
  },
};

export default {
  cancelSubscriptionSchema,
};
