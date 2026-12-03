import { Router } from 'express';
import { authenticate } from '../../middleware/authenticate.js';
import { validateRequest } from '../../middleware/validateRequest.js';
import { analyticsController, createAnalyticsController } from './analytics.controller.js';
import { progressAnalyticsQuerySchema } from './analytics.validation.js';

/**
 * Factory for the Progress Analytics Express router (injectable controller for tests).
 */
export function createAnalyticsRouter(controller = analyticsController) {
  const router = Router();

  router.use(authenticate);

  router.get('/progress', validateRequest(progressAnalyticsQuerySchema), controller.getProgress);
  router.get('/dashboard-summary', controller.getDashboardSummary);

  return router;
}

export const analyticsRouter = createAnalyticsRouter();

export default analyticsRouter;
