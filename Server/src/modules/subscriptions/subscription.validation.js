/**
 * Validation schemas for subscription lifecycle endpoints (SRS §8, FR-PLAN-TIER-01).
 */
export const cancelSubscriptionSchema = {
  body(body = {}) {
    const errors = {};
    if (body.reason !== undefined && typeof body.reason === 'string' && body.reason.length > 250) {
      errors.reason = 'Cancellation reason must not exceed 250 characters.';
    }
    if (body.feedback !== undefined && typeof body.feedback === 'string' && body.feedback.length > 1000) {
      errors.feedback = 'Cancellation feedback must not exceed 1000 characters.';
    }
    return errors;
  },
};

export default {
  cancelSubscriptionSchema,
};
