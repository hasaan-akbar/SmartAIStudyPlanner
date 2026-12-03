import { ApiResponse } from '../../utils/ApiResponse.js';
import { asyncHandler } from '../../utils/asyncHandler.js';
import { plannerService as defaultPlannerService } from './planner.service.js';

/**
 * Factory creating the HTTP controller for study planner configuration, generation,
 * review, confirmation, versioning, and deletion.
 */
export function createPlannerController(service = defaultPlannerService) {
  return {
    getConfig: asyncHandler(async (req, res) => {
      const data = await service.getPlannerConfiguration(req.user.id);
      return ApiResponse.ok(res, data, 'Study planner configuration retrieved.');
    }),

    generate: asyncHandler(async (req, res) => {
      const data = await service.generatePlan(req.user.id, req.validated?.body ?? req.body);
      if (data?.idempotent_replay) {
        return ApiResponse.ok(res, data, 'Existing study plan draft returned for idempotent retry.');
      }
      return ApiResponse.created(res, data, 'Study plan draft generated.');
    }),

    getJobStatus: asyncHandler(async (req, res) => {
      const data = await service.getGenerationJobStatus(
        req.user.id,
        req.validated?.params?.jobId ?? req.params.jobId
      );
      return ApiResponse.ok(res, data, 'Generation job status retrieved.');
    }),

    list: asyncHandler(async (req, res) => {
      const data = await service.listPlans(req.user.id, req.validated?.query ?? {});
      return ApiResponse.ok(res, data, 'Study plans retrieved.');
    }),

    getActive: asyncHandler(async (req, res) => {
      const data = await service.getActivePlan(req.user.id);
      return ApiResponse.ok(res, data, 'Active study plan retrieved.');
    }),

    getById: asyncHandler(async (req, res) => {
      const data = await service.getPlanById(req.user.id, req.params.id);
      return ApiResponse.ok(res, data, 'Study plan retrieved.');
    }),

    update: asyncHandler(async (req, res) => {
      const data = await service.updateOrConfirmPlan(
        req.user.id,
        req.params.id,
        req.validated?.body ?? req.body
      );
      return ApiResponse.ok(res, data, 'Study plan updated.');
    }),

    regenerate: asyncHandler(async (req, res) => {
      const data = await service.regeneratePlan(
        req.user.id,
        req.params.id,
        req.validated?.body ?? req.body
      );
      return ApiResponse.ok(res, data, 'Study plan regenerated.');
    }),

    remove: asyncHandler(async (req, res) => {
      await service.deletePlan(req.user.id, req.params.id);
      return ApiResponse.noContent(res);
    }),
  };
}

export const plannerController = createPlannerController();

export default plannerController;
