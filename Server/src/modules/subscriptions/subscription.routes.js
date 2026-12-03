import { Router } from 'express';
import { authenticate, optionalAuthenticate } from '../../middleware/authenticate.js';
import { validateRequest } from '../../middleware/validateRequest.js';
import {
  createSubscriptionController,
  subscriptionController,
} from './subscription.controller.js';
import { cancelSubscriptionSchema } from './subscription.validation.js';

/**
 * Factory creating the Subscriptions Express router (injectable controller/service for tests).
 */
export function createSubscriptionRouter({
  controller = subscriptionController,
  service = null,
} = {}) {
  const ctrl = service ? createSubscriptionController(service) : controller;
  const router = Router();

  // Public plan catalog route (also exposed under /billing/plans)
  router.get('/plans', optionalAuthenticate, ctrl.listPlans);

  // Authenticated learner subscription management
  router.get('/me', authenticate, ctrl.getMine);
  router.get('/usage', authenticate, ctrl.getUsage);
  router.post('/cancel', authenticate, validateRequest(cancelSubscriptionSchema), ctrl.cancel);
  router.post('/resume', authenticate, ctrl.resume);

  return router;
}

export const subscriptionRouter = createSubscriptionRouter();

export default subscriptionRouter;
