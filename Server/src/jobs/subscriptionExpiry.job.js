import { logger } from '../utils/logger.js';

/**
 * Scheduled subscription expiry and grace-period reconciliation job (SRS §8.2, §8.3).
 * Transitions expired Premium subscriptions cleanly back to Free without deleting user data.
 */
export const subscriptionExpiryJob = Object.freeze({
  name: 'subscription.expirySweep',
  intervalMs: 60 * 60 * 1000, // Hourly
  async handler() {
    logger.debug('Subscription expiry sweep job tick (implementation pending)');
    // TODO(phase-subscriptions): Locate `ACTIVE` / `CANCELLED` / `PAST_DUE` subscriptions
    // past `ends_at` (plus grace window) and transition to `EXPIRED` inside a transaction.
  },
});

export default subscriptionExpiryJob;
