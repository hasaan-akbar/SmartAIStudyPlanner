import { Link, NavLink } from 'react-router-dom';
import { WORKSPACE_ROUTES } from '../../../app/constants/routes';
import WorkspaceLayout from '../../../components/layout/WorkspaceLayout';
import {
  FeatureQuotasGridCard,
  PrimaryAIUsageCard,
  QuotaExceededAlertBanner,
  SubscriptionRestrictionBanner,
  TierQuotaSummaryCard,
  UsageQuotaLoadingSkeleton,
  UsageQuotaUnavailableCard,
} from '../components/UsageQuotaViews';
import { useUsageQuotaDetails } from '../hooks/useUsageQuotaDetails';

const SETTINGS_TABS = [
  { key: 'profile', label: 'Profile', to: WORKSPACE_ROUTES.SETTINGS },
  { key: 'academic', label: 'Academic Preferences', to: WORKSPACE_ROUTES.SETTINGS_ACADEMIC },
  { key: 'schedule', label: 'Schedule Preferences', to: WORKSPACE_ROUTES.SETTINGS_SCHEDULE },
  { key: 'notifications', label: 'Notifications', to: WORKSPACE_ROUTES.SETTINGS_NOTIFICATIONS },
  { key: 'security', label: 'Security', to: WORKSPACE_ROUTES.SETTINGS_SECURITY },
  { key: 'connected', label: 'Connected Services', to: WORKSPACE_ROUTES.SETTINGS_CONNECTED },
  { key: 'data-privacy', label: 'Data & Privacy', to: WORKSPACE_ROUTES.SETTINGS_DATA_PRIVACY },
  { key: 'plan-billing', label: 'Plan & Billing', to: WORKSPACE_ROUTES.BILLING },
];

/**
 * Screen 48 — Usage Quota Details (`/billing/usage`).
 * Displays authoritative backend-calculated feature usage, remaining/max quotas,
 * reset dates, subscription restrictions, and appropriate upgrade or plan-management paths.
 */
export default function UsageQuotaDetailsPage() {
  const { quotaDetails, isLoading, isRefreshing, loadError, reloadQuotas, refreshQuotas } =
    useUsageQuotaDetails();

  return (
    <WorkspaceLayout
      pageTitle="Settings"
      pageSubtitle="Usage & Quota Details"
      hideHeaderSearch
      mainClassName="max-w-4xl px-4 sm:px-6 lg:px-8 py-6 lg:py-8 gap-6"
    >
      {/* Page Heading & Settings Sub-Nav */}
      <section className="flex flex-col gap-4">
        <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3">
          <div className="flex flex-col gap-1">
            <div className="flex items-center gap-2">
              <Link
                to={WORKSPACE_ROUTES.BILLING}
                className="inline-flex items-center gap-1 font-label text-label-md text-primary hover:text-primary-navy transition-colors"
              >
                <span className="material-symbols-outlined text-[16px]" aria-hidden="true">
                  arrow_back
                </span>
                <span>Back to Subscription Overview</span>
              </Link>
            </div>
            <h1 className="font-headline text-headline-lg text-primary-navy">
              Usage &amp; Quota Details
            </h1>
            <p className="font-body text-body-md text-text-secondary">
              Live feature usage, available quota, and reset schedules provided by your account
              entitlements.
            </p>
          </div>

          {!isLoading ? (
            <button
              type="button"
              disabled={isRefreshing}
              onClick={refreshQuotas}
              className="h-9 px-3.5 inline-flex items-center justify-center gap-1.5 rounded border border-border bg-surface text-primary-navy hover:bg-surface-subtle font-label text-label-md self-start sm:self-end shrink-0 whitespace-nowrap transition-colors duration-state-change focus-visible:ring-2 focus-visible:ring-primary disabled:opacity-60 cursor-pointer"
            >
              <span
                className={`material-symbols-outlined text-[18px] ${isRefreshing ? 'animate-spin' : ''}`}
                aria-hidden="true"
              >
                {isRefreshing ? 'progress_activity' : 'refresh'}
              </span>
              <span>{isRefreshing ? 'Refreshing...' : 'Refresh Quotas'}</span>
            </button>
          ) : null}
        </div>

        <nav
          aria-label="Settings sections"
          className="flex items-center gap-1 border-b border-border overflow-x-auto"
        >
          {SETTINGS_TABS.map((tab) => (
            <NavLink
              key={tab.key}
              to={tab.to}
              className={({ isActive }) =>
                `px-3.5 py-2.5 border-b-2 font-label text-label-md whitespace-nowrap transition-colors ${
                  isActive
                    ? 'border-primary text-primary-navy'
                    : 'border-transparent text-text-secondary hover:text-primary-navy'
                }`
              }
            >
              {tab.label}
            </NavLink>
          ))}
        </nav>
      </section>

      {/* Authoritative Usage & Quota Content / Loading / Unavailable Error */}
      {isLoading ? (
        <UsageQuotaLoadingSkeleton />
      ) : loadError || !quotaDetails ? (
        <UsageQuotaUnavailableCard error={loadError} onRetry={reloadQuotas} />
      ) : (
        <>
          <QuotaExceededAlertBanner quotaDetails={quotaDetails} />

          <SubscriptionRestrictionBanner
            notice={quotaDetails.restrictionNotice}
            serverRestrictions={quotaDetails.serverRestrictions}
          />

          <TierQuotaSummaryCard quotaDetails={quotaDetails} />

          <PrimaryAIUsageCard
            aiQuota={quotaDetails.aiQuota}
            resetDateLabel={quotaDetails.resetDateLabel}
          />

          <FeatureQuotasGridCard featureQuotas={quotaDetails.featureQuotas} />
        </>
      )}
    </WorkspaceLayout>
  );
}
