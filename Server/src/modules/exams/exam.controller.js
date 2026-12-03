import { ApiResponse } from '../../utils/ApiResponse.js';
import { asyncHandler } from '../../utils/asyncHandler.js';
import { examService as defaultExamService } from './exam.service.js';

/**
 * Factory creating the thin HTTP controller for examinations & deadlines endpoints.
 * Every operation scopes strictly to `req.user.id`.
 */
export function createExamController({ service = defaultExamService } = {}) {
  return {
    list: asyncHandler(async (req, res) => {
      const data = await service.listExams(req.user.id, req.validated?.query ?? req.query);
      return ApiResponse.ok(res, data, 'Examinations retrieved.');
    }),

    getById: asyncHandler(async (req, res) => {
      const data = await service.getExamById(req.user.id, req.params.id);
      return ApiResponse.ok(res, data, 'Examination retrieved.');
    }),

    create: asyncHandler(async (req, res) => {
      const data = await service.createExam(req.user.id, req.validated?.body ?? req.body);
      return ApiResponse.created(res, data, 'Examination created.');
    }),

    update: asyncHandler(async (req, res) => {
      const data = await service.updateExam(
        req.user.id,
        req.params.id,
        req.validated?.body ?? req.body
      );
      return ApiResponse.ok(res, data, 'Examination updated.');
    }),

    remove: asyncHandler(async (req, res) => {
      await service.deleteExam(req.user.id, req.params.id);
      return ApiResponse.noContent(res);
    }),
  };
}

export const examController = createExamController();

export default examController;
