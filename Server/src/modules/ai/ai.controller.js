import { ApiResponse } from '../../utils/ApiResponse.js';
import { asyncHandler } from '../../utils/asyncHandler.js';
import { aiService } from './ai.service.js';

/**
 * HTTP controller for AI usage, AI Study Assistant conversations, and AI recommendations.
 */
export const aiController = {
  getUsage: asyncHandler(async (req, res) => {
    const data = await aiService.getUsage(req.user.id);
    return ApiResponse.ok(res, data, 'AI usage summary retrieved.');
  }),

  listConversations: asyncHandler(async (req, res) => {
    const data = await aiService.listConversations(req.user.id);
    return ApiResponse.ok(res, data, 'AI conversations retrieved.');
  }),

  getConversation: asyncHandler(async (req, res) => {
    const data = await aiService.getConversationById(req.user.id, req.params.id);
    return ApiResponse.ok(res, data, 'AI conversation retrieved.');
  }),

  sendMessage: asyncHandler(async (req, res) => {
    const data = await aiService.sendAssistantMessage(req.user.id, req.validated?.body ?? req.body);
    return ApiResponse.created(res, data, 'Assistant response generated.');
  }),

  getRecommendation: asyncHandler(async (req, res) => {
    const data = await aiService.getRecommendationById(req.user.id, req.params.id);
    return ApiResponse.ok(res, data, 'AI recommendation retrieved.');
  }),

  decideRecommendation: asyncHandler(async (req, res) => {
    const data = await aiService.decideRecommendation(
      req.user.id,
      req.params.id,
      req.validated?.body ?? req.body
    );
    return ApiResponse.ok(res, data, 'Recommendation decision recorded.');
  }),

  applyRecommendation: asyncHandler(async (req, res) => {
    const data = await aiService.decideRecommendation(req.user.id, req.params.id, {
      decision: 'accepted',
    });
    return ApiResponse.ok(res, data, 'Recommendation applied.');
  }),

  dismissRecommendation: asyncHandler(async (req, res) => {
    const data = await aiService.decideRecommendation(req.user.id, req.params.id, {
      decision: 'dismissed',
    });
    return ApiResponse.ok(res, data, 'Recommendation dismissed.');
  }),
};

export default aiController;
