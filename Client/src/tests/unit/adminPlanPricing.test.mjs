import assert from 'node:assert/strict';
import test from 'node:test';
import { ADMIN_PRIMARY_NAV } from '../../app/constants/navigation.js';
import { ADMIN_ROUTES } from '../../app/constants/routes.js';
import {
  normalizeAdminPlansResponse,
  validateAdminPlanForm,
} from '../../features/admin/validations/adminPlanPricingUtils.js';
import { normalizeApiError } from '../../services/api/errorNormalizer.js';

test('normalizeAdminPlansResponse parses server plan catalog, integer cents, statuses, and audit history', () => {
  const result = normalizeAdminPlansResponse({
    data: {
      plans: [
        {
          id: 'pln_1',
          name: 'Free Core Workspace',
          plan_code: 'plan_free_core',
          amount_cents: 0,
          currency: 'usd',
          billing_interval: 'none',
          is_active: true,
        },
        {
          id: 'pln_2',
          name: 'Premium Monthly',
          plan_code: 'plan_premium_monthly',
          amount_cents: 900,
          currency: 'USD',
          billing_interval: 'monthly',
          status: 'ACTIVE',
        },
        {
          id: 'pln_3',
          name: 'Legacy Semester Pass',
          plan_code: 'plan_legacy_semester',
          price: 39,
          currency: 'USD',
          billing_interval: 'semester',
          is_active: false,
        },
      ],
      configuration_history: [
        {
          id: 'chg_1',
          created_at: '2026-11-12T15:20:00Z',
          administrator: 'Elena Vance',
          plan_code: 'plan_legacy_semester',
          change_summary: 'Marked plan Inactive for new checkouts.',
        },
      ],
    },
  });

  assert.equal(result.plans.length, 3);
  assert.equal(result.plans[0].priceDecimal, '0.00');
  assert.equal(result.plans[0].interval, 'None');
  assert.equal(result.plans[0].status, 'Active');
  assert.equal(result.plans[1].amountCents, 900);
  assert.equal(result.plans[1].priceDecimal, '9.00');
  assert.equal(result.plans[2].amountCents, 3900);
  assert.equal(result.plans[2].status, 'Inactive');
  assert.equal(result.history.length, 1);
  assert.equal(result.history[0].timestampUtc, 'Nov 12, 2026 · 15:20');
  assert.equal(result.history[0].planCode, 'plan_legacy_semester');

  assert.equal(normalizeAdminPlansResponse({ data: {} }), null);
  assert.equal(normalizeAdminPlansResponse(null), null);
});

test('validateAdminPlanForm enforces plan code uniqueness, decimal precision, recurring paid intervals, and confirmation', () => {
  const existingPlans = [
    { id: 'pln_2', code: 'plan_premium_monthly' },
  ];

  // Missing confirmation & invalid paid interval ('None') & duplicate code
  const invalid = validateAdminPlanForm(
    {
      name: 'Premium Monthly',
      code: 'plan_premium_monthly',
      price: '9.99',
      currency: 'USD',
      interval: 'None',
      status: 'Active',
      confirmedBusinessRules: false,
    },
    { existingPlans, editingPlanId: null }
  );
  assert.equal(invalid.isValid, false);
  assert.ok(invalid.errors.code);
  assert.ok(invalid.errors.interval);
  assert.ok(invalid.errors.confirmedBusinessRules);

  // Valid update on existing plan preserves ID match and converts to integer cents cleanly
  const validEdit = validateAdminPlanForm(
    {
      name: 'Premium Monthly',
      code: 'plan_premium_monthly',
      price: '12.50',
      currency: 'USD',
      interval: 'Monthly',
      status: 'Active',
      changeNote: 'Aligned with Q4 billing rate schedule.',
      confirmedBusinessRules: true,
    },
    { existingPlans, editingPlanId: 'pln_2' }
  );
  assert.equal(validEdit.isValid, true);
  assert.equal(validEdit.payload.amount_cents, 1250);
  assert.equal(validEdit.payload.priceDecimal, '12.50');
  assert.equal(validEdit.payload.billing_interval, 'monthly');
  assert.equal(validEdit.payload.is_active, true);
  assert.equal(validEdit.payload.change_reason, 'Aligned with Q4 billing rate schedule.');
});

test('validateAdminPlanForm rejects invalid plan codes and excessive decimal precision', () => {
  const res = validateAdminPlanForm({
    name: 'A',
    code: 'Bad-Code!',
    price: '9.999',
    currency: 'JPY',
    interval: 'Monthly',
    status: 'Active',
    confirmedBusinessRules: true,
  });

  assert.equal(res.isValid, false);
  assert.ok(res.errors.name);
  assert.ok(res.errors.code);
  assert.ok(res.errors.price);
  assert.ok(res.errors.currency);
});

test('ADMIN_PRIMARY_NAV registers Plans & Pricing route and 403 errors block unauthorized modifications', () => {
  const plansNav = ADMIN_PRIMARY_NAV.find((item) => item.key === 'plans');
  assert.ok(plansNav);
  assert.equal(plansNav.to, ADMIN_ROUTES.PLANS);
  assert.equal(plansNav.label, 'Plans & Pricing');

  const forbidden = normalizeApiError({ response: { status: 403, data: {} } }, 'admin');
  assert.equal(forbidden.code, 'ADMIN_ACCESS_DENIED');
});
