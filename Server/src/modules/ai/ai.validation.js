import { aiConfig } from '../../config/ai.js';
import { FEATURE_KEYS } from '../../constants/subscriptionPlans.js';
import {
  idParamSchema,
  isNonEmptyString,
  isPositiveId,
  validatePaginationQuery,
} from '../../validators/common.validation.js';

const ALLOWED_DECISIONS = Object.freeze(['accepted', 'dismissed']);
const ALLOWED_RECOMMENDATION_STATUSES = Object.freeze(['all', 'pending', 'accepted', 'dismissed']);
const ALLOWED_USAGE_FEATURES = Object.freeze([
  FEATURE_KEYS.AI_STUDY_ASSISTANT,
  FEATURE_KEYS.AI_PLAN_GENERATION,
]);

/**
 * Protected server-authoritative fields that clients MUST NEVER supply or override (BR-09).
 */
const FORBIDDEN_CLIENT_QUOTA_FIELDS = Object.freeze([
  'plan',
  'plan_code',
  'planCode',
  'tier',
  'quota',
  'quota_limit',
  'quotaLimit',
  'limit',
  'used',
  'remaining',
  'is_premium',
  'isPremium',
  'is_unlimited',
  'isUnlimited',
  'subscription_status',
  'subscriptionStatus',
  'role',
  'user_id',
  'userId',
]);

function checkForbiddenQuotaTampering(body, errors) {
  if (!body || typeof body !== 'object') return;
  for (const field of FORBIDDEN_CLIENT_QUOTA_FIELDS) {
    if (Object.prototype.hasOwnProperty.call(body, field) && body[field] !== undefined) {
      errors[field] = `Field '${field}' is server-authoritative and cannot be modified by clients.`;
    }
  }
}

/**
 * Validation schemas for AI usage, AI Study Assistant conversations/messages,
 * and AI recommendation decisions (FR-AI-01..04, BR-09).
 */
export const conversationIdSchema = idParamSchema('id');
export const recommendationIdSchema = idParamSchema('id');

export const usageQuerySchema = {
  query(query = {}) {
    const errors = {};
    const rawFeature = query.feature ? String(query.feature).trim() : FEATURE_KEYS.AI_STUDY_ASSISTANT;
    if (!ALLOWED_USAGE_FEATURES.includes(rawFeature)) {
      errors.feature = `Feature filter must be one of: ${ALLOWED_USAGE_FEATURES.join(', ')}.`;
    }
    return {
      errors,
      value: {
        featureKey: ALLOWED_USAGE_FEATURES.includes(rawFeature)
          ? rawFeature
          : FEATURE_KEYS.AI_STUDY_ASSISTANT,
      },
    };
  },
};

export const listConversationsSchema = {
  query(query = {}) {
    const { errors, normalized } = validatePaginationQuery(query, { maxLimit: 100 });
    return {
      errors,
      value: {
        page: normalized.page,
        limit: normalized.limit,
      },
    };
  },
};

export const createConversationSchema = {
  body(body = {}) {
    const errors = {};
    if (!body || typeof body !== 'object' || Array.isArray(body)) {
      return { errors: { body: 'Request body must be a JSON object.' } };
    }
    checkForbiddenQuotaTampering(body, errors);

    let title = 'New Study Conversation';
    if (body.title !== undefined && body.title !== null && String(body.title).trim() !== '') {
      if (!isNonEmptyString(body.title, { min: 1, max: 160 })) {
        errors.title = 'Conversation title must be between 1 and 160 characters.';
      } else {
        title = String(body.title).trim();
      }
    }

    return {
      errors,
      value: { title },
    };
  },
};

export const assistantMessageSchema = {
  body(body = {}) {
    const errors = {};
    if (!body || typeof body !== 'object' || Array.isArray(body)) {
      return { errors: { body: 'Request body must be a JSON object.' } };
    }
    checkForbiddenQuotaTampering(body, errors);

    if (!isNonEmptyString(body.message, { min: 1, max: aiConfig.maxPromptChars })) {
      errors.message = `Prompt message must be between 1 and ${aiConfig.maxPromptChars} characters.`;
    }

    const rawConvId = body.conversation_id ?? body.conversationId ?? null;
    let conversationId = null;
    if (rawConvId !== null && rawConvId !== undefined && String(rawConvId).trim() !== '') {
      if (!isPositiveId(rawConvId)) {
        errors.conversation_id = 'conversation_id must be a valid positive numeric identifier.';
      } else {
        conversationId = Number(rawConvId);
      }
    }

    let contextSummary = null;
    const rawContext = body.context_summary ?? body.contextSummary;
    if (rawContext !== undefined && rawContext !== null) {
      if (typeof rawContext === 'string') {
        if (rawContext.length > 1000) {
          errors.context_summary = 'Context summary must not exceed 1000 characters.';
        } else {
          contextSummary = rawContext.trim();
        }
      } else if (typeof rawContext === 'object' && !Array.isArray(rawContext)) {
        contextSummary = {
          subjects_count: Number(rawContext.subjects_count ?? 0) || 0,
          due_tasks_count: Number(rawContext.due_tasks_count ?? 0) || 0,
          upcoming_exams_count: Number(rawContext.upcoming_exams_count ?? 0) || 0,
        };
      } else {
        errors.context_summary = 'context_summary must be a string or summary counts object.';
      }
    }

    return {
      errors,
      value: {
        message: typeof body.message === 'string' ? body.message.trim() : '',
        conversation_id: conversationId,
        context_summary: contextSummary,
      },
    };
  },
};

export const listRecommendationsSchema = {
  query(query = {}) {
    const errors = {};
    const status = query.status ? String(query.status).trim().toLowerCase() : 'all';
    if (!ALLOWED_RECOMMENDATION_STATUSES.includes(status)) {
      errors.status = `Status filter must be one of: ${ALLOWED_RECOMMENDATION_STATUSES.join(', ')}.`;
    }

    let planId = null;
    if (query.plan_id !== undefined && String(query.plan_id).trim() !== '') {
      if (!isPositiveId(query.plan_id)) {
        errors.plan_id = 'plan_id must be a positive numeric identifier.';
      } else {
        planId = Number(query.plan_id);
      }
    }

    return {
      errors,
      value: {
        status: status === 'all' ? null : status,
        planId,
      },
    };
  },
};

export const recommendationDecisionSchema = {
  params: recommendationIdSchema.params,
  body(body = {}) {
    const errors = {};
    checkForbiddenQuotaTampering(body, errors);

    const decision = String(body.decision || '').trim().toLowerCase();
    if (!ALLOWED_DECISIONS.includes(decision)) {
      errors.decision = `Decision must be one of: ${ALLOWED_DECISIONS.join(', ')}.`;
    }

    if (body.note !== undefined && body.note !== null) {
      if (typeof body.note !== 'string') {
        errors.note = 'Decision note must be a string.';
      } else if (body.note.trim().length > 500) {
        errors.note = 'Decision note must not exceed 500 characters.';
      }
    }

    if (body.adjustments !== undefined && body.adjustments !== null) {
      if (typeof body.adjustments !== 'object' || Array.isArray(body.adjustments)) {
        errors.adjustments = 'Adjustments must be provided as a key-value object.';
      } else if (Object.keys(body.adjustments).length > 10) {
        errors.adjustments = 'Too many adjustment keys supplied.';
      }
    }

    return {
      errors,
      value: {
        decision,
        note: typeof body.note === 'string' ? body.note.trim() : '',
        adjustments:
          body.adjustments && typeof body.adjustments === 'object' && !Array.isArray(body.adjustments)
            ? body.adjustments
            : {},
      },
    };
  },
};

export default {
  conversationIdSchema,
  recommendationIdSchema,
  usageQuerySchema,
  listConversationsSchema,
  createConversationSchema,
  listRecommendationsSchema,
  assistantMessageSchema,
  recommendationDecisionSchema,
};
