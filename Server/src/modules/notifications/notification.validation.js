import { idParamSchema } from '../../validators/common.validation.js';

/**
 * Validation schemas for notifications and channel preferences (FR-NOTIF-01..02).
 */
export const notificationIdSchema = idParamSchema('id');

export const updateNotificationPreferencesSchema = {
  body(body = {}) {
    const errors = {};
    if (body.channels !== undefined && (typeof body.channels !== 'object' || body.channels === null)) {
      errors.channels = 'Notification channels must be an object.';
    }
    if (body.alerts !== undefined && (typeof body.alerts !== 'object' || body.alerts === null)) {
      errors.alerts = 'Notification alert toggles must be an object.';
    }
    return errors;
  },
};

export default {
  notificationIdSchema,
  updateNotificationPreferencesSchema,
};
