import express, { Router } from 'express';
import { authenticate, optionalAuthenticate } from '../../middleware/authenticate.js';
import { validateRequest } from '../../middleware/validateRequest.js';
import {
  createSubscriptionController,
  subscriptionController,
} from '../subscriptions/subscription.controller.js';
import { createPaymentController, paymentController } from './payment.controller.js';
import {
  checkoutSessionParamSchema,
  createCheckoutSessionSchema,
  listTransactionsQuerySchema,
  transactionIdParamSchema,
} from './payment.validation.js';
import { createWebhookController, webhookController } from './webhook.controller.js';

/**
 * Factory creating the Billing & Payments Express router (injectable for tests).
 */
export function createPaymentRouter({
  controller = paymentController,
  service = null,
  subController = subscriptionController,
  subService = null,
} = {}) {
  const payCtrl = service ? createPaymentController(service) : controller;
  const sCtrl = subService ? createSubscriptionController(subService) : subController;

  const router = Router();

  // Public plan catalog & authenticated usage endpoints under /billing/*
  router.get('/plans', optionalAuthenticate, sCtrl.listPlans);
  router.get('/usage', authenticate, sCtrl.getUsage);

  // Authenticated checkout, billing portal, and transaction history
  router.post(
    '/checkout-sessions',
    authenticate,
    validateRequest(createCheckoutSessionSchema),
    payCtrl.createCheckoutSession
  );
  router.get(
    '/checkout-sessions/:sessionId',
    authenticate,
    validateRequest(checkoutSessionParamSchema),
    payCtrl.getCheckoutSession
  );
  router.post('/portal-session', authenticate, payCtrl.createPortalSession);
  router.get(
    '/transactions',
    authenticate,
    validateRequest(listTransactionsQuerySchema),
    payCtrl.listTransactions
  );
  router.get(
    '/transactions/:transactionId/receipt',
    authenticate,
    validateRequest(transactionIdParamSchema),
    payCtrl.getReceipt
  );

  return router;
}

/**
 * Factory creating the dedicated raw-body payment webhook router (BR-13).
 */
export function createPaymentWebhookRouter({
  controller = webhookController,
  service = null,
} = {}) {
  const whCtrl = service ? createWebhookController(service) : controller;
  const router = Router();
  router.post(
    '/:provider',
    express.raw({ type: 'application/json' }),
    whCtrl.handlePaymentWebhook
  );
  return router;
}

export const paymentWebhookRouter = createPaymentWebhookRouter();
export const paymentRouter = createPaymentRouter();

export default paymentRouter;
