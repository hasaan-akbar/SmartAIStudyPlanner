import { ApiResponse } from '../../utils/ApiResponse.js';
import { asyncHandler } from '../../utils/asyncHandler.js';
import { sessionService } from './session.service.js';

/**
 * HTTP controller for study sessions and focus timer operations.
 */
export const sessionController = {
  list: asyncHandler(async (req, res) => {
    const data = await sessionService.listSessions(req.user.id, req.query);
    return ApiResponse.ok(res, data, 'Study sessions retrieved.');
  }),

  getById: asyncHandler(async (req, res) => {
    const data = await sessionService.getSessionById(req.user.id, req.params.id);
    return ApiResponse.ok(res, data, 'Study session retrieved.');
  }),

  create: asyncHandler(async (req, res) => {
    const data = await sessionService.createSession(req.user.id, req.validated?.body ?? req.body);
    return ApiResponse.created(res, data, 'Study session created.');
  }),

  update: asyncHandler(async (req, res) => {
    const data = await sessionService.updateSession(req.user.id, req.params.id, req.validated?.body ?? req.body);
    return ApiResponse.ok(res, data, 'Study session updated.');
  }),

  complete: asyncHandler(async (req, res) => {
    const data = await sessionService.completeSession(req.user.id, req.params.id, req.validated?.body ?? req.body);
    return ApiResponse.ok(res, data, 'Study session completed.');
  }),
};

export default sessionController;
