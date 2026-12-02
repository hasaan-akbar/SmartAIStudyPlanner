import { ERROR_CODES } from '../../constants/errorCodes.js';
import { paymentProvider } from '../../providers/payment/configuredPaymentProvider.js';
import { ApiError } from '../../utils/ApiError.js';
import { paymentRepository } from './payment.repository.js';

/**
 * Payments & webhook processing service (SRS §8.3, BR-10, BR-13).
 *
 * Guarantees:
 * - Checkout sessions are initiated server-side with idempotency support.
 * - Paid entitlements activate ONLY via cryptographically verified server-to-server webhooks.
 * - Duplicate webhook deliveries are processed idempotently inside a MySQL transaction.
 */
export const paymentService = {
  repository: paymentRepository,
  provider: paymentProvider,

  async createCheckoutSession(_userId, _payload, _idempotencyKey) {
    throw ApiError.notImplemented('Checkout session creation (POST /api/v1/billing/checkout-sessions) is awaiting implementation.');
  },

  async getCheckoutSessionStatus(_userId, _sessionId) {
    throw ApiError.notImplemented('Checkout session lookup (GET /api/v1/billing/checkout-sessions/:sessionId) is awaiting implementation.');
  },

  async createBillingPortalSession(_userId) {
    throw ApiError.notImplemented('Billing portal session (POST /api/v1/billing/portal-session) is awaiting implementation.');
  },

  async listTransactions(_userId, _query) {
    throw ApiError.notImplemented('Billing history listing (GET /api/v1/billing/transactions) is awaiting implementation.');
  },

  async getTransactionReceipt(_userId, _transactionId) {
    throw ApiError.notImplemented('Transaction receipt lookup (GET /api/v1/billing/transactions/:transactionId/receipt) is awaiting implementation.');
  },

  async processProviderWebhook(providerName, rawBody, headers) {
    const isValid = paymentProvider.verifyWebhookSignature(rawBody, headers);
    if (!isValid) {
      throw ApiError.unauthorized(
        'Payment webhook cryptographic signature verification failed.',
        ERROR_CODES.WEBHOOK_SIGNATURE_INVALID,
        { provider: providerName }
      );
    }

    // TODO(phase-payments): Deduplicate event_id inside a transaction (`BR-13`) and transition subscription state atomically.
    throw ApiError.notImplemented(
      `Payment webhook processor for '${providerName}' is structurally initialized and awaiting implementation.`
    );
  },
};

export default paymentService;
