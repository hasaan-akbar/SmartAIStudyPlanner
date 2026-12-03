import { ApiResponse } from '../../utils/ApiResponse.js';
import { asyncHandler } from '../../utils/asyncHandler.js';
import { supportService as defaultSupportService } from './support.service.js';

/**
 * Factory creating the Support Requests HTTP controller.
 */
export function createSupportController(service = defaultSupportService) {
  return {
    submit: asyncHandler(async (req, res) => {
      const idempotencyKey =
        req.headers['idempotency-key'] || req.headers['x-idempotency-key'] || null;
      const data = await service.submitSupportRequest(req.validated?.body ?? req.body, {
        authenticatedUserId: req.user?.id ?? null,
        idempotencyKey,
      });
      return ApiResponse.created(res, data, 'Support request submitted.');
    }),

    listMine: asyncHandler(async (req, res) => {
      const data = await service.listMySupportRequests(
        req.user.id,
        req.validated?.query ?? req.query
      );
      return ApiResponse.ok(res, data, 'Support requests retrieved.');
    }),

    getMineById: asyncHandler(async (req, res) => {
      const ticketId = req.validated?.params?.ticketId ?? req.params.ticketId;
      const data = await service.getMySupportRequest(req.user.id, ticketId);
      return ApiResponse.ok(res, data, 'Support request retrieved.');
    }),
  };
}

export const supportController = createSupportController();

export default supportController;
