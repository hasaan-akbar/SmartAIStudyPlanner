import { ApiResponse } from '../../utils/ApiResponse.js';
import { asyncHandler } from '../../utils/asyncHandler.js';
import { plannerService } from './planner.service.js';

/**
 * HTTP controller for AI study plan generation, review, confirmation, and versioning.
 */
export const plannerController = {
  generate: asyncHandler(async (req, res) => {
    const data = await plannerService.generatePlan(req.user.id, req.validated?.body ?? req.body);
    return ApiResponse.created(res, data, 'Study plan draft generated.');
  }),

  getJobStatus: asyncHandler(async (req, res) => {
    const data = await plannerService.getGenerationJobStatus(req.user.id, req.params.jobId);
    return ApiResponse.ok(res, data, 'Generation job status retrieved.');
  }),

  list: asyncHandler(async (req, res) => {
    const data = await plannerService.listPlans(req.user.id);
    return ApiResponse.ok(res, data, 'Study plans retrieved.');
  }),

  getById: asyncHandler(async (req, res) => {
    const data = await plannerService.getPlanById(req.user.id, req.params.id);
    return ApiResponse.ok(res, data, 'Study plan retrieved.');
  }),

  update: asyncHandler(async (req, res) => {
    const data = await plannerService.updateOrConfirmPlan(req.user.id, req.params.id, req.validated?.body ?? req.body);
    return ApiResponse.ok(res, data, 'Study plan updated.');
  }),

  regenerate: asyncHandler(async (req, res) => {
    const data = await plannerService.regeneratePlan(req.user.id, req.params.id, req.validated?.body ?? req.body);
    return ApiResponse.ok(res, data, 'Study plan regenerated.');
  }),

  remove: asyncHandler(async (req, res) => {
    await plannerService.deletePlan(req.user.id, req.params.id);
    return ApiResponse.noContent(res);
  }),
};

export default plannerController;
