import assert from 'node:assert/strict';
import test from 'node:test';
import {
  normalizeIntegrationsResponse,
  parseOAuthCallbackParams,
  PLANNED_FUTURE_INTEGRATIONS,
  validateOAuthRedirectUrl,
} from '../../features/profile/validations/connectedServicesUtils.js';
import { normalizeApiError } from '../../services/api/errorNormalizer.js';

test('normalizeIntegrationsResponse separates connected vs available services and strips OAuth secrets', () => {
  const emptyResult = normalizeIntegrationsResponse({
    data: { integrations: [] },
  });
  assert.equal(emptyResult.totalConnected, 0);
  assert.equal(emptyResult.available.length, 1);
  assert.equal(emptyResult.available[0].provider, 'icalendar');

  const connectedResult = normalizeIntegrationsResponse({
    data: {
      integrations: [
        {
          provider: 'icalendar',
          status: 'connected',
          feed_url: 'https://api.smartstudy.app/feeds/private-ics.ics',
          access_token: 'SECRET_MUST_BE_STRIPPED',
          refresh_token: 'SECRET_MUST_BE_STRIPPED',
          client_secret: 'SECRET_MUST_BE_STRIPPED',
        },
      ],
    },
  });

  assert.equal(connectedResult.totalConnected, 1);
  assert.equal(connectedResult.connected[0].provider, 'icalendar');
  assert.equal(
    connectedResult.connected[0].feedUrl,
    'https://api.smartstudy.app/feeds/private-ics.ics'
  );
  assert.equal('access_token' in connectedResult.connected[0], false);
  assert.equal('refresh_token' in connectedResult.connected[0], false);
  assert.equal('client_secret' in connectedResult.connected[0], false);
  assert.equal(connectedResult.available.length, 0);
});

test('validateOAuthRedirectUrl accepts HTTPS or localhost URLs and rejects unsafe schemes', () => {
  assert.equal(
    validateOAuthRedirectUrl('https://accounts.google.com/o/oauth2/v2/auth?client_id=123'),
    'https://accounts.google.com/o/oauth2/v2/auth?client_id=123'
  );
  assert.equal(validateOAuthRedirectUrl('http://localhost:4000/oauth/start'), 'http://localhost:4000/oauth/start');
  assert.equal(validateOAuthRedirectUrl('javascript:alert(1)'), null);
  assert.equal(validateOAuthRedirectUrl('http://insecure.example.com/auth'), null);
});

test('parseOAuthCallbackParams surfaces connected and permission-denied callback states safely', () => {
  const success = parseOAuthCallbackParams(
    new URLSearchParams('oauth_status=connected&provider=icalendar&code=SHOULD_NOT_KEEP')
  );
  assert.equal(success.ok, true);
  assert.match(success.message, /iCalendar/);
  assert.equal('code' in success, false);

  const denied = parseOAuthCallbackParams(
    new URLSearchParams('error=access_denied&provider=google_calendar')
  );
  assert.equal(denied.ok, false);
  assert.match(denied.title, /cancelled/i);

  assert.equal(parseOAuthCallbackParams(new URLSearchParams('')), null);
});

test('PLANNED_FUTURE_INTEGRATIONS strictly matches SRS & Stitch future roadmap items', () => {
  assert.deepEqual(
    PLANNED_FUTURE_INTEGRATIONS.map((item) => item.key),
    ['google_calendar', 'microsoft_outlook', 'lms']
  );
});

test('normalizeApiError maps integrations 401, 403 permission denied, and 404 honestly', () => {
  const unauth = normalizeApiError(
    { response: { status: 401, data: {} } },
    'integrations'
  );
  assert.equal(unauth.title, 'Session expired');

  const denied = normalizeApiError(
    { response: { status: 403, data: { code: 'OAUTH_PERMISSION_DENIED' } } },
    'integrations'
  );
  assert.equal(denied.code, 'OAUTH_PERMISSION_DENIED');

  const unavailable = normalizeApiError(
    { response: { status: 404, data: {} } },
    'integrations'
  );
  assert.equal(unavailable.code, 'ENDPOINT_NOT_AVAILABLE');
  assert.match(unavailable.message, /No external services are connected/);
});
