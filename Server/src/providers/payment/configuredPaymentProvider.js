import crypto from 'node:crypto';
import { env } from '../../config/environment.js';
import { ERROR_CODES } from '../../constants/errorCodes.js';
import { ApiError } from '../../utils/ApiError.js';
import { timingSafeCompare } from '../../utils/tokenUtils.js';
import { PaymentProviderInterface } from './paymentProvider.interface.js';

/**
 * Configured payment gateway adapter (SRS §8.3, BR-10, BR-13).
 *
 * Isolates gateway selection (pending SRS Appendix B stakeholder confirmation)
 * behind a clean provider interface.
 */
export class ConfiguredPaymentProvider extends PaymentProviderInterface {
  constructor(config = env.payment) {
    super({ providerName: config.provider || 'unconfigured' });
    this.config = config;
  }

  isConfigured() {
    return (
      Boolean(this.providerName) &&
      this.providerName !== 'unconfigured' &&
      !this.providerName.startsWith('your_') &&
      Boolean(this.config.secretKey) &&
      !this.config.secretKey.startsWith('your_')
    );
  }

  /**
   * Verifies HMAC-SHA256 webhook signatures in constant time when a webhook secret is configured.
   * @param {Buffer | string} rawBody
   * @param {Record<string, string | string[] | undefined>} headers
   * @returns {boolean}
   */
  verifyWebhookSignature(rawBody, headers = {}) {
    if (!this.config.webhookSecret || this.config.webhookSecret.startsWith('your_')) {
      return false;
    }

    const providedSignature = String(
      headers['x-webhook-signature'] || headers['stripe-signature'] || ''
    ).trim();

    if (!providedSignature) {
      return false;
    }

    const expectedSignature = crypto
      .createHmac('sha256', this.config.webhookSecret)
      .update(rawBody)
      .digest('hex');

    return timingSafeCompare(expectedSignature, providedSignature);
  }

  async createCheckoutSession(_params) {
    if (!this.isConfigured()) {
      throw ApiError.serviceUnavailable(
        'Payment provider is not configured yet.',
        ERROR_CODES.PAYMENT_PROVIDER_ERROR,
        { provider: this.providerName }
      );
    }

    // TODO(phase-payments): Delegate checkout creation to selected payment gateway SDK.
    throw ApiError.notImplemented(
      `Checkout session creation for provider '${this.providerName}' is awaiting implementation.`
    );
  }

  async retrieveCheckoutSession(_sessionId) {
    throw ApiError.notImplemented(
      `Checkout session verification for provider '${this.providerName}' is awaiting implementation.`
    );
  }

  async createBillingPortalSession(_params) {
    throw ApiError.notImplemented(
      `Billing portal session creation for provider '${this.providerName}' is awaiting implementation.`
    );
  }

  async cancelSubscription(_providerReference, _options) {
    throw ApiError.notImplemented(
      `Subscription cancellation via provider '${this.providerName}' is awaiting implementation.`
    );
  }
}

export const paymentProvider = new ConfiguredPaymentProvider();

export default paymentProvider;
