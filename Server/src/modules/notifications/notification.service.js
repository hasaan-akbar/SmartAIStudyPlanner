import { ApiError } from '../../utils/ApiError.js';
import { notificationRepository } from './notification.repository.js';

/**
 * Notifications & preferences domain service (FR-NOTIF-01..02).
 */
export const notificationService = {
  repository: notificationRepository,

  async listNotifications(_userId) {
    throw ApiError.notImplemented('Notifications listing (GET /api/v1/notifications) is awaiting implementation.');
  },

  async markAsRead(_userId, _notificationId) {
    throw ApiError.notImplemented('Mark notification read (PATCH /api/v1/notifications/:id/read) is awaiting implementation.');
  },

  async markAllAsRead(_userId) {
    throw ApiError.notImplemented('Mark all notifications read (POST/PATCH /api/v1/notifications/read-all) is awaiting implementation.');
  },

  async getPreferences(_userId) {
    throw ApiError.notImplemented('Notification preferences lookup (GET /api/v1/notifications/preferences) is awaiting implementation.');
  },

  async updatePreferences(_userId, _payload) {
    throw ApiError.notImplemented('Notification preferences update (PUT /api/v1/notifications/preferences) is awaiting implementation.');
  },
};

export default notificationService;
