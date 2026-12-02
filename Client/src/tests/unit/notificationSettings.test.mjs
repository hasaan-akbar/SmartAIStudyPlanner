import assert from 'node:assert/strict';
import test from 'node:test';
import {
  DEFAULT_NOTIFICATION_SETTINGS,
  haveNotificationSettingsChanged,
  normalizeNotificationSettingsResponse,
  resolveEffectiveChannelStatus,
  serializeNotificationSettingsPayload,
} from '../../features/notifications/validations/notificationSettingsUtils.js';
import { normalizeApiError } from '../../services/api/errorNormalizer.js';

test('normalizeNotificationSettingsResponse parses preferences and enforces server capability ceilings', () => {
  const normalized = normalizeNotificationSettingsResponse({
    data: {
      capabilities: {
        in_app: true,
        email: false,
        browser: true,
        sms: false,
        email_verified: true,
        email_address: 'elena.sato@uw.edu',
      },
      preferences: {
        channels: {
          in_app: true,
          email: true, // Server reports email capability=false -> must resolve false
          browser: true,
          sms: true, // Server reports sms capability=false -> must resolve false
        },
        alerts: {
          study_reminders: true,
          exam_reminders: false,
          task_deadlines: true,
          account_alerts: true,
          subscription_alerts: false,
        },
      },
    },
  });

  assert.equal(normalized.capabilities.email, false);
  assert.equal(normalized.capabilities.emailAddress, 'elena.sato@uw.edu');
  assert.equal(normalized.preferences.channels.inApp, true);
  assert.equal(normalized.preferences.channels.email, false);
  assert.equal(normalized.preferences.channels.browser, true);
  assert.equal(normalized.preferences.channels.sms, false);
  assert.equal(normalized.preferences.alerts.examReminders, false);
  assert.equal(normalized.preferences.alerts.subscriptionAlerts, false);
});

test('serializeNotificationSettingsPayload never serializes browser=true without granted permission', () => {
  const draft = {
    channels: { inApp: true, email: true, browser: true, sms: true },
    alerts: { ...DEFAULT_NOTIFICATION_SETTINGS.alerts, examReminders: false },
  };
  const caps = { inApp: true, email: true, browser: true, sms: false, emailVerified: true };

  const defaultPermPayload = serializeNotificationSettingsPayload(draft, caps, 'default');
  assert.equal(defaultPermPayload.channels.browser, false);
  assert.equal(defaultPermPayload.channels.sms, false);
  assert.equal(defaultPermPayload.alerts.exam_reminders, false);

  const deniedPermPayload = serializeNotificationSettingsPayload(draft, caps, 'denied');
  assert.equal(deniedPermPayload.channels.browser, false);

  const grantedPermPayload = serializeNotificationSettingsPayload(draft, caps, 'granted');
  assert.equal(grantedPermPayload.channels.browser, true);
  assert.equal(grantedPermPayload.browser_permission_state, 'granted');
});

test('haveNotificationSettingsChanged detects channel and alert diffs accurately', () => {
  const saved = {
    channels: { inApp: true, email: true, browser: false, sms: false },
    alerts: { ...DEFAULT_NOTIFICATION_SETTINGS.alerts },
  };
  const identical = {
    channels: { inApp: true, email: true, browser: false, sms: false },
    alerts: { ...DEFAULT_NOTIFICATION_SETTINGS.alerts },
  };
  const modifiedAlert = {
    channels: { ...saved.channels },
    alerts: { ...saved.alerts, taskDeadlines: false },
  };

  assert.equal(haveNotificationSettingsChanged(saved, identical), false);
  assert.equal(haveNotificationSettingsChanged(saved, modifiedAlert), true);
});

test('resolveEffectiveChannelStatus never reports unsaved toggles or unpermitted browser channels as Active', () => {
  // Frontend toggle switched ON locally, not yet persisted -> must be 'pending_save', NOT 'active'
  const unsavedEmail = resolveEffectiveChannelStatus({
    channelKey: 'email',
    savedValue: false,
    draftValue: true,
    serverSupported: true,
    emailVerified: true,
    hasLoadedFromServer: true,
  });
  assert.equal(unsavedEmail.status, 'pending_save');

  // Persisted ON + verified -> 'active'
  const savedEmail = resolveEffectiveChannelStatus({
    channelKey: 'email',
    savedValue: true,
    draftValue: true,
    serverSupported: true,
    emailVerified: true,
    hasLoadedFromServer: true,
  });
  assert.equal(savedEmail.status, 'active');

  // Browser denied -> 'blocked' even if savedValue was true
  const blockedBrowser = resolveEffectiveChannelStatus({
    channelKey: 'browser',
    savedValue: true,
    draftValue: true,
    serverSupported: true,
    browserPermission: 'denied',
    hasLoadedFromServer: true,
  });
  assert.equal(blockedBrowser.status, 'blocked');

  // Server capability unsupported -> 'unsupported'
  const unsupportedSms = resolveEffectiveChannelStatus({
    channelKey: 'sms',
    savedValue: false,
    draftValue: false,
    serverSupported: false,
    hasLoadedFromServer: true,
  });
  assert.equal(unsupportedSms.status, 'unsupported');
});

test('normalizeApiError maps notificationSettings errors cleanly', () => {
  const unauth = normalizeApiError(
    { response: { status: 401, data: {} } },
    'notificationSettings'
  );
  assert.equal(unauth.status, 401);
  assert.equal(unauth.title, 'Session expired');

  const notFound = normalizeApiError(
    { response: { status: 404, data: {} } },
    'notificationSettings'
  );
  assert.equal(notFound.code, 'ENDPOINT_NOT_AVAILABLE');
  assert.match(notFound.message, /\/api\/v1\/notifications\/preferences/);

  const offline = normalizeApiError({ message: 'Network Error' }, 'notificationSettings');
  assert.equal(offline.title, 'Notification settings service unavailable');
});
