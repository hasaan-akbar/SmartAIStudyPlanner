import { WORKSPACE_ROUTES } from '../../../app/constants/routes.js';

export const NOTIFICATION_FILTER_CATEGORIES = [
  { key: 'all', label: 'All categories' },
  { key: 'reminder', label: 'Reminders' },
  { key: 'deadline', label: 'Deadlines' },
  { key: 'subscription', label: 'Subscription' },
  { key: 'account', label: 'Account' },
];

const CATEGORY_ALIASES = {
  reminder: 'reminder',
  reminders: 'reminder',
  session: 'reminder',
  session_reminder: 'reminder',
  study_session: 'reminder',
  plan: 'reminder',
  study_plan: 'reminder',
  deadline: 'deadline',
  deadlines: 'deadline',
  task: 'deadline',
  task_deadline: 'deadline',
  exam: 'deadline',
  exam_alert: 'deadline',
  subscription: 'subscription',
  billing: 'subscription',
  payment: 'subscription',
  account: 'account',
  security: 'account',
  system: 'account',
};

export function normalizeNotificationCategory(rawCategory, rawType = '') {
  const catKey = String(rawCategory ?? '').trim().toLowerCase();
  if (CATEGORY_ALIASES[catKey]) return CATEGORY_ALIASES[catKey];

  const typeKey = String(rawType ?? '').trim().toLowerCase();
  if (CATEGORY_ALIASES[typeKey]) return CATEGORY_ALIASES[typeKey];

  if (typeKey.includes('exam') || typeKey.includes('task') || typeKey.includes('deadline')) {
    return 'deadline';
  }
  if (typeKey.includes('billing') || typeKey.includes('sub') || typeKey.includes('plan_renewal')) {
    return 'subscription';
  }
  if (typeKey.includes('security') || typeKey.includes('login') || typeKey.includes('account')) {
    return 'account';
  }
  return 'reminder';
}

export function getCategoryPresentation(category, entityType = '') {
  const normalizedCat = normalizeNotificationCategory(category, entityType);
  const entity = String(entityType ?? '').toLowerCase();

  if (normalizedCat === 'deadline') {
    const isExam = entity.includes('exam');
    return {
      label: 'Deadline',
      icon: isExam ? 'school' : 'flag',
      iconColorClass: 'text-error',
      iconBgClass: 'bg-soft-red text-on-soft-red',
      badgeClass: 'bg-soft-red text-on-soft-red',
    };
  }

  if (normalizedCat === 'subscription') {
    return {
      label: 'Subscription',
      icon: 'credit_card',
      iconColorClass: '',
      iconBgClass: 'bg-soft-amber text-on-soft-amber',
      badgeClass: 'bg-soft-amber text-on-soft-amber',
    };
  }

  if (normalizedCat === 'account') {
    return {
      label: 'Account',
      icon: 'verified_user',
      iconColorClass: '',
      iconBgClass: 'bg-surface-subtle text-primary-navy',
      badgeClass: 'bg-surface-subtle text-primary-navy',
    };
  }

  const isPlan = entity.includes('plan') || entity.includes('recommendation');
  return {
    label: 'Reminder',
    icon: isPlan ? 'auto_awesome' : 'alarm',
    iconColorClass: '',
    iconBgClass: 'bg-soft-teal text-primary-navy',
    badgeClass: 'bg-soft-teal text-primary-navy',
  };
}

/**
 * Validates that a navigation link stays strictly inside the SPA (never javascript: or external).
 */
export function sanitizeInternalRoute(url) {
  if (typeof url !== 'string') return null;
  const trimmed = url.trim();
  if (!trimmed.startsWith('/') || trimmed.startsWith('//')) return null;
  return trimmed;
}

/**
 * Resolves safe, clickable internal workspace links for a notification item.
 */
export function resolveNotificationActions(notification) {
  const actions = [];
  const primaryUrl = sanitizeInternalRoute(notification?.actionUrl);
  const secondaryUrl = sanitizeInternalRoute(notification?.secondaryActionUrl);
  const entityType = String(notification?.entityType ?? '').toLowerCase();
  const entityId = notification?.entityId ? String(notification.entityId).trim() : '';

  if (primaryUrl) {
    actions.push({
      label: notification?.actionLabel || 'Open Details',
      to: primaryUrl,
      primary: true,
    });
  } else if (entityType === 'session' || entityType === 'study_session') {
    actions.push({
      label: 'Open Focus Session',
      to: entityId ? `/sessions/${encodeURIComponent(entityId)}/focus` : WORKSPACE_ROUTES.FOCUS,
      primary: true,
    });
    actions.push({
      label: 'View on Calendar',
      to: WORKSPACE_ROUTES.CALENDAR,
      primary: false,
    });
  } else if (entityType === 'task') {
    actions.push({
      label: 'Open Task',
      to: entityId
        ? `${WORKSPACE_ROUTES.TASKS}/${encodeURIComponent(entityId)}`
        : WORKSPACE_ROUTES.TASKS,
      primary: true,
    });
  } else if (entityType === 'exam') {
    actions.push({
      label: 'View Exam Details',
      to: WORKSPACE_ROUTES.EXAMS,
      primary: true,
    });
  } else if (entityType === 'study_plan' || entityType === 'plan') {
    actions.push({
      label: 'Review Draft Plan',
      to: entityId
        ? `${WORKSPACE_ROUTES.PLANNER}/plans/${encodeURIComponent(entityId)}`
        : WORKSPACE_ROUTES.PLANNER,
      primary: true,
    });
  } else if (entityType === 'recommendation') {
    actions.push({
      label: 'View Recommendation',
      to: entityId
        ? `${WORKSPACE_ROUTES.AI_RECOMMENDATIONS}/${encodeURIComponent(entityId)}`
        : WORKSPACE_ROUTES.AI_ASSISTANT,
      primary: true,
    });
  } else if (notification?.category === 'subscription') {
    actions.push({
      label: 'Manage Subscription',
      to: WORKSPACE_ROUTES.BILLING,
      primary: true,
    });
  } else if (notification?.category === 'account') {
    actions.push({
      label: 'Account Security',
      to: WORKSPACE_ROUTES.SETTINGS_SECURITY,
      primary: true,
    });
  }

  if (secondaryUrl) {
    actions.push({
      label: notification?.secondaryActionLabel || 'View Related',
      to: secondaryUrl,
      primary: false,
    });
  }

  return actions;
}

export function formatNotificationTimestamp(isoString, now = new Date()) {
  if (!isoString) return '';
  const date = new Date(isoString);
  if (Number.isNaN(date.getTime())) return String(isoString);

  const diffMs = now.getTime() - date.getTime();
  const diffMins = Math.floor(diffMs / 60000);
  const diffHours = Math.floor(diffMins / 60);

  const timeStr = new Intl.DateTimeFormat('en-US', {
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  }).format(date);

  const sameDay =
    date.getFullYear() === now.getFullYear() &&
    date.getMonth() === now.getMonth() &&
    date.getDate() === now.getDate();

  const yesterday = new Date(now);
  yesterday.setDate(yesterday.getDate() - 1);
  const isYesterday =
    date.getFullYear() === yesterday.getFullYear() &&
    date.getMonth() === yesterday.getMonth() &&
    date.getDate() === yesterday.getDate();

  if (sameDay) {
    if (diffMins >= 0 && diffMins < 1) return `Just now · Today, ${timeStr}`;
    if (diffMins >= 1 && diffMins < 60) return `${diffMins}m ago · Today, ${timeStr}`;
    if (diffHours >= 1 && diffHours <= 6) return `${diffHours}h ago · Today, ${timeStr}`;
    return `Today, ${timeStr}`;
  }

  if (isYesterday) {
    return `Yesterday, ${timeStr}`;
  }

  const dateStr = new Intl.DateTimeFormat('en-US', {
    month: 'short',
    day: 'numeric',
  }).format(date);
  return `${dateStr}, ${timeStr}`;
}

export function normalizeNotification(raw) {
  if (!raw || typeof raw !== 'object') return null;
  const id = raw.id ?? raw.notification_id;
  if (id === undefined || id === null || String(id).trim() === '') return null;

  const isRead =
    typeof raw.is_read === 'boolean'
      ? raw.is_read
      : typeof raw.isRead === 'boolean'
        ? raw.isRead
        : Boolean(raw.read_at ?? raw.readAt);

  const entityType = String(raw.entity_type ?? raw.entityType ?? raw.type ?? '').trim();
  const category = normalizeNotificationCategory(raw.category, entityType);

  return {
    id: String(id),
    userId:
      raw.user_id !== undefined && raw.user_id !== null
        ? String(raw.user_id)
        : raw.userId !== undefined && raw.userId !== null
          ? String(raw.userId)
          : null,
    category,
    entityType,
    entityId:
      raw.entity_id !== undefined && raw.entity_id !== null
        ? String(raw.entity_id)
        : raw.entityId !== undefined && raw.entityId !== null
          ? String(raw.entityId)
          : null,
    title: String(raw.title ?? 'Notification').trim(),
    message: String(raw.message ?? raw.body ?? '').trim(),
    isRead,
    readAt: raw.read_at ?? raw.readAt ?? null,
    createdAt: raw.created_at ?? raw.createdAt ?? null,
    actionUrl: raw.action_url ?? raw.actionUrl ?? null,
    actionLabel: raw.action_label ?? raw.actionLabel ?? null,
    secondaryActionUrl: raw.secondary_action_url ?? raw.secondaryActionUrl ?? null,
    secondaryActionLabel: raw.secondary_action_label ?? raw.secondaryActionLabel ?? null,
  };
}

/**
 * Normalizes GET /api/v1/notifications response payloads and sorts newest first.
 */
export function normalizeNotificationsResponse(rawPayload) {
  const root =
    rawPayload && typeof rawPayload === 'object'
      ? rawPayload.data && typeof rawPayload.data === 'object' && !Array.isArray(rawPayload.data)
        ? rawPayload.data
        : rawPayload
      : {};

  const rawList = Array.isArray(rawPayload)
    ? rawPayload
    : Array.isArray(rawPayload?.data)
      ? rawPayload.data
      : Array.isArray(root.notifications)
        ? root.notifications
        : Array.isArray(root.items)
          ? root.items
          : [];

  const items = rawList
    .map(normalizeNotification)
    .filter(Boolean)
    .sort((a, b) => {
      const timeA = a.createdAt ? new Date(a.createdAt).getTime() : 0;
      const timeB = b.createdAt ? new Date(b.createdAt).getTime() : 0;
      return timeB - timeA;
    });

  const unreadCount = items.filter((item) => !item.isRead).length;

  return {
    items,
    unreadCount,
    totalCount: items.length,
  };
}

/**
 * Defensive ownership filter ensuring only notifications belonging to the signed-in user are shown.
 */
export function filterOwnedNotifications(items = [], currentUserId = null) {
  const list = Array.isArray(items) ? items : [];
  if (!currentUserId) return list;
  const ownerId = String(currentUserId);
  return list.filter((item) => !item.userId || item.userId === ownerId);
}

/**
 * Applies read-status ('all' | 'unread') and category ('all' | 'reminder' | 'deadline' | 'subscription' | 'account') filters.
 */
export function filterNotifications(items = [], { readFilter = 'all', categoryFilter = 'all' } = {}) {
  const list = Array.isArray(items) ? items : [];
  return list.filter((item) => {
    const matchRead = readFilter === 'all' || (readFilter === 'unread' && !item.isRead);
    const matchCat = categoryFilter === 'all' || item.category === categoryFilter;
    return matchRead && matchCat;
  });
}
