import { getAIProvider } from '../../providers/ai/aiProvider.factory.js';
import { ApiError } from '../../utils/ApiError.js';
import { aiRepository } from './ai.repository.js';
import { aiUsageService } from './aiUsage.service.js';
import { promptBuilderService } from './promptBuilder.service.js';

/**
 * AI Study Assistant & Recommendation decision service (FR-AI-01..04, BR-11, BR-12).
 */
export const aiService = {
  repository: aiRepository,
  usage: aiUsageService,
  promptBuilder: promptBuilderService,

  async getUsage(userId) {
    return aiUsageService.getUserAIUsage(userId);
  },

  async listConversations(_userId) {
    throw ApiError.notImplemented('AI conversations listing (GET /api/v1/ai/assistant/conversations) is awaiting implementation.');
  },

  async getConversationById(_userId, _conversationId) {
    throw ApiError.notImplemented('AI conversation detail (GET /api/v1/ai/assistant/conversations/:id) is awaiting implementation.');
  },

  async sendAssistantMessage(_userId, _payload) {
    const provider = getAIProvider();
    // TODO(phase-ai): Verify quota, build minimized prompt via promptBuilderService, call provider,
    // log telemetry to `ai_requests`, and return advisory response.
    throw ApiError.notImplemented(
      `AI Study Assistant messaging (provider=${provider.providerName}) is structurally initialized and awaiting implementation.`
    );
  },

  async getRecommendationById(_userId, _recommendationId) {
    throw ApiError.notImplemented('AI recommendation detail (GET /api/v1/ai/recommendations/:id) is awaiting implementation.');
  },

  async decideRecommendation(_userId, _recommendationId, _payload) {
    throw ApiError.notImplemented('AI recommendation decision (POST /api/v1/ai/recommendations/:id/decision) is awaiting implementation.');
  },
};

export default aiService;
