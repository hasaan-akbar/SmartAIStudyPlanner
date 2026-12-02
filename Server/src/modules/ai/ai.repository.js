import { executeQuery } from '../../database/connection.js';
import { ApiError } from '../../utils/ApiError.js';

/**
 * AI request telemetry, usage metering, and assistant persistence repository
 * (`ai_requests`, `usage_records`) (FR-AI-01..04, SRS §11, §13.3).
 *
 * Privacy rule: Never persist sensitive PII, passwords, or raw payment payloads in AI logs.
 */
export const aiRepository = {
  async countUsageForPeriod(userId, featureKey, periodStart, periodEnd) {
    const sql = `
      SELECT COALESCE(SUM(quantity), 0) AS total_used
      FROM usage_records
      WHERE user_id = ? AND feature_key = ? AND period_start >= ? AND period_end <= ?
    `;
    const [rows] = await executeQuery(sql, [userId, featureKey, periodStart, periodEnd]);
    return Number(rows?.[0]?.total_used || 0);
  },

  async logAIRequestMetadata(_record) {
    throw ApiError.notImplemented('aiRepository.logAIRequestMetadata is awaiting implementation.');
  },

  async recordUsageEvent(_usageData, _connection) {
    throw ApiError.notImplemented('aiRepository.recordUsageEvent is awaiting implementation.');
  },

  async listConversationsForUser(_userId) {
    throw ApiError.notImplemented('aiRepository.listConversationsForUser is awaiting implementation.');
  },

  async findRecommendationByIdForUser(_recommendationId, _userId) {
    throw ApiError.notImplemented('aiRepository.findRecommendationByIdForUser is awaiting implementation.');
  },
};

export default aiRepository;
