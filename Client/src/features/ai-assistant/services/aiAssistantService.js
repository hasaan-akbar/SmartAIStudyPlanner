import { normalizeApiError } from '../../../services/api/errorNormalizer.js';
import httpClient from '../../../services/api/httpClient.js';
import {
  normalizeAssistantMessage,
  normalizeConversationSummary,
  normalizeUsageQuota,
} from '../validations/assistantUtils.js';

const AI_MESSAGE_TIMEOUT_MS = 45000;

function isCanceledError(error) {
  return (
    error?.code === 'ERR_CANCELED' ||
    error?.name === 'CanceledError' ||
    error?.name === 'AbortError'
  );
}

/**
 * Secure Backend AI Study Assistant API adapter (SRS §10.2 & §12.2):
 * - GET  /api/v1/ai/usage
 * - GET  /api/v1/ai/assistant/conversations
 * - GET  /api/v1/ai/assistant/conversations/:id
 * - POST /api/v1/ai/assistant/messages
 *
 * Security: Never accesses AI provider keys or calls third-party LLM endpoints directly from the client.
 */
export const aiAssistantService = {
  async fetchUsageQuota({ signal } = {}) {
    try {
      const response = await httpClient.get('/ai/usage', { signal });
      return normalizeUsageQuota(response.data);
    } catch (error) {
      if (isCanceledError(error)) {
        const canceled = new Error('Usage request canceled');
        canceled.isCanceled = true;
        throw canceled;
      }
      throw normalizeApiError(error, 'aiAssistant');
    }
  },

  async listConversations({ signal } = {}) {
    try {
      const response = await httpClient.get('/ai/assistant/conversations', { signal });
      const root = response.data?.data ?? response.data ?? [];
      const list = Array.isArray(root)
        ? root
        : Array.isArray(root?.conversations)
          ? root.conversations
          : Array.isArray(root?.threads)
            ? root.threads
            : Array.isArray(root?.items)
              ? root.items
              : [];
      return list.map(normalizeConversationSummary).filter(Boolean);
    } catch (error) {
      if (isCanceledError(error)) {
        const canceled = new Error('Conversations request canceled');
        canceled.isCanceled = true;
        throw canceled;
      }
      throw normalizeApiError(error, 'aiAssistant');
    }
  },

  async fetchConversationMessages(conversationId, { signal } = {}) {
    try {
      const response = await httpClient.get(
        `/ai/assistant/conversations/${encodeURIComponent(conversationId)}`,
        { signal }
      );
      const root = response.data?.data ?? response.data ?? null;
      const conv = normalizeConversationSummary(root);
      const rawMessages = Array.isArray(root?.messages) ? root.messages : conv?.messages || [];
      return {
        conversation: conv,
        messages: rawMessages.map(normalizeAssistantMessage).filter(Boolean),
      };
    } catch (error) {
      if (isCanceledError(error)) {
        const canceled = new Error('Messages request canceled');
        canceled.isCanceled = true;
        throw canceled;
      }
      throw normalizeApiError(error, 'aiAssistant');
    }
  },

  /**
   * Sends a student prompt to the secure backend AI adapter.
   * Supports incremental progress/streaming updates when the backend streams text chunks
   * as well as standard JSON responses.
   */
  async sendMessage({ conversationId, message, contextSummary, signal, onStreamChunk }) {
    try {
      let lastStreamLength = 0;
      const response = await httpClient.post(
        '/ai/assistant/messages',
        {
          ...(conversationId ? { conversation_id: conversationId, conversationId } : {}),
          message,
          ...(contextSummary ? { context_summary: contextSummary } : {}),
        },
        {
          signal,
          timeout: AI_MESSAGE_TIMEOUT_MS,
          onDownloadProgress: (progressEvent) => {
            if (typeof onStreamChunk !== 'function') return;
            const rawText = progressEvent?.event?.target?.responseText;
            if (typeof rawText !== 'string' || rawText.length <= lastStreamLength) return;
            const trimmed = rawText.trim();
            // Only forward incremental SSE/plain text stream chunks (not partial raw JSON objects)
            if (trimmed.startsWith('data:')) {
              const extracted = trimmed
                .split('\n')
                .filter((line) => line.startsWith('data:'))
                .map((line) => line.replace(/^data:\s*/, ''))
                .filter((chunk) => chunk && chunk !== '[DONE]')
                .join('');
              if (extracted) onStreamChunk(extracted);
            }
            lastStreamLength = rawText.length;
          },
        }
      );

      const root = response.data?.data ?? response.data ?? {};
      const resolvedConvId =
        root.conversation_id ?? root.conversationId ?? root.conversation?.id ?? conversationId ?? null;
      const assistantRaw =
        root.assistant_message ?? root.assistantMessage ?? root.reply ?? root.message ?? root;

      const assistantMessage = normalizeAssistantMessage(
        typeof assistantRaw === 'string'
          ? { id: `ai-${Date.now()}`, role: 'assistant', content: assistantRaw }
          : { ...assistantRaw, role: 'assistant' }
      );

      const updatedUsage = normalizeUsageQuota(root.usage ?? root.quota ?? null);

      return {
        conversationId: resolvedConvId ? String(resolvedConvId) : null,
        conversationTitle: String(
          root.conversation_title ?? root.conversationTitle ?? root.conversation?.title ?? ''
        ).trim(),
        assistantMessage,
        usage: updatedUsage,
      };
    } catch (error) {
      if (isCanceledError(error)) {
        const canceled = new Error('Assistant message canceled');
        canceled.isCanceled = true;
        throw canceled;
      }
      throw normalizeApiError(error, 'aiAssistant');
    }
  },
};
