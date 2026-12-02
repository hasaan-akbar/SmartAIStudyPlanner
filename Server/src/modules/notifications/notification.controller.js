import { ApiResponse } from '../../utils/ApiResponse.js';
import { asyncHandler } from '../../utils/asyncHandler.js';
import { notificationService } from './notification.service.js';

/**
 * HTTP controller for notifications centre and notification settings endpoints.
 */
export const notificationController = {
  list: asyncHandler(async (req, res) => {
    const data = await notificationService.listNotifications(req.user.id);
    return ApiResponse.ok(res, data, 'Notifications retrieved.');
  }),

  markRead: asyncHandler(async (req, res) => {
    const data = await notificationService.markAsRead(req.user.id, req.params.id);
    return ApiResponse.ok(res, data, 'Notification marked as read.');
  }),

  markAllRead: asyncHandler(async (req, res) => {
    const data = await notificationService.markAllAsRead(req.user.id);
    return ApiResponse.ok(res, data, 'All notifications marked as read.');
  }),

  getPreferences: asyncHandler(async (req, res) => {
    const data = await notificationService.getPreferences(req.user.id);
    return ApiResponse.ok(res, data, 'Notification preferences retrieved.');
  }),

  updatePreferences: asyncHandler(async (req, res) => {
    const data = await notificationService.updatePreferences(req.user.id, req.validated?.body ?? req.body);
    return ApiResponse.ok(res, data, 'Notification preferences updated.');
  }),
};

export default notificationController;
