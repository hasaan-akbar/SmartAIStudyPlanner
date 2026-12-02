/**
 * Pure Subscription Overview normalization, status presentation, and entitlement helpers (Screen 41).
 * Strictly driven by authoritative backend subscription state — never fabricates or guesses status.
 */

export const SUPPORTED_SUBSCRIPTION_STATUSES = [
  'FREE',
  'PENDING',
  'ACTIVE',
  'PAST_DUE',
  'CANCELLED',
  'EXPIRED',
  'SUSPENDED',
];

export const SUBSCRIPTION_STATUS_REFERENCE = [
  {
    status: 'FREE',
    badgeClass: 'bg-surface-subtle text-primary-navy',
    description: 'Core Academic Workspace active at no cost with standard quotas.',
  },
  {
    status: 'PENDING',
    badgeClass: 'bg-soft-amber text-on-soft-amber',
    description:
      'Checkout submitted; awaiting server-side payment verification before Premium activates.',
  },
  {
    status: 'ACTIVE',
    badgeClass: 'bg-soft-green text-on-soft-green',
    description: 'Payment verified; full Premium entitlements active through the current period.',
  },
  {
    status: 'PAST_DUE',
    badgeClass: 'bg-soft-amber text-on-soft-amber',
    description:
      'Renewal payment could not be collected; update payment method to avoid expiration.',
  },
  {
    status: 'CANCELLED',
    badgeClass: 'bg-surface-subtle text-primary-navy',
    description: 'Auto-renewal stopped; Premium access continues until the paid period ends.',
  },
  {
    status: 'EXPIRED',
    badgeClass: 'bg-surface-subtle text-text-secondary',
    description: 'Paid term ended; workspace reverted to Free with existing study data preserved.',
  },
  {
    status: 'SUSPENDED',
    badgeClass: 'bg-soft-red text-on-soft-red',
    description:
      'Premium access paused due to unresolved billing or compliance review; contact support to resolve.',
    fullSpan: true,
  },
];

export function formatBillingDate(isoString, fallback = '—') {
  if (!isoString) return fallback;
  const date = new Date(isoString);
  if (Number.isNaN(date.getTime())) return String(isoString);
  return new Intl.DateTimeFormat('en-US', {
    month: 'short',
    day: '2-digit',
    year: 'numeric',
    timeZone: 'UTC',
  }).format(date);
}

function normalizeStatus(rawStatus) {
  const normalized = String(rawStatus ?? 'FREE')
    .trim()
    .toUpperCase()
    .replace(/[\s-]+/g, '_');
  if (normalized === 'CANCELED') return 'CANCELLED';
  if (SUPPORTED_SUBSCRIPTION_STATUSES.includes(normalized)) return normalized;
  return 'FREE';
}

function formatBillingInterval(rawInterval, status) {
  const val = String(rawInterval ?? '').trim().toLowerCase();
  if (val === 'month' || val === 'monthly') return 'Monthly';
  if (val === 'year' || val === 'yearly' || val === 'annual') return 'Annual';
  if (val === 'semester') return 'Semester';
  if (val) return val.charAt(0).toUpperCase() + val.slice(1);
  if (status === 'FREE') return 'None';
  if (status === 'EXPIRED') return 'None (reverted to Free)';
  return 'Not specified';
}

/**
 * Normalizes GET /api/v1/subscriptions/me payloads.
 * Handles both active paid subscriptions and users without any active subscription record (`null` -> `FREE`).
 */
export function normalizeSubscriptionResponse(rawPayload) {
  const root =
    rawPayload && typeof rawPayload === 'object'
      ? rawPayload.data && typeof rawPayload.data === 'object'
        ? rawPayload.data
        : rawPayload
      : null;

  if (!root || typeof root !== 'object') return null;

  const subNode =
    root.subscription && typeof root.subscription === 'object'
      ? root.subscription
      : root.subscription === null
        ? { status: 'FREE' }
        : root;

  const status = normalizeStatus(subNode.status ?? root.status ?? 'FREE');
  const rawEnt =
    (subNode.entitlements && typeof subNode.entitlements === 'object'
      ? subNode.entitlements
      : null) ||
    (root.entitlements && typeof root.entitlements === 'object' ? root.entitlements : {});

  const rawLimits =
    (subNode.limits && typeof subNode.limits === 'object' ? subNode.limits : null) ||
    (root.limits && typeof root.limits === 'object' ? root.limits : {});

  const hasPremiumEntitlements =
    typeof subNode.is_premium === 'boolean'
      ? subNode.is_premium
      : typeof subNode.isPremium === 'boolean'
        ? subNode.isPremium
        : status === 'ACTIVE' || status === 'PAST_DUE' || status === 'CANCELLED';

  const rawAmountCents =
    subNode.next_charge_amount_cents ??
    subNode.nextChargeAmountCents ??
    subNode.amount_cents ??
    subNode.amountCents ??
    root.amount_cents ??
    root.amountCents ??
    null;
  const parsedAmountCents =
    rawAmountCents !== null && rawAmountCents !== undefined && Number.isFinite(Number(rawAmountCents))
      ? Number(rawAmountCents)
      : null;

  const currency =
    String(subNode.currency ?? root.currency ?? 'USD')
      .trim()
      .toUpperCase() || 'USD';

  return {
    id:
      subNode.id !== undefined && subNode.id !== null
        ? String(subNode.id)
        : null,
    status,
    hasActivePaidSubscription: status === 'ACTIVE' || status === 'PAST_DUE' || status === 'CANCELLED',
    isPremiumActive: hasPremiumEntitlements,
    planCode: String(subNode.plan_code ?? subNode.planCode ?? (hasPremiumEntitlements ? 'premium' : 'free'))
      .trim()
      .toLowerCase(),
    planName: String(subNode.plan_name ?? subNode.planName ?? '').trim(),
    amountCents: parsedAmountCents,
    currency,
    billingInterval: formatBillingInterval(
      subNode.billing_interval ?? subNode.billingInterval ?? subNode.interval,
      status
    ),
    startDate:
      subNode.start_date ??
      subNode.startDate ??
      subNode.current_period_start ??
      subNode.currentPeriodStart ??
      null,
    renewalDate:
      subNode.renewal_date ??
      subNode.renewalDate ??
      subNode.current_period_end ??
      subNode.currentPeriodEnd ??
      subNode.expires_at ??
      subNode.expiresAt ??
      null,
    cancelledAt: subNode.cancelled_at ?? subNode.cancelledAt ?? subNode.canceled_at ?? null,
    autoRenew:
      typeof subNode.auto_renew === 'boolean'
        ? subNode.auto_renew
        : typeof subNode.autoRenew === 'boolean'
          ? subNode.autoRenew
          : status === 'ACTIVE',
    entitlements: {
      aiPlanning: String(
        rawEnt.ai_planning ??
          rawEnt.aiPlanning ??
          (rawLimits.ai_generations_per_month
            ? `Up to ${rawLimits.ai_generations_per_month} AI plan generations / month`
            : '')
      ).trim(),
      subjectsTasksQuota: String(
        rawEnt.subjects_tasks_quota ??
          rawEnt.subjectsTasksQuota ??
          (rawLimits.max_active_subjects
            ? `Up to ${rawLimits.max_active_subjects} active subjects`
            : '')
      ).trim(),
      historyWindow: String(rawEnt.history_window ?? rawEnt.historyWindow ?? '').trim(),
      analyticsExports: String(rawEnt.analytics_exports ?? rawEnt.analyticsExports ?? '').trim(),
    },
    capabilities: {
      canCancel:
        typeof subNode.can_cancel === 'boolean'
          ? subNode.can_cancel
          : status === 'ACTIVE' || status === 'PAST_DUE',
      canResume:
        typeof subNode.can_resume === 'boolean' ? subNode.can_resume : status === 'CANCELLED',
      canManagePayment:
        typeof subNode.can_manage_payment === 'boolean'
          ? subNode.can_manage_payment
          : status === 'PAST_DUE' || status === 'ACTIVE',
    },
  };
}

/**
 * Resolves exact Stitch visual tokens, labels, and copy for each of the 7 authoritative statuses.
 */
export function getSubscriptionPresentation(subscription) {
  const status = subscription?.status || 'FREE';
  const startFormatted = formatBillingDate(
    subscription?.startDate,
    status === 'PENDING' ? 'Pending activation' : 'Not recorded'
  );
  const renewalFormatted = formatBillingDate(
    subscription?.renewalDate,
    status === 'FREE'
      ? 'No expiration'
      : status === 'PENDING'
        ? 'Set upon verification'
        : 'Not recorded'
  );
  const cancelledFormatted = formatBillingDate(subscription?.cancelledAt, '');

  const ent = subscription?.entitlements || {};

  const presets = {
    FREE: {
      planTitle: subscription?.planName || 'Free — Core Academic Workspace',
      badgeClass: 'bg-surface-subtle text-primary-navy',
      badgeIcon: 'check_circle',
      bannerClass: 'bg-surface-subtle border-border',
      bannerIconClass: 'text-primary',
      bannerIcon: 'info',
      bannerTitle: 'Free plan active',
      bannerDesc:
        'You are using the Core Academic Workspace at no subscription cost. Upgrade anytime to expand quotas, AI planning frequency, and analytics.',
      renewalLabel: 'Renewal / Expiry Date',
      cancelStatusText: 'Not applicable',
      entitlements: {
        aiPlanning: ent.aiPlanning || 'Standard AI plan generation quota',
        subjectsTasksQuota: ent.subjectsTasksQuota || 'Standard active subjects & tasks quota',
        historyWindow: ent.historyWindow || 'Recent plan & session history window',
        analyticsExports: ent.analyticsExports || 'Essential weekly hours & task summary',
      },
    },
    PENDING: {
      planTitle: subscription?.planName || 'Premium — Expanded AI & Analytics',
      badgeClass: 'bg-soft-amber text-on-soft-amber',
      badgeIcon: 'hourglass_top',
      bannerClass: 'bg-soft-amber/40 border-warning/30',
      bannerIconClass: 'text-warning',
      bannerIcon: 'hourglass_top',
      bannerTitle: 'Awaiting server-side payment verification',
      bannerDesc:
        'Your checkout submission is being verified with our payment provider. Your workspace remains on Free entitlements until verification completes.',
      renewalLabel: 'Renewal / Expiry Date',
      cancelStatusText: 'Not applicable',
      entitlements: {
        aiPlanning: ent.aiPlanning || 'Standard AI plan generation quota (until verified)',
        subjectsTasksQuota: ent.subjectsTasksQuota || 'Standard active subjects & tasks quota',
        historyWindow: ent.historyWindow || 'Recent plan & session history window',
        analyticsExports: ent.analyticsExports || 'Essential weekly hours & task summary',
      },
    },
    ACTIVE: {
      planTitle: subscription?.planName || 'Premium — Expanded AI & Analytics',
      badgeClass: 'bg-soft-green text-on-soft-green',
      badgeIcon: 'check_circle',
      bannerClass: 'bg-soft-green/40 border-success/25',
      bannerIconClass: 'text-on-soft-green',
      bannerIcon: 'verified',
      bannerTitle: 'Subscription verified and active',
      bannerDesc:
        'Your Premium subscription is active and verified server-side. All expanded AI planning, extended history, and analytics features are available.',
      renewalLabel: 'Next Renewal Date',
      cancelStatusText: subscription?.autoRenew
        ? 'Not cancelled (auto-renew)'
        : 'Active (non-renewing)',
      entitlements: {
        aiPlanning: ent.aiPlanning || 'Expanded AI plan generations & priority rebalancing',
        subjectsTasksQuota: ent.subjectsTasksQuota || 'Expanded Premium subject & task capacity',
        historyWindow: ent.historyWindow || 'Extended full-term & multi-semester archive',
        analyticsExports:
          ent.analyticsExports || 'Subject breakdown, planned vs. actual & data exports',
      },
    },
    PAST_DUE: {
      planTitle: subscription?.planName || 'Premium — Expanded AI & Analytics',
      badgeClass: 'bg-soft-amber text-on-soft-amber',
      badgeIcon: 'warning',
      bannerClass: 'bg-soft-amber/40 border-warning/30',
      bannerIconClass: 'text-warning',
      bannerIcon: 'warning',
      bannerTitle: 'Renewal payment past due',
      bannerDesc:
        'We could not collect your latest renewal payment. Update your payment method with our hosted provider to prevent your subscription from expiring.',
      renewalLabel: 'Grace Period Ends',
      cancelStatusText: 'Not cancelled (renewal failed)',
      entitlements: {
        aiPlanning: ent.aiPlanning || 'Expanded AI planning (grace period)',
        subjectsTasksQuota: ent.subjectsTasksQuota || 'Expanded Premium subject & task capacity',
        historyWindow: ent.historyWindow || 'Extended full-term & multi-semester archive',
        analyticsExports:
          ent.analyticsExports || 'Subject breakdown, planned vs. actual & data exports',
      },
    },
    CANCELLED: {
      planTitle: subscription?.planName || 'Premium — Expanded AI & Analytics',
      badgeClass: 'bg-surface-subtle text-primary-navy',
      badgeIcon: 'event_busy',
      bannerClass: 'bg-surface-subtle border-border',
      bannerIconClass: 'text-primary',
      bannerIcon: 'info',
      bannerTitle: 'Cancellation scheduled — access continues until period end',
      bannerDesc:
        'Auto-renewal is turned off. You keep full Premium access through your expiry date, after which your account returns to Free with all study data intact.',
      renewalLabel: 'Access Expires On',
      cancelStatusText: cancelledFormatted
        ? `Cancelled on ${cancelledFormatted}`
        : 'Cancellation scheduled',
      entitlements: {
        aiPlanning:
          ent.aiPlanning ||
          (renewalFormatted !== 'Not recorded'
            ? `Expanded AI planning (active until ${renewalFormatted})`
            : 'Expanded AI planning (until period end)'),
        subjectsTasksQuota: ent.subjectsTasksQuota || 'Expanded Premium subject & task capacity',
        historyWindow: ent.historyWindow || 'Extended full-term & multi-semester archive',
        analyticsExports:
          ent.analyticsExports || 'Subject breakdown, planned vs. actual & data exports',
      },
    },
    EXPIRED: {
      planTitle: subscription?.planName || 'Free — Core Academic Workspace (Former Premium)',
      badgeClass: 'bg-surface-subtle text-text-secondary',
      badgeIcon: 'schedule',
      bannerClass: 'bg-surface-subtle border-border',
      bannerIconClass: 'text-text-secondary',
      bannerIcon: 'schedule',
      bannerTitle: 'Premium term expired',
      bannerDesc:
        'Your previous Premium period has ended and your account has reverted to the Free plan. Your subjects, tasks, and past study logs remain preserved.',
      renewalLabel: 'Expired On',
      cancelStatusText: 'Ended',
      entitlements: {
        aiPlanning: ent.aiPlanning || 'Standard AI plan generation quota',
        subjectsTasksQuota: ent.subjectsTasksQuota || 'Standard active subjects & tasks quota',
        historyWindow: ent.historyWindow || 'Recent plan & session history window',
        analyticsExports: ent.analyticsExports || 'Essential weekly hours & task summary',
      },
    },
    SUSPENDED: {
      planTitle: subscription?.planName || 'Premium — Suspended',
      badgeClass: 'bg-soft-red text-on-soft-red',
      badgeIcon: 'block',
      bannerClass: 'bg-soft-red/40 border-error/30',
      bannerIconClass: 'text-error',
      bannerIcon: 'block',
      bannerTitle: 'Subscription suspended',
      bannerDesc:
        'Premium entitlements are temporarily paused due to an unresolved billing dispute or compliance check. Core Free access remains available while resolved.',
      renewalLabel: 'Status Effective',
      cancelStatusText: 'Paused / Under review',
      entitlements: {
        aiPlanning: ent.aiPlanning || 'Paused (Core Free workspace active)',
        subjectsTasksQuota: ent.subjectsTasksQuota || 'Standard active subjects & tasks quota',
        historyWindow: ent.historyWindow || 'Recent plan & session history window',
        analyticsExports: ent.analyticsExports || 'Essential weekly hours & task summary',
      },
    },
  };

  return {
    ...(presets[status] || presets.FREE),
    status,
    startFormatted,
    renewalFormatted,
    intervalText: subscription?.billingInterval || 'Not specified',
  };
}
