import { Router } from 'express';
import { ERROR_CODES } from '../../constants/errorCodes.js';
import { FEATURE_KEYS } from '../../constants/subscriptionPlans.js';
import { authenticate } from '../../middleware/authenticate.js';
import { checkEntitlement } from '../../middleware/checkEntitlement.js';
import { aiRateLimiter } from '../../middleware/rateLimiter.js';
import { validateRequest } from '../../middleware/validateRequest.js';
import { plannerController } from './planner.controller.js';
import {
  generatePlanSchema,
  planIdSchema,
  regeneratePlanSchema,
  updatePlanSchema,
} from './planner.validation.js';

const router = Router();

router.use(authenticate);

router.post(
  '/generate',
  aiRateLimiter,
  checkEntitlement(FEATURE_KEYS.AI_PLAN_GENERATION, {
    consumeQuota: true,
    quotaErrorCode: ERROR_CODES.PLAN_LIMIT_REACHED,
  }),
  validateRequest(generatePlanSchema),
  plannerController.generate
);
router.get('/jobs/:jobId', plannerController.getJobStatus);
router.get('/', plannerController.list);
router.get('/:id', validateRequest(planIdSchema), plannerController.getById);
router.patch('/:id', validateRequest(updatePlanSchema), plannerController.update);
router.post(
  '/:id/regenerate',
  aiRateLimiter,
  checkEntitlement(FEATURE_KEYS.AI_PLAN_GENERATION, {
    consumeQuota: true,
    quotaErrorCode: ERROR_CODES.PLAN_LIMIT_REACHED,
  }),
  validateRequest(regeneratePlanSchema),
  plannerController.regenerate
);
router.delete('/:id', validateRequest(planIdSchema), plannerController.remove);

export default router;
