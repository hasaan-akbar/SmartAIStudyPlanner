import { ApiResponse } from '../../utils/ApiResponse.js';
import { asyncHandler } from '../../utils/asyncHandler.js';
import { availabilityService } from './availability.service.js';

/**
 * HTTP controller for recurring weekly availability and unavailable exception endpoints.
 */
export const availabilityController = {
  getRules: asyncHandler(async (req, res) => {
    const data = await availabilityService.getRules(req.user.id);
    return ApiResponse.ok(res, data, 'Availability rules retrieved.');
  }),

  saveRules: asyncHandler(async (req, res) => {
    const data = await availabilityService.saveRules(req.user.id, req.validated?.body ?? req.body);
    return ApiResponse.ok(res, data, 'Availability rules saved.');
  }),

  listExceptions: asyncHandler(async (req, res) => {
    const data = await availabilityService.listExceptions(req.user.id);
    return ApiResponse.ok(res, data, 'Availability exceptions retrieved.');
  }),

  createException: asyncHandler(async (req, res) => {
    const data = await availabilityService.createException(req.user.id, req.validated?.body ?? req.body);
    return ApiResponse.created(res, data, 'Availability exception created.');
  }),

  deleteException: asyncHandler(async (req, res) => {
    await availabilityService.deleteException(req.user.id, req.params.id);
    return ApiResponse.noContent(res);
  }),
};

export default availabilityController;
