import { ApiResponse } from '../../utils/ApiResponse.js';
import { asyncHandler } from '../../utils/asyncHandler.js';
import { taskService } from './task.service.js';

/**
 * HTTP controller for task and subtask management endpoints.
 */
export const taskController = {
  list: asyncHandler(async (req, res) => {
    const data = await taskService.listTasks(req.user.id, req.validated?.query ?? req.query);
    return ApiResponse.ok(res, data, 'Tasks retrieved.');
  }),

  getById: asyncHandler(async (req, res) => {
    const data = await taskService.getTaskById(req.user.id, req.params.id);
    return ApiResponse.ok(res, data, 'Task details retrieved.');
  }),

  create: asyncHandler(async (req, res) => {
    const data = await taskService.createTask(req.user.id, req.validated?.body ?? req.body);
    return ApiResponse.created(res, data, 'Task created.');
  }),

  update: asyncHandler(async (req, res) => {
    const data = await taskService.updateTask(req.user.id, req.params.id, req.validated?.body ?? req.body);
    return ApiResponse.ok(res, data, 'Task updated.');
  }),

  updateStatus: asyncHandler(async (req, res) => {
    const data = await taskService.updateTaskStatus(
      req.user.id,
      req.params.id,
      (req.validated?.body ?? req.body).status
    );
    return ApiResponse.ok(res, data, 'Task status updated.');
  }),

  remove: asyncHandler(async (req, res) => {
    await taskService.deleteTask(req.user.id, req.params.id);
    return ApiResponse.noContent(res);
  }),
};

export default taskController;
