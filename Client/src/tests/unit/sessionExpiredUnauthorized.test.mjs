import assert from 'node:assert/strict';
import test from 'node:test';
import { ADMIN_ROUTES, AUTH_ROUTES, WORKSPACE_ROUTES } from '../../app/constants/routes.js';
import { getAuthorizedRedirectPath } from '../../features/auth/services/authService.js';
import {
  isAuthOrRecoveryRoute,
  resolveLoginRouteForPath,
  sanitizeReturnPath,
  shouldTriggerSessionExpiryInterceptor,
  shouldTriggerUnauthorizedEvent,
} from '../../features/auth/services/sessionGuard.js';

test('sanitizeReturnPath preserves safe internal routes and blocks open redirects or auth redirect loops', () => {
  assert.equal(sanitizeReturnPath('/planner?horizon=7d'), '/planner?horizon=7d');
  assert.equal(sanitizeReturnPath({ pathname: '/admin/users', search: '?page=2' }), '/admin/users?page=2');

  // External / protocol-relative URLs blocked
  assert.equal(sanitizeReturnPath('https://attacker.example/login'), null);
  assert.equal(sanitizeReturnPath('//attacker.example'), null);

  // Auth & recovery routes blocked to avoid infinite redirect loops
  assert.equal(sanitizeReturnPath(AUTH_ROUTES.LOGIN), null);
  assert.equal(sanitizeReturnPath(AUTH_ROUTES.SESSION_EXPIRED), null);
  assert.equal(sanitizeReturnPath(AUTH_ROUTES.UNAUTHORIZED), null);
  assert.equal(sanitizeReturnPath(ADMIN_ROUTES.LOGIN), null);
  assert.equal(isAuthOrRecoveryRoute('/reset-password/abc123'), true);
});

test('resolveLoginRouteForPath routes admin paths and ADMIN role requirements to /admin/login', () => {
  assert.equal(resolveLoginRouteForPath('/admin/users', null), ADMIN_ROUTES.LOGIN);
  assert.equal(resolveLoginRouteForPath('/dashboard', 'ADMIN'), ADMIN_ROUTES.LOGIN);
  assert.equal(resolveLoginRouteForPath('/planner', 'STUDENT'), AUTH_ROUTES.LOGIN);
  assert.equal(resolveLoginRouteForPath(null, null), AUTH_ROUTES.LOGIN);
});

test('shouldTriggerSessionExpiryInterceptor triggers on active-session 401 and avoids loops on auth endpoints/pages', () => {
  // Active student session receiving 401 on protected endpoint -> triggers
  assert.equal(
    shouldTriggerSessionExpiryInterceptor(
      { response: { status: 401 }, config: { url: '/tasks' } },
      { currentPathname: '/tasks', hadActiveSession: true }
    ),
    true
  );

  // Bad credentials on /auth/login -> does NOT trigger session-expired redirect
  assert.equal(
    shouldTriggerSessionExpiryInterceptor(
      { response: { status: 401 }, config: { url: '/auth/login' } },
      { currentPathname: '/login', hadActiveSession: true }
    ),
    false
  );

  // Already on /session-expired -> does NOT loop
  assert.equal(
    shouldTriggerSessionExpiryInterceptor(
      { response: { status: 401 }, config: { url: '/users/me' } },
      { currentPathname: '/session-expired', hadActiveSession: true }
    ),
    false
  );

  // Unauthenticated visitor hitting a 401 -> does NOT falsely claim session expired
  assert.equal(
    shouldTriggerSessionExpiryInterceptor(
      { response: { status: 401 }, config: { url: '/subscriptions/me' } },
      { currentPathname: '/pricing', hadActiveSession: false }
    ),
    false
  );
});

test('shouldTriggerUnauthorizedEvent distinguishes permission-denied 403 from plan/entitlement 403', () => {
  assert.equal(
    shouldTriggerUnauthorizedEvent(
      { response: { status: 403, data: { code: 'FORBIDDEN' } }, config: {} },
      { currentPathname: '/admin/users' }
    ),
    true
  );

  // Premium feature lock 403 belongs to Screen 65, not Unauthorized Access
  assert.equal(
    shouldTriggerUnauthorizedEvent(
      { response: { status: 403, data: { code: 'PREMIUM_REQUIRED' } }, config: {} },
      { currentPathname: '/planner' }
    ),
    false
  );

  // Already on /unauthorized -> no loop
  assert.equal(
    shouldTriggerUnauthorizedEvent(
      { response: { status: 403, data: { code: 'FORBIDDEN' } }, config: {} },
      { currentPathname: '/unauthorized' }
    ),
    false
  );
});

test('getAuthorizedRedirectPath never loops back to /session-expired or /unauthorized', () => {
  const student = { role: 'STUDENT', onboardingCompleted: true };
  assert.equal(getAuthorizedRedirectPath(student, AUTH_ROUTES.SESSION_EXPIRED), WORKSPACE_ROUTES.DASHBOARD);
  assert.equal(getAuthorizedRedirectPath(student, AUTH_ROUTES.UNAUTHORIZED), WORKSPACE_ROUTES.DASHBOARD);
  assert.equal(getAuthorizedRedirectPath(student, '/planner'), '/planner');
  assert.equal(getAuthorizedRedirectPath(student, '/admin/users'), WORKSPACE_ROUTES.DASHBOARD);
});
