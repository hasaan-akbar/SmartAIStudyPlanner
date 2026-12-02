import { env } from './environment.js';

/**
 * Provider-independent AI configuration (SRS §13, NFR-PERF-02).
 * Supported adapters live under Server/src/providers/ai/.
 */
export const SUPPORTED_AI_PROVIDERS = Object.freeze({
  GEMINI: 'gemini',
  GROQ: 'groq',
  OPENAI: 'openai',
  UNCONFIGURED: 'unconfigured',
});

export const aiConfig = Object.freeze({
  provider: String(env.ai.provider || SUPPORTED_AI_PROVIDERS.UNCONFIGURED).toLowerCase(),
  apiKey: env.ai.apiKey,
  model: env.ai.model,
  timeoutMs: env.ai.timeoutMs,
  maxRetries: env.ai.maxRetries,
  monthlyBudgetLimit: env.ai.monthlyBudgetLimit,
  deterministicFallbackEnabled: true,
  maxPromptChars: 2000,
});

/**
 * Indicates whether a live external AI provider credential is configured.
 * @returns {boolean}
 */
export function isAIProviderConfigured() {
  return (
    aiConfig.provider !== SUPPORTED_AI_PROVIDERS.UNCONFIGURED &&
    Boolean(aiConfig.apiKey) &&
    !aiConfig.apiKey.startsWith('your_')
  );
}

export default aiConfig;
