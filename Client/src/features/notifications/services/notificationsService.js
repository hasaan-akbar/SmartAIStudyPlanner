import { normalizeApiError } from '../../../services/api/errorNormalizer.js';
import httpClient from '../../../services/api/httpClient.js';
import {
  normalizeNotificationSettingsResponse,
  serializeNotificationSettingsPayload,
} from '../validations/notificationSettingsUtils.js';
import {
  normalizeNotification,
  normalizeNotificationsResponse,
} from '../validations/notificationsUtils.js';

export const NOTIFICATIONS_UNREAD_EVENT = 'sasp:notifications-unread-sync';
export const NOTIFICATIONS_INVALIDATE_EVENT = 'sasp:notifications-invalidate';

let cachedUnreadCount = null;

export function getCachedUnreadCount() {
  return cachedUnreadCount;
}

export function syncUnreadNotificationCount(count) {
  const nextCount = typeof count === 'number' && Number.isFinite(count) ? Math.max(0, count) : 0;
  cachedUnreadCount = nextCount;
  if (typeof window !== 'undefined') {
    window.dispatchEvent(
      new CustomEvent(NOTIFICATIONS_UNREAD_EVENT, { detail: { unreadCount: nextCount } })
    );
  }
}

export function emitNotificationsInvalidate() {
  if (typeof window !== 'undefined') {
    window.dispatchEvent(new CustomEvent(NOTIFICATIONS_INVALIDATE_EVENT));
  }
}

function isCanceledError(error) {
  return (
    error?.code === 'ERR_CANCELED' ||
    error?.name === 'CanceledError' ||
    error?.name === 'AbortError'
  );
}

/**
 * Centralized Notifications Centre API client (SRS §12.2):
 * - GET /api/v1/notifications
 * - PATCH /api/v1/notifications/:id/read
 * - POST /api/v1/notifications/read-all
 */
export const notificationsService = {
  async listNotifications({ signal } = {}) {
    try {
      const response = await httpClient.get('/notifications', { signal });
      return normalizeNotificationsResponse(response.data);
    } catch (error) {
      if (isCanceledError(error)) {
        const canceled = new Error('Notifications request canceled');
        canceled.isCanceled = true;
        throw canceled;
      }
      throw normalizeApiError(error, 'notifications');
    }
  },

  async markAsRead(notificationId) {
    try {
      const response = await httpClient.patch(
        `/notifications/${encodeURIComponent(String(notificationId))}/read`
      );
      const raw = response.data?.data ?? response.data?.notification ?? response.data;
      return normalizeNotification(raw);
    } catch (error) {
      throw normalizeApiError(error, 'notifications');
    }
  },

  async markAllAsRead() {
    try {
      const response = await httpClient.post('/notifications/read-all');
      return response.data?.data ?? response.data ?? { updated: true };
    } catch (error) {
      throw normalizeApiError(error, 'notifications');
    }
  },

  /**
   * Notification Settings API boundaries (Screen 36):
   * - GET /api/v1/notifications/preferences
   * - PUT /api/v1/notifications/preferences
   */
  async fetchPreferences({ signal } = {}) {
    try {
      const response = await httpClient.get('/notifications/preferences', { signal });
      return normalizeNotificationSettingsResponse(response.data);
    } catch (error) {
      if (isCanceledError(error)) {
        const canceled = new Error('Notification preferences request canceled');
        canceled.isCanceled = true;
        throw canceled;
      }
      throw normalizeApiError(error, 'notificationSettings');
    }
  },

  async updatePreferences(settings, capabilities, browserPermission) {
    try {
      const payload = serializeNotificationSettingsPayload(
        settings,
        capabilities,
        browserPermission
      );
      const response = await httpClient.put('/notifications/preferences', payload);
      return normalizeNotificationSettingsResponse(response.data);
    } catch (error) {
      throw normalizeApiError(error, 'notificationSettings');
    }
  },
};
