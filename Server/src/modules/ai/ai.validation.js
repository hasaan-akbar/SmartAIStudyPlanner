import { aiConfig } from '../../config/ai.js';
import { idParamSchema, isNonEmptyString } from '../../validators/common.validation.js';

const ALLOWED_DECISIONS = ['accepted', 'dismissed'];

/**
 * Validation schemas for AI Study Assistant and recommendation decision endpoints (FR-AI-01..04).
 */
export const conversationIdSchema = idParamSchema('id');
export const recommendationIdSchema = idParamSchema('id');

export const assistantMessageSchema = {
  body(body = {}) {
    const errors = {};
    if (!isNonEmptyString(body.message, { min: 1, max: aiConfig.maxPromptChars })) {
      errors.message = `Prompt message must be between 1 and ${aiConfig.maxPromptChars} characters.`;
    }
    return errors;
  },
};

export const recommendationDecisionSchema = {
  params: recommendationIdSchema.params,
  body(body = {}) {
    const errors = {};
    if (!ALLOWED_DECISIONS.includes(String(body.decision || '').toLowerCase())) {
      errors.decision = `Decision must be one of: ${ALLOWED_DECISIONS.join(', ')}.`;
    }
    if (body.note !== undefined && typeof body.note === 'string' && body.note.length > 500) {
      errors.note = 'Decision note must not exceed 500 characters.';
    }
    return errors;
  },
};

export default {
  conversationIdSchema,
  recommendationIdSchema,
  assistantMessageSchema,
  recommendationDecisionSchema,
};
