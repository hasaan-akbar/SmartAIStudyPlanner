/**
 * Central Plan & Entitlement Configuration (SRS §4 & §12.2).
 * Single frontend source of truth for plan codes, SRS benefits, and comparison tiers.
 * Live currency/prices/quotas returned by GET /api/v1/plans always override catalog defaults.
 */

export const PLAN_CODES = {
  FREE: 'free',
  PREMIUM_MONTHLY: 'premium_monthly',
  PREMIUM_ANNUAL: 'premium_annual',
};

export const BILLING_CYCLES = {
  MONTHLY: 'monthly',
  ANNUAL: 'annual',
};

export const CENTRAL_PLAN_CATALOG = {
  free: {
    planCode: PLAN_CODES.FREE,
    name: 'Free',
    tagline: 'Core Academic Workspace',
    currency: 'USD',
    amountCents: 0,
    billingCycle: 'monthly',
    limits: {
      maxActiveSubjects: 6,
      maxActiveTasks: 50,
      aiGenerationsPerWeek: 3,
      historyWindowDays: 14,
    },
  },
  premium: {
    monthly: {
      planCode: PLAN_CODES.PREMIUM_MONTHLY,
      name: 'Premium',
      tagline: 'Expanded AI & Analytics',
      currency: 'USD',
      amountCents: 900,
      billingCycle: BILLING_CYCLES.MONTHLY,
      limits: {
        maxActiveSubjects: null, // Expanded
        maxActiveTasks: null,
        aiGenerationsPerWeek: null,
        historyWindowDays: null,
      },
    },
    annual: {
      planCode: PLAN_CODES.PREMIUM_ANNUAL,
      name: 'Premium',
      tagline: 'Expanded AI & Analytics',
      currency: 'USD',
      amountCents: 7900,
      billingCycle: BILLING_CYCLES.ANNUAL,
      limits: {
        maxActiveSubjects: null,
        maxActiveTasks: null,
        aiGenerationsPerWeek: null,
        historyWindowDays: null,
      },
    },
  },
};

export const PREMIUM_BENEFITS = [
  {
    key: 'ai-planning',
    icon: 'auto_awesome',
    title: 'Expanded AI planning',
    description:
      'Generate and regenerate study plans whenever syllabi shift, with automatic priority rebalancing around upcoming exams.',
  },
  {
    key: 'higher-limits',
    icon: 'tune',
    title: 'Higher usage limits',
    description:
      'Expanded capacity for active subjects, concurrent tasks, and weekly AI plan generations across heavy semesters.',
  },
  {
    key: 'extended-history',
    icon: 'history',
    title: 'Extended plan history',
    description:
      'Access your complete archive of past weekly study plans, schedule revisions, and completed term records beyond 14 days.',
  },
  {
    key: 'advanced-analytics',
    icon: 'analytics',
    title: 'Advanced analytics',
    description:
      'Review subject-level time distribution, planned vs. actual adherence comparisons, and multi-week study consistency trends.',
  },
  {
    key: 'reminders',
    icon: 'notifications_active',
    title: 'Configurable reminders',
    description:
      'Set custom lead-time windows for exam prep alerts and multi-stage deadline reminders tailored to each subject.',
  },
  {
    key: 'exports',
    icon: 'ios_share',
    title: 'Additional export tools',
    description:
      'Export confirmed study timetables and focus session logs in structured PDF or CSV formats where supported.',
  },
];

export const PLAN_COMPARISON_ROWS = [
  {
    key: 'subjects-tasks',
    capability: 'Subjects, tasks, exams & focus timer',
    free: 'Up to 6 active subjects',
    premium: 'Expanded subject & task capacity',
  },
  {
    key: 'ai-generation',
    capability: 'AI study plan generation',
    free: '3 generations per week',
    premium: 'Expanded generations & priority rebalancing',
  },
  {
    key: 'history',
    capability: 'Plan & session history',
    free: 'Last 14 days',
    premium: 'Extended full-term & multi-semester archive',
  },
  {
    key: 'analytics',
    capability: 'Progress & analytics',
    free: 'Basic weekly hours & task summary',
    premium: 'Subject breakdown, planned vs. actual & trends',
  },
  {
    key: 'reminders',
    capability: 'Reminder lead-time controls',
    free: 'Standard presets',
    premium: 'Custom per-exam & deadline alert windows',
  },
  {
    key: 'exports',
    capability: 'Schedule & log exports (PDF/CSV)',
    free: 'Not included',
    premium: 'Included where supported',
  },
];

export function formatCurrencyAmount(amountCents, currency = 'USD') {
  const numeric = Number(amountCents);
  if (!Number.isFinite(numeric)) return '—';
  const major = numeric / 100;
  const hasDecimals = Math.abs(major - Math.round(major)) > 0.001;
  try {
    return new Intl.NumberFormat('en-US', {
      style: 'currency',
      currency: String(currency || 'USD').toUpperCase(),
      minimumFractionDigits: hasDecimals ? 2 : 0,
      maximumFractionDigits: 2,
    }).format(major);
  } catch {
    return `$${hasDecimals ? major.toFixed(2) : Math.round(major)}`;
  }
}

export function formatPlanPricing(plan) {
  if (!plan) {
    return {
      amountText: '—',
      periodText: '',
      shortSummary: '—',
      billingNote: 'Plan pricing unavailable.',
    };
  }

  const amountText = formatCurrencyAmount(plan.amountCents, plan.currency);
  if (plan.billingCycle === BILLING_CYCLES.ANNUAL) {
    const monthlyEquiv = formatCurrencyAmount(Math.round(plan.amountCents / 12), plan.currency);
    return {
      amountText,
      periodText: '/ year',
      shortSummary: `${amountText} / yr`,
      billingNote: `Billed annually (${monthlyEquiv} / month equivalent). Cancel anytime from Plan & Billing.`,
    };
  }

  return {
    amountText,
    periodText: '/ month',
    shortSummary: `${amountText} / mo`,
    billingNote: 'Billed monthly. Cancel anytime from Plan & Billing with no cancellation fee.',
  };
}

/**
 * Merges live backend GET /api/v1/plans catalog entries onto CENTRAL_PLAN_CATALOG
 * so server pricing and quotas always take precedence.
 */
export function mergeBackendPlanCatalog(rawPayload) {
  const root =
    rawPayload && typeof rawPayload === 'object'
      ? rawPayload.data && typeof rawPayload.data === 'object' && !Array.isArray(rawPayload.data)
        ? rawPayload.data
        : rawPayload
      : {};

  const rawList = Array.isArray(rawPayload)
    ? rawPayload
    : Array.isArray(rawPayload?.data)
      ? rawPayload.data
      : Array.isArray(root.plans)
        ? root.plans
        : [];

  const catalog = {
    free: { ...CENTRAL_PLAN_CATALOG.free, limits: { ...CENTRAL_PLAN_CATALOG.free.limits } },
    premium: {
      monthly: {
        ...CENTRAL_PLAN_CATALOG.premium.monthly,
        limits: { ...CENTRAL_PLAN_CATALOG.premium.monthly.limits },
      },
      annual: {
        ...CENTRAL_PLAN_CATALOG.premium.annual,
        limits: { ...CENTRAL_PLAN_CATALOG.premium.annual.limits },
      },
    },
    source: rawList.length > 0 ? 'backend' : 'central_config',
  };

  for (const item of rawList) {
    if (!item || typeof item !== 'object') continue;
    const code = String(item.plan_code ?? item.planCode ?? item.code ?? '')
      .trim()
      .toLowerCase();
    const cycle = String(item.billing_cycle ?? item.billingCycle ?? item.interval ?? '')
      .trim()
      .toLowerCase();
    const amountCents =
      typeof item.amount_cents === 'number'
        ? item.amount_cents
        : typeof item.amountCents === 'number'
          ? item.amountCents
          : typeof item.price === 'number'
            ? Math.round(item.price * 100)
            : null;
    const currency = String(item.currency ?? 'USD').trim().toUpperCase();

    if (code === PLAN_CODES.FREE || code.startsWith('free')) {
      catalog.free = {
        ...catalog.free,
        planCode: code || PLAN_CODES.FREE,
        name: String(item.name ?? catalog.free.name).trim(),
        currency,
        amountCents: amountCents !== null ? amountCents : catalog.free.amountCents,
        limits: {
          maxActiveSubjects:
            item.limits?.max_active_subjects ??
            item.limits?.maxActiveSubjects ??
            catalog.free.limits.maxActiveSubjects,
          maxActiveTasks:
            item.limits?.max_active_tasks ??
            item.limits?.maxActiveTasks ??
            catalog.free.limits.maxActiveTasks,
          aiGenerationsPerWeek:
            item.limits?.ai_generations_per_week ??
            item.limits?.aiGenerationsPerWeek ??
            catalog.free.limits.aiGenerationsPerWeek,
          historyWindowDays:
            item.limits?.history_window_days ??
            item.limits?.historyWindowDays ??
            catalog.free.limits.historyWindowDays,
        },
      };
    } else if (code.includes('annual') || cycle === 'annual' || cycle === 'year' || cycle === 'yearly') {
      catalog.premium.annual = {
        ...catalog.premium.annual,
        planCode: code || PLAN_CODES.PREMIUM_ANNUAL,
        name: String(item.name ?? catalog.premium.annual.name).trim(),
        currency,
        amountCents: amountCents !== null ? amountCents : catalog.premium.annual.amountCents,
        billingCycle: BILLING_CYCLES.ANNUAL,
        limits: {
          maxActiveSubjects:
            item.limits?.max_active_subjects ??
            item.limits?.maxActiveSubjects ??
            catalog.premium.annual.limits.maxActiveSubjects,
          maxActiveTasks:
            item.limits?.max_active_tasks ??
            item.limits?.maxActiveTasks ??
            catalog.premium.annual.limits.maxActiveTasks,
          aiGenerationsPerWeek:
            item.limits?.ai_generations_per_week ??
            item.limits?.aiGenerationsPerWeek ??
            catalog.premium.annual.limits.aiGenerationsPerWeek,
          historyWindowDays:
            item.limits?.history_window_days ??
            item.limits?.historyWindowDays ??
            catalog.premium.annual.limits.historyWindowDays,
        },
      };
    } else if (code.includes('premium') || code.includes('pro') || cycle === 'monthly' || cycle === 'month') {
      catalog.premium.monthly = {
        ...catalog.premium.monthly,
        planCode: code || PLAN_CODES.PREMIUM_MONTHLY,
        name: String(item.name ?? catalog.premium.monthly.name).trim(),
        currency,
        amountCents: amountCents !== null ? amountCents : catalog.premium.monthly.amountCents,
        billingCycle: BILLING_CYCLES.MONTHLY,
        limits: {
          maxActiveSubjects:
            item.limits?.max_active_subjects ??
            item.limits?.maxActiveSubjects ??
            catalog.premium.monthly.limits.maxActiveSubjects,
          maxActiveTasks:
            item.limits?.max_active_tasks ??
            item.limits?.maxActiveTasks ??
            catalog.premium.monthly.limits.maxActiveTasks,
          aiGenerationsPerWeek:
            item.limits?.ai_generations_per_week ??
            item.limits?.aiGenerationsPerWeek ??
            catalog.premium.monthly.limits.aiGenerationsPerWeek,
          historyWindowDays:
            item.limits?.history_window_days ??
            item.limits?.historyWindowDays ??
            catalog.premium.monthly.limits.historyWindowDays,
        },
      };
    }
  }

  return catalog;
}

export const COMPARISON_FILTER_CATEGORIES = [
  { key: 'all', label: 'All Categories' },
  { key: 'organization', label: 'Academic Organization' },
  { key: 'planning', label: 'AI Planning & Scheduling' },
  { key: 'analytics', label: 'History & Analytics' },
  { key: 'extras', label: 'Reminders & Exports' },
];

/**
 * Builds the 4-category SRS feature comparison matrix directly from centralized/backend plan limits.
 */
export function buildDetailedComparisonSections(planCatalog = CENTRAL_PLAN_CATALOG) {
  const freeLimits = planCatalog?.free?.limits || CENTRAL_PLAN_CATALOG.free.limits;
  const premLimits =
    planCatalog?.premium?.monthly?.limits || CENTRAL_PLAN_CATALOG.premium.monthly.limits;

  const freeSubjectsText = freeLimits.maxActiveSubjects
    ? `Included up to ${freeLimits.maxActiveSubjects} active subjects`
    : 'Standard active subject quota';
  const premSubjectsText = premLimits.maxActiveSubjects
    ? `Expanded up to ${premLimits.maxActiveSubjects} active subjects`
    : 'Expanded active subject capacity';

  const freeTasksText = freeLimits.maxActiveTasks
    ? `Included up to ${freeLimits.maxActiveTasks} active tasks`
    : 'Standard active task quota';
  const premTasksText = premLimits.maxActiveTasks
    ? `Expanded up to ${premLimits.maxActiveTasks} active tasks`
    : 'Expanded task & milestone capacity';

  const freeAiText = freeLimits.aiGenerationsPerWeek
    ? `Standard limit: ${freeLimits.aiGenerationsPerWeek} generations / week`
    : 'Standard weekly AI plan quota';
  const premAiText = premLimits.aiGenerationsPerWeek
    ? `Expanded limit: ${premLimits.aiGenerationsPerWeek} generations / week`
    : 'Expanded AI plan generations & rebalancing';

  const freeHistoryText = freeLimits.historyWindowDays
    ? `Recent window: Last ${freeLimits.historyWindowDays} days`
    : 'Recent plan & session window';
  const premHistoryText = premLimits.historyWindowDays
    ? `Extended archive: ${premLimits.historyWindowDays} days`
    : 'Extended full-term & multi-semester archive';

  return [
    {
      category: 'organization',
      heading: '1. Academic Organization',
      rows: [
        {
          key: 'subjects',
          title: 'Subjects & syllabus topics',
          description: 'Organize active courses, syllabus units, and topic checklists.',
          freeIcon: 'check_circle',
          freeMuted: false,
          freeText: freeSubjectsText,
          premiumText: premSubjectsText,
        },
        {
          key: 'tasks-exams',
          title: 'Assignments, tasks & exam tracking',
          description: 'Manage deadlines, priority levels, exam dates, and task status.',
          freeIcon: 'check_circle',
          freeMuted: false,
          freeText: freeTasksText,
          premiumText: premTasksText,
        },
        {
          key: 'focus-timer',
          title: 'Focus timer & session logging',
          description: 'Run distraction-free study intervals linked directly to tasks or subjects.',
          freeIcon: 'check_circle',
          freeMuted: false,
          freeText: 'Full access included',
          premiumText: 'Full access included',
        },
      ],
    },
    {
      category: 'planning',
      heading: '2. AI Study Planning & Scheduling',
      rows: [
        {
          key: 'manual-timetable',
          title: 'Manual weekly timetable & availability',
          description: 'Set recurring weekly availability blocks and arrange study sessions manually.',
          freeIcon: 'check_circle',
          freeMuted: false,
          freeText: 'Full access included',
          premiumText: 'Full access included',
        },
        {
          key: 'ai-generations',
          title: 'AI study plan generations',
          description:
            'Automatically distribute study blocks across your available hours and deadlines.',
          freeIcon: 'tune',
          freeMuted: false,
          freeText: freeAiText,
          premiumText: premAiText,
        },
        {
          key: 'rebalancing',
          title: 'Priority rebalancing & multi-week horizons',
          description:
            'Re-optimize schedules when exams shift and plan across longer academic windows.',
          freeIcon: 'remove',
          freeMuted: true,
          freeText: 'Standard planning horizon',
          premiumText: 'Frequent rebalancing & extended horizon',
        },
      ],
    },
    {
      category: 'analytics',
      heading: '3. Progress, History & Analytics',
      rows: [
        {
          key: 'history-retention',
          title: 'Plan & session history retention',
          description: 'Review previously generated study plans and completed session logs.',
          freeIcon: 'tune',
          freeMuted: false,
          freeText: freeHistoryText,
          premiumText: premHistoryText,
        },
        {
          key: 'progress-analytics',
          title: 'Progress & study analytics',
          description:
            'Track logged study hours, task completion, and planned-versus-actual adherence.',
          freeIcon: 'check_circle',
          freeMuted: false,
          freeText: 'Essential hours & task summary',
          premiumText: 'Subject breakdown, planned vs. actual & trends',
        },
      ],
    },
    {
      category: 'extras',
      heading: '4. Reminders, Exports & Account',
      rows: [
        {
          key: 'reminders',
          title: 'Study, exam & deadline reminders',
          description: 'Receive notifications ahead of scheduled study sessions and upcoming exams.',
          freeIcon: 'check_circle',
          freeMuted: false,
          freeText: 'Standard reminder presets',
          premiumText: 'Custom configurable lead-time windows',
        },
        {
          key: 'exports',
          title: 'Schedule & session log exports',
          description:
            'Export study timetables and logged session records in PDF or CSV where supported.',
          freeIcon: 'remove',
          freeMuted: true,
          freeText: 'Not included (account data export remains available)',
          premiumText: 'PDF & CSV schedule exports where implemented',
        },
      ],
    },
  ];
}
