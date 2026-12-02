export const NOTIFICATION_CATEGORIES = [
  {
    key: 'sessions',
    title: 'Study session reminders',
    description: 'Gentle prompts 15 minutes before a scheduled focus block starts.',
    icon: 'schedule',
    iconWrapperClass: 'bg-soft-teal text-primary-navy',
  },
  {
    key: 'exams',
    title: 'Upcoming exam reminders',
    description: 'Advance alerts 7 days and 48 hours before midterms, quizzes, and finals.',
    icon: 'event_upcoming',
    iconWrapperClass: 'bg-soft-amber text-on-soft-amber',
  },
  {
    key: 'deadlines',
    title: 'Task deadline reminders',
    description:
      'Notifications 24 hours before assignments, labs, or project milestones are due.',
    icon: 'assignment_late',
    iconWrapperClass: 'bg-soft-teal text-primary-navy',
  },
  {
    key: 'account',
    title: 'Relevant account notifications',
    description:
      'Important security alerts, password updates, and weekly schedule digest summaries.',
    icon: 'shield_person',
    iconWrapperClass: 'bg-surface-subtle text-primary-navy',
  },
];

export const DEFAULT_NOTIFICATION_PREFERENCES = {
  sessions: { inApp: true, email: false },
  exams: { inApp: true, email: true },
  deadlines: { inApp: true, email: true },
  account: { inApp: true, email: true },
};

export function cloneNotificationPreferences(prefs = DEFAULT_NOTIFICATION_PREFERENCES) {
  const result = {};
  for (const cat of NOTIFICATION_CATEGORIES) {
    const entry = prefs?.[cat.key] || DEFAULT_NOTIFICATION_PREFERENCES[cat.key];
    result[cat.key] = {
      inApp: Boolean(entry?.inApp),
      email: Boolean(entry?.email),
    };
  }
  return result;
}

export function summarizeNotificationPreferences(prefs) {
  let inAppCount = 0;
  let emailCount = 0;

  for (const cat of NOTIFICATION_CATEGORIES) {
    const entry = prefs?.[cat.key];
    if (entry?.inApp) inAppCount += 1;
    if (entry?.email) emailCount += 1;
  }

  const totalCount = inAppCount + emailCount;
  return {
    inAppCount,
    emailCount,
    totalCount,
    countLabel: totalCount === 1 ? '1 active reminder' : `${totalCount} active reminders`,
    detailLabel: `${inAppCount} In-App and ${emailCount} Email reminder channels enabled`,
  };
}

export function serializeNotificationPreferences(prefs, browserPermission = 'default') {
  return {
    channels: {
      study_sessions: {
        in_app: Boolean(prefs?.sessions?.inApp),
        email: Boolean(prefs?.sessions?.email),
      },
      upcoming_exams: {
        in_app: Boolean(prefs?.exams?.inApp),
        email: Boolean(prefs?.exams?.email),
      },
      task_deadlines: {
        in_app: Boolean(prefs?.deadlines?.inApp),
        email: Boolean(prefs?.deadlines?.email),
      },
      account_alerts: {
        in_app: Boolean(prefs?.account?.inApp),
        email: Boolean(prefs?.account?.email),
      },
    },
    browser_notifications_enabled: browserPermission === 'granted',
  };
}

export function getBrowserNotificationPermission() {
  if (typeof window === 'undefined' || !('Notification' in window)) {
    return 'unsupported';
  }
  return window.Notification.permission || 'default';
}
