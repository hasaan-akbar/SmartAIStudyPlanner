import { ERROR_CODES } from '../../constants/errorCodes.js';
import { withTransaction } from '../../database/connection.js';
import { ApiError } from '../../utils/ApiError.js';
import { taskRepository as defaultTaskRepository } from './task.repository.js';

export function formatSubtask(row) {
  if (!row) return null;
  return {
    id: row.id,
    task_id: row.task_id,
    title: row.title,
    is_completed: Boolean(row.is_completed),
    sort_order: Number(row.sort_order ?? 0),
  };
}

/**
 * Factory creating the subtask service scoped strictly to authenticated user-owned tasks.
 */
export function createSubtaskService({
  repository = defaultTaskRepository,
  transactionRunner = withTransaction,
} = {}) {
  async function requireOwnedTask(userId, taskId, connection = null) {
    const task = await repository.findByIdForUser(Number(taskId), userId, connection);
    if (!task) {
      throw ApiError.notFound(
        'The requested task could not be found on your account.',
        ERROR_CODES.TASK_NOT_FOUND
      );
    }
    return task;
  }

  return {
    repository,

    async listSubtasks(userId, taskId) {
      await requireOwnedTask(userId, taskId);
      const rows = await repository.findSubtasksByTask(Number(taskId));
      return rows.map(formatSubtask);
    },

    async replaceSubtasks(userId, taskId, subtasks, connection = null) {
      const execute = async (conn) => {
        await requireOwnedTask(userId, taskId, conn);
        const rows = await repository.syncSubtasks(Number(taskId), subtasks, conn);
        return rows.map(formatSubtask);
      };

      if (connection) {
        return execute(connection);
      }
      return transactionRunner(execute);
    },

    async toggleSubtask(userId, taskId, subtaskId, isCompleted) {
      return transactionRunner(async (connection) => {
        await requireOwnedTask(userId, taskId, connection);
        const updated = await repository.toggleSubtask(
          Number(subtaskId),
          Number(taskId),
          Boolean(isCompleted),
          connection
        );
        if (!updated) {
          throw ApiError.notFound(
            'The requested subtask was not found on this task.',
            ERROR_CODES.RESOURCE_NOT_FOUND
          );
        }
        return formatSubtask(updated);
      });
    },
  };
}

export const subtaskService = createSubtaskService();

export default subtaskService;
