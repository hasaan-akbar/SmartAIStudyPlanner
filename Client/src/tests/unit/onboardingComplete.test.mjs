import assert from 'node:assert/strict';
import test from 'node:test';
import {
  DEFAULT_NOTIFICATION_PREFERENCES,
  serializeNotificationPreferences,
  summarizeNotificationPreferences,
} from '../../features/notifications/validations/notificationPreferences.js';
import { normalizeApiError } from '../../services/api/errorNormalizer.js';

test('summarizeNotificationPreferences counts active In-App and Email channels accurately', () => {
  const defaultSummary = summarizeNotificationPreferences(DEFAULT_NOTIFICATION_PREFERENCES);
  assert.equal(defaultSummary.inAppCount, 4);
  assert.equal(defaultSummary.emailCount, 3);
  assert.equal(defaultSummary.totalCount, 7);
  assert.equal(defaultSummary.countLabel, '7 active reminders');
  assert.equal(defaultSummary.detailLabel, '4 In-App and 3 Email reminder channels enabled');

  const singleSummary = summarizeNotificationPreferences({
    sessions: { inApp: true, email: false },
    exams: { inApp: false, email: false },
    deadlines: { inApp: false, email: false },
    account: { inApp: false, email: false },
  });
  assert.equal(singleSummary.countLabel, '1 active reminder');
});

test('serializeNotificationPreferences formats backend payload cleanly regardless of denied browser permission', () => {
  const grantedPayload = serializeNotificationPreferences(
    DEFAULT_NOTIFICATION_PREFERENCES,
    'granted'
  );
  assert.equal(grantedPayload.browser_notifications_enabled, true);
  assert.equal(grantedPayload.channels.study_sessions.in_app, true);
  assert.equal(grantedPayload.channels.study_sessions.email, false);

  const deniedPayload = serializeNotificationPreferences(
    DEFAULT_NOTIFICATION_PREFERENCES,
    'denied'
  );
  assert.equal(deniedPayload.browser_notifications_enabled, false);
  assert.equal(deniedPayload.channels.upcoming_exams.email, true);
});

test('normalizeApiError maps onboardingComplete 401, 422, 404, and network errors accurately', () => {
  assert.equal(
    normalizeApiError({ response: { status: 401, data: {} } }, 'onboardingComplete').code,
    'UNAUTHORIZED'
  );
  assert.equal(
    normalizeApiError({ response: { status: 422, data: {} } }, 'onboardingComplete').title,
    'Unable to complete onboarding'
  );
  assert.equal(
    normalizeApiError({ response: { status: 404, data: {} } }, 'onboardingComplete').code,
    'ENDPOINT_NOT_AVAILABLE'
  );
  assert.equal(
    normalizeApiError({ message: 'Network Error' }, 'onboardingComplete').code,
    'NETWORK_ERROR'
  );
});
