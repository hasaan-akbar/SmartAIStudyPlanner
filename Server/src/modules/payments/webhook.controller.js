import { ApiResponse } from '../../utils/ApiResponse.js';
import { asyncHandler } from '../../utils/asyncHandler.js';
import { paymentService } from './payment.service.js';

/**
 * Dedicated controller for server-to-server payment provider webhooks (SRS §8.3, BR-10, BR-13).
 * Expects raw request body bytes so cryptographic HMAC signatures can be verified before JSON parsing.
 */
export const webhookController = {
  handlePaymentWebhook: asyncHandler(async (req, res) => {
    const rawBody = Buffer.isBuffer(req.body) ? req.body : JSON.stringify(req.body || {});
    const data = await paymentService.processProviderWebhook(req.params.provider, rawBody, req.headers);
    return ApiResponse.ok(res, data, 'Webhook event acknowledged.');
  }),
};

export default webhookController;
