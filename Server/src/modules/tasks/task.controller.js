import { ApiResponse } from '../../utils/ApiResponse.js';
import { asyncHandler } from '../../utils/asyncHandler.js';
import { subtaskService as defaultSubtaskService } from './subtask.service.js';
import { taskService as defaultTaskService } from './task.service.js';

/**
 * Factory creating the thin HTTP controller for task and subtask management endpoints.
 * Every operation scopes strictly to `req.user.id`.
 */
export function createTaskController({
  service = defaultTaskService,
  subtasks = service?.subtasks || defaultSubtaskService,
} = {}) {
  return {
    list: asyncHandler(async (req, res) => {
      const data = await service.listTasks(req.user.id, req.validated?.query ?? req.query);
      return ApiResponse.ok(res, data, 'Tasks retrieved.');
    }),

    getById: asyncHandler(async (req, res) => {
      const data = await service.getTaskById(req.user.id, req.params.id);
      return ApiResponse.ok(res, data, 'Task details retrieved.');
    }),

    create: asyncHandler(async (req, res) => {
      const data = await service.createTask(req.user.id, req.validated?.body ?? req.body);
      return ApiResponse.created(res, data, 'Task created.');
    }),

    update: asyncHandler(async (req, res) => {
      const data = await service.updateTask(
        req.user.id,
        req.params.id,
        req.validated?.body ?? req.body
      );
      return ApiResponse.ok(res, data, 'Task updated.');
    }),

    updateStatus: asyncHandler(async (req, res) => {
      const data = await service.updateTaskStatus(
        req.user.id,
        req.params.id,
        (req.validated?.body ?? req.body).status
      );
      return ApiResponse.ok(res, data, 'Task status updated.');
    }),

    remove: asyncHandler(async (req, res) => {
      await service.deleteTask(req.user.id, req.params.id);
      return ApiResponse.noContent(res);
    }),

    listSubtasks: asyncHandler(async (req, res) => {
      const data = await subtasks.listSubtasks(req.user.id, req.params.id);
      return ApiResponse.ok(res, { subtasks: data }, 'Subtasks retrieved.');
    }),

    toggleSubtask: asyncHandler(async (req, res) => {
      const body = req.validated?.body ?? req.body;
      const data = await subtasks.toggleSubtask(
        req.user.id,
        req.params.id,
        req.params.subtaskId,
        body.is_completed
      );
      return ApiResponse.ok(res, data, 'Subtask updated.');
    }),
  };
}

export const taskController = createTaskController();

export default taskController;
