import { emailProvider as defaultEmailProvider } from '../../providers/email/emailProvider.js';
import { ApiError } from '../../utils/ApiError.js';
import { addDays, addMinutes } from '../../utils/dateUtils.js';
import { logger } from '../../utils/logger.js';
import { notificationRepository } from './notification.repository.js';

export const NOTIFICATION_EVENT_SPECS = Object.freeze({
  upcoming_exam: Object.freeze({
    type: 'deadline',
    entityType: 'exam',
    alertKey: 'exam_reminders',
    defaultActionLabel: 'View Exam Details',
    buildActionUrl: () => '/exams',
  }),
  task_deadline: Object.freeze({
    type: 'deadline',
    entityType: 'task',
    alertKey: 'task_deadlines',
    defaultActionLabel: 'Open Task',
    buildActionUrl: (entityId) => (entityId ? `/tasks/${encodeURIComponent(String(entityId))}` : '/tasks'),
  }),
  study_reminder: Object.freeze({
    type: 'reminder',
    entityType: 'study_session',
    alertKey: 'study_reminders',
    defaultActionLabel: 'Open Focus Session',
    buildActionUrl: (entityId) =>
      entityId ? `/sessions/${encodeURIComponent(String(entityId))}/focus` : '/focus',
  }),
  plan_update: Object.freeze({
    type: 'reminder',
    entityType: 'study_plan',
    alertKey: 'study_reminders',
    defaultActionLabel: 'Review Study Plan',
    buildActionUrl: (entityId) =>
      entityId ? `/planner/plans/${encodeURIComponent(String(entityId))}` : '/planner',
  }),
  subscription_alert: Object.freeze({
    type: 'subscription',
    entityType: 'subscription',
    alertKey: 'subscription_alerts',
    defaultActionLabel: 'Manage Subscription',
    buildActionUrl: () => '/settings/billing',
  }),
  account_alert: Object.freeze({
    type: 'account',
    entityType: 'account',
    alertKey: 'account_alerts',
    defaultActionLabel: 'Account Security',
    buildActionUrl: () => '/settings/security',
  }),
});

export const DEFAULT_NOTIFICATION_PREFERENCES = Object.freeze({
  channels: Object.freeze({
    in_app: true,
    email: true,
    browser: false,
    sms: false,
  }),
  alerts: Object.freeze({
    study_reminders: true,
    exam_reminders: true,
    task_deadlines: true,
    account_alerts: true,
    subscription_alerts: true,
  }),
});

function safeParseJson(raw, fallback = null) {
  if (!raw) return fallback;
  if (typeof raw === 'object') return raw;
  try {
    return JSON.parse(String(raw));
  } catch {
    return fallback;
  }
}

function sanitizeInternalRoute(url) {
  if (typeof url !== 'string') return null;
  const trimmed = url.trim();
  if (!trimmed.startsWith('/') || trimmed.startsWith('//')) return null;
  return trimmed.slice(0, 255);
}

function escapeHtml(text) {
  return String(text ?? '')
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#39;');
}

function normalizeCategoryFromRow(type) {
  const value = String(type || '').toLowerCase();
  if (value === 'system') return 'account';
  if (['reminder', 'deadline', 'subscription', 'account'].includes(value)) return value;
  return 'reminder';
}

function serializeNotification(row) {
  if (!row) return null;
  const readAt = row.read_at ? new Date(row.read_at).toISOString() : null;
  const archivedAt = row.archived_at ? new Date(row.archived_at).toISOString() : null;
  const createdAt = row.created_at ? new Date(row.created_at).toISOString() : null;

  return {
    id: Number(row.id),
    user_id: Number(row.user_id),
    type: row.type,
    category: normalizeCategoryFromRow(row.type),
    entity_type: row.entity_type || null,
    entity_id: row.entity_id !== null && row.entity_id !== undefined ? Number(row.entity_id) : null,
    title: String(row.title || ''),
    body: String(row.body || ''),
    message: String(row.body || ''),
    action_url: row.action_url || null,
    action_label: row.action_label || null,
    is_read: Boolean(readAt),
    read_at: readAt,
    is_archived: Boolean(archivedAt),
    archived_at: archivedAt,
    created_at: createdAt,
  };
}

function isEmailProviderAvailable(emailProvider) {
  if (!emailProvider) return false;
  if (emailProvider.transport && typeof emailProvider.transport.sendMail === 'function') {
    return true;
  }
  if (typeof emailProvider.isConfigured === 'function') {
    return Boolean(emailProvider.isConfigured());
  }
  return false;
}

function buildCapabilities(userCtx, emailProvider) {
  return {
    in_app: true,
    email: isEmailProviderAvailable(emailProvider),
    browser: true,
    sms: false,
    email_verified: Boolean(userCtx?.email_verified_at),
    email_address: userCtx?.email ? String(userCtx.email) : '',
  };
}

/**
 * Normalizes stored `user_profiles.notification_preferences_json` (supporting both Screen 36
 * flat structure and Onboarding nested structure) while enforcing server capability ceilings.
 */
function normalizeStoredPreferences(rawJson, capabilities) {
  const parsed = safeParseJson(rawJson, {}) || {};
  const rawChannels =
    parsed.channels && typeof parsed.channels === 'object' ? parsed.channels : {};
  const rawAlerts =
    parsed.alerts && typeof parsed.alerts === 'object' ? parsed.alerts : {};

  // Handle legacy/onboarding nested channel objects if flat fields are absent
  const nestedInAppValues = [
    rawChannels.study_sessions?.in_app,
    rawChannels.upcoming_exams?.in_app,
    rawChannels.task_deadlines?.in_app,
    rawChannels.account_alerts?.in_app,
  ].filter((v) => typeof v === 'boolean');

  const nestedEmailValues = [
    rawChannels.study_sessions?.email,
    rawChannels.upcoming_exams?.email,
    rawChannels.task_deadlines?.email,
    rawChannels.account_alerts?.email,
  ].filter((v) => typeof v === 'boolean');

  const rawInApp =
    rawChannels.in_app ??
    rawChannels.inApp ??
    (nestedInAppValues.length > 0 ? nestedInAppValues.some(Boolean) : DEFAULT_NOTIFICATION_PREFERENCES.channels.in_app);

  const rawEmail =
    rawChannels.email ??
    (nestedEmailValues.length > 0 ? nestedEmailValues.some(Boolean) : DEFAULT_NOTIFICATION_PREFERENCES.channels.email);

  const rawBrowser =
    rawChannels.browser ??
    parsed.browser_notifications_enabled ??
    DEFAULT_NOTIFICATION_PREFERENCES.channels.browser;

  const studyReminders =
    rawAlerts.study_reminders ??
    rawAlerts.studyReminders ??
    (rawChannels.study_sessions !== undefined
      ? Boolean(rawChannels.study_sessions?.in_app || rawChannels.study_sessions?.email)
      : DEFAULT_NOTIFICATION_PREFERENCES.alerts.study_reminders);

  const examReminders =
    rawAlerts.exam_reminders ??
    rawAlerts.examReminders ??
    (rawChannels.upcoming_exams !== undefined
      ? Boolean(rawChannels.upcoming_exams?.in_app || rawChannels.upcoming_exams?.email)
      : DEFAULT_NOTIFICATION_PREFERENCES.alerts.exam_reminders);

  const taskDeadlines =
    rawAlerts.task_deadlines ??
    rawAlerts.taskDeadlines ??
    (rawChannels.task_deadlines !== undefined
      ? Boolean(rawChannels.task_deadlines?.in_app || rawChannels.task_deadlines?.email)
      : DEFAULT_NOTIFICATION_PREFERENCES.alerts.task_deadlines);

  const accountAlerts =
    rawAlerts.account_alerts ??
    rawAlerts.accountAlerts ??
    (rawChannels.account_alerts !== undefined
      ? Boolean(rawChannels.account_alerts?.in_app || rawChannels.account_alerts?.email)
      : DEFAULT_NOTIFICATION_PREFERENCES.alerts.account_alerts);

  const subscriptionAlerts =
    rawAlerts.subscription_alerts ??
    rawAlerts.subscriptionAlerts ??
    DEFAULT_NOTIFICATION_PREFERENCES.alerts.subscription_alerts;

  return {
    channels: {
      in_app: capabilities.in_app ? Boolean(rawInApp) : false,
      email: capabilities.email && capabilities.email_verified ? Boolean(rawEmail) : false,
      browser: capabilities.browser ? Boolean(rawBrowser) : false,
      sms: false,
    },
    alerts: {
      study_reminders: Boolean(studyReminders),
      exam_reminders: Boolean(examReminders),
      task_deadlines: Boolean(taskDeadlines),
      account_alerts: Boolean(accountAlerts),
      subscription_alerts: Boolean(subscriptionAlerts),
    },
  };
}

/**
 * Factory for the Notifications & Preferences domain service (injectable dependencies for tests).
 */
export function createNotificationService({
  repository = notificationRepository,
  emailProvider = defaultEmailProvider,
  nowProvider = () => new Date(),
} = {}) {
  async function loadUserPreferencesEnvelope(userId) {
    const userCtx = await repository.findUserNotificationContext(userId);
    if (!userCtx) {
      throw ApiError.notFound('User account was not found.');
    }

    const capabilities = buildCapabilities(userCtx, emailProvider);
    const preferences = normalizeStoredPreferences(userCtx.notification_preferences_json, capabilities);
    const updatedAt = userCtx.preferences_updated_at
      ? new Date(userCtx.preferences_updated_at).toISOString()
      : null;

    return {
      userCtx,
      capabilities,
      preferences,
      updatedAt,
    };
  }

  return {
    repository,

    async listNotifications(userId, query = {}) {
      const result = await repository.listForUser(userId, {
        page: query.page ?? 1,
        limit: query.limit ?? 50,
        read: query.read ?? 'all',
        category: query.category ?? 'all',
        includeArchived: Boolean(query.includeArchived),
      });

      const items = result.rows.map(serializeNotification);
      const totalPages = result.total > 0 ? Math.ceil(result.total / result.limit) : 0;

      return {
        items,
        notifications: items,
        unread_count: result.unreadCount,
        total_count: result.total,
        pagination: {
          page: result.page,
          limit: result.limit,
          total: result.total,
          total_pages: totalPages,
        },
      };
    },

    async getNotificationById(userId, notificationId) {
      const row = await repository.findByIdForUser(Number(notificationId), userId);
      if (!row) {
        throw ApiError.notFound('Notification was not found.');
      }
      return serializeNotification(row);
    },

    async markAsRead(userId, notificationId, { isRead = true } = {}) {
      const existing = await repository.findByIdForUser(Number(notificationId), userId);
      if (!existing || existing.archived_at) {
        throw ApiError.notFound('Notification was not found.');
      }

      // Idempotent when already in requested read state
      if (Boolean(existing.read_at) === Boolean(isRead)) {
        return serializeNotification(existing);
      }

      const updated = await repository.setReadStateForUser(
        Number(notificationId),
        userId,
        Boolean(isRead),
        nowProvider()
      );
      if (!updated) {
        throw ApiError.notFound('Notification was not found.');
      }
      return serializeNotification(updated);
    },

    async markAllAsRead(userId) {
      const updatedCount = await repository.markAllReadForUser(userId, nowProvider());
      return {
        updated: true,
        updated_count: updatedCount,
        unread_count: 0,
      };
    },

    async deleteOrArchiveNotification(userId, notificationId, { permanent = false } = {}) {
      const existing = await repository.findByIdForUser(Number(notificationId), userId);
      if (!existing) {
        throw ApiError.notFound('Notification was not found.');
      }

      if (permanent) {
        const deleted = await repository.deletePermanentlyForUser(Number(notificationId), userId);
        if (!deleted) {
          throw ApiError.notFound('Notification was not found.');
        }
        return {
          id: Number(notificationId),
          deleted: true,
          archived: false,
        };
      }

      const archived = await repository.archiveForUser(Number(notificationId), userId, nowProvider());
      if (!archived) {
        throw ApiError.notFound('Notification was not found.');
      }
      return {
        id: Number(notificationId),
        deleted: false,
        archived: true,
        notification: serializeNotification(archived),
      };
    },

    async getPreferences(userId) {
      const { capabilities, preferences, updatedAt } = await loadUserPreferencesEnvelope(userId);
      return {
        preferences,
        capabilities,
        updated_at: updatedAt,
      };
    },

    async updatePreferences(userId, payload = {}) {
      const { capabilities, preferences: current } = await loadUserPreferencesEnvelope(userId);

      const incomingChannels = payload.channels || {};
      const incomingAlerts = payload.alerts || {};
      const browserPerm = payload.browserPermissionState || null;

      // Enforce server capability ceilings:
      // - sms is never enabled (unsupported)
      // - email requires configured email provider AND verified email address
      // - browser requires explicit browser permission 'granted' when permission state is provided
      const requestedBrowser =
        incomingChannels.browser !== undefined ? Boolean(incomingChannels.browser) : current.channels.browser;
      const effectiveBrowser =
        capabilities.browser &&
        requestedBrowser &&
        (browserPerm === null || browserPerm === 'granted');

      const requestedEmail =
        incomingChannels.email !== undefined ? Boolean(incomingChannels.email) : current.channels.email;
      const effectiveEmail =
        capabilities.email && capabilities.email_verified && requestedEmail;

      const requestedInApp =
        incomingChannels.in_app !== undefined ? Boolean(incomingChannels.in_app) : current.channels.in_app;
      const effectiveInApp = capabilities.in_app && requestedInApp;

      const nextPreferences = {
        channels: {
          in_app: effectiveInApp,
          email: effectiveEmail,
          browser: effectiveBrowser,
          sms: false,
        },
        alerts: {
          study_reminders:
            incomingAlerts.study_reminders !== undefined
              ? Boolean(incomingAlerts.study_reminders)
              : current.alerts.study_reminders,
          exam_reminders:
            incomingAlerts.exam_reminders !== undefined
              ? Boolean(incomingAlerts.exam_reminders)
              : current.alerts.exam_reminders,
          task_deadlines:
            incomingAlerts.task_deadlines !== undefined
              ? Boolean(incomingAlerts.task_deadlines)
              : current.alerts.task_deadlines,
          account_alerts:
            incomingAlerts.account_alerts !== undefined
              ? Boolean(incomingAlerts.account_alerts)
              : current.alerts.account_alerts,
          subscription_alerts:
            incomingAlerts.subscription_alerts !== undefined
              ? Boolean(incomingAlerts.subscription_alerts)
              : current.alerts.subscription_alerts,
        },
      };

      const savedCtx = await repository.saveUserNotificationPreferences(userId, nextPreferences);
      const updatedAt = savedCtx?.preferences_updated_at
        ? new Date(savedCtx.preferences_updated_at).toISOString()
        : nowProvider().toISOString();

      return {
        preferences: nextPreferences,
        capabilities,
        updated_at: updatedAt,
      };
    },

    /**
     * Preference-aware, deduplicated domain event dispatcher for in-app notifications and
     * optional email delivery. Provider failures are isolated and never break core operations.
     */
    async dispatchNotification(userId, event = {}) {
      const eventKey = String(event.eventType || 'study_reminder').trim().toLowerCase();
      const spec = NOTIFICATION_EVENT_SPECS[eventKey];
      if (!spec) {
        throw ApiError.badRequest(
          `Unsupported notification eventType '${eventKey}'.`
        );
      }

      const title = String(event.title || '').trim().slice(0, 160);
      const body = String(event.body || event.message || '').trim();
      if (!title || !body) {
        throw ApiError.badRequest('Notification title and body are required.');
      }

      const { userCtx, capabilities, preferences } = await loadUserPreferencesEnvelope(userId);
      const alertEnabled = Boolean(preferences.alerts[spec.alertKey]);

      if (!alertEnabled || !preferences.channels.in_app) {
        return {
          created: false,
          duplicate: false,
          suppressed_by_preference: true,
          notification: null,
          delivery: {
            in_app: 'suppressed',
            email: alertEnabled ? 'skipped' : 'suppressed',
          },
        };
      }

      const entityId =
        event.entityId !== undefined && event.entityId !== null ? Number(event.entityId) : null;
      const dedupeKey = event.dedupeKey ? String(event.dedupeKey).trim().slice(0, 160) : null;

      if (dedupeKey) {
        const existing = await repository.findByDedupeKeyForUser(userId, dedupeKey);
        if (existing) {
          return {
            created: false,
            duplicate: true,
            suppressed_by_preference: false,
            notification: serializeNotification(existing),
            delivery: {
              in_app: 'duplicate',
              email: 'skipped',
            },
          };
        }
      }

      const actionUrl =
        sanitizeInternalRoute(event.actionUrl) || spec.buildActionUrl(entityId);
      const actionLabel = event.actionLabel
        ? String(event.actionLabel).trim().slice(0, 80)
        : spec.defaultActionLabel;

      const insertResult = await repository.createForUser(userId, {
        type: spec.type,
        entity_type: event.entityType || spec.entityType,
        entity_id: entityId,
        dedupe_key: dedupeKey,
        title,
        body,
        action_url: actionUrl,
        action_label: actionLabel,
      });

      const notification = serializeNotification(insertResult.row);
      if (insertResult.duplicate) {
        return {
          created: false,
          duplicate: true,
          suppressed_by_preference: false,
          notification,
          delivery: {
            in_app: 'duplicate',
            email: 'skipped',
          },
        };
      }

      // Optional secondary email delivery — strictly isolated so provider outages never break app flows.
      let emailStatus = 'skipped';
      if (preferences.channels.email && capabilities.email && capabilities.email_verified && userCtx.email) {
        try {
          const emailRes = await emailProvider.sendEmail({
            to: userCtx.email,
            subject: `[Smart AI Study Planner] ${title}`,
            text: `${title}\n\n${body}`,
            html: `<p><strong>${escapeHtml(title)}</strong></p><p>${escapeHtml(body)}</p>`,
          });
          emailStatus = emailRes?.delivered ? 'delivered' : emailRes?.mode || 'unconfigured';
        } catch (error) {
          emailStatus = 'failed';
          logger.warn('Notification email delivery failed; in-app notification preserved', {
            userId,
            eventType: eventKey,
            notificationId: notification?.id ?? null,
            errorName: error?.name || 'Error',
            errorCode: error?.code || 'EMAIL_PROVIDER_ERROR',
          });
        }
      }

      return {
        created: true,
        duplicate: false,
        suppressed_by_preference: false,
        notification,
        delivery: {
          in_app: 'delivered',
          email: emailStatus,
        },
      };
    },

    /**
     * Generates deduplicated in-app notifications for upcoming exams (48h / 7d), approaching
     * task deadlines (24h), and imminent scheduled study sessions (15m) for a single user.
     */
    async syncUpcomingEventNotifications(userId) {
      const now = nowProvider();
      const candidates = await repository.findUpcomingReminderCandidates(userId, {
        nowUtc: now,
        examWindowEndUtc: addDays(now, 7),
        taskWindowEndUtc: addDays(now, 1),
        sessionWindowEndUtc: addMinutes(now, 15),
      });

      const created = [];
      let duplicates = 0;
      let suppressed = 0;

      for (const exam of candidates.exams) {
        const hoursUntil = (new Date(exam.starts_at).getTime() - now.getTime()) / (60 * 60 * 1000);
        const bucket = hoursUntil <= 48 ? '48h' : '7d';
        const windowLabel = bucket === '48h' ? 'within 48 hours' : 'within 7 days';
        const subjectSuffix = exam.subject_name ? ` (${exam.subject_name})` : '';
        const res = await this.dispatchNotification(userId, {
          eventType: 'upcoming_exam',
          entityId: exam.id,
          dedupeKey: `exam:${exam.id}:${bucket}`,
          title: `Upcoming exam: ${exam.title}`,
          body: `${exam.title}${subjectSuffix} is scheduled ${windowLabel}. Review your syllabus topics and focus blocks.`,
        });
        if (res.created) created.push(res.notification);
        else if (res.duplicate) duplicates += 1;
        else if (res.suppressed_by_preference) suppressed += 1;
      }

      for (const task of candidates.tasks) {
        const subjectSuffix = task.subject_name ? ` for ${task.subject_name}` : '';
        const res = await this.dispatchNotification(userId, {
          eventType: 'task_deadline',
          entityId: task.id,
          dedupeKey: `task:${task.id}:24h`,
          title: `Deadline approaching: ${task.title}`,
          body: `Your task "${task.title}"${subjectSuffix} is due within 24 hours.`,
        });
        if (res.created) created.push(res.notification);
        else if (res.duplicate) duplicates += 1;
        else if (res.suppressed_by_preference) suppressed += 1;
      }

      for (const session of candidates.sessions) {
        const sessionLabel = session.title || session.subject_name || 'Scheduled Focus Block';
        const res = await this.dispatchNotification(userId, {
          eventType: 'study_reminder',
          entityId: session.id,
          dedupeKey: `session:${session.id}:15m`,
          title: `Study session starting soon: ${sessionLabel}`,
          body: `Your ${session.planned_minutes || 60}-minute study session "${sessionLabel}" begins within 15 minutes.`,
        });
        if (res.created) created.push(res.notification);
        else if (res.duplicate) duplicates += 1;
        else if (res.suppressed_by_preference) suppressed += 1;
      }

      return {
        created_count: created.length,
        duplicate_count: duplicates,
        suppressed_count: suppressed,
        notifications: created,
      };
    },
  };
}

export const notificationService = createNotificationService();

export default notificationService;
