import { executeQuery } from '../../database/connection.js';
import { ApiError } from '../../utils/ApiError.js';

/**
 * Notifications data-access layer (`notifications`, user preference columns) (FR-NOTIF-01..02, BR-01).
 */
export const notificationRepository = {
  async findAllForUser(userId) {
    const sql = `
      SELECT id, user_id, type, title, body, read_at, created_at
      FROM notifications
      WHERE user_id = ?
      ORDER BY created_at DESC
      LIMIT 100
    `;
    const [rows] = await executeQuery(sql, [userId]);
    return rows;
  },

  async markReadForUser(_notificationId, _userId) {
    throw ApiError.notImplemented('notificationRepository.markReadForUser is awaiting implementation.');
  },

  async markAllReadForUser(_userId) {
    throw ApiError.notImplemented('notificationRepository.markAllReadForUser is awaiting implementation.');
  },

  async findPreferencesForUser(_userId) {
    throw ApiError.notImplemented('notificationRepository.findPreferencesForUser is awaiting implementation.');
  },

  async updatePreferencesForUser(_userId, _preferences) {
    throw ApiError.notImplemented('notificationRepository.updatePreferencesForUser is awaiting implementation.');
  },
};

export default notificationRepository;
