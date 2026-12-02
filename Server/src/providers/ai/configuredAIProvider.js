import { aiConfig, isAIProviderConfigured } from '../../config/ai.js';
import { ERROR_CODES } from '../../constants/errorCodes.js';
import { ApiError } from '../../utils/ApiError.js';
import { AIProviderInterface } from './aiProvider.interface.js';

/**
 * Configured AI provider adapter shell (SRS §13, FR-AI-01..04).
 *
 * Isolates external SDKs (`@google/generative-ai`, `groq-sdk`, `openai`) behind
 * a single replaceable boundary so domain modules never couple to a vendor SDK.
 */
export class ConfiguredAIProvider extends AIProviderInterface {
  constructor(config = aiConfig) {
    super({
      providerName: config.provider,
      model: config.model,
      timeoutMs: config.timeoutMs,
    });
    this.config = config;
  }

  isConfigured() {
    return isAIProviderConfigured();
  }

  /**
   * @param {Record<string, unknown>} _minimizedContext
   */
  async generateStudyPlan(_minimizedContext) {
    if (!this.isConfigured()) {
      throw ApiError.serviceUnavailable(
        'AI provider is not configured. Manual planning remains available.',
        ERROR_CODES.AI_PROVIDER_UNAVAILABLE,
        { provider: this.providerName, fallbackAvailable: this.config.deterministicFallbackEnabled }
      );
    }

    // TODO(phase-ai): Invoke the configured SDK (Gemini/Groq/OpenAI) with bounded
    // timeout (`this.timeoutMs`), retry cap (`this.config.maxRetries`), and return raw
    // structured JSON for strict schema + ownership validation in planner services.
    throw ApiError.notImplemented(
      `AI study plan generation adapter for provider '${this.providerName}' is structurally initialized and awaiting implementation.`
    );
  }

  /**
   * @param {Record<string, unknown>} _payload
   */
  async generateAssistantReply(_payload) {
    if (!this.isConfigured()) {
      throw ApiError.serviceUnavailable(
        'AI Study Assistant provider is not configured.',
        ERROR_CODES.AI_PROVIDER_UNAVAILABLE,
        { provider: this.providerName }
      );
    }

    // TODO(phase-ai): Execute bounded assistant completion call and capture token_usage + latency_ms.
    throw ApiError.notImplemented(
      `AI Study Assistant adapter for provider '${this.providerName}' is structurally initialized and awaiting implementation.`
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
