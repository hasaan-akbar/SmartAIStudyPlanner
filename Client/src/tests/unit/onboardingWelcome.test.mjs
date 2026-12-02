import assert from 'node:assert/strict';
import test from 'node:test';
import {
  calculateOnboardingProgressPercent,
  extractFirstName,
  getNextOnboardingRoute,
  resolveOnboardingRedirect,
} from '../../features/onboarding/services/onboardingService.js';

test('extractFirstName returns clean first name or empty string when unavailable', () => {
  assert.equal(extractFirstName('Elena Sato'), 'Elena');
  assert.equal(extractFirstName('  Ali  Hassan '), 'Ali');
  assert.equal(extractFirstName(''), '');
  assert.equal(extractFirstName(null), '');
});

test('resolveOnboardingRedirect prevents completed users and admins from restarting onboarding', () => {
  assert.equal(
    resolveOnboardingRedirect({ role: 'STUDENT', onboardingCompleted: true }),
    '/dashboard'
  );
  assert.equal(
    resolveOnboardingRedirect({ role: 'STUDENT', onboardingCompleted: false }, { completed: true }),
    '/dashboard'
  );
  assert.equal(
    resolveOnboardingRedirect({ role: 'ADMIN', onboardingCompleted: false }),
    '/admin'
  );
  assert.equal(
    resolveOnboardingRedirect({ role: 'STUDENT', onboardingCompleted: false }),
    null
  );
  // Explicit revisit allows student to review onboarding without redirect
  assert.equal(
    resolveOnboardingRedirect({ role: 'STUDENT', onboardingCompleted: true }, null, true),
    null
  );
});

test('getNextOnboardingRoute and calculateOnboardingProgressPercent track 4-step progression', () => {
  assert.equal(getNextOnboardingRoute([]), '/onboarding/profile');
  assert.equal(calculateOnboardingProgressPercent([]), 10);

  assert.equal(getNextOnboardingRoute(['profile']), '/onboarding/subjects');
  assert.equal(calculateOnboardingProgressPercent(['profile']), 25);

  assert.equal(getNextOnboardingRoute(['profile', 'subjects']), '/onboarding/goals');
  assert.equal(calculateOnboardingProgressPercent(['profile', 'subjects']), 50);

  assert.equal(
    getNextOnboardingRoute(['profile', 'subjects', 'goals', 'availability']),
    '/onboarding/complete'
  );
  assert.equal(
    calculateOnboardingProgressPercent(['profile', 'subjects', 'goals', 'availability']),
    100
  );
});
