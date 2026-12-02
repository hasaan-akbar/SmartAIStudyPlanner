import express, { Router } from 'express';
import { authenticate, optionalAuthenticate } from '../../middleware/authenticate.js';
import { validateRequest } from '../../middleware/validateRequest.js';
import { subscriptionController } from '../subscriptions/subscription.controller.js';
import { paymentController } from './payment.controller.js';
import {
  createCheckoutSessionSchema,
  listTransactionsQuerySchema,
} from './payment.validation.js';
import { webhookController } from './webhook.controller.js';

const router = Router();

// Public plan catalog & authenticated usage endpoints under /billing/*
router.get('/plans', optionalAuthenticate, subscriptionController.listPlans);
router.get('/usage', authenticate, subscriptionController.getUsage);

// Authenticated checkout, billing portal, and transaction history
router.post(
  '/checkout-sessions',
  authenticate,
  validateRequest(createCheckoutSessionSchema),
  paymentController.createCheckoutSession
);
router.get('/checkout-sessions/:sessionId', authenticate, paymentController.getCheckoutSession);
router.post('/portal-session', authenticate, paymentController.createPortalSession);
router.get(
  '/transactions',
  authenticate,
  validateRequest(listTransactionsQuerySchema),
  paymentController.listTransactions
);
router.get('/transactions/:transactionId/receipt', authenticate, paymentController.getReceipt);

// Dedicated webhook router using raw body parsing for HMAC signature verification (BR-13)
export const paymentWebhookRouter = Router();
paymentWebhookRouter.post(
  '/:provider',
  express.raw({ type: 'application/json' }),
  webhookController.handlePaymentWebhook
);

export default router;
