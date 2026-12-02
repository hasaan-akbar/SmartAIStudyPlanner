import { aiConfig, SUPPORTED_AI_PROVIDERS } from '../../config/ai.js';
import { logger } from '../../utils/logger.js';
import { ConfiguredAIProvider } from './configuredAIProvider.js';

let cachedProvider = null;

/**
 * Factory creating a provider-independent AI adapter instance (SRS §13, NFR-MAINT-01).
 *
 * @param {typeof aiConfig} [config]
 * @returns {ConfiguredAIProvider}
 */
export function createAIProvider(config = aiConfig) {
  const providerKey = String(config.provider || SUPPORTED_AI_PROVIDERS.UNCONFIGURED).toLowerCase();
  const allowedValues = Object.values(SUPPORTED_AI_PROVIDERS);

  if (!allowedValues.includes(providerKey)) {
    logger.warn('Unsupported AI_PROVIDER configured; falling back to unconfigured adapter', {
      provider: providerKey,
    });
    return new ConfiguredAIProvider({
      ...config,
      provider: SUPPORTED_AI_PROVIDERS.UNCONFIGURED,
    });
  }

  return new ConfiguredAIProvider(config);
}

/**
 * Returns the shared AI provider singleton.
 * @returns {ConfiguredAIProvider}
 */
export function getAIProvider() {
  if (!cachedProvider) {
    cachedProvider = createAIProvider(aiConfig);
  }
  return cachedProvider;
}

export default {
  createAIProvider,
  getAIProvider,
};
