import { ERROR_CODES } from '../../constants/errorCodes.js';
import { HTTP_STATUS } from '../../constants/httpStatus.js';
import { FEATURE_KEYS } from '../../constants/subscriptionPlans.js';
import { withTransaction } from '../../database/connection.js';
import { getAIProvider } from '../../providers/ai/aiProvider.factory.js';
import { ApiError } from '../../utils/ApiError.js';
import { logger } from '../../utils/logger.js';
import { aiRepository as defaultAIRepository } from './ai.repository.js';
import { aiUsageService as defaultAIUsageService } from './aiUsage.service.js';
import { promptBuilderService } from './promptBuilder.service.js';

const MAX_ASSISTANT_REPLY_CHARS = 8000;
const DANGEROUS_ASSISTANT_PATTERNS = Object.freeze([
  /<\s*script\b/i,
  /<\s*iframe\b/i,
  /javascript\s*:/i,
  /on(?:error|load|click)\s*=/i,
  /\b(DROP\s+TABLE|TRUNCATE\s+TABLE|ALTER\s+TABLE|DELETE\s+FROM)\b/i,
]);

function parseJsonSafe(raw) {
  if (!raw) return {};
  if (typeof raw === 'object') return raw;
  try {
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed === 'object' ? parsed : {};
  } catch {
    return {};
  }
}

function toIsoTimestamp(value) {
  if (!value) return null;
  if (value instanceof Date) return value.toISOString();
  const parsed = new Date(value);
  return Number.isNaN(parsed.getTime()) ? String(value) : parsed.toISOString();
}

function deriveConversationTitle(promptText) {
  const cleaned = String(promptText || '')
    .replace(/\s+/g, ' ')
    .trim();
  if (!cleaned) return 'New Study Conversation';
  return cleaned.length > 60 ? `${cleaned.slice(0, 57).trim()}...` : cleaned;
}

function formatConversationRow(row) {
  if (!row) return null;
  return {
    id: row.id,
    title: row.title || 'New Study Conversation',
    message_count: Number(row.message_count ?? 0),
    created_at: toIsoTimestamp(row.created_at),
    updated_at: toIsoTimestamp(row.updated_at),
  };
}

function formatMessageRow(row) {
  if (!row) return null;
  return {
    id: row.id,
    conversation_id: row.conversation_id,
    role: String(row.role || 'assistant').toLowerCase(),
    content: String(row.content || ''),
    recommendation_id: row.recommendation_id ?? null,
    created_at: toIsoTimestamp(row.created_at),
  };
}

function formatRecommendationRow(row) {
  if (!row) return null;
  const details = parseJsonSafe(row.details_json);

  return {
    id: row.id,
    plan_id: row.plan_id ?? null,
    category_label: row.category_label || 'Schedule Optimization',
    title: row.title || 'AI Study Recommendation',
    summary: row.summary || '',
    status: String(row.status || 'pending').toLowerCase(),
    related_items: Array.isArray(details.related_items) ? details.related_items : [],
    reasoning: Array.isArray(details.reasoning) ? details.reasoning : [],
    considerations: Array.isArray(details.considerations) ? details.considerations : [],
    warnings: Array.isArray(details.warnings) ? details.warnings : [],
    proposed_changes: Array.isArray(details.proposed_changes) ? details.proposed_changes : [],
    editable_fields: Array.isArray(details.editable_fields) ? details.editable_fields : [],
    applied_adjustments:
      details.applied_adjustments && typeof details.applied_adjustments === 'object'
        ? details.applied_adjustments
        : null,
    decision_note: typeof details.decision_note === 'string' ? details.decision_note : null,
    decided_at: toIsoTimestamp(row.decided_at),
    created_at: toIsoTimestamp(row.created_at),
  };
}

/**
 * Validates untrusted AI assistant reply text (BR-11).
 * Rejects non-string, empty, malformed, control-corrupted, or executable/script payloads.
 * @param {unknown} rawContent
 * @returns {{ valid: boolean, content?: string, reason?: string }}
 */
export function validateUntrustedAssistantReply(rawContent) {
  if (typeof rawContent !== 'string') {
    return { valid: false, reason: 'NON_STRING_REPLY' };
  }

  // Strip null bytes and non-printable control chars (preserving newlines and tabs)
  const sanitized = rawContent.replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, '').trim();
  if (!sanitized) {
    return { valid: false, reason: 'EMPTY_REPLY' };
  }

  if (DANGEROUS_ASSISTANT_PATTERNS.some((pattern) => pattern.test(sanitized))) {
    return { valid: false, reason: 'UNSAFE_CONTENT_REJECTED' };
  }

  return {
    valid: true,
    content: sanitized.slice(0, MAX_ASSISTANT_REPLY_CHARS),
  };
}

/**
 * Validates submitted adjustments strictly against the recommendation's allowlisted `editable_fields`.
 */
function validateAdjustmentsAgainstEditableFields(adjustments = {}, editableFields = []) {
  const keys = Object.keys(adjustments || {});
  if (keys.length === 0) return {};

  const fieldMap = new Map(
    (Array.isArray(editableFields) ? editableFields : [])
      .filter((f) => f && typeof f.key === 'string')
      .map((f) => [f.key, f])
  );

  const sanitized = {};
  const fieldErrors = {};

  for (const key of keys) {
    const def = fieldMap.get(key);
    if (!def) {
      fieldErrors[key] = `Adjustment field '${key}' is not configurable for this recommendation.`;
      continue;
    }

    const allowedValues = (Array.isArray(def.options) ? def.options : []).map((opt) =>
      typeof opt === 'string' ? opt : String(opt?.value ?? '')
    );
    const val = String(adjustments[key] ?? '').trim();
    if (allowedValues.length > 0 && !allowedValues.includes(val)) {
      fieldErrors[key] = `Invalid option '${val}' for '${key}'.`;
      continue;
    }
    sanitized[key] = val;
  }

  if (Object.keys(fieldErrors).length > 0) {
    throw ApiError.badRequest(
      'One or more recommendation adjustments are invalid.',
      fieldErrors,
      ERROR_CODES.VALIDATION_ERROR
    );
  }

  return sanitized;
}

/**
 * Factory creating the AI Study Assistant, Usage Limits, and Recommendations service
 * (FR-AI-01..04, BR-09, BR-11, BR-12).
 *
 * Privacy guarantee: Never logs private conversation content, user prompts, or AI replies.
 */
export function createAIService({
  repository = defaultAIRepository,
  usageService = defaultAIUsageService,
  aiProviderFactory = () => getAIProvider(),
  transactionRunner = withTransaction,
  nowProvider = () => new Date(),
} = {}) {
  return {
    repository,
    usage: usageService,
    promptBuilder: promptBuilderService,

    async getUsage(userId, options = {}) {
      return usageService.getUserAIUsage(userId, options);
    },

    // --- AI Study Assistant Conversations & Messages (Module 09) ---

    async listConversations(userId, { page = 1, limit = 25 } = {}) {
      const { rows, total } = await repository.listConversationsForUser(userId, { page, limit });
      const conversations = rows.map(formatConversationRow);
      return {
        conversations,
        pagination: {
          page,
          limit,
          total,
          totalPages: Math.max(1, Math.ceil(total / limit)),
        },
      };
    },

    async createConversation(userId, { title } = {}) {
      const created = await repository.createConversationForUser(userId, { title });
      return {
        ...formatConversationRow(created),
        messages: [],
      };
    },

    async getConversationById(userId, conversationId) {
      const conversation = await repository.findConversationByIdForUser(
        Number(conversationId),
        userId
      );
      if (!conversation) {
        throw ApiError.notFound(
          'The requested AI conversation could not be found.',
          ERROR_CODES.RESOURCE_NOT_FOUND
        );
      }

      const messages = await repository.findMessagesByConversation(conversation.id);
      return {
        ...formatConversationRow(conversation),
        messages: messages.map(formatMessageRow),
      };
    },

    async deleteConversation(userId, conversationId) {
      await transactionRunner(async (connection) => {
        const deleted = await repository.deleteConversationForUser(
          Number(conversationId),
          userId,
          connection
        );
        if (!deleted) {
          throw ApiError.notFound(
            'The requested AI conversation could not be found.',
            ERROR_CODES.RESOURCE_NOT_FOUND
          );
        }
      });
    },

    /**
     * POST /api/v1/ai/assistant/messages
     * 1. Verify existing conversation ownership (if `conversation_id` supplied) before consuming quota or calling AI
     * 2. Enforce authoritative server-side `ai_study_assistant` quota (`subscriptions` + `feature_entitlements` + `usage_records`)
     * 3. Build minimized academic context + bounded recent thread history (zero PII/secrets)
     * 4. Call configured AI provider with bounded timeout & error classification
     * 5. Validate untrusted AI response strictly before persisting or deducting quota
     * 6. Persist conversation, user/assistant messages, sanitized telemetry (`ai_requests`), and `usage_records` atomically
     */
    async sendAssistantMessage(userId, payload = {}) {
      const promptText = String(payload.message || '').trim();
      const requestedConvId =
        payload.conversation_id !== null && payload.conversation_id !== undefined
          ? Number(payload.conversation_id)
          : null;

      // 1. Strictly verify conversation ownership before any quota or AI provider work
      let existingConversation = null;
      let threadHistory = [];
      if (requestedConvId !== null) {
        existingConversation = await repository.findConversationByIdForUser(
          requestedConvId,
          userId
        );
        if (!existingConversation) {
          throw ApiError.notFound(
            'The requested AI conversation could not be found.',
            ERROR_CODES.RESOURCE_NOT_FOUND
          );
        }
        const rawHistory = await repository.findMessagesByConversation(existingConversation.id, {
          limit: 20,
        });
        threadHistory = rawHistory.slice(-10).map((m) => ({
          role: m.role,
          content: m.content,
        }));
      }

      // 2. Enforce authoritative server-side quota (never trusting client tier or counts)
      await usageService.assertQuotaAvailable(userId, FEATURE_KEYS.AI_STUDY_ASSISTANT, {
        errorCode: ERROR_CODES.AI_QUOTA_EXCEEDED,
      });

      // 3. Build data-minimized academic context (zero PII/credentials)
      let academicSnapshot = { subjects: [], tasks: [], exams: [] };
      if (typeof repository.findMinimizedAcademicSnapshot === 'function') {
        try {
          academicSnapshot = await repository.findMinimizedAcademicSnapshot(userId);
        } catch {
          academicSnapshot = { subjects: [], tasks: [], exams: [] };
        }
      }
      const contextSummary = promptBuilderService.buildAssistantContextSummary(
        academicSnapshot,
        payload.context_summary
      );
      const promptPayload = promptBuilderService.buildAssistantPrompt({
        message: promptText,
        contextSummary,
        history: threadHistory,
      });

      // 4. Invoke configured AI provider adapter with safe error handling (no quota charge on failure)
      const provider = aiProviderFactory();
      const providerName = provider?.providerName || 'unconfigured';
      const modelName = provider?.model || null;
      const startedAt = Date.now();

      let aiResult;
      try {
        aiResult = await provider.generateAssistantReply(promptPayload);
      } catch (error) {
        const isTimeout =
          error?.statusCode === HTTP_STATUS.GATEWAY_TIMEOUT ||
          error?.details?.category === 'TIMEOUT' ||
          error?.name === 'AbortError';
        const isRateLimited =
          error?.statusCode === HTTP_STATUS.TOO_MANY_REQUESTS ||
          error?.code === ERROR_CODES.RATE_LIMITED;

        const telemetryStatus = isTimeout ? 'TIMEOUT' : 'PROVIDER_ERROR';
        const errorCategory = isTimeout
          ? 'AI_TIMEOUT'
          : isRateLimited
            ? 'UPSTREAM_RATE_LIMITED'
            : error?.details?.category || 'PROVIDER_FAILURE';

        // Privacy rule: log metadata only (NEVER log user prompt or message content)
        logger.warn('AI Study Assistant provider request failed', {
          provider: providerName,
          status: telemetryStatus,
          errorCategory,
        });

        await repository
          .logAIRequestMetadata({
            userId,
            featureKey: FEATURE_KEYS.AI_STUDY_ASSISTANT,
            provider: providerName,
            model: modelName,
            status: telemetryStatus,
            tokenUsage: null,
            latencyMs: Date.now() - startedAt,
            errorCategory,
          })
          .catch(() => {});

        if (isRateLimited) {
          throw ApiError.tooManyRequests(
            'The AI service is temporarily rate-limited. Please wait a few seconds and retry your prompt.',
            { provider: providerName }
          );
        }

        if (isTimeout) {
          throw new ApiError(
            HTTP_STATUS.GATEWAY_TIMEOUT,
            'The AI Study Assistant took too long to respond. Your prompt has been preserved—please retry.',
            {
              code: ERROR_CODES.AI_PROVIDER_UNAVAILABLE,
              details: { provider: providerName, category: 'TIMEOUT' },
            }
          );
        }

        throw ApiError.serviceUnavailable(
          error?.isOperational && error?.message
            ? error.message
            : 'The AI Study Assistant service is temporarily unavailable. Your prompt has been preserved—please retry shortly.',
          ERROR_CODES.AI_PROVIDER_UNAVAILABLE,
          { provider: providerName }
        );
      }

      // 5. Strictly validate untrusted AI reply before persisting or charging quota (BR-11)
      const validation = validateUntrustedAssistantReply(aiResult?.content);
      if (!validation.valid) {
        logger.warn('AI Study Assistant response failed output validation', {
          provider: aiResult?.provider || providerName,
          reason: validation.reason,
        });

        await repository
          .logAIRequestMetadata({
            userId,
            featureKey: FEATURE_KEYS.AI_STUDY_ASSISTANT,
            provider: aiResult?.provider || providerName,
            model: aiResult?.model || modelName,
            status: 'VALIDATION_ERROR',
            tokenUsage: aiResult?.tokenUsage ?? null,
            latencyMs: aiResult?.latencyMs ?? Date.now() - startedAt,
            errorCategory: validation.reason,
          })
          .catch(() => {});

        throw new ApiError(
          HTTP_STATUS.BAD_GATEWAY,
          'The AI provider returned an invalid or unsafe response. Your prompt was not charged against your quota—please try again.',
          {
            code: ERROR_CODES.AI_OUTPUT_INVALID,
            details: { provider: aiResult?.provider || providerName },
          }
        );
      }

      // 6. Atomically persist conversation, user + assistant messages, telemetry, and quota consumption
      const now = nowProvider();
      return transactionRunner(async (connection) => {
        let conversation = existingConversation;
        if (!conversation) {
          conversation = await repository.createConversationForUser(
            userId,
            { title: deriveConversationTitle(promptText) },
            connection
          );
        } else {
          await repository.touchConversationUpdatedAt(conversation.id, userId, now, connection);
        }

        const userMessageRow = await repository.createMessage(
          {
            conversationId: conversation.id,
            role: 'user',
            content: promptText,
          },
          connection
        );

        const assistantMessageRow = await repository.createMessage(
          {
            conversationId: conversation.id,
            role: 'assistant',
            content: validation.content,
          },
          connection
        );

        await repository.logAIRequestMetadata(
          {
            userId,
            featureKey: FEATURE_KEYS.AI_STUDY_ASSISTANT,
            provider: aiResult?.provider || providerName,
            model: aiResult?.model || modelName,
            status: 'SUCCESS',
            tokenUsage: aiResult?.tokenUsage ?? null,
            latencyMs: aiResult?.latencyMs ?? Date.now() - startedAt,
            errorCategory: null,
          },
          connection
        );

        const updatedUsage = await usageService.consumeQuota(
          userId,
          FEATURE_KEYS.AI_STUDY_ASSISTANT,
          { quantity: 1, connection }
        );

        return {
          conversation_id: conversation.id,
          conversation_title: conversation.title,
          user_message: formatMessageRow(userMessageRow),
          assistant_message: formatMessageRow(assistantMessageRow),
          usage: updatedUsage,
        };
      });
    },

    // --- AI Recommendation Detail & Decisions (Module 08 Scope) ---

    async listRecommendations(userId, filters = {}) {
      const rows = await repository.findRecommendationsByUser(userId, filters);
      const recommendations = rows.map(formatRecommendationRow);
      return {
        recommendations,
        total: recommendations.length,
      };
    },

    async getRecommendationById(userId, recommendationId) {
      const row = await repository.findRecommendationByIdForUser(Number(recommendationId), userId);
      if (!row) {
        throw ApiError.notFound(
          'The requested AI recommendation could not be found.',
          ERROR_CODES.RECOMMENDATION_NOT_FOUND
        );
      }
      return formatRecommendationRow(row);
    },

    async decideRecommendation(userId, recommendationId, payload = {}) {
      const decision = String(payload.decision || '').trim().toLowerCase();
      if (!['accepted', 'dismissed'].includes(decision)) {
        throw ApiError.badRequest(
          "Decision must be either 'accepted' or 'dismissed'.",
          { decision: "Decision must be 'accepted' or 'dismissed'." },
          ERROR_CODES.VALIDATION_ERROR
        );
      }

      return transactionRunner(async (connection) => {
        const existing = await repository.findRecommendationByIdForUser(
          Number(recommendationId),
          userId,
          connection
        );
        if (!existing) {
          throw ApiError.notFound(
            'The requested AI recommendation could not be found.',
            ERROR_CODES.RECOMMENDATION_NOT_FOUND
          );
        }

        if (String(existing.status || '').toLowerCase() !== 'pending') {
          throw ApiError.conflict(
            `This recommendation has already been ${existing.status}.`,
            ERROR_CODES.RECOMMENDATION_ALREADY_APPLIED,
            { current_status: existing.status }
          );
        }

        const existingDetails = parseJsonSafe(existing.details_json);
        const appliedAdjustments =
          decision === 'accepted'
            ? validateAdjustmentsAgainstEditableFields(
                payload.adjustments || {},
                existingDetails.editable_fields || []
              )
            : {};

        const nextDetails = {
          ...existingDetails,
          applied_adjustments: decision === 'accepted' ? appliedAdjustments : null,
          decision_note:
            typeof payload.note === 'string' && payload.note.trim() ? payload.note.trim() : null,
        };

        const updated = await repository.updateRecommendationDecision(
          Number(recommendationId),
          userId,
          {
            status: decision,
            details: nextDetails,
            decidedAt: nowProvider(),
          },
          connection
        );

        if (!updated) {
          throw ApiError.conflict(
            'This recommendation has already been decided.',
            ERROR_CODES.RECOMMENDATION_ALREADY_APPLIED
          );
        }

        return formatRecommendationRow(updated);
      });
    },
  };
}

export const aiService = createAIService();

export default aiService;
