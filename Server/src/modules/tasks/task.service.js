import { ApiError } from '../../utils/ApiError.js';
import { subtaskService } from './subtask.service.js';
import { taskRepository } from './task.repository.js';

/**
 * Tasks domain service (FR-TASK-01..04, BR-01, BR-03).
 * Computes overdue indicators dynamically without silently altering task status.
 */
export const taskService = {
  repository: taskRepository,
  subtasks: subtaskService,

  async listTasks(_userId, _filters) {
    throw ApiError.notImplemented('Task listing (GET /api/v1/tasks) is awaiting implementation.');
  },

  async getTaskById(_userId, _taskId) {
    throw ApiError.notImplemented('Task detail lookup (GET /api/v1/tasks/:id) is awaiting implementation.');
  },

  async createTask(_userId, _payload) {
    throw ApiError.notImplemented('Task creation (POST /api/v1/tasks) is awaiting implementation.');
  },

  async updateTask(_userId, _taskId, _payload) {
    throw ApiError.notImplemented('Task update (PATCH /api/v1/tasks/:id) is awaiting implementation.');
  },

  async updateTaskStatus(_userId, _taskId, _status) {
    throw ApiError.notImplemented('Task status update (PATCH /api/v1/tasks/:id/status) is awaiting implementation.');
  },

  async deleteTask(_userId, _taskId) {
    throw ApiError.notImplemented('Task deletion (DELETE /api/v1/tasks/:id) is awaiting implementation.');
  },
};

export default taskService;
