import { ApiError } from '../../utils/ApiError.js';
import { taskRepository } from './task.repository.js';

/**
 * Subtask management service scoped to authenticated user-owned tasks (`task_subtasks`).
 */
export const subtaskService = {
  repository: taskRepository,

  async listSubtasks(_userId, _taskId) {
    throw ApiError.notImplemented('Subtask listing is awaiting implementation.');
  },

  async replaceSubtasks(_userId, _taskId, _subtasks) {
    throw ApiError.notImplemented('Subtask synchronization is awaiting implementation.');
  },

  async toggleSubtask(_userId, _taskId, _subtaskId, _isCompleted) {
    throw ApiError.notImplemented('Subtask completion toggle is awaiting implementation.');
  },
};

export default subtaskService;
