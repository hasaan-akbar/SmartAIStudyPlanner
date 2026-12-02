import { ApiError } from '../../utils/ApiError.js';

/**
 * Provider-independent payment gateway contract (SRS §8.3, BR-10, BR-13, SRS §15).
 *
 * Security & compliance rules:
 * - Never collect, process, or store raw payment card numbers or CVV values.
 * - Checkout sessions must be created server-side.
 * - Paid entitlements activate ONLY after cryptographically verified server-to-server webhooks.
 */
export class PaymentProviderInterface {
  constructor({ providerName = 'unconfigured' } = {}) {
    this.providerName = providerName;
  }

  async createCheckoutSession(_params) {
    throw ApiError.notImplemented(
      `PaymentProviderInterface.createCheckoutSession is not implemented for '${this.providerName}'.`
    );
  }

  async retrieveCheckoutSession(_sessionId) {
    throw ApiError.notImplemented(
      `PaymentProviderInterface.retrieveCheckoutSession is not implemented for '${this.providerName}'.`
    );
  }

  async createBillingPortalSession(_params) {
    throw ApiError.notImplemented(
      `PaymentProviderInterface.createBillingPortalSession is not implemented for '${this.providerName}'.`
    );
  }

  async cancelSubscription(_providerReference, _options) {
    throw ApiError.notImplemented(
      `PaymentProviderInterface.cancelSubscription is not implemented for '${this.providerName}'.`
    );
  }

  /**
   * Cryptographically verifies the webhook signature against the raw HTTP request payload.
   * @param {Buffer | string} _rawBody
   * @param {Record<string, string | string[] | undefined>} _headers
   * @returns {boolean}
   */
  verifyWebhookSignature(_rawBody, _headers) {
    throw ApiError.notImplemented(
      `PaymentProviderInterface.verifyWebhookSignature is not implemented for '${this.providerName}'.`
    );
  }

  parseWebhookEvent(_rawBody) {
    throw ApiError.notImplemented(
      `PaymentProviderInterface.parseWebhookEvent is not implemented for '${this.providerName}'.`
    );
  }
}

export default PaymentProviderInterface;
