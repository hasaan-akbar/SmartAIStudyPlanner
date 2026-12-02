/**
 * Pure Notification Settings normalization, capability enforcement, and diff utilities (Screen 36).
 * Strictly distinguishes saved server state from unsaved frontend toggles and browser permission state.
 */

export const DEFAULT_SERVER_CAPABILITIES = {
  inApp: true,
  email: true,
  browser: true,
  sms: false,
  emailVerified: true,
  emailAddress: '',
};

export const DEFAULT_NOTIFICATION_SETTINGS = {
  channels: {
    inApp: true,
    email: true,
    browser: false,
    sms: false,
  },
  alerts: {
    studyReminders: true,
    examReminders: true,
    taskDeadlines: true,
    accountAlerts: true,
    subscriptionAlerts: true,
  },
};

export function cloneNotificationSettings(settings = DEFAULT_NOTIFICATION_SETTINGS) {
  return {
    channels: {
      inApp: Boolean(settings?.channels?.inApp),
      email: Boolean(settings?.channels?.email),
      browser: Boolean(settings?.channels?.browser),
      sms: Boolean(settings?.channels?.sms),
    },
    alerts: {
      studyReminders: Boolean(settings?.alerts?.studyReminders),
      examReminders: Boolean(settings?.alerts?.examReminders),
      taskDeadlines: Boolean(settings?.alerts?.taskDeadlines),
      accountAlerts: Boolean(settings?.alerts?.accountAlerts),
      subscriptionAlerts: Boolean(settings?.alerts?.subscriptionAlerts),
    },
  };
}

/**
 * Normalizes GET / PUT /api/v1/notifications/preferences payloads while respecting server capabilities.
 */
export function normalizeNotificationSettingsResponse(rawPayload) {
  const root =
    rawPayload && typeof rawPayload === 'object'
      ? rawPayload.data && typeof rawPayload.data === 'object'
        ? rawPayload.data
        : rawPayload
      : null;

  if (!root || typeof root !== 'object') return null;

  const rawCaps =
    (root.capabilities && typeof root.capabilities === 'object' ? root.capabilities : null) ||
    (root.server_capabilities && typeof root.server_capabilities === 'object'
      ? root.server_capabilities
      : {});

  const capabilities = {
    inApp:
      typeof rawCaps.in_app === 'boolean'
        ? rawCaps.in_app
        : typeof rawCaps.inApp === 'boolean'
          ? rawCaps.inApp
          : true,
    email:
      typeof rawCaps.email === 'boolean'
        ? rawCaps.email
        : true,
    browser:
      typeof rawCaps.browser === 'boolean'
        ? rawCaps.browser
        : typeof rawCaps.browser_push === 'boolean'
          ? rawCaps.browser_push
          : typeof rawCaps.browserPush === 'boolean'
            ? rawCaps.browserPush
            : true,
    sms:
      typeof rawCaps.sms === 'boolean'
        ? rawCaps.sms
        : typeof rawCaps.mobile_push === 'boolean'
          ? rawCaps.mobile_push
          : false,
    emailVerified:
      typeof rawCaps.email_verified === 'boolean'
        ? rawCaps.email_verified
        : typeof rawCaps.emailVerified === 'boolean'
          ? rawCaps.emailVerified
          : typeof root.email_verified === 'boolean'
            ? root.email_verified
            : true,
    emailAddress: String(
      rawCaps.email_address ?? rawCaps.emailAddress ?? root.email ?? root.email_address ?? ''
    ).trim(),
  };

  const prefsRoot =
    root.preferences && typeof root.preferences === 'object' ? root.preferences : root;
  const rawChannels =
    prefsRoot.channels && typeof prefsRoot.channels === 'object' ? prefsRoot.channels : prefsRoot;
  const rawAlerts =
    prefsRoot.alerts && typeof prefsRoot.alerts === 'object' ? prefsRoot.alerts : prefsRoot;

  // Enforce server capability ceilings so an unsupported channel is never represented as active
  const inAppVal = rawChannels.in_app ?? rawChannels.inApp ?? rawChannels.in_app_enabled;
  const emailVal = rawChannels.email ?? rawChannels.email_enabled;
  const browserVal =
    rawChannels.browser ??
    rawChannels.browser_notifications_enabled ??
    rawChannels.browserEnabled;
  const smsVal = rawChannels.sms ?? rawChannels.sms_enabled ?? rawChannels.mobile_push;

  const preferences = {
    channels: {
      inApp: capabilities.inApp ? Boolean(inAppVal ?? true) : false,
      email: capabilities.email && capabilities.emailVerified ? Boolean(emailVal ?? true) : false,
      browser: capabilities.browser ? Boolean(browserVal ?? false) : false,
      sms: capabilities.sms ? Boolean(smsVal ?? false) : false,
    },
    alerts: {
      studyReminders: Boolean(
        rawAlerts.study_reminders ?? rawAlerts.studyReminders ?? true
      ),
      examReminders: Boolean(
        rawAlerts.exam_reminders ?? rawAlerts.examReminders ?? true
      ),
      taskDeadlines: Boolean(
        rawAlerts.task_deadlines ?? rawAlerts.taskDeadlines ?? true
      ),
      accountAlerts: Boolean(
        rawAlerts.account_alerts ?? rawAlerts.accountAlerts ?? true
      ),
      subscriptionAlerts: Boolean(
        rawAlerts.subscription_alerts ?? rawAlerts.subscriptionAlerts ?? true
      ),
    },
  };

  return {
    preferences,
    capabilities,
    updatedAt: root.updated_at ?? root.updatedAt ?? null,
  };
}

/**
 * Serializes notification preferences for PUT /api/v1/notifications/preferences.
 * Never claims browser notifications are enabled unless browser permission is explicitly 'granted'.
 */
export function serializeNotificationSettingsPayload(
  settings,
  capabilities = DEFAULT_SERVER_CAPABILITIES,
  browserPermission = 'default'
) {
  const browserAllowed = Boolean(
    capabilities?.browser && browserPermission === 'granted' && settings?.channels?.browser
  );

  return {
    channels: {
      in_app: Boolean(capabilities?.inApp && settings?.channels?.inApp),
      email: Boolean(
        capabilities?.email && capabilities?.emailVerified && settings?.channels?.email
      ),
      browser: browserAllowed,
      sms: false,
    },
    alerts: {
      study_reminders: Boolean(settings?.alerts?.studyReminders),
      exam_reminders: Boolean(settings?.alerts?.examReminders),
      task_deadlines: Boolean(settings?.alerts?.taskDeadlines),
      account_alerts: Boolean(settings?.alerts?.accountAlerts),
      subscription_alerts: Boolean(settings?.alerts?.subscriptionAlerts),
    },
    browser_permission_state: browserPermission,
  };
}

export function haveNotificationSettingsChanged(saved, draft) {
  if (!saved || !draft) return false;
  const channelKeys = ['inApp', 'email', 'browser', 'sms'];
  const alertKeys = [
    'studyReminders',
    'examReminders',
    'taskDeadlines',
    'accountAlerts',
    'subscriptionAlerts',
  ];

  for (const key of channelKeys) {
    if (Boolean(saved.channels?.[key]) !== Boolean(draft.channels?.[key])) return true;
  }
  for (const key of alertKeys) {
    if (Boolean(saved.alerts?.[key]) !== Boolean(draft.alerts?.[key])) return true;
  }
  return false;
}

/**
 * Computes honest delivery status for a channel so a toggled frontend checkbox is never
 * misreported as "Active/Enabled" before backend confirmation and browser permission grant.
 */
export function resolveEffectiveChannelStatus({
  channelKey,
  savedValue,
  draftValue,
  serverSupported = true,
  emailVerified = true,
  browserPermission = 'default',
  hasLoadedFromServer = false,
}) {
  if (!serverSupported) {
    return { status: 'unsupported', label: 'Unsupported', tone: 'neutral' };
  }

  if (channelKey === 'email' && !emailVerified) {
    return { status: 'unverified', label: 'Email verification required', tone: 'amber' };
  }

  if (channelKey === 'browser') {
    if (browserPermission === 'unsupported') {
      return { status: 'unsupported', label: 'Browser unsupported', tone: 'neutral' };
    }
    if (browserPermission === 'denied') {
      return { status: 'blocked', label: 'Blocked in browser', tone: 'red' };
    }
    if (!hasLoadedFromServer) {
      return { status: 'unverified', label: 'Not synced', tone: 'neutral' };
    }
    if (draftValue && browserPermission !== 'granted') {
      return { status: 'permission_required', label: 'Permission required', tone: 'amber' };
    }
    if (Boolean(draftValue) !== Boolean(savedValue)) {
      return { status: 'pending_save', label: 'Pending save', tone: 'amber' };
    }
    if (savedValue && browserPermission === 'granted') {
      return { status: 'active', label: 'Active', tone: 'green' };
    }
    return { status: 'off', label: 'Off', tone: 'neutral' };
  }

  if (!hasLoadedFromServer) {
    return { status: 'unverified', label: 'Not synced', tone: 'neutral' };
  }

  if (Boolean(draftValue) !== Boolean(savedValue)) {
    return { status: 'pending_save', label: 'Pending save', tone: 'amber' };
  }

  return savedValue
    ? { status: 'active', label: 'Active', tone: 'green' }
    : { status: 'off', label: 'Off', tone: 'neutral' };
}
