import { Router } from 'express';
import { authenticate } from '../../middleware/authenticate.js';
import { validateRequest } from '../../middleware/validateRequest.js';
import { notificationController } from './notification.controller.js';
import {
  notificationIdSchema,
  updateNotificationPreferencesSchema,
} from './notification.validation.js';

const router = Router();

router.use(authenticate);

router.get('/', notificationController.list);
router.get('/preferences', notificationController.getPreferences);
router.put('/preferences', validateRequest(updateNotificationPreferencesSchema), notificationController.updatePreferences);
// Support both POST (used by Client) and PATCH (documented in SRS §12.2)
router.post('/read-all', notificationController.markAllRead);
router.patch('/read-all', notificationController.markAllRead);
router.patch('/:id/read', validateRequest(notificationIdSchema), notificationController.markRead);

export default router;
