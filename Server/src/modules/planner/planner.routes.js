import { Router } from 'express';
import { ERROR_CODES } from '../../constants/errorCodes.js';
import { FEATURE_KEYS } from '../../constants/subscriptionPlans.js';
import { authenticate } from '../../middleware/authenticate.js';
import { checkEntitlement } from '../../middleware/checkEntitlement.js';
import { aiRateLimiter } from '../../middleware/rateLimiter.js';
import { validateRequest } from '../../middleware/validateRequest.js';
import {
  createPlannerController,
  plannerController as defaultPlannerController,
} from './planner.controller.js';
import {
  generatePlanSchema,
  jobIdSchema,
  listPlansSchema,
  planIdSchema,
  regeneratePlanSchema,
  updatePlanSchema,
} from './planner.validation.js';

export function createPlannerRouter({
  controller = defaultPlannerController,
  service = null,
  rateLimiter = aiRateLimiter,
} = {}) {
  const ctrl = service ? createPlannerController(service) : controller;
  const router = Router();

  router.use(authenticate);

  router.get('/config', ctrl.getConfig);
  router.get('/active', ctrl.getActive);
  router.post(
    '/generate',
    rateLimiter,
    checkEntitlement(FEATURE_KEYS.AI_PLAN_GENERATION, {
      consumeQuota: true,
      quotaErrorCode: ERROR_CODES.PLAN_LIMIT_REACHED,
    }),
    validateRequest(generatePlanSchema),
    ctrl.generate
  );
  router.get('/jobs/:jobId', validateRequest(jobIdSchema), ctrl.getJobStatus);
  router.get('/', validateRequest(listPlansSchema), ctrl.list);
  router.get('/:id', validateRequest(planIdSchema), ctrl.getById);
  router.patch('/:id', validateRequest(updatePlanSchema), ctrl.update);
  router.post(
    '/:id/regenerate',
    rateLimiter,
    checkEntitlement(FEATURE_KEYS.AI_PLAN_GENERATION, {
      consumeQuota: true,
      quotaErrorCode: ERROR_CODES.PLAN_LIMIT_REACHED,
    }),
    validateRequest(regeneratePlanSchema),
    ctrl.regenerate
  );
  router.delete('/:id', validateRequest(planIdSchema), ctrl.remove);

  return router;
}

const router = createPlannerRouter();

export default router;
