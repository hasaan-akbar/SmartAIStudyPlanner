import { ApiResponse } from '../../utils/ApiResponse.js';
import { asyncHandler } from '../../utils/asyncHandler.js';
import { notificationService } from './notification.service.js';

/**
 * Factory for the Notifications Centre & Notification Settings HTTP controller.
 */
export function createNotificationController(service = notificationService) {
  return {
    list: asyncHandler(async (req, res) => {
      const query = req.validated?.query || req.query;
      const data = await service.listNotifications(req.user.id, query);
      return ApiResponse.ok(res, data, 'Notifications retrieved.');
    }),

    getById: asyncHandler(async (req, res) => {
      const id = req.validated?.params?.id ?? req.params.id;
      const data = await service.getNotificationById(req.user.id, id);
      return ApiResponse.ok(res, data, 'Notification retrieved.');
    }),

    markRead: asyncHandler(async (req, res) => {
      const id = req.validated?.params?.id ?? req.params.id;
      const isRead = req.validated?.body?.is_read ?? true;
      const data = await service.markAsRead(req.user.id, id, { isRead });
      return ApiResponse.ok(
        res,
        data,
        isRead ? 'Notification marked as read.' : 'Notification marked as unread.'
      );
    }),

    markUnread: asyncHandler(async (req, res) => {
      const id = req.validated?.params?.id ?? req.params.id;
      const data = await service.markAsRead(req.user.id, id, { isRead: false });
      return ApiResponse.ok(res, data, 'Notification marked as unread.');
    }),

    markAllRead: asyncHandler(async (req, res) => {
      const data = await service.markAllAsRead(req.user.id);
      return ApiResponse.ok(res, data, 'All notifications marked as read.');
    }),

    archive: asyncHandler(async (req, res) => {
      const id = req.validated?.params?.id ?? req.params.id;
      const data = await service.deleteOrArchiveNotification(req.user.id, id, {
        permanent: false,
      });
      return ApiResponse.ok(res, data, 'Notification archived.');
    }),

    remove: asyncHandler(async (req, res) => {
      const id = req.validated?.params?.id ?? req.params.id;
      const permanent = Boolean(req.validated?.query?.permanent);
      const data = await service.deleteOrArchiveNotification(req.user.id, id, { permanent });
      return ApiResponse.ok(
        res,
        data,
        permanent ? 'Notification deleted.' : 'Notification archived.'
      );
    }),

    getPreferences: asyncHandler(async (req, res) => {
      const data = await service.getPreferences(req.user.id);
      return ApiResponse.ok(res, data, 'Notification preferences retrieved.');
    }),

    updatePreferences: asyncHandler(async (req, res) => {
      const data = await service.updatePreferences(req.user.id, req.validated?.body ?? req.body);
      return ApiResponse.ok(res, data, 'Notification preferences updated.');
    }),
  };
}

export const notificationController = createNotificationController();

export default notificationController;
