import { Router } from 'express';
import { ERROR_CODES } from '../../constants/errorCodes.js';
import { FEATURE_KEYS } from '../../constants/subscriptionPlans.js';
import { authenticate } from '../../middleware/authenticate.js';
import { checkEntitlement } from '../../middleware/checkEntitlement.js';
import { aiRateLimiter } from '../../middleware/rateLimiter.js';
import { validateRequest } from '../../middleware/validateRequest.js';
import { aiController as defaultAIController, createAIController } from './ai.controller.js';
import {
  assistantMessageSchema,
  conversationIdSchema,
  createConversationSchema,
  listConversationsSchema,
  listRecommendationsSchema,
  recommendationDecisionSchema,
  recommendationIdSchema,
  usageQuerySchema,
} from './ai.validation.js';

export function createAIRouter({
  controller = defaultAIController,
  service = null,
  rateLimiter = aiRateLimiter,
} = {}) {
  const ctrl = service ? createAIController(service) : controller;
  const router = Router();

  router.use(authenticate);

  // Authoritative AI usage & quota visibility
  router.get('/usage', validateRequest(usageQuerySchema), ctrl.getUsage);

  // AI Study Assistant conversations & messages
  router.get('/assistant/conversations', validateRequest(listConversationsSchema), ctrl.listConversations);
  router.post(
    '/assistant/conversations',
    validateRequest(createConversationSchema),
    ctrl.createConversation
  );
  router.get(
    '/assistant/conversations/:id',
    validateRequest(conversationIdSchema),
    ctrl.getConversation
  );
  router.delete(
    '/assistant/conversations/:id',
    validateRequest(conversationIdSchema),
    ctrl.deleteConversation
  );
  router.post(
    '/assistant/messages',
    rateLimiter,
    checkEntitlement(FEATURE_KEYS.AI_STUDY_ASSISTANT, {
      consumeQuota: true,
      quotaErrorCode: ERROR_CODES.AI_QUOTA_EXCEEDED,
    }),
    validateRequest(assistantMessageSchema),
    ctrl.sendMessage
  );

  // AI Recommendations (list, detail, unified /decision, plus /apply and /dismiss)
  router.get('/recommendations', validateRequest(listRecommendationsSchema), ctrl.listRecommendations);
  router.get('/recommendations/:id', validateRequest(recommendationIdSchema), ctrl.getRecommendation);
  router.post(
    '/recommendations/:id/decision',
    validateRequest(recommendationDecisionSchema),
    ctrl.decideRecommendation
  );
  router.post('/recommendations/:id/apply', validateRequest(recommendationIdSchema), ctrl.applyRecommendation);
  router.post('/recommendations/:id/dismiss', validateRequest(recommendationIdSchema), ctrl.dismissRecommendation);

  return router;
}

const router = createAIRouter();

export default router;
