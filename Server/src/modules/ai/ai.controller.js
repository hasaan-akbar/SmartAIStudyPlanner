import { ApiResponse } from '../../utils/ApiResponse.js';
import { asyncHandler } from '../../utils/asyncHandler.js';
import { aiService as defaultAIService } from './ai.service.js';

/**
 * Factory creating the HTTP controller for AI usage, AI Study Assistant, and AI recommendations.
 */
export function createAIController(service = defaultAIService) {
  return {
    getUsage: asyncHandler(async (req, res) => {
      const data = await service.getUsage(req.user.id, req.validated?.query ?? {});
      return ApiResponse.ok(res, data, 'AI usage summary retrieved.');
    }),

    listConversations: asyncHandler(async (req, res) => {
      const data = await service.listConversations(req.user.id, req.validated?.query ?? {});
      return ApiResponse.ok(res, data, 'AI conversations retrieved.');
    }),

    createConversation: asyncHandler(async (req, res) => {
      const data = await service.createConversation(req.user.id, req.validated?.body ?? req.body);
      return ApiResponse.created(res, data, 'AI conversation created.');
    }),

    getConversation: asyncHandler(async (req, res) => {
      const data = await service.getConversationById(req.user.id, req.params.id);
      return ApiResponse.ok(res, data, 'AI conversation retrieved.');
    }),

    deleteConversation: asyncHandler(async (req, res) => {
      await service.deleteConversation(req.user.id, req.params.id);
      return ApiResponse.noContent(res);
    }),

    sendMessage: asyncHandler(async (req, res) => {
      const data = await service.sendAssistantMessage(req.user.id, req.validated?.body ?? req.body);
      return ApiResponse.created(res, data, 'Assistant response generated.');
    }),

    listRecommendations: asyncHandler(async (req, res) => {
      const data = await service.listRecommendations(
        req.user.id,
        req.validated?.query ?? {}
      );
      return ApiResponse.ok(res, data, 'AI recommendations retrieved.');
    }),

    getRecommendation: asyncHandler(async (req, res) => {
      const data = await service.getRecommendationById(req.user.id, req.params.id);
      return ApiResponse.ok(res, data, 'AI recommendation retrieved.');
    }),

    decideRecommendation: asyncHandler(async (req, res) => {
      const data = await service.decideRecommendation(
        req.user.id,
        req.params.id,
        req.validated?.body ?? req.body
      );
      return ApiResponse.ok(res, data, 'Recommendation decision recorded.');
    }),

    applyRecommendation: asyncHandler(async (req, res) => {
      const data = await service.decideRecommendation(req.user.id, req.params.id, {
        decision: 'accepted',
        adjustments: req.body?.adjustments || {},
        note: req.body?.note || '',
      });
      return ApiResponse.ok(res, data, 'Recommendation applied.');
    }),

    dismissRecommendation: asyncHandler(async (req, res) => {
      const data = await service.decideRecommendation(req.user.id, req.params.id, {
        decision: 'dismissed',
        note: req.body?.note || '',
      });
      return ApiResponse.ok(res, data, 'Recommendation dismissed.');
    }),
  };
}

export const aiController = createAIController();

export default aiController;
