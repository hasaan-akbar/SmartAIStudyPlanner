import {
  BILLING_CYCLES,
  CENTRAL_PLAN_CATALOG,
  formatPlanPricing,
} from '../../../app/constants/plans.js';
import { AUTH_ROUTES, WORKSPACE_ROUTES } from '../../../app/constants/routes.js';

/**
 * Pure helpers for Screen 53 — Public Pricing Page (`/pricing`).
 * All pricing numbers, billing cycles, and quota limits flow directly from
 * `Client/src/app/constants/plans.js` (merged with live `GET /api/v1/plans`),
 * preventing any pricing duplication across public pages, checkout, or admin configuration.
 */

export const PUBLIC_PRICING_FAQS = [
  {
    id: 'faq-same-account',
    question: 'Is Premium a separate account from Free?',
    answer:
      'No. Premium is an upgrade applied to your existing student account. All of your subjects, tasks, timetable blocks, and study logs remain intact.',
  },
  {
    id: 'faq-without-upgrading',
    question: 'Can I use Smart AI Study Planner without upgrading?',
    answer:
      'Yes. The Free plan includes core subject and task management, a manual timetable, the essential dashboard, limited AI plan generation, and basic progress tracking.',
  },
  {
    id: 'faq-how-to-upgrade',
    question: 'How do I upgrade when I need higher limits?',
    answer:
      'Open Plan & Billing inside your Student Workspace settings to review live commercial terms and upgrade your active account.',
  },
  {
    id: 'faq-return-to-free',
    question: 'What happens to my data if I return to Free?',
    answer:
      'Your subjects, tasks, and existing study records remain accessible on your account, with usage aligned to Free tier limits.',
  },
];

/**
 * Builds the 8-row Stitch public comparison table dynamically from central/backend plan limits.
 */
export function buildPublicPricingComparisonRows(planCatalog = CENTRAL_PLAN_CATALOG) {
  const freeLimits = planCatalog?.free?.limits || CENTRAL_PLAN_CATALOG.free.limits;
  const premLimits =
    planCatalog?.premium?.monthly?.limits || CENTRAL_PLAN_CATALOG.premium.monthly.limits;

  const freeAiLabel = freeLimits.aiGenerationsPerWeek
    ? `Up to ${freeLimits.aiGenerationsPerWeek} / week`
    : 'Limited allowance';
  const premAiLabel = premLimits.aiGenerationsPerWeek
    ? `Up to ${premLimits.aiGenerationsPerWeek} / week`
    : 'Expanded limits';

  const freeHistoryLabel = freeLimits.historyWindowDays
    ? `Last ${freeLimits.historyWindowDays} days`
    : 'Current period';
  const premHistoryLabel = premLimits.historyWindowDays
    ? `${premLimits.historyWindowDays} days`
    : 'Extended history';

  const freeSubjectTaskLabel =
    freeLimits.maxActiveSubjects && freeLimits.maxActiveTasks
      ? `Up to ${freeLimits.maxActiveSubjects} subjects · ${freeLimits.maxActiveTasks} tasks`
      : 'Included';
  const premSubjectTaskLabel =
    premLimits.maxActiveSubjects && premLimits.maxActiveTasks
      ? `Up to ${premLimits.maxActiveSubjects} subjects · ${premLimits.maxActiveTasks} tasks`
      : 'Expanded capacity';

  return [
    {
      key: 'subjects-tasks',
      feature: 'Core subject and task management',
      free: freeSubjectTaskLabel,
      premium: premSubjectTaskLabel,
      premiumAccent: false,
    },
    {
      key: 'manual-timetable',
      feature: 'Manual weekly timetable',
      free: 'Included',
      premium: 'Included',
      premiumAccent: false,
    },
    {
      key: 'dashboard',
      feature: 'Essential student dashboard',
      free: 'Included',
      premium: 'Included',
      premiumAccent: false,
    },
    {
      key: 'ai-generation',
      feature: 'AI-assisted study plan generation',
      free: freeAiLabel,
      premium: premAiLabel,
      premiumAccent: true,
    },
    {
      key: 'history-retention',
      feature: 'Plan history retention',
      free: freeHistoryLabel,
      premium: premHistoryLabel,
      premiumAccent: true,
    },
    {
      key: 'analytics',
      feature: 'Progress & productivity analytics',
      free: 'Basic tracking',
      premium: 'Advanced analytics',
      premiumAccent: true,
    },
    {
      key: 'reminders',
      feature: 'Reminders & notifications',
      free: 'Standard reminders',
      premium: 'Advanced reminders',
      premiumAccent: true,
    },
    {
      key: 'exports',
      feature: 'PDF / CSV export (where implemented)',
      free: '—',
      premium: 'Included',
      premiumAccent: true,
    },
  ];
}

/**
 * Resolves Free & Premium CTA labels and routes for unauthenticated visitors,
 * authenticated Free users, and authenticated Premium subscribers.
 */
export function resolvePricingCtaConfig({
  isAuthenticated = false,
  subscription = null,
  selectedCycle = BILLING_CYCLES.MONTHLY,
  planCatalog = CENTRAL_PLAN_CATALOG,
} = {}) {
  const selectedPremiumPlan =
    selectedCycle === BILLING_CYCLES.ANNUAL
      ? planCatalog?.premium?.annual || CENTRAL_PLAN_CATALOG.premium.annual
      : planCatalog?.premium?.monthly || CENTRAL_PLAN_CATALOG.premium.monthly;

  const premiumPricing = formatPlanPricing(selectedPremiumPlan);
  const isAlreadyPremium = Boolean(isAuthenticated && subscription?.hasActivePaidSubscription);
  const isVerifiedFree = Boolean(
    isAuthenticated && subscription && !subscription.hasActivePaidSubscription
  );

  if (!isAuthenticated) {
    const registerUpgradeParams = new URLSearchParams({
      plan: selectedPremiumPlan.planCode,
      cycle: selectedCycle,
    });
    const loginUpgradeParams = new URLSearchParams({
      redirect: WORKSPACE_ROUTES.BILLING_UPGRADE,
    });

    return {
      selectedPremiumPlan,
      premiumPricing,
      freeBadge: 'Core Plan',
      premiumBadge: 'Same Account',
      freeCta: {
        label: 'Start with Free',
        to: AUTH_ROUTES.REGISTER,
      },
      premiumCta: {
        label: 'Upgrade to Premium',
        to: `${AUTH_ROUTES.REGISTER}?${registerUpgradeParams.toString()}`,
        secondaryLoginTo: `${AUTH_ROUTES.LOGIN}?${loginUpgradeParams.toString()}`,
      },
    };
  }

  if (isAlreadyPremium) {
    return {
      selectedPremiumPlan,
      premiumPricing,
      freeBadge: 'Core Plan',
      premiumBadge: 'Current Plan',
      freeCta: {
        label: 'Open Student Workspace',
        to: WORKSPACE_ROUTES.DASHBOARD,
      },
      premiumCta: {
        label: 'Manage Subscription',
        to: WORKSPACE_ROUTES.BILLING,
        secondaryLoginTo: null,
      },
    };
  }

  return {
    selectedPremiumPlan,
    premiumPricing,
    freeBadge: isVerifiedFree ? 'Current Plan' : 'Core Plan',
    premiumBadge: 'Same Account',
    freeCta: {
      label: 'Open Student Workspace',
      to: WORKSPACE_ROUTES.DASHBOARD,
    },
    premiumCta: {
      label: 'Upgrade to Premium',
      to: WORKSPACE_ROUTES.BILLING_UPGRADE,
      secondaryLoginTo: null,
    },
  };
}
