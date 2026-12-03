import { ApiResponse } from '../../utils/ApiResponse.js';
import { asyncHandler } from '../../utils/asyncHandler.js';
import { paymentService as defaultPaymentService } from './payment.service.js';

/**
 * Factory creating the dedicated server-to-server payment webhook controller (SRS §8.3, BR-10, BR-13).
 * Expects raw request body bytes so cryptographic HMAC signatures can be verified before JSON parsing.
 */
export function createWebhookController(service = defaultPaymentService) {
  return {
    handlePaymentWebhook: asyncHandler(async (req, res) => {
      const rawBody = Buffer.isBuffer(req.body) ? req.body : JSON.stringify(req.body || {});
      const data = await service.processProviderWebhook(req.params.provider, rawBody, req.headers);
      return ApiResponse.ok(res, data, 'Webhook event acknowledged.');
    }),
  };
}

export const webhookController = createWebhookController();

export default webhookController;
