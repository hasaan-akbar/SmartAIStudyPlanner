import assert from 'node:assert/strict';
import test from 'node:test';
import { WORKSPACE_ROUTES } from '../../app/constants/routes.js';
import {
  resolveFeatureRestrictionState,
  resolveSafeInternalReturnPath,
} from '../../features/billing/validations/premiumLockUtils.js';

test('resolveFeatureRestrictionState returns locked state for Free plan on Premium feature', () => {
  const state = resolveFeatureRestrictionState({
    featureKey: 'multi_week_horizon',
    requestedMode: 'locked',
    subscription: {
      planName: 'Free (Core Academic Workspace)',
      isPremium: false,
    },
    usageDetails: {
      planName: 'Free Plan',
      isPremium: false,
      categories: [
        {
          key: 'multi_week_horizon',
          name: 'Multi-Week Horizon',
          isUnavailable: true,
          isExceeded: false,
          isUnlimited: false,
        },
      ],
    },
  });

  assert.equal(state.mode, 'locked');
  assert.equal(state.isPremium, false);
  assert.equal(state.planName, 'Free Plan');
  assert.equal(state.featureMeta.title, 'Extended Multi-Week Planning Horizon');
  assert.equal(state.hasBackendVerification, true);
});

test('resolveFeatureRestrictionState returns quota-exceeded state with usage metrics and UTC reset time', () => {
  const state = resolveFeatureRestrictionState({
    featureKey: 'ai_plan_generation',
    requestedMode: 'locked',
    usageDetails: {
      planName: 'Free Plan',
      isPremium: false,
      categories: [
        {
          key: 'ai_plan_generation',
          name: 'AI Plan Generations',
          used: 3,
          limit: 3,
          remaining: 0,
          unit: 'generations',
          isExceeded: true,
          isUnlimited: false,
          resetAt: '2026-12-01T00:00:00Z',
        },
      ],
    },
  });

  assert.equal(state.mode, 'exceeded');
  assert.equal(state.quota.used, 3);
  assert.equal(state.quota.limit, 3);
  assert.equal(state.quota.remaining, 0);
  assert.ok(state.quota.resetLabel.includes('Dec'));
  assert.ok(state.quota.resetLabel.includes('UTC'));
});

test('resolveFeatureRestrictionState confirms unlocked access when backend reports active Premium entitlement', () => {
  const state = resolveFeatureRestrictionState({
    featureKey: 'multi_week_horizon',
    requestedMode: 'locked',
    usageDetails: {
      planName: 'Premium Monthly',
      isPremium: true,
      categories: [
        {
          key: 'multi_week_horizon',
          name: 'Multi-Week Horizon',
          isUnlimited: true,
          isExceeded: false,
          isUnavailable: false,
        },
      ],
    },
  });

  assert.equal(state.mode, 'unlocked');
  assert.equal(state.isPremium, true);
});

test('resolveSafeInternalReturnPath blocks external open-redirect URLs and preserves internal routes', () => {
  assert.equal(
    resolveSafeInternalReturnPath('https://evil.example/phish', WORKSPACE_ROUTES.PLANNER),
    WORKSPACE_ROUTES.PLANNER
  );
  assert.equal(
    resolveSafeInternalReturnPath('//evil.example', WORKSPACE_ROUTES.PLANNER),
    WORKSPACE_ROUTES.PLANNER
  );
  assert.equal(
    resolveSafeInternalReturnPath('/ai-assistant', WORKSPACE_ROUTES.PLANNER),
    '/ai-assistant'
  );
});
