import { aiConfig, SUPPORTED_AI_PROVIDERS } from '../../config/ai.js';
import { ERROR_CODES } from '../../constants/errorCodes.js';
import { HTTP_STATUS } from '../../constants/httpStatus.js';
import { ApiError } from '../../utils/ApiError.js';
import { AIProviderInterface } from './aiProvider.interface.js';

const DEFAULT_MODELS = Object.freeze({
  [SUPPORTED_AI_PROVIDERS.GEMINI]: 'gemini-2.0-flash',
  [SUPPORTED_AI_PROVIDERS.GROQ]: 'llama-3.3-70b-versatile',
  [SUPPORTED_AI_PROVIDERS.OPENAI]: 'gpt-4o-mini',
});

/**
 * Executes an async operation with a strict upper-bound timeout and safe cleanup.
 * @template T
 * @param {(signal: AbortSignal) => Promise<T>} fn
 * @param {number} timeoutMs
 * @param {string} providerName
 * @returns {Promise<T>}
 */
async function withBoundedTimeout(fn, timeoutMs, providerName) {
  const safeTimeoutMs = Math.max(100, Number(timeoutMs) || 25000);
  const controller = new AbortController();
  let timer = null;

  const timeoutPromise = new Promise((_, reject) => {
    timer = setTimeout(() => {
      controller.abort();
      reject(
        new ApiError(
          HTTP_STATUS.GATEWAY_TIMEOUT,
          `AI provider '${providerName}' exceeded the ${safeTimeoutMs}ms response timeout.`,
          {
            code: ERROR_CODES.AI_PROVIDER_UNAVAILABLE,
            details: { provider: providerName, category: 'TIMEOUT', timeoutMs: safeTimeoutMs },
          }
        )
      );
    }, safeTimeoutMs);
    if (typeof timer.unref === 'function') {
      timer.unref();
    }
  });

  try {
    return await Promise.race([Promise.resolve().then(() => fn(controller.signal)), timeoutPromise]);
  } finally {
    if (timer) {
      clearTimeout(timer);
    }
  }
}

function isUpstreamRateLimitError(error) {
  const status = Number(error?.status ?? error?.statusCode ?? error?.response?.status ?? 0);
  const code = String(error?.code || '').toUpperCase();
  return status === HTTP_STATUS.TOO_MANY_REQUESTS || code === 'RATE_LIMITED' || code === 'RATE_LIMIT_EXCEEDED';
}

/**
 * Configured AI provider adapter (SRS §13, FR-AI-01..04, BR-11).
 *
 * Isolates external vendor SDKs (`@google/generative-ai`, `groq-sdk`, `openai`)
 * behind a single replaceable boundary so domain services never couple directly
 * to any provider SDK, never leak secrets or private prompts, and always bound
 * latency with strict timeouts.
 */
export class ConfiguredAIProvider extends AIProviderInterface {
  /**
   * @param {typeof aiConfig} [config]
   * @param {{ sdkExecutor?: (request: { mode: 'plan' | 'assistant', provider: string, model: string, systemInstruction: string, userPrompt: string, history?: Array<{ role: string, content: string }>, signal: AbortSignal }) => Promise<{ rawText?: string, content?: string, tokenUsage?: number | null, model?: string }> }} [options]
   */
  constructor(config = aiConfig, { sdkExecutor = null } = {}) {
    const providerKey = String(config?.provider || SUPPORTED_AI_PROVIDERS.UNCONFIGURED).toLowerCase();
    const resolvedModel = config?.model || DEFAULT_MODELS[providerKey] || '';
    super({
      providerName: providerKey,
      model: resolvedModel,
      timeoutMs: config?.timeoutMs ?? 25000,
    });
    this.config = {
      ...aiConfig,
      ...(config || {}),
      provider: providerKey,
      model: resolvedModel,
    };
    this.sdkExecutor = typeof sdkExecutor === 'function' ? sdkExecutor : null;
  }

  isConfigured() {
    if (this.sdkExecutor) {
      return this.providerName !== SUPPORTED_AI_PROVIDERS.UNCONFIGURED;
    }
    const apiKey = String(this.config.apiKey || '').trim();
    return (
      this.providerName !== SUPPORTED_AI_PROVIDERS.UNCONFIGURED &&
      Boolean(apiKey) &&
      !apiKey.startsWith('your_') &&
      !apiKey.startsWith('replace_')
    );
  }

  /**
   * Invokes the configured vendor SDK lazily so startup and isolated tests never
   * require live external API credentials or open network sockets.
   */
  async #invokeVendorSdk({ mode = 'plan', systemInstruction, userPrompt, history = [], signal }) {
    if (this.sdkExecutor) {
      return this.sdkExecutor({
        mode,
        provider: this.providerName,
        model: this.model,
        systemInstruction,
        userPrompt,
        history,
        signal,
      });
    }

    const apiKey = this.config.apiKey;
    const modelName = this.model || DEFAULT_MODELS[this.providerName];
    const isJsonMode = mode === 'plan';

    if (this.providerName === SUPPORTED_AI_PROVIDERS.GEMINI) {
      const { GoogleGenerativeAI } = await import('@google/generative-ai');
      const client = new GoogleGenerativeAI(apiKey);
      const model = client.getGenerativeModel({
        model: modelName,
        systemInstruction,
        generationConfig: isJsonMode
          ? { responseMimeType: 'application/json', temperature: 0.2 }
          : { temperature: 0.35, maxOutputTokens: 1024 },
      });

      const contents = Array.isArray(history) && history.length > 0
        ? [
            ...history.map((m) => ({
              role: m.role === 'assistant' ? 'model' : 'user',
              parts: [{ text: String(m.content || '') }],
            })),
            { role: 'user', parts: [{ text: userPrompt }] },
          ]
        : userPrompt;

      const result = await model.generateContent(contents);
      const response = result?.response;
      const rawText = typeof response?.text === 'function' ? response.text() : '';
      const tokenUsage = response?.usageMetadata?.totalTokenCount ?? null;
      return { rawText, content: rawText, tokenUsage, model: modelName };
    }

    const chatMessages = [
      { role: 'system', content: systemInstruction },
      ...(Array.isArray(history)
        ? history.map((m) => ({
            role: m.role === 'assistant' ? 'assistant' : 'user',
            content: String(m.content || ''),
          }))
        : []),
      { role: 'user', content: userPrompt },
    ];

    if (this.providerName === SUPPORTED_AI_PROVIDERS.GROQ) {
      const { default: Groq } = await import('groq-sdk');
      const client = new Groq({ apiKey });
      const completion = await client.chat.completions.create(
        {
          model: modelName,
          temperature: isJsonMode ? 0.2 : 0.35,
          ...(isJsonMode ? { response_format: { type: 'json_object' } } : { max_tokens: 1024 }),
          messages: chatMessages,
        },
        { signal }
      );
      const text = completion?.choices?.[0]?.message?.content || '';
      return {
        rawText: text,
        content: text,
        tokenUsage: completion?.usage?.total_tokens ?? null,
        model: completion?.model || modelName,
      };
    }

    if (this.providerName === SUPPORTED_AI_PROVIDERS.OPENAI) {
      const { default: OpenAI } = await import('openai');
      const client = new OpenAI({ apiKey });
      const completion = await client.chat.completions.create(
        {
          model: modelName,
          temperature: isJsonMode ? 0.2 : 0.35,
          ...(isJsonMode ? { response_format: { type: 'json_object' } } : { max_tokens: 1024 }),
          messages: chatMessages,
        },
        { signal }
      );
      const text = completion?.choices?.[0]?.message?.content || '';
      return {
        rawText: text,
        content: text,
        tokenUsage: completion?.usage?.total_tokens ?? null,
        model: completion?.model || modelName,
      };
    }

    throw ApiError.serviceUnavailable(
      `Unsupported AI provider '${this.providerName}'.`,
      ERROR_CODES.AI_PROVIDER_UNAVAILABLE,
      { provider: this.providerName, category: 'UNSUPPORTED_PROVIDER' }
    );
  }

  /**
   * Generates a raw structured study-plan advisory payload from a data-minimized prompt.
   * Returned output MUST be treated as untrusted until schema- and deterministically-validated.
   *
   * @param {{ systemInstruction: string, userPrompt: string }} promptPayload
   * @returns {Promise<{ rawText: string, provider: string, model: string | null, tokenUsage: number | null, latencyMs: number }>}
   */
  async generateStudyPlan(promptPayload) {
    if (!this.isConfigured()) {
      throw ApiError.serviceUnavailable(
        'AI provider is not configured. Deterministic planning remains available.',
        ERROR_CODES.AI_PROVIDER_UNAVAILABLE,
        {
          provider: this.providerName,
          category: 'UNCONFIGURED',
          fallbackAvailable: Boolean(this.config.deterministicFallbackEnabled),
        }
      );
    }

    const startedAt = Date.now();
    const maxAttempts = Math.min(2, Math.max(1, Number(this.config.maxRetries ?? 0) + 1));
    let lastError = null;

    for (let attempt = 1; attempt <= maxAttempts; attempt += 1) {
      try {
        const result = await withBoundedTimeout(
          (signal) =>
            this.#invokeVendorSdk({
              mode: 'plan',
              systemInstruction: String(promptPayload?.systemInstruction || ''),
              userPrompt: String(promptPayload?.userPrompt || ''),
              signal,
            }),
          this.timeoutMs,
          this.providerName
        );

        return {
          rawText: typeof result?.rawText === 'string' ? result.rawText : JSON.stringify(result?.rawText ?? ''),
          provider: this.providerName,
          model: result?.model || this.model || null,
          tokenUsage:
            result?.tokenUsage !== null && result?.tokenUsage !== undefined && Number.isFinite(Number(result.tokenUsage))
              ? Number(result.tokenUsage)
              : null,
          latencyMs: Date.now() - startedAt,
        };
      } catch (error) {
        lastError = error;
        const isTimeout =
          error?.statusCode === HTTP_STATUS.GATEWAY_TIMEOUT ||
          error?.details?.category === 'TIMEOUT' ||
          error?.name === 'AbortError';

        if (isTimeout || isUpstreamRateLimitError(error)) {
          throw error;
        }
      }
    }

    throw ApiError.serviceUnavailable(
      'External AI provider request failed. Deterministic fallback will be used.',
      ERROR_CODES.AI_PROVIDER_UNAVAILABLE,
      {
        provider: this.providerName,
        category: 'PROVIDER_ERROR',
        latencyMs: Date.now() - startedAt,
        reason: lastError?.code || lastError?.name || 'PROVIDER_FAILURE',
      }
    );
  }

  /**
   * Generates a bounded, advisory AI Study Assistant reply (FR-AI-01..04, BR-11, BR-12).
   * Returned text MUST be validated by `aiService` before persisting or returning to clients.
   *
   * @param {{ systemInstruction: string, userMessage: string, contextSummary?: string, history?: Array<{ role: string, content: string }> }} payload
   * @returns {Promise<{ content: unknown, provider: string, model: string | null, tokenUsage: number | null, latencyMs: number }>}
   */
  async generateAssistantReply(payload = {}) {
    if (!this.isConfigured()) {
      throw ApiError.serviceUnavailable(
        'AI Study Assistant provider is not configured on this server.',
        ERROR_CODES.AI_PROVIDER_UNAVAILABLE,
        {
          provider: this.providerName,
          category: 'UNCONFIGURED',
        }
      );
    }

    const startedAt = Date.now();
    const maxAttempts = Math.min(2, Math.max(1, Number(this.config.maxRetries ?? 0) + 1));
    let lastError = null;

    const userPrompt = payload.contextSummary
      ? `Academic Context Summary:\n${payload.contextSummary}\n\nStudent Question:\n${payload.userMessage}`
      : String(payload.userMessage || '');

    for (let attempt = 1; attempt <= maxAttempts; attempt += 1) {
      try {
        const result = await withBoundedTimeout(
          (signal) =>
            this.#invokeVendorSdk({
              mode: 'assistant',
              systemInstruction: String(payload.systemInstruction || ''),
              userPrompt,
              history: Array.isArray(payload.history) ? payload.history : [],
              signal,
            }),
          this.timeoutMs,
          this.providerName
        );

        const content = result?.content !== undefined ? result.content : result?.rawText;

        return {
          content,
          provider: this.providerName,
          model: result?.model || this.model || null,
          tokenUsage:
            result?.tokenUsage !== null && result?.tokenUsage !== undefined && Number.isFinite(Number(result.tokenUsage))
              ? Number(result.tokenUsage)
              : null,
          latencyMs: Date.now() - startedAt,
        };
      } catch (error) {
        lastError = error;
        const isTimeout =
          error?.statusCode === HTTP_STATUS.GATEWAY_TIMEOUT ||
          error?.details?.category === 'TIMEOUT' ||
          error?.name === 'AbortError';

        if (isTimeout) {
          throw error;
        }

        if (isUpstreamRateLimitError(error)) {
          throw ApiError.tooManyRequests(
            'The AI service is currently rate-limited. Please wait a few seconds and retry your prompt.',
            {
              provider: this.providerName,
              category: 'UPSTREAM_RATE_LIMITED',
              latencyMs: Date.now() - startedAt,
            }
          );
        }
      }
    }

    throw ApiError.serviceUnavailable(
      'The AI Study Assistant provider is temporarily unavailable. Your prompt has been preserved—please retry shortly.',
      ERROR_CODES.AI_PROVIDER_UNAVAILABLE,
      {
        provider: this.providerName,
        category: 'PROVIDER_ERROR',
        latencyMs: Date.now() - startedAt,
        reason: lastError?.code || lastError?.name || 'PROVIDER_FAILURE',
      }
    );
  }

  async healthCheck() {
    const configured = this.isConfigured();
    return {
      provider: this.providerName,
      model: this.model || null,
      configured,
      status: configured ? 'configured_pending_runtime_probe' : 'unconfigured',
    };
  }
}

export default ConfiguredAIProvider;
