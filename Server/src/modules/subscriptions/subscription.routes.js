import { Router } from 'express';
import { authenticate, optionalAuthenticate } from '../../middleware/authenticate.js';
import { validateRequest } from '../../middleware/validateRequest.js';
import { subscriptionController } from './subscription.controller.js';
import { cancelSubscriptionSchema } from './subscription.validation.js';

const router = Router();

// Public plan catalog route (also exposed under /billing/plans)
router.get('/plans', optionalAuthenticate, subscriptionController.listPlans);

// Authenticated learner subscription management
router.get('/me', authenticate, subscriptionController.getMine);
router.get('/usage', authenticate, subscriptionController.getUsage);
router.post('/cancel', authenticate, validateRequest(cancelSubscriptionSchema), subscriptionController.cancel);
router.post('/resume', authenticate, subscriptionController.resume);

export default router;
