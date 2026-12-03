import { ApiResponse } from '../../utils/ApiResponse.js';
import { asyncHandler } from '../../utils/asyncHandler.js';
import { sessionService as defaultSessionService } from './session.service.js';

/**
 * Factory creating the HTTP controller for study sessions and focus timer lifecycle operations.
 */
export function createSessionController(service = defaultSessionService) {
  return {
    list: asyncHandler(async (req, res) => {
      const data = await service.listSessions(req.user.id, req.validated?.query ?? {});
      return ApiResponse.ok(res, data, 'Study sessions retrieved.');
    }),

    getActive: asyncHandler(async (req, res) => {
      const data = await service.getActiveSession(req.user.id);
      return ApiResponse.ok(res, data, 'Active study session status retrieved.');
    }),

    getById: asyncHandler(async (req, res) => {
      const data = await service.getSessionById(req.user.id, req.params.id);
      return ApiResponse.ok(res, data, 'Study session retrieved.');
    }),

    startAdhoc: asyncHandler(async (req, res) => {
      const data = await service.startAdhocFocusSession(
        req.user.id,
        req.validated?.body ?? req.body
      );
      if (data?.idempotent_replay) {
        return ApiResponse.ok(res, data, 'Existing focus study session returned for duplicate start.');
      }
      return ApiResponse.created(res, data, 'Focus study session started.');
    }),

    create: asyncHandler(async (req, res) => {
      const data = await service.createSession(req.user.id, req.validated?.body ?? req.body);
      if (data?.idempotent_replay) {
        return ApiResponse.ok(res, data, 'Existing study session returned for idempotent retry.');
      }
      return ApiResponse.created(res, data, 'Study session created.');
    }),

    update: asyncHandler(async (req, res) => {
      const data = await service.updateSession(
        req.user.id,
        req.params.id,
        req.validated?.body ?? req.body
      );
      return ApiResponse.ok(res, data, 'Study session updated.');
    }),

    startById: asyncHandler(async (req, res) => {
      const data = await service.startSessionById(
        req.user.id,
        req.params.id,
        req.validated?.body ?? req.body
      );
      return ApiResponse.ok(
        res,
        data,
        data?.duplicate_start ? 'Study session is already in progress.' : 'Study session started.'
      );
    }),

    pause: asyncHandler(async (req, res) => {
      const data = await service.pauseSession(
        req.user.id,
        req.params.id,
        req.validated?.body ?? req.body
      );
      return ApiResponse.ok(res, data, 'Study session paused.');
    }),

    interrupt: asyncHandler(async (req, res) => {
      const data = await service.interruptSession(
        req.user.id,
        req.params.id,
        req.validated?.body ?? req.body
      );
      return ApiResponse.ok(res, data, 'Study session interruption recorded.');
    }),

    resume: asyncHandler(async (req, res) => {
      const data = await service.resumeSession(
        req.user.id,
        req.params.id,
        req.validated?.body ?? req.body
      );
      return ApiResponse.ok(res, data, 'Study session resumed.');
    }),

    complete: asyncHandler(async (req, res) => {
      const data = await service.completeSession(
        req.user.id,
        req.params.id,
        req.validated?.body ?? req.body
      );
      return ApiResponse.ok(res, data, 'Study session completed.');
    }),

    cancel: asyncHandler(async (req, res) => {
      const data = await service.cancelSession(
        req.user.id,
        req.params.id,
        req.validated?.body ?? req.body
      );
      return ApiResponse.ok(res, data, 'Study session cancelled.');
    }),
  };
}

export const sessionController = createSessionController();

export default sessionController;
