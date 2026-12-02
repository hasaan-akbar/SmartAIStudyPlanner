import { ApiError } from '../../utils/ApiError.js';
import { planAdjustmentService } from './planAdjustment.service.js';
import { planGeneratorService } from './planGenerator.service.js';
import { planOptimizerService } from './planOptimizer.service.js';
import { plannerRepository } from './planner.repository.js';

/**
 * Primary facade service for the study planner module (FR-PLAN-01..05).
 */
export const plannerService = {
  repository: plannerRepository,
  generator: planGeneratorService,
  optimizer: planOptimizerService,
  adjustment: planAdjustmentService,

  async generatePlan(userId, payload) {
    return planGeneratorService.generateDraft(userId, payload);
  },

  async getGenerationJobStatus(_userId, _jobId) {
    throw ApiError.notImplemented('Async plan generation job status (GET /api/v1/plans/jobs/:jobId) is awaiting implementation.');
  },

  async listPlans(_userId) {
    throw ApiError.notImplemented('Study plans listing (GET /api/v1/plans) is awaiting implementation.');
  },

  async getPlanById(_userId, _planId) {
    throw ApiError.notImplemented('Study plan detail lookup (GET /api/v1/plans/:id) is awaiting implementation.');
  },

  async updateOrConfirmPlan(userId, planId, payload) {
    return planAdjustmentService.applyDraftEditsOrConfirm(userId, planId, payload);
  },

  async regeneratePlan(userId, planId, payload = {}) {
    return planAdjustmentService.regeneratePlan(userId, planId, {
      preserveCompletedSessions: payload.preserve_completed_sessions ?? true,
    });
  },

  async deletePlan(_userId, _planId) {
    throw ApiError.notImplemented('Study plan deletion (DELETE /api/v1/plans/:id) is awaiting implementation.');
  },
};

export default plannerService;
