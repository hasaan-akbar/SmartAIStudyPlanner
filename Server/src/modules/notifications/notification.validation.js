import {
  idParamSchema,
  validatePaginationQuery,
} from '../../validators/common.validation.js';

export const ALLOWED_READ_FILTERS = Object.freeze(['all', 'unread', 'read']);
export const ALLOWED_CATEGORY_FILTERS = Object.freeze([
  'all',
  'reminder',
  'deadline',
  'subscription',
  'account',
  'system',
]);
export const ALLOWED_BROWSER_PERMISSIONS = Object.freeze([
  'default',
  'granted',
  'denied',
  'unsupported',
]);

const FORBIDDEN_CLIENT_FIELDS = Object.freeze(['user_id', 'userId', 'capabilities', 'server_capabilities']);

function checkForbiddenFields(body, errors) {
  if (!body || typeof body !== 'object') return;
  for (const field of FORBIDDEN_CLIENT_FIELDS) {
    if (Object.prototype.hasOwnProperty.call(body, field) && body[field] !== undefined) {
      errors[field] = `Field '${field}' is server-managed and cannot be supplied by clients.`;
    }
  }
}

function parseBooleanFlag(value, fieldName, errors) {
  if (typeof value === 'boolean') return value;
  errors[fieldName] = `${fieldName} must be a boolean.`;
  return undefined;
}

/**
 * Validation schemas for Notifications Centre and Notification Settings (FR-NOTIF-01..02).
 */
export const notificationIdSchema = idParamSchema('id');

export const listNotificationsQuerySchema = {
  query(query = {}) {
    const { errors, normalized } = validatePaginationQuery(query, {
      defaultLimit: 50,
      maxLimit: 100,
    });

    const rawRead = query.read ?? query.status ?? 'all';
    const read = String(rawRead).trim().toLowerCase();
    if (!ALLOWED_READ_FILTERS.includes(read)) {
      errors.read = `read filter must be one of: ${ALLOWED_READ_FILTERS.join(', ')}.`;
    }

    const rawCategory = query.category ?? query.type ?? 'all';
    const category = String(rawCategory).trim().toLowerCase();
    if (!ALLOWED_CATEGORY_FILTERS.includes(category)) {
      errors.category = `category filter must be one of: ${ALLOWED_CATEGORY_FILTERS.join(', ')}.`;
    }

    const includeArchived =
      query.include_archived !== undefined
        ? ['true', '1', 'yes'].includes(String(query.include_archived).trim().toLowerCase())
        : false;

    return {
      errors,
      value: {
        page: normalized.page,
        limit: normalized.limit,
        read,
        category,
        includeArchived,
      },
    };
  },
};

export const markReadStateSchema = {
  params: notificationIdSchema.params,
  body(body = {}) {
    const errors = {};
    if (body === undefined || body === null || (typeof body === 'object' && Object.keys(body).length === 0)) {
      return { errors, value: { is_read: true } };
    }
    if (typeof body !== 'object' || Array.isArray(body)) {
      return { errors: { body: 'Request body must be a JSON object.' } };
    }

    const rawIsRead = body.is_read ?? body.isRead;
    if (rawIsRead !== undefined && typeof rawIsRead !== 'boolean') {
      errors.is_read = 'is_read must be a boolean.';
    }

    return {
      errors,
      value: {
        is_read: rawIsRead === undefined ? true : rawIsRead,
      },
    };
  },
};

export const deleteNotificationSchema = {
  params: notificationIdSchema.params,
  query(query = {}) {
    const permanent =
      query.permanent !== undefined
        ? ['true', '1', 'yes'].includes(String(query.permanent).trim().toLowerCase())
        : false;
    return {
      errors: {},
      value: { permanent },
    };
  },
};

export const updateNotificationPreferencesSchema = {
  body(body = {}) {
    const errors = {};
    if (!body || typeof body !== 'object' || Array.isArray(body)) {
      return { errors: { body: 'Request body must be a JSON object.' } };
    }

    checkForbiddenFields(body, errors);

    if (
      body.channels === undefined &&
      body.alerts === undefined &&
      body.browser_notifications_enabled === undefined
    ) {
      errors.body = 'Provide at least one preference section (channels or alerts) to update.';
    }

    const normalizedChannels = {};
    const normalizedAlerts = {};

    if (body.channels !== undefined) {
      if (typeof body.channels !== 'object' || body.channels === null || Array.isArray(body.channels)) {
        errors.channels = 'Notification channels must be a JSON object.';
      } else {
        const ch = body.channels;
        // Format A (Screen 36 Notification Settings): flat boolean channel flags
        const inAppRaw = ch.in_app ?? ch.inApp;
        const emailRaw = ch.email;
        const browserRaw = ch.browser;
        const smsRaw = ch.sms;

        if (inAppRaw !== undefined) {
          normalizedChannels.in_app = parseBooleanFlag(inAppRaw, 'channels.in_app', errors);
        }
        if (emailRaw !== undefined) {
          normalizedChannels.email = parseBooleanFlag(emailRaw, 'channels.email', errors);
        }
        if (browserRaw !== undefined) {
          normalizedChannels.browser = parseBooleanFlag(browserRaw, 'channels.browser', errors);
        }
        if (smsRaw !== undefined) {
          normalizedChannels.sms = parseBooleanFlag(smsRaw, 'channels.sms', errors);
        }

        // Format B (Onboarding Notification Preferences): nested per-category { in_app, email } objects
        const nestedMap = [
          ['study_sessions', 'study_reminders'],
          ['upcoming_exams', 'exam_reminders'],
          ['task_deadlines', 'task_deadlines'],
          ['account_alerts', 'account_alerts'],
          ['subscription_alerts', 'subscription_alerts'],
        ];

        let sawNested = false;
        let anyNestedInApp = false;
        let anyNestedEmail = false;
        for (const [nestedKey, alertKey] of nestedMap) {
          if (ch[nestedKey] !== undefined) {
            if (typeof ch[nestedKey] !== 'object' || ch[nestedKey] === null || Array.isArray(ch[nestedKey])) {
              errors[`channels.${nestedKey}`] = `channels.${nestedKey} must be an object with boolean flags.`;
              continue;
            }
            sawNested = true;
            const entry = ch[nestedKey];
            const entryInApp = entry.in_app ?? entry.inApp;
            const entryEmail = entry.email;
            if (entryInApp !== undefined) {
              parseBooleanFlag(entryInApp, `channels.${nestedKey}.in_app`, errors);
            }
            if (entryEmail !== undefined) {
              parseBooleanFlag(entryEmail, `channels.${nestedKey}.email`, errors);
            }
            if (entryInApp === true) anyNestedInApp = true;
            if (entryEmail === true) anyNestedEmail = true;
            normalizedAlerts[alertKey] = Boolean(entryInApp || entryEmail);
          }
        }
        if (sawNested) {
          if (normalizedChannels.in_app === undefined) normalizedChannels.in_app = anyNestedInApp;
          if (normalizedChannels.email === undefined) normalizedChannels.email = anyNestedEmail;
        }
      }
    }

    if (body.alerts !== undefined) {
      if (typeof body.alerts !== 'object' || body.alerts === null || Array.isArray(body.alerts)) {
        errors.alerts = 'Notification alert toggles must be a JSON object.';
      } else {
        const al = body.alerts;
        const alertKeys = [
          ['study_reminders', 'studyReminders'],
          ['exam_reminders', 'examReminders'],
          ['task_deadlines', 'taskDeadlines'],
          ['account_alerts', 'accountAlerts'],
          ['subscription_alerts', 'subscriptionAlerts'],
        ];
        for (const [snakeKey, camelKey] of alertKeys) {
          const raw = al[snakeKey] ?? al[camelKey];
          if (raw !== undefined) {
            normalizedAlerts[snakeKey] = parseBooleanFlag(raw, `alerts.${snakeKey}`, errors);
          }
        }
      }
    }

    if (body.browser_notifications_enabled !== undefined) {
      normalizedChannels.browser = parseBooleanFlag(
        body.browser_notifications_enabled,
        'browser_notifications_enabled',
        errors
      );
    }

    let browserPermissionState = null;
    const rawPerm = body.browser_permission_state ?? body.browserPermissionState;
    if (rawPerm !== undefined && rawPerm !== null && String(rawPerm).trim() !== '') {
      const perm = String(rawPerm).trim().toLowerCase();
      if (!ALLOWED_BROWSER_PERMISSIONS.includes(perm)) {
        errors.browser_permission_state = `browser_permission_state must be one of: ${ALLOWED_BROWSER_PERMISSIONS.join(', ')}.`;
      } else {
        browserPermissionState = perm;
      }
    }

    return {
      errors,
      value: {
        channels: normalizedChannels,
        alerts: normalizedAlerts,
        browserPermissionState,
      },
    };
  },
};

export default {
  ALLOWED_READ_FILTERS,
  ALLOWED_CATEGORY_FILTERS,
  ALLOWED_BROWSER_PERMISSIONS,
  notificationIdSchema,
  listNotificationsQuerySchema,
  markReadStateSchema,
  deleteNotificationSchema,
  updateNotificationPreferencesSchema,
};
