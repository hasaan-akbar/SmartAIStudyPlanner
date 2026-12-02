import { ApiResponse } from '../../utils/ApiResponse.js';
import { asyncHandler } from '../../utils/asyncHandler.js';
import { examService } from './exam.service.js';

/**
 * HTTP controller for examinations & deadline management endpoints.
 */
export const examController = {
  list: asyncHandler(async (req, res) => {
    const data = await examService.listExams(req.user.id, req.query);
    return ApiResponse.ok(res, data, 'Examinations retrieved.');
  }),

  getById: asyncHandler(async (req, res) => {
    const data = await examService.getExamById(req.user.id, req.params.id);
    return ApiResponse.ok(res, data, 'Examination retrieved.');
  }),

  create: asyncHandler(async (req, res) => {
    const data = await examService.createExam(req.user.id, req.validated?.body ?? req.body);
    return ApiResponse.created(res, data, 'Examination created.');
  }),

  update: asyncHandler(async (req, res) => {
    const data = await examService.updateExam(req.user.id, req.params.id, req.validated?.body ?? req.body);
    return ApiResponse.ok(res, data, 'Examination updated.');
  }),

  remove: asyncHandler(async (req, res) => {
    await examService.deleteExam(req.user.id, req.params.id);
    return ApiResponse.noContent(res);
  }),
};

export default examController;
