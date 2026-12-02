import { ERROR_CODES } from '../../constants/errorCodes.js';
import { ApiError } from '../../utils/ApiError.js';

/**
 * Provider-independent AI adapter contract (SRS §13, NFR-MAINT-01).
 *
 * Security & privacy constraints (SRS §13.3, BR-11):
 * - AI providers NEVER access MySQL directly.
 * - Only minimized academic planning context may be passed to providers.
 * - Returned data is treated as untrusted advisory input until schema-validated
 *   and verified deterministically by the planner service.
 */
export class AIProviderInterface {
  /**
   * @param {{ providerName: string, model?: string, timeoutMs?: number }} options
   */
  constructor({ providerName = 'unconfigured', model = '', timeoutMs = 25000 } = {}) {
    this.providerName = providerName;
    this.model = model;
    this.timeoutMs = timeoutMs;
  }

  /**
   * Generates a structured study-plan draft suggestion from minimized academic context.
   * @param {Record<string, unknown>} _context
   * @returns {Promise<Record<string, unknown>>}
   */
  async generateStudyPlan(_context) {
    throw ApiError.notImplemented(
      `AIProviderInterface.generateStudyPlan is not implemented for provider '${this.providerName}'.`
    );
  }

  /**
   * Generates an advisory AI Study Assistant reply for a learner prompt.
   * @param {Record<string, unknown>} _payload
   * @returns {Promise<{ content: string, tokenUsage?: number, model?: string }>}
   */
  async generateAssistantReply(_payload) {
    throw ApiError.notImplemented(
      `AIProviderInterface.generateAssistantReply is not implemented for provider '${this.providerName}'.`
    );
  }

  /**
   * Reports provider readiness without leaking credentials.
   * @returns {Promise<{ provider: string, configured: boolean, status: string }>}
   */
  async healthCheck() {
    return {
      provider: this.providerName,
      configured: false,
      status: ERROR_CODES.AI_PROVIDER_UNAVAILABLE,
    };
  }
}

export default AIProviderInterface;
