import { ApiResponse } from '../../utils/ApiResponse.js';
import { asyncHandler } from '../../utils/asyncHandler.js';
import { paymentService as defaultPaymentService } from './payment.service.js';

/**
 * Factory creating the HTTP controller for checkout sessions, billing portal,
 * transaction history, and invoice receipts.
 */
export function createPaymentController(service = defaultPaymentService) {
  return {
    createCheckoutSession: asyncHandler(async (req, res) => {
      const idempotencyKey =
        req.headers['idempotency-key'] ||
        req.headers['x-idempotency-key'] ||
        req.validated?.body?.idempotencyKey ||
        null;
      const data = await service.createCheckoutSession(
        req.user.id,
        req.validated?.body ?? req.body,
        idempotencyKey
      );
      return ApiResponse.created(res, data, 'Checkout session initialized.');
    }),

    getCheckoutSession: asyncHandler(async (req, res) => {
      const sessionId = req.validated?.params?.sessionId ?? req.params.sessionId;
      const data = await service.getCheckoutSessionStatus(req.user.id, sessionId);
      return ApiResponse.ok(res, data, 'Checkout session status retrieved.');
    }),

    createPortalSession: asyncHandler(async (req, res) => {
      const data = await service.createBillingPortalSession(req.user.id);
      return ApiResponse.ok(res, data, 'Billing portal session created.');
    }),

    listTransactions: asyncHandler(async (req, res) => {
      const data = await service.listTransactions(req.user.id, req.validated?.query ?? req.query);
      return ApiResponse.ok(res, data, 'Billing transactions retrieved.');
    }),

    getReceipt: asyncHandler(async (req, res) => {
      const transactionId = req.validated?.params?.transactionId ?? req.params.transactionId;
      const data = await service.getTransactionReceipt(req.user.id, transactionId);
      return ApiResponse.ok(res, data, 'Receipt URL retrieved.');
    }),
  };
}

export const paymentController = createPaymentController();

export default paymentController;
