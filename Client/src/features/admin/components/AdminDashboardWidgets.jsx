import { Link } from 'react-router-dom';
import { ADMIN_ROUTES, AUTH_ROUTES } from '../../../app/constants/routes';
import {
  formatAdminCount,
  getApiErrorStatusPresentation,
  getPaymentEventStatePresentation,
} from '../validations/adminDashboardUtils';

/**
 * Loading skeleton matching Screen 55's KPI row, middle row, and bottom row.
 */
export function AdminDashboardLoadingSkeleton() {
  return (
    <div
      className="flex flex-col gap-6 animate-pulse"
      role="status"
      aria-label="Loading administration operations overview"
    >
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        {[0, 1, 2, 3].map((i) => (
          <div
            key={i}
            className="bg-surface border border-border rounded-md p-4 flex flex-col gap-3"
          >
            <div className="h-3.5 w-32 rounded bg-surface-subtle" />
            <div className="h-8 w-28 rounded bg-surface-subtle" />
            <div className="h-3.5 w-44 rounded bg-surface-subtle" />
          </div>
        ))}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-5 bg-surface border border-border rounded-md h-64" />
        <div className="lg:col-span-7 bg-surface border border-border rounded-md h-64" />
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-5 bg-surface border border-border rounded-md h-60" />
        <div className="lg:col-span-7 bg-surface border border-border rounded-md h-60" />
      </div>
    </div>
  );
}

/**
 * Honest Error / Unauthorized / Forbidden State Card.
 */
export function AdminDashboardErrorCard({ error, onRetry }) {
  const isUnauthorized = error?.status === 401;
  const isForbidden = error?.status === 403;

  return (
    <section
      role="alert"
      className="bg-surface border border-border rounded-md p-8 sm:p-10 text-center flex flex-col items-center gap-4"
    >
      <span
        className={`inline-flex items-center justify-center w-12 h-12 rounded-full ${
          isUnauthorized || isForbidden
            ? 'bg-soft-amber text-on-soft-amber'
            : 'bg-soft-red text-error'
        }`}
      >
        <span className="material-symbols-outlined text-[24px]" aria-hidden="true">
          {isUnauthorized ? 'lock' : isForbidden ? 'gpp_bad' : 'cloud_off'}
        </span>
      </span>

      <div className="flex flex-col gap-1.5 max-w-lg">
        <h2 className="font-headline text-headline-sm text-primary-navy">
          {error?.title || 'Unable to load operations overview'}
        </h2>
        <p className="font-body text-body-sm text-text-secondary text-pretty">
          {error?.message ||
            'Platform metrics could not be retrieved from the protected administration backend. No placeholder figures are displayed.'}
        </p>
        {error?.requestId ? (
          <p className="font-label text-label-md text-text-muted">
            Reference ID: <span className="font-mono">{error.requestId}</span>
          </p>
        ) : null}
      </div>

      <div className="flex flex-wrap items-center justify-center gap-2.5 pt-1">
        {isUnauthorized ? (
          <Link
            to={ADMIN_ROUTES.LOGIN}
            className="h-9 px-4 inline-flex items-center justify-center rounded bg-primary text-on-primary hover:bg-primary-navy font-label text-label-md transition-colors duration-state-change focus-visible:ring-2 focus-visible:ring-primary"
          >
            Admin Sign In
          </Link>
        ) : isForbidden ? (
          <Link
            to={AUTH_ROUTES.UNAUTHORIZED}
            className="h-9 px-4 inline-flex items-center justify-center rounded border border-border bg-surface text-primary-navy hover:bg-surface-subtle font-label text-label-md transition-colors duration-state-change"
          >
            View Access Notice
          </Link>
        ) : (
          <button
            type="button"
            onClick={onRetry}
            className="h-9 px-4 inline-flex items-center justify-center gap-1.5 rounded bg-primary text-on-primary hover:bg-primary-navy font-label text-label-md transition-colors duration-state-change focus-visible:ring-2 focus-visible:ring-primary cursor-pointer"
          >
            <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
              refresh
            </span>
            <span>Retry</span>
          </button>
        )}
      </div>
    </section>
  );
}

/**
 * Row 1: 4 Aggregated KPI Summary Cards matching Stitch Screen 55.
 */
export function AdminKpiSummaryRow({ overview }) {
  const { users, subscriptions, revenue } = overview;

  return (
    <section
      aria-label="Key platform metrics"
      className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4"
    >
      {/* Total Registered Users */}
      <div className="bg-surface border border-border rounded-md p-4 flex flex-col gap-2">
        <div className="flex items-center justify-between gap-2">
          <span className="font-label text-label-sm text-text-secondary uppercase tracking-wider">
            Total Registered Users
          </span>
          <span className="material-symbols-outlined text-[18px] text-primary" aria-hidden="true">
            group
          </span>
        </div>
        <div className="flex items-baseline justify-between gap-2">
          <span className="font-headline text-headline-lg text-primary-navy tabular-nums">
            {formatAdminCount(users.total)}
          </span>
          {users.periodDeltaLabel ? (
            <span className="px-2 py-0.5 rounded-full bg-soft-teal text-primary-navy font-label text-label-sm tabular-nums">
              {users.periodDeltaLabel}
            </span>
          ) : null}
        </div>
        <span className="font-body text-body-sm text-text-secondary tabular-nums">
          {users.emailVerified !== null
            ? `${formatAdminCount(users.emailVerified)} email-verified accounts`
            : 'Email verification count unavailable'}
        </span>
      </div>

      {/* Active & Suspended Accounts */}
      <div className="bg-surface border border-border rounded-md p-4 flex flex-col gap-2">
        <div className="flex items-center justify-between gap-2">
          <span className="font-label text-label-sm text-text-secondary uppercase tracking-wider">
            Account Status
          </span>
          <span className="material-symbols-outlined text-[18px] text-primary" aria-hidden="true">
            shield_person
          </span>
        </div>
        <div className="flex items-center gap-3">
          <div className="flex flex-col">
            <span className="font-headline text-headline-md text-primary-navy tabular-nums">
              {formatAdminCount(users.active)}
            </span>
            <span className="font-label text-label-sm text-on-soft-green tabular-nums">
              Active ({users.activePercentLabel})
            </span>
          </div>
          <span className="h-8 w-px bg-border" aria-hidden="true" />
          <div className="flex flex-col">
            <span className="font-headline text-headline-md text-primary-navy tabular-nums">
              {formatAdminCount(users.suspended)}
            </span>
            <span className="font-label text-label-sm text-error">Suspended</span>
          </div>
        </div>
        <span className="font-body text-body-sm text-text-secondary">
          Policy &amp; abuse holds included
        </span>
      </div>

      {/* Free vs Premium Subscriptions */}
      <div className="bg-surface border border-border rounded-md p-4 flex flex-col gap-2">
        <div className="flex items-center justify-between gap-2">
          <span className="font-label text-label-sm text-text-secondary uppercase tracking-wider">
            Free vs. Premium
          </span>
          <span className="material-symbols-outlined text-[18px] text-primary" aria-hidden="true">
            workspace_premium
          </span>
        </div>
        <div className="flex items-center gap-3">
          <div className="flex flex-col">
            <span className="font-headline text-headline-md text-primary-navy tabular-nums">
              {formatAdminCount(subscriptions.free)}
            </span>
            <span className="font-label text-label-sm text-text-secondary tabular-nums">
              Free ({subscriptions.freePercentLabel})
            </span>
          </div>
          <span className="h-8 w-px bg-border" aria-hidden="true" />
          <div className="flex flex-col">
            <span className="font-headline text-headline-md text-primary-navy tabular-nums">
              {formatAdminCount(subscriptions.premium)}
            </span>
            <span className="font-label text-label-sm text-primary tabular-nums">
              Premium ({subscriptions.premiumPercentLabel})
            </span>
          </div>
        </div>
        <span className="font-body text-body-sm text-text-secondary tabular-nums">
          {subscriptions.pendingOrPastDue !== null
            ? `${formatAdminCount(subscriptions.pendingOrPastDue)} pending or past-due renewals`
            : 'Pending renewal count unavailable'}
        </span>
      </div>

      {/* Verified Subscription Revenue (Withheld if ledger unverified) */}
      <div className="bg-surface border border-border rounded-md p-4 flex flex-col gap-2">
        <div className="flex items-center justify-between gap-2">
          <span className="font-label text-label-sm text-text-secondary uppercase tracking-wider">
            Verified Revenue
          </span>
          <span
            className={`px-2 py-0.5 rounded-full font-label text-label-sm ${
              revenue.ledgerVerified
                ? 'bg-soft-green text-on-soft-green'
                : 'bg-soft-amber text-on-soft-amber'
            }`}
          >
            {revenue.ledgerVerified ? 'Verified' : 'Pending Sync'}
          </span>
        </div>

        {revenue.ledgerVerified && revenue.formattedAmount ? (
          <div className="flex flex-col gap-1">
            <span className="font-headline text-headline-lg text-primary-navy tabular-nums">
              {revenue.formattedAmount}
            </span>
            <span className="font-body text-body-sm text-text-secondary">
              {revenue.settlementNote}
            </span>
          </div>
        ) : (
          <div className="flex flex-col gap-1">
            <span className="font-title text-title-md text-primary-navy">Unavailable</span>
            <span className="font-body text-body-sm text-text-secondary">
              Awaiting verified financial ledger sync
            </span>
          </div>
        )}
      </div>
    </section>
  );
}

/**
 * Middle Left: AI Usage Overview Card.
 */
export function AdminAiUsageCard({ aiUsage }) {
  return (
    <div className="lg:col-span-5 bg-surface border border-border rounded-md overflow-hidden flex flex-col">
      <div className="px-5 py-3.5 bg-surface-subtle border-b border-border flex items-center justify-between gap-2">
        <h2 className="font-headline text-title-md text-primary-navy">AI Usage Overview</h2>
        <span className="font-label text-label-sm text-text-secondary uppercase tracking-wider">
          Period Totals
        </span>
      </div>
      <div className="p-5 flex flex-col gap-4">
        <div className="grid grid-cols-2 gap-3">
          <div className="p-3 rounded bg-background border border-border flex flex-col gap-0.5">
            <span className="font-label text-label-sm text-text-secondary">Plan Generations</span>
            <span className="font-headline text-headline-md text-primary-navy tabular-nums">
              {formatAdminCount(aiUsage.planGenerations)}
            </span>
          </div>
          <div className="p-3 rounded bg-background border border-border flex flex-col gap-0.5">
            <span className="font-label text-label-sm text-text-secondary">Assistant Prompts</span>
            <span className="font-headline text-headline-md text-primary-navy tabular-nums">
              {formatAdminCount(aiUsage.assistantPrompts)}
            </span>
          </div>
          <div className="p-3 rounded bg-background border border-border flex flex-col gap-0.5">
            <span className="font-label text-label-sm text-text-secondary">Quota Limit Hits</span>
            <span className="font-headline text-headline-md text-primary-navy tabular-nums">
              {formatAdminCount(aiUsage.quotaLimitHits)}
            </span>
          </div>
          <div className="p-3 rounded bg-background border border-border flex flex-col gap-0.5">
            <span className="font-label text-label-sm text-text-secondary">Completion Rate</span>
            <span className="font-headline text-headline-md text-primary-navy tabular-nums">
              {aiUsage.completionRateLabel}
            </span>
          </div>
        </div>

        <div className="border-t border-border pt-3 flex flex-col gap-2">
          <div className="flex items-center justify-between font-body text-body-sm">
            <span className="text-text-secondary">Free tier share of AI requests</span>
            <span className="font-medium text-primary-navy tabular-nums">
              {aiUsage.freeTierShareLabel}
            </span>
          </div>
          <div className="flex items-center justify-between font-body text-body-sm">
            <span className="text-text-secondary">Premium tier share of AI requests</span>
            <span className="font-medium text-primary-navy tabular-nums">
              {aiUsage.premiumTierShareLabel}
            </span>
          </div>
        </div>
      </div>
    </div>
  );
}

/**
 * Middle Right: API Error Summaries Table Card.
 */
export function AdminApiErrorsCard({ apiErrors }) {
  const hasErrors = apiErrors.totalInPeriod > 0;

  return (
    <div className="lg:col-span-7 bg-surface border border-border rounded-md overflow-hidden flex flex-col">
      <div className="px-5 py-3.5 bg-surface-subtle border-b border-border flex items-center justify-between gap-2">
        <h2 className="font-headline text-title-md text-primary-navy">API Error Summaries</h2>
        <span
          className={`px-2.5 py-0.5 rounded-full font-label text-label-sm tabular-nums ${
            hasErrors
              ? 'bg-soft-amber text-on-soft-amber'
              : 'bg-soft-green text-on-soft-green'
          }`}
        >
          {formatAdminCount(apiErrors.totalInPeriod, '0')}{' '}
          {apiErrors.totalInPeriod === 1 ? 'error' : 'errors'} in period
        </span>
      </div>

      {apiErrors.items.length === 0 ? (
        <div className="p-8 text-center flex flex-col items-center gap-2">
          <span className="material-symbols-outlined text-[24px] text-success" aria-hidden="true">
            check_circle
          </span>
          <p className="font-body text-body-sm text-text-secondary">
            No API error incidents were recorded during this reporting window.
          </p>
        </div>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-border bg-background">
                <th
                  scope="col"
                  className="px-4 py-2.5 font-label text-label-sm text-text-secondary uppercase tracking-wider"
                >
                  Endpoint
                </th>
                <th
                  scope="col"
                  className="px-4 py-2.5 font-label text-label-sm text-text-secondary uppercase tracking-wider"
                >
                  Code
                </th>
                <th
                  scope="col"
                  className="px-4 py-2.5 font-label text-label-sm text-text-secondary uppercase tracking-wider text-right"
                >
                  Count
                </th>
                <th
                  scope="col"
                  className="px-4 py-2.5 font-label text-label-sm text-text-secondary uppercase tracking-wider"
                >
                  Status
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border font-body text-body-sm">
              {apiErrors.items.map((item) => {
                const badge = getApiErrorStatusPresentation(item.status);
                return (
                  <tr key={item.id}>
                    <td className="px-4 py-3 font-medium text-primary-navy whitespace-nowrap">
                      {item.endpoint}
                    </td>
                    <td className="px-4 py-3 text-text-secondary whitespace-nowrap">{item.code}</td>
                    <td className="px-4 py-3 text-right font-medium text-primary-navy tabular-nums">
                      {formatAdminCount(item.count, '0')}
                    </td>
                    <td className="px-4 py-3 whitespace-nowrap">
                      <span
                        className={`px-2 py-0.5 rounded-full font-label text-label-sm ${badge.badgeClass}`}
                      >
                        {badge.label}
                      </span>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}

/**
 * Bottom Left: Payment Event Status Table Card.
 */
export function AdminPaymentEventsCard({ paymentEvents = [] }) {
  return (
    <div className="lg:col-span-5 bg-surface border border-border rounded-md overflow-hidden flex flex-col">
      <div className="px-5 py-3.5 bg-surface-subtle border-b border-border flex items-center justify-between gap-2">
        <h2 className="font-headline text-title-md text-primary-navy">Payment Event Status</h2>
        <span className="font-label text-label-sm text-text-secondary uppercase tracking-wider">
          Webhooks
        </span>
      </div>

      {paymentEvents.length === 0 ? (
        <div className="p-8 text-center">
          <p className="font-body text-body-sm text-text-secondary">
            No webhook payment events recorded in this reporting window.
          </p>
        </div>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-border bg-background">
                <th
                  scope="col"
                  className="px-4 py-2.5 font-label text-label-sm text-text-secondary uppercase tracking-wider"
                >
                  Event Type
                </th>
                <th
                  scope="col"
                  className="px-4 py-2.5 font-label text-label-sm text-text-secondary uppercase tracking-wider text-right"
                >
                  Count
                </th>
                <th
                  scope="col"
                  className="px-4 py-2.5 font-label text-label-sm text-text-secondary uppercase tracking-wider"
                >
                  State
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border font-body text-body-sm">
              {paymentEvents.map((event) => {
                const badge = getPaymentEventStatePresentation(event.state);
                return (
                  <tr key={event.id}>
                    <td className="px-4 py-3 font-medium text-primary-navy whitespace-nowrap">
                      {event.eventType}
                    </td>
                    <td className="px-4 py-3 text-right tabular-nums text-primary-navy">
                      {formatAdminCount(event.count, '0')}
                    </td>
                    <td className="px-4 py-3 whitespace-nowrap">
                      <span
                        className={`px-2 py-0.5 rounded-full font-label text-label-sm ${badge.badgeClass}`}
                      >
                        {badge.label}
                      </span>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}

/**
 * Bottom Right: Recent Administrative Activity Table Card (opaque targets only, never student PII).
 */
export function AdminRecentActivityCard({ activities = [] }) {
  return (
    <div className="lg:col-span-7 bg-surface border border-border rounded-md overflow-hidden flex flex-col">
      <div className="px-5 py-3.5 bg-surface-subtle border-b border-border flex items-center justify-between gap-2">
        <h2 className="font-headline text-title-md text-primary-navy">
          Recent Administrative Activity
        </h2>
        <Link
          to={ADMIN_ROUTES.AUDIT_LOG}
          className="font-label text-label-md text-primary hover:underline whitespace-nowrap"
        >
          View full audit log
        </Link>
      </div>

      {activities.length === 0 ? (
        <div className="p-8 text-center">
          <p className="font-body text-body-sm text-text-secondary">
            No administrative audit actions recorded during this period.
          </p>
        </div>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-border bg-background">
                <th
                  scope="col"
                  className="px-4 py-2.5 font-label text-label-sm text-text-secondary uppercase tracking-wider"
                >
                  Time (UTC)
                </th>
                <th
                  scope="col"
                  className="px-4 py-2.5 font-label text-label-sm text-text-secondary uppercase tracking-wider"
                >
                  Administrator
                </th>
                <th
                  scope="col"
                  className="px-4 py-2.5 font-label text-label-sm text-text-secondary uppercase tracking-wider"
                >
                  Action
                </th>
                <th
                  scope="col"
                  className="px-4 py-2.5 font-label text-label-sm text-text-secondary uppercase tracking-wider"
                >
                  Target
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border font-body text-body-sm">
              {activities.map((entry) => (
                <tr key={entry.id}>
                  <td className="px-4 py-3 text-text-secondary whitespace-nowrap tabular-nums">
                    {entry.timestampUtc}
                  </td>
                  <td className="px-4 py-3 font-medium text-primary-navy whitespace-nowrap">
                    {entry.administrator}
                  </td>
                  <td className="px-4 py-3 text-primary-navy">{entry.action}</td>
                  <td className="px-4 py-3 text-text-secondary whitespace-nowrap font-mono text-[12px]">
                    {entry.target}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
