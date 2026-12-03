import { env } from '../../config/environment.js';
import { ApiError } from '../../utils/ApiError.js';
import { addDays } from '../../utils/dateUtils.js';
import { adminRepository as defaultAdminRepository } from './admin.repository.js';

function resolveRangeFrom(range, now) {
  const key = String(range || 'all').trim().toLowerCase();
  if (key === '24h') return new Date(now.getTime() - 24 * 60 * 60 * 1000);
  if (key === '7d') return addDays(now, -7);
  if (key === '30d') return addDays(now, -30);
  if (key === '90d') return addDays(now, -90);
  return null;
}

/**
 * Privacy-safe AI telemetry serializer.
 * Exposes strictly operational metadata (`ai_requests`) — NEVER raw student prompts, responses, or keys.
 */
function serializeAILogRow(row) {
  if (!row) return null;
  return {
    id: Number(row.id),
    request_id: `AI-${row.id}`,
    user_id: Number(row.user_id),
    feature_key: row.feature_key,
    provider: row.provider,
    model: row.model || 'n/a',
    status: row.status,
    token_usage: row.token_usage !== null && row.token_usage !== undefined ? Number(row.token_usage) : null,
    latency_ms: row.latency_ms !== null && row.latency_ms !== undefined ? Number(row.latency_ms) : null,
    error_category: row.error_category || null,
    created_at: row.created_at ? new Date(row.created_at).toISOString() : null,
  };
}

/**
 * Factory creating the Admin AI Usage & Error Logs service (FR-ADMIN-03).
 */
export function createAdminAIUsageService({
  repository = defaultAdminRepository,
  nowProvider = () => new Date(),
  aiConfig = env.ai,
} = {}) {
  return {
    repository,

    async listAILogs(query = {}) {
      const now = nowProvider();
      const fromUtc = resolveRangeFrom(query.range, now);

      const result = await repository.listAIRequestLogs({
        page: query.page ?? 1,
        limit: query.limit ?? 10,
        search: query.search || '',
        status: query.status || '',
        failureCategory: query.failureCategory || '',
        fromUtc,
      });

      const logs = result.rows.map(serializeAILogRow);
      const totalPages = result.total > 0 ? Math.ceil(result.total / result.limit) : 1;
      const totalReqs = Number(result.summary.total_requests || 0);
      const errorCount = Number(result.summary.error_count || 0);
      const errorRate = totalReqs > 0 ? Math.round((errorCount / totalReqs) * 1000) / 10 : 0;

      const aiConfigured =
        Boolean(aiConfig?.provider) &&
        aiConfig.provider !== 'unconfigured' &&
        Boolean(aiConfig?.apiKey) &&
        !String(aiConfig.apiKey).startsWith('your_');

      return {
        logs,
        provider_status: {
          provider: aiConfig?.provider || 'unconfigured',
          configured: aiConfigured,
          status: aiConfigured ? 'Operational' : 'Unconfigured',
        },
        summary: {
          total_requests: totalReqs,
          success_count: Number(result.summary.success_count || 0),
          error_count: errorCount,
          quota_blocked_count: Number(result.summary.quota_blocked_count || 0),
          error_rate_percent: errorRate,
          total_tokens: Number(result.summary.total_tokens || 0),
          avg_latency_ms: Math.round(Number(result.summary.avg_latency_ms || 0)),
        },
        pagination: {
          page: result.page,
          page_size: result.limit,
          total_items: result.total,
          total_pages: totalPages,
        },
      };
    },

    async getAILogById(requestId) {
      const numericId = String(requestId || '').replace(/^AI-/i, '');
      if (!/^\d+$/.test(numericId)) {
        throw ApiError.badRequest('Invalid AI request log identifier.');
      }
      const row = await repository.findAIRequestLogById(Number(numericId));
      if (!row) {
        throw ApiError.notFound('AI request log entry was not found.');
      }
      return {
        log: serializeAILogRow(row),
      };
    },
  };
}

export const adminAIUsageService = createAdminAIUsageService();

export default adminAIUsageService;
