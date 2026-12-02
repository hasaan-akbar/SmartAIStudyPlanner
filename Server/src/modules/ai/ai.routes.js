import { Router } from 'express';
import { ERROR_CODES } from '../../constants/errorCodes.js';
import { FEATURE_KEYS } from '../../constants/subscriptionPlans.js';
import { authenticate } from '../../middleware/authenticate.js';
import { checkEntitlement } from '../../middleware/checkEntitlement.js';
import { aiRateLimiter } from '../../middleware/rateLimiter.js';
import { validateRequest } from '../../middleware/validateRequest.js';
import { aiController } from './ai.controller.js';
import {
  assistantMessageSchema,
  conversationIdSchema,
  recommendationDecisionSchema,
  recommendationIdSchema,
} from './ai.validation.js';

const router = Router();

router.use(authenticate);

// Usage visibility
router.get('/usage', aiController.getUsage);

// AI Study Assistant
router.get('/assistant/conversations', aiController.listConversations);
router.get('/assistant/conversations/:id', validateRequest(conversationIdSchema), aiController.getConversation);
router.post(
  '/assistant/messages',
  aiRateLimiter,
  checkEntitlement(FEATURE_KEYS.AI_STUDY_ASSISTANT, {
    consumeQuota: true,
    quotaErrorCode: ERROR_CODES.AI_QUOTA_EXCEEDED,
  }),
  validateRequest(assistantMessageSchema),
  aiController.sendMessage
);

// AI Recommendations (supports both unified /decision and dashboard /apply + /dismiss)
router.get('/recommendations/:id', validateRequest(recommendationIdSchema), aiController.getRecommendation);
router.post(
  '/recommendations/:id/decision',
  validateRequest(recommendationDecisionSchema),
  aiController.decideRecommendation
);
router.post('/recommendations/:id/apply', validateRequest(recommendationIdSchema), aiController.applyRecommendation);
router.post('/recommendations/:id/dismiss', validateRequest(recommendationIdSchema), aiController.dismissRecommendation);

export default router;
