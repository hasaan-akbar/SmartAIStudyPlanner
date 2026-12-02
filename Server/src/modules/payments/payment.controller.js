import { ApiResponse } from '../../utils/ApiResponse.js';
import { asyncHandler } from '../../utils/asyncHandler.js';
import { paymentService } from './payment.service.js';

/**
 * HTTP controller for checkout sessions, billing portal, transaction history, and receipts.
 */
export const paymentController = {
  createCheckoutSession: asyncHandler(async (req, res) => {
    const idempotencyKey =
      req.headers['idempotency-key'] || req.headers['x-idempotency-key'] || req.body?.idempotency_key || null;
    const data = await paymentService.createCheckoutSession(
      req.user.id,
      req.validated?.body ?? req.body,
      idempotencyKey
    );
    return ApiResponse.created(res, data, 'Checkout session initialized.');
  }),

  getCheckoutSession: asyncHandler(async (req, res) => {
    const data = await paymentService.getCheckoutSessionStatus(req.user.id, req.params.sessionId);
    return ApiResponse.ok(res, data, 'Checkout session status retrieved.');
  }),

  createPortalSession: asyncHandler(async (req, res) => {
    const data = await paymentService.createBillingPortalSession(req.user.id);
    return ApiResponse.ok(res, data, 'Billing portal session created.');
  }),

  listTransactions: asyncHandler(async (req, res) => {
    const data = await paymentService.listTransactions(req.user.id, req.validated?.query ?? req.query);
    return ApiResponse.ok(res, data, 'Billing transactions retrieved.');
  }),

  getReceipt: asyncHandler(async (req, res) => {
    const data = await paymentService.getTransactionReceipt(req.user.id, req.params.transactionId);
    return ApiResponse.ok(res, data, 'Receipt URL retrieved.');
  }),
};

export default paymentController;
