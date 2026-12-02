import { executeQuery } from '../../database/connection.js';
import { ApiError } from '../../utils/ApiError.js';

/**
 * Tasks and subtasks data-access layer (`tasks`, `task_subtasks`) (FR-TASK-01..04, BR-01).
 */
export const taskRepository = {
  async findByIdForUser(taskId, userId) {
    const sql = `
      SELECT id, user_id, subject_id, title, description, due_at, priority,
             estimated_minutes, status, completed_at, created_at, updated_at
      FROM tasks
      WHERE id = ? AND user_id = ?
      LIMIT 1
    `;
    const [rows] = await executeQuery(sql, [taskId, userId]);
    return Array.isArray(rows) ? rows[0] || null : null;
  },

  async findAllForUser(_userId, _filters) {
    throw ApiError.notImplemented('taskRepository.findAllForUser is awaiting implementation.');
  },

  async createForUser(_userId, _taskData, _connection) {
    throw ApiError.notImplemented('taskRepository.createForUser is awaiting implementation.');
  },

  async updateForUser(_taskId, _userId, _updates) {
    throw ApiError.notImplemented('taskRepository.updateForUser is awaiting implementation.');
  },

  async updateStatusForUser(_taskId, _userId, _status) {
    throw ApiError.notImplemented('taskRepository.updateStatusForUser is awaiting implementation.');
  },

  async deleteForUser(_taskId, _userId) {
    throw ApiError.notImplemented('taskRepository.deleteForUser is awaiting implementation.');
  },

  async findSubtasksByTask(_taskId) {
    throw ApiError.notImplemented('taskRepository.findSubtasksByTask is awaiting implementation.');
  },

  async syncSubtasks(_taskId, _subtasks, _connection) {
    throw ApiError.notImplemented('taskRepository.syncSubtasks is awaiting implementation.');
  },
};

export default taskRepository;
