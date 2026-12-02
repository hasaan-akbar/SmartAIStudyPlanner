import assert from 'node:assert/strict';
import test from 'node:test';
import {
  BILLING_CYCLES,
  CENTRAL_PLAN_CATALOG,
  mergeBackendPlanCatalog,
} from '../../app/constants/plans.js';
import { AUTH_ROUTES, WORKSPACE_ROUTES } from '../../app/constants/routes.js';
import {
  PUBLIC_PRICING_FAQS,
  buildPublicPricingComparisonRows,
  resolvePricingCtaConfig,
} from '../../features/dashboard/validations/pricingHelpers.js';

test('resolvePricingCtaConfig stays consistent with central/backend pricing and routes guests vs authenticated users properly', () => {
  // Unauthenticated guest on Monthly cycle
  const guestMonthly = resolvePricingCtaConfig({
    isAuthenticated: false,
    selectedCycle: BILLING_CYCLES.MONTHLY,
    planCatalog: CENTRAL_PLAN_CATALOG,
  });
  assert.equal(guestMonthly.premiumPricing.amountText, '$9');
  assert.equal(guestMonthly.premiumPricing.periodText, '/ month');
  assert.equal(guestMonthly.freeCta.to, AUTH_ROUTES.REGISTER);
  assert.ok(guestMonthly.premiumCta.to.startsWith(`${AUTH_ROUTES.REGISTER}?`));
  assert.ok(guestMonthly.premiumCta.secondaryLoginTo.startsWith(`${AUTH_ROUTES.LOGIN}?`));

  // Live backend price override flows through without duplicated hardcoded prices
  const overriddenCatalog = mergeBackendPlanCatalog({
    plans: [
      {
        plan_code: 'premium_annual',
        billing_cycle: 'annual',
        amount_cents: 8400,
        currency: 'USD',
      },
    ],
  });
  const authFreeAnnual = resolvePricingCtaConfig({
    isAuthenticated: true,
    subscription: { status: 'FREE', hasActivePaidSubscription: false },
    selectedCycle: BILLING_CYCLES.ANNUAL,
    planCatalog: overriddenCatalog,
  });
  assert.equal(authFreeAnnual.premiumPricing.amountText, '$84');
  assert.equal(authFreeAnnual.premiumPricing.periodText, '/ year');
  assert.equal(authFreeAnnual.freeBadge, 'Current Plan');
  assert.equal(authFreeAnnual.freeCta.to, WORKSPACE_ROUTES.DASHBOARD);
  assert.equal(authFreeAnnual.premiumCta.to, WORKSPACE_ROUTES.BILLING_UPGRADE);
  assert.equal(authFreeAnnual.premiumCta.secondaryLoginTo, null);

  // Authenticated active Premium subscriber sees Manage Subscription CTA
  const authPremium = resolvePricingCtaConfig({
    isAuthenticated: true,
    subscription: { status: 'ACTIVE', hasActivePaidSubscription: true },
    selectedCycle: BILLING_CYCLES.MONTHLY,
    planCatalog: CENTRAL_PLAN_CATALOG,
  });
  assert.equal(authPremium.premiumBadge, 'Current Plan');
  assert.equal(authPremium.premiumCta.label, 'Manage Subscription');
  assert.equal(authPremium.premiumCta.to, WORKSPACE_ROUTES.BILLING);
});

test('buildPublicPricingComparisonRows reflects live backend limits dynamically and contains zero bracket placeholders', () => {
  const customCatalog = mergeBackendPlanCatalog({
    plans: [
      {
        plan_code: 'free',
        limits: {
          max_active_subjects: 5,
          max_active_tasks: 40,
          ai_generations_per_week: 4,
          history_window_days: 21,
        },
      },
    ],
  });

  const rows = buildPublicPricingComparisonRows(customCatalog);
  assert.equal(rows.length, 8);
  assert.equal(rows[0].free, 'Up to 5 subjects · 40 tasks');
  assert.equal(rows[3].free, 'Up to 4 / week');
  assert.equal(rows[4].free, 'Last 21 days');

  const combined = [
    ...rows.map((r) => `${r.feature} ${r.free} ${r.premium}`),
    ...PUBLIC_PRICING_FAQS.map((f) => `${f.question} ${f.answer}`),
  ].join(' ');
  assert.equal(/\[[^\]]+\]/.test(combined), false);
});
