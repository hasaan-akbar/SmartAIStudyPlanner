import { Router } from 'express';
import { authenticate } from '../../middleware/authenticate.js';
import { validateRequest } from '../../middleware/validateRequest.js';
import { createNotificationController, notificationController } from './notification.controller.js';
import {
  deleteNotificationSchema,
  listNotificationsQuerySchema,
  markReadStateSchema,
  notificationIdSchema,
  updateNotificationPreferencesSchema,
} from './notification.validation.js';

/**
 * Factory for the Notifications Express router (injectable controller for tests).
 */
export function createNotificationRouter(controller = notificationController) {
  const router = Router();

  router.use(authenticate);

  router.get('/', validateRequest(listNotificationsQuerySchema), controller.list);
  router.get('/preferences', controller.getPreferences);
  router.put(
    '/preferences',
    validateRequest(updateNotificationPreferencesSchema),
    controller.updatePreferences
  );
  // Support both POST (used by Client) and PATCH (documented in SRS §12.2)
  router.post('/read-all', controller.markAllRead);
  router.patch('/read-all', controller.markAllRead);

  router.get('/:id', validateRequest(notificationIdSchema), controller.getById);
  router.patch('/:id/read', validateRequest(markReadStateSchema), controller.markRead);
  router.patch('/:id/unread', validateRequest(notificationIdSchema), controller.markUnread);
  router.patch('/:id/archive', validateRequest(notificationIdSchema), controller.archive);
  router.delete('/:id', validateRequest(deleteNotificationSchema), controller.remove);

  return router;
}

export const notificationRouter = createNotificationRouter();

export default notificationRouter;
