import { ApiResponse } from '../../utils/ApiResponse.js';
import { asyncHandler } from '../../utils/asyncHandler.js';
import { availabilityService as defaultAvailabilityService } from './availability.service.js';

/**
 * Factory creating the thin HTTP controller for weekly availability & exception endpoints.
 * Every operation scopes strictly to `req.user.id`.
 */
export function createAvailabilityController({ service = defaultAvailabilityService } = {}) {
  return {
    getRules: asyncHandler(async (req, res) => {
      const data = await service.getRules(req.user.id);
      return ApiResponse.ok(res, data, 'Availability rules retrieved.');
    }),

    saveRules: asyncHandler(async (req, res) => {
      const data = await service.saveRules(req.user.id, req.validated?.body ?? req.body);
      return ApiResponse.ok(res, data, 'Availability rules saved.');
    }),

    listExceptions: asyncHandler(async (req, res) => {
      const data = await service.listExceptions(req.user.id);
      return ApiResponse.ok(res, data, 'Availability exceptions retrieved.');
    }),

    createException: asyncHandler(async (req, res) => {
      const data = await service.createException(req.user.id, req.validated?.body ?? req.body);
      return ApiResponse.created(res, data, 'Availability exception created.');
    }),

    deleteException: asyncHandler(async (req, res) => {
      await service.deleteException(req.user.id, req.params.id);
      return ApiResponse.noContent(res);
    }),
  };
}

export const availabilityController = createAvailabilityController();

export default availabilityController;
