import assert from 'node:assert/strict';
import test from 'node:test';
import {
  BILLING_CYCLES,
  CENTRAL_PLAN_CATALOG,
  formatPlanPricing,
  mergeBackendPlanCatalog,
  PLAN_COMPARISON_ROWS,
  PREMIUM_BENEFITS,
} from '../../app/constants/plans.js';

test('CENTRAL_PLAN_CATALOG defines canonical Free & Premium plans, benefits, and comparison rows', () => {
  assert.equal(CENTRAL_PLAN_CATALOG.free.amountCents, 0);
  assert.equal(CENTRAL_PLAN_CATALOG.premium.monthly.billingCycle, BILLING_CYCLES.MONTHLY);
  assert.equal(CENTRAL_PLAN_CATALOG.premium.annual.billingCycle, BILLING_CYCLES.ANNUAL);
  assert.equal(PREMIUM_BENEFITS.length, 6);
  assert.equal(PLAN_COMPARISON_ROWS.length, 6);
});

test('mergeBackendPlanCatalog overrides central defaults with live backend pricing and limits', () => {
  const merged = mergeBackendPlanCatalog({
    data: {
      plans: [
        {
          plan_code: 'free',
          name: 'Free Starter',
          currency: 'USD',
          amount_cents: 0,
          limits: {
            max_active_subjects: 5,
            ai_generations_per_week: 2,
            history_window_days: 14,
          },
        },
        {
          plan_code: 'premium_monthly',
          name: 'Student Pro',
          currency: 'USD',
          amount_cents: 1200,
          billing_cycle: 'monthly',
        },
        {
          plan_code: 'premium_annual',
          name: 'Student Pro Annual',
          currency: 'USD',
          amount_cents: 9600,
          billing_cycle: 'annual',
        },
      ],
    },
  });

  assert.equal(merged.source, 'backend');
  assert.equal(merged.free.limits.maxActiveSubjects, 5);
  assert.equal(merged.free.limits.aiGenerationsPerWeek, 2);
  assert.equal(merged.premium.monthly.amountCents, 1200);
  assert.equal(merged.premium.annual.amountCents, 9600);
});

test('formatPlanPricing computes accurate monthly and annual equivalent displays', () => {
  const monthly = formatPlanPricing(CENTRAL_PLAN_CATALOG.premium.monthly);
  assert.equal(monthly.amountText, '$9');
  assert.equal(monthly.periodText, '/ month');
  assert.equal(monthly.shortSummary, '$9 / mo');

  const annual = formatPlanPricing(CENTRAL_PLAN_CATALOG.premium.annual);
  assert.equal(annual.amountText, '$79');
  assert.equal(annual.periodText, '/ year');
  assert.equal(annual.shortSummary, '$79 / yr');
  assert.match(annual.billingNote, /\$6\.58 \/ month equivalent/);
});
