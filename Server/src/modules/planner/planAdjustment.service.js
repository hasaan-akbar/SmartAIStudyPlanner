import { ApiError } from '../../utils/ApiError.js';
import { plannerRepository } from './planner.repository.js';

/**
 * Plan adjustment, confirmation, versioning, and regeneration service (FR-PLAN-03, FR-PLAN-04, BR-08).
 * Guarantees completed sessions are preserved during regeneration unless explicitly overridden.
 */
export const planAdjustmentService = {
  repository: plannerRepository,

  async applyDraftEditsOrConfirm(_userId, _planId, _payload) {
    // TODO(phase-planner): Validate edited sessions deterministically and persist versioned plan inside a transaction.
    throw ApiError.notImplemented('Plan update/confirmation (PATCH /api/v1/plans/:id) is awaiting implementation.');
  },

  async regeneratePlan(_userId, _planId, { preserveCompletedSessions = true } = {}) {
    // TODO(phase-planner): Increment version_no and preserve completed study_sessions when preserveCompletedSessions is true.
    throw ApiError.notImplemented(
      `Plan regeneration (preserveCompletedSessions=${preserveCompletedSessions}) is awaiting implementation.`
    );
  },
};

export default planAdjustmentService;
