import { ApiError } from '../../utils/ApiError.js';
import { getAIProvider } from '../../providers/ai/aiProvider.factory.js';

/**
 * Study plan generation pipeline service (SRS §13.2, FR-PLAN-01, FR-AI-01..04).
 *
 * Orchestrates the 9-step SRS pipeline:
 * 1. Load minimized user academic context from MySQL
 * 2. Pre-validate horizon, availability, and capacity constraints
 * 3. Invoke AI provider adapter (or deterministic fallback if unavailable)
 * 4. Validate AI JSON output strictly as untrusted input (BR-11)
 * 5. Verify subject/task ownership IDs and deterministic schedule rules (BR-04..06)
 * 6. Return draft plan with warnings, assumptions, and unscheduled items for user confirmation
 */
export const planGeneratorService = {
  async generateDraft(_userId, _configPayload) {
    const provider = getAIProvider();
    // TODO(phase-planner): Implement full SRS §13.2 generation pipeline with deterministic fallback.
    throw ApiError.notImplemented(
      `Study plan draft generator (provider=${provider.providerName}) is structurally initialized and awaiting implementation.`
    );
  },
};

export default planGeneratorService;
