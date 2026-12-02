import { Link } from 'react-router-dom';
import { AUTH_ROUTES, WORKSPACE_ROUTES } from '../../../app/constants/routes';
import WorkspaceLayout from '../../../components/layout/WorkspaceLayout';
import { useAIUsageQuota } from '../hooks/useAIUsageQuota';
import {
  computeQuotaUsagePercent,
  formatResetDateTime,
} from '../validations/assistantUtils';

const UNBLOCKED_TOOLS = [
  {
    key: 'timetable',
    to: WORKSPACE_ROUTES.CALENDAR,
    icon: 'calendar_view_week',
    title: 'Manual Timetable',
    description: 'Add, move, or resize study blocks directly on your weekly calendar.',
  },
  {
    key: 'subjects',
    to: WORKSPACE_ROUTES.SUBJECTS,
    icon: 'menu_book',
    title: 'Manage Subjects',
    description: 'Update course details, credit weights, and weekly target hours.',
  },
  {
    key: 'tasks',
    to: WORKSPACE_ROUTES.TASKS,
    icon: 'assignment',
    title: 'Tasks & Exams',
    description: 'Create assignments, log exam dates, and mark completed milestones.',
  },
];

function formatPeriodSpan(startIso, endIso) {
  if (!startIso || !endIso) return '';
  const s = new Date(startIso);
  const e = new Date(endIso);
  if (Number.isNaN(s.getTime()) || Number.isNaN(e.getTime())) return '';
  const fmt = new Intl.DateTimeFormat('en-US', {
    month: 'short',
    day: 'numeric',
    timeZone: 'UTC',
  });
  return ` (${fmt.format(s)} – ${fmt.format(e)}, ${e.getUTCFullYear()})`;
}

function UsageLimitLoadingSkeleton() {
  return (
    <section
      className="bg-surface border border-border rounded-lg shadow-sm overflow-hidden animate-pulse"
      role="status"
      aria-label="Loading authoritative AI quota status"
    >
      <div className="h-12 bg-surface-subtle border-b border-border" />
      <div className="p-6 flex flex-col gap-6">
        <div className="flex flex-col gap-2">
          <div className="h-7 w-2/3 rounded bg-surface-subtle" />
          <div className="h-12 w-full rounded bg-surface-subtle" />
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <div className="h-24 rounded-md bg-surface-subtle" />
          <div className="h-24 rounded-md bg-surface-subtle" />
          <div className="h-24 rounded-md bg-surface-subtle" />
        </div>
        <div className="h-10 w-full rounded bg-surface-subtle" />
      </div>
    </section>
  );
}

/**
 * Screen 33 — AI Usage Limit Reached (/ai-assistant/usage-limit, /planner/usage-limit)
 * Displays the authoritative server-enforced AI usage quota, remaining capacity, reset timing,
 * plan-specific upgrade/return paths, and always-accessible manual workspace tools.
 */
export default function AIUsageLimitPage() {
  const { usage, isLoading, loadError, refreshQuota } = useAIUsageQuota();

  const breadcrumb = (
    <div className="flex items-center gap-2.5 min-w-0">
      <Link
        to={WORKSPACE_ROUTES.CALENDAR}
        className="inline-flex items-center gap-1.5 text-text-secondary hover:text-primary-navy font-label text-label-md whitespace-nowrap"
      >
        <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
          arrow_back
        </span>
        <span>Manual Timetable</span>
      </Link>
      <span className="hidden sm:inline text-border" aria-hidden="true">
        |
      </span>
      <span className="hidden sm:inline font-headline text-title-md text-primary-navy truncate">
        AI Usage &amp; Quotas
      </span>
    </div>
  );

  const headerActions = (
    <Link
      to={WORKSPACE_ROUTES.BILLING}
      className="hidden sm:inline-flex items-center gap-1.5 px-3 py-1.5 rounded border border-border bg-surface text-primary-navy hover:bg-surface-subtle font-label text-label-md"
    >
      <span className="material-symbols-outlined text-[16px]" aria-hidden="true">
        data_usage
      </span>
      <span>Usage &amp; Quotas</span>
    </Link>
  );

  const resetInfo = formatResetDateTime(usage?.resetAt);
  const usagePct = computeQuotaUsagePercent(usage);
  const periodSpan = formatPeriodSpan(usage?.periodStart, usage?.periodEnd);
  const planBadge = usage?.planName || 'Current Plan';
  const isBlocked = Boolean(usage?.isExhausted || usage?.isRestricted);
  const showUpgradeCta = Boolean(!usage?.isPremium);

  return (
    <WorkspaceLayout
      breadcrumb={breadcrumb}
      hideHeaderSearch
      headerActions={headerActions}
      mainClassName="max-w-4xl px-4 sm:px-6 lg:px-8 py-6 lg:py-8 gap-6"
    >
      {/* Preserved Academic Context Banner */}
      <section
        className="bg-surface border border-border rounded-md p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
        aria-label="Workspace status"
      >
        <div className="flex items-start gap-3">
          <span className="inline-flex items-center justify-center w-9 h-9 rounded bg-soft-teal text-primary shrink-0">
            <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
              check_circle
            </span>
          </span>
          <div className="flex flex-col gap-0.5">
            <span className="font-label text-label-sm text-text-secondary uppercase tracking-wider">
              Academic Workspace Active
            </span>
            <span className="font-body text-body-sm text-primary-navy">
              Your subjects, tasks, and manual weekly timetable remain saved and fully editable.
            </span>
          </div>
        </div>
        <span className="px-2.5 py-0.5 rounded-full bg-soft-green text-on-soft-green font-label text-label-sm self-start sm:self-center shrink-0">
          No Data Lost
        </span>
      </section>

      {/* Primary Authoritative AI Quota State Card */}
      {isLoading ? (
        <UsageLimitLoadingSkeleton />
      ) : loadError || !usage ? (
        <section
          role="alert"
          className="bg-surface border border-error/30 rounded-lg shadow-sm overflow-hidden flex flex-col"
        >
          <div className="px-6 py-3.5 bg-soft-red border-b border-error/25 flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2 text-on-soft-red">
              <span className="material-symbols-outlined text-[18px] text-error" aria-hidden="true">
                {loadError?.status === 401 ? 'lock' : 'cloud_off'}
              </span>
              <span className="font-label text-label-md">
                {loadError?.title || 'Unable to verify AI quota status'}
              </span>
            </div>
            <span className="px-2.5 py-0.5 rounded-full bg-surface text-primary-navy border border-border font-label text-label-sm">
              Backend Authority Required
            </span>
          </div>

          <div className="p-6 flex flex-col gap-5">
            <p className="font-body text-body-md text-text-secondary">
              {loadError?.message ||
                'AI usage quotas are enforced directly by the backend server and could not be retrieved right now. Manual planning remains available below.'}
            </p>
            {loadError?.requestId && (
              <p className="font-label text-label-md text-text-secondary">
                Reference ID: <span className="font-mono">{loadError.requestId}</span>
              </p>
            )}

            <div className="pt-2 border-t border-border flex flex-wrap items-center justify-between gap-3">
              <Link
                to={WORKSPACE_ROUTES.CALENDAR}
                className="h-10 px-4 inline-flex items-center justify-center gap-2 rounded bg-primary text-on-primary hover:bg-primary-navy font-label text-label-md transition-colors"
              >
                <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
                  edit_calendar
                </span>
                <span>Continue Using Manual Planning</span>
              </Link>

              <div className="flex flex-wrap items-center gap-2.5">
                {loadError?.status === 401 ? (
                  <Link
                    to={AUTH_ROUTES.LOGIN}
                    className="h-10 px-4 inline-flex items-center justify-center rounded border border-border bg-surface text-primary-navy hover:bg-surface-subtle font-label text-label-md"
                  >
                    Sign In Again
                  </Link>
                ) : (
                  <button
                    type="button"
                    onClick={refreshQuota}
                    className="h-10 px-4 inline-flex items-center justify-center gap-1.5 rounded border border-border bg-surface text-primary-navy hover:bg-surface-subtle font-label text-label-md cursor-pointer"
                  >
                    <span className="material-symbols-outlined text-[16px]" aria-hidden="true">
                      refresh
                    </span>
                    <span>Retry Quota Check</span>
                  </button>
                )}
                <Link
                  to={WORKSPACE_ROUTES.BILLING}
                  className="h-10 px-4 inline-flex items-center justify-center rounded border border-border bg-surface text-primary-navy hover:bg-surface-subtle font-label text-label-md"
                >
                  View Subscription Plans
                </Link>
              </div>
            </div>
          </div>
        </section>
      ) : (
        <section
          className="bg-surface border border-border rounded-lg shadow-sm overflow-hidden flex flex-col"
          aria-labelledby="limit-title"
        >
          {/* Status Strip */}
          <div
            className={`px-6 py-3.5 border-b border-border flex flex-wrap items-center justify-between gap-2 ${
              isBlocked ? 'bg-soft-amber text-on-soft-amber' : 'bg-soft-green text-on-soft-green'
            }`}
          >
            <div className="flex items-center gap-2">
              <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
                {isBlocked ? 'info' : 'check_circle'}
              </span>
              <span className="font-label text-label-md">
                {usage.isRestricted
                  ? 'AI feature locked on your current subscription tier'
                  : usage.isExhausted
                    ? 'AI usage quota reached for this period'
                    : usage.isUnlimited
                      ? 'Unlimited AI usage active on your plan'
                      : `${usage.remaining} AI ${usage.unitLabel} remaining in this period`}
              </span>
            </div>
            <span className="px-2.5 py-0.5 rounded-full bg-surface text-primary-navy border border-border font-label text-label-sm">
              {planBadge}
            </span>
          </div>

          {/* Card Body */}
          <div className="p-6 flex flex-col gap-6">
            <div className="flex flex-col gap-2">
              <h1 id="limit-title" className="font-headline text-headline-md text-primary-navy">
                {usage.isRestricted
                  ? 'AI Feature Restricted on Current Plan'
                  : usage.isExhausted
                    ? `${usage.featureLabel || 'AI Study Usage'} Limit Reached`
                    : `${usage.featureLabel || 'AI Study Usage'} Quota Status`}
              </h1>
              <p className="font-body text-body-md text-text-secondary">
                {usage.isRestricted
                  ? 'Your current subscription tier does not include this AI capability. Manual study planning, subject management, and task tracking remain fully available.'
                  : usage.isExhausted
                    ? 'You have used all AI capacity included in your current usage period. Automated AI features are paused until your server-configured quota resets, while manual study planning, subject management, and task tracking continue without interruption.'
                    : 'Your account currently has AI capacity available. Return to the Study Planner or AI Study Assistant whenever you are ready.'}
              </p>
            </div>

            {/* Usage, Remaining & Reset Metrics Grid */}
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <div className="p-4 rounded-md bg-background border border-border flex flex-col gap-1">
                <span className="font-label text-label-sm text-text-secondary uppercase tracking-wider">
                  Current Usage
                </span>
                <div className="flex items-baseline gap-1.5">
                  <span className="font-headline text-headline-md text-primary-navy tabular-nums">
                    {usage.used}
                  </span>
                  <span className="font-body text-body-sm text-text-secondary">
                    {usage.unitLabel} used
                  </span>
                </div>
              </div>

              <div className="p-4 rounded-md bg-background border border-border flex flex-col gap-1">
                <span className="font-label text-label-sm text-text-secondary uppercase tracking-wider">
                  {usage.isUnlimited ? 'Configured Limit' : 'Remaining / Limit'}
                </span>
                {usage.isUnlimited ? (
                  <div className="flex items-baseline gap-1.5">
                    <span className="font-headline text-headline-md text-primary-navy">
                      Unlimited
                    </span>
                  </div>
                ) : (
                  <div className="flex items-baseline gap-1.5">
                    <span className="font-headline text-headline-md text-primary-navy tabular-nums">
                      {usage.remaining}
                    </span>
                    <span className="font-body text-body-sm text-text-secondary tabular-nums">
                      of {usage.limit} left
                    </span>
                  </div>
                )}
              </div>

              <div className="p-4 rounded-md bg-background border border-border flex flex-col gap-1">
                <span className="font-label text-label-sm text-text-secondary uppercase tracking-wider">
                  Next Reset Date
                </span>
                {resetInfo ? (
                  <>
                    <span className="font-title text-title-sm text-primary-navy">
                      {resetInfo.dateLabel}
                    </span>
                    <span className="font-body text-body-sm text-text-secondary tabular-nums">
                      {resetInfo.timeUtcLabel}
                    </span>
                  </>
                ) : (
                  <>
                    <span className="font-title text-title-sm text-primary-navy">
                      {usage.isUnlimited ? 'No reset needed' : `Per ${usage.periodLabel}`}
                    </span>
                    <span className="font-body text-body-sm text-text-secondary">
                      Managed by server billing cycle
                    </span>
                  </>
                )}
              </div>
            </div>

            {/* Quota Progress Bar */}
            {!usage.isUnlimited && usage.limit !== null && usage.limit > 0 && (
              <div className="flex flex-col gap-2">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="font-label text-label-md text-primary-navy">
                    {usage.featureLabel || 'AI Usage Quota'}
                    {periodSpan}
                  </span>
                  <span className="font-label text-label-md text-primary-navy tabular-nums">
                    {usage.used} / {usage.limit} used ({usagePct}%)
                  </span>
                </div>
                <div
                  className="w-full h-2.5 rounded-full bg-surface-subtle overflow-hidden"
                  role="progressbar"
                  aria-valuenow={usage.used}
                  aria-valuemin={0}
                  aria-valuemax={usage.limit}
                  aria-label={`AI quota usage: ${usage.used} of ${usage.limit} used`}
                >
                  <div
                    className={`h-full rounded-full transition-all duration-300 ${
                      usage.isExhausted ? 'bg-warning' : 'bg-primary'
                    }`}
                    style={{ width: `${usagePct}%` }}
                  />
                </div>
                <p className="font-body text-body-sm text-text-secondary">
                  Quota limits are enforced by the backend per subscription tier and refresh
                  automatically at the start of each billing or calendar period.
                </p>
              </div>
            )}

            {/* Primary Non-Blocking Actions */}
            <div className="pt-2 border-t border-border flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              {isBlocked ? (
                <Link
                  to={WORKSPACE_ROUTES.CALENDAR}
                  className="h-10 px-4 inline-flex items-center justify-center gap-2 rounded bg-primary text-on-primary hover:bg-primary-navy font-label text-label-md transition-colors duration-state-change"
                >
                  <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
                    edit_calendar
                  </span>
                  <span>Continue Using Manual Planning</span>
                </Link>
              ) : (
                <Link
                  to={WORKSPACE_ROUTES.AI_ASSISTANT}
                  className="h-10 px-4 inline-flex items-center justify-center gap-2 rounded bg-primary text-on-primary hover:bg-primary-navy font-label text-label-md transition-colors duration-state-change"
                >
                  <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
                    forum
                  </span>
                  <span>Return to AI Assistant</span>
                </Link>
              )}

              <div className="flex flex-wrap items-center gap-2.5">
                <button
                  type="button"
                  onClick={refreshQuota}
                  className="h-10 px-3.5 inline-flex items-center justify-center gap-1.5 rounded border border-border bg-surface text-primary-navy hover:bg-surface-subtle font-label text-label-md cursor-pointer"
                >
                  <span className="material-symbols-outlined text-[16px]" aria-hidden="true">
                    refresh
                  </span>
                  <span>Refresh Status</span>
                </button>
                <Link
                  to={WORKSPACE_ROUTES.BILLING}
                  className="h-10 px-4 inline-flex items-center justify-center rounded border border-border bg-surface text-primary-navy hover:bg-surface-subtle font-label text-label-md"
                >
                  View Usage Details
                </Link>
                {showUpgradeCta && (
                  <Link
                    to={WORKSPACE_ROUTES.BILLING}
                    className="h-10 px-4 inline-flex items-center justify-center gap-1.5 rounded border border-primary bg-soft-teal text-primary-navy hover:bg-primary hover:text-on-primary font-label text-label-md transition-colors duration-state-change"
                  >
                    <span>Upgrade to Premium</span>
                    <span className="material-symbols-outlined text-[16px]" aria-hidden="true">
                      arrow_forward
                    </span>
                  </Link>
                )}
              </div>
            </div>
          </div>
        </section>
      )}

      {/* Available Unblocked Tools Section */}
      <section className="flex flex-col gap-3" aria-labelledby="unblocked-heading">
        <div className="flex items-center justify-between gap-2">
          <h2 id="unblocked-heading" className="font-headline text-title-md text-primary-navy">
            Available Right Now Without AI Quota
          </h2>
          <span className="font-body text-body-sm text-text-secondary">Always accessible</span>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          {UNBLOCKED_TOOLS.map((tool) => (
            <Link
              key={tool.key}
              to={tool.to}
              className="bg-surface border border-border rounded-md p-4 hover:border-primary transition-colors duration-state-change flex flex-col gap-2"
            >
              <div className="flex items-center justify-between">
                <span className="inline-flex items-center justify-center w-8 h-8 rounded bg-surface-subtle text-primary-navy">
                  <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
                    {tool.icon}
                  </span>
                </span>
                <span
                  className="material-symbols-outlined text-[18px] text-text-secondary"
                  aria-hidden="true"
                >
                  chevron_right
                </span>
              </div>
              <span className="font-title text-title-sm text-primary-navy">{tool.title}</span>
              <p className="font-body text-body-sm text-text-secondary">{tool.description}</p>
            </Link>
          ))}
        </div>
      </section>

      {/* Optional Calm Premium Upgrade Note (shown for non-premium plans) */}
      {showUpgradeCta && (
        <section
          className="bg-surface border border-border rounded-md p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
          aria-label="Optional plan upgrade"
        >
          <div className="flex flex-col gap-1">
            <span className="font-title text-title-sm text-primary-navy">
              Need higher AI planning capacity?
            </span>
            <p className="font-body text-body-sm text-text-secondary">
              Premium includes expanded AI plan generation quotas, multi-week exam horizons, and
              priority schedule rebalancing.
            </p>
          </div>
          <Link
            to={WORKSPACE_ROUTES.BILLING}
            className="h-9 px-3.5 inline-flex items-center justify-center rounded border border-border bg-surface text-primary-navy hover:bg-surface-subtle font-label text-label-md shrink-0"
          >
            Compare Plans
          </Link>
        </section>
      )}
    </WorkspaceLayout>
  );
}
