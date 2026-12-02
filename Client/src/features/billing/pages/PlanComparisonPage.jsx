import { Fragment } from 'react';
import { Link, NavLink, useLocation } from 'react-router-dom';
import {
  COMPARISON_FILTER_CATEGORIES,
  formatPlanPricing,
} from '../../../app/constants/plans';
import { WORKSPACE_ROUTES } from '../../../app/constants/routes';
import WorkspaceLayout from '../../../components/layout/WorkspaceLayout';
import { usePlanComparison } from '../hooks/usePlanComparison';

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
 * Screen 43 — Free vs. Premium Comparison (`/billing/compare`).
 * Reproduces the Stitch side-by-side plan summary, category-filterable feature matrix,
 * and billing continuity policy strictly grounded in central/backend SRS entitlements.
 */
export default function PlanComparisonPage() {
  const { pathname } = useLocation();
  const {
    planCatalog,
    subscription,
    isAlreadyPremium,
    selectedCategory,
    visibleSections,
    isLoading,
    catalogFallbackNotice,
    setSelectedCategory,
  } = usePlanComparison();

  const monthlyPricing = formatPlanPricing(planCatalog.premium.monthly);
  const annualPricing = formatPlanPricing(planCatalog.premium.annual);

  const currentTierResolved = Boolean(subscription);
  const freeBadgeText =
    currentTierResolved && !isAlreadyPremium ? 'Current Plan' : 'Core Tier';
  const premiumBadgeText =
    currentTierResolved && isAlreadyPremium ? 'Current Plan' : 'Expanded Capacity';

  return (
    <WorkspaceLayout
      pageTitle="Settings"
      pageSubtitle="Free vs. Premium Comparison"
      hideHeaderSearch
      mainClassName="max-w-5xl px-4 sm:px-6 lg:px-8 py-6 lg:py-8 gap-6"
    >
      {/* Page Heading & Settings Sub-Nav */}
      <section className="flex flex-col gap-4">
        <div className="flex flex-col gap-1">
          <h1 className="font-headline text-headline-lg text-primary-navy">
            Free vs. Premium Comparison
          </h1>
          <p className="font-body text-body-md text-text-secondary">
            Review what is included in your Free academic workspace and what expands when you
            upgrade to Premium.
          </p>
        </div>

        <nav
          aria-label="Settings sections"
          className="flex items-center gap-1 border-b border-border overflow-x-auto"
        >
          {SETTINGS_TABS.map((tab) => (
            <NavLink
              key={tab.key}
              to={tab.to}
              className={({ isActive }) => {
                const active =
                  isActive || (tab.key === 'plan-billing' && pathname.startsWith('/billing'));
                return `px-3.5 py-2.5 border-b-2 font-label text-label-md whitespace-nowrap transition-colors ${
                  active
                    ? 'border-primary text-primary-navy'
                    : 'border-transparent text-text-secondary hover:text-primary-navy'
                }`;
              }}
            >
              {tab.label}
            </NavLink>
          ))}
        </nav>
      </section>

      {/* Honest Central-Config Disclosure when Backend /plans Endpoint Cannot Be Reached */}
      {!isLoading && catalogFallbackNotice ? (
        <div
          role="status"
          className="p-3.5 rounded bg-soft-amber/50 border border-warning/30 text-on-soft-amber flex items-start gap-2.5 font-body text-body-sm"
        >
          <span
            className="material-symbols-outlined text-[18px] text-warning shrink-0 mt-0.5"
            aria-hidden="true"
          >
            info
          </span>
          <span>{catalogFallbackNotice}</span>
        </div>
      ) : null}

      {/* Plan Summary Cards */}
      <section className="grid grid-cols-1 md:grid-cols-2 gap-5" aria-label="Plan summary">
        {/* Free Plan Summary */}
        <article className="bg-surface border border-border rounded-md p-6 flex flex-col justify-between gap-5">
          <div className="flex flex-col gap-3">
            <div className="flex items-center justify-between gap-2">
              <span className="font-label text-label-sm text-text-secondary uppercase tracking-wider">
                Free Plan
              </span>
              <span className="px-2.5 py-0.5 rounded-full bg-surface-subtle text-primary-navy font-label text-label-sm">
                {freeBadgeText}
              </span>
            </div>
            <div className="flex flex-col gap-1">
              <h2 className="font-headline text-headline-md text-primary-navy">
                Core Academic Workspace
              </h2>
              <p className="font-body text-body-sm text-text-secondary">
                No subscription fee. Complete everyday organization for subjects, assignments,
                exams, manual timetables, focus sessions, and standard AI planning.
              </p>
            </div>
          </div>
          <div className="pt-3 border-t border-border flex items-center justify-between gap-3">
            <span className="font-body text-body-sm text-text-secondary">
              Always available on your account
            </span>
            <Link
              to={WORKSPACE_ROUTES.DASHBOARD}
              className="h-9 px-3.5 inline-flex items-center justify-center rounded border border-border bg-surface text-primary-navy hover:bg-surface-subtle font-label text-label-md whitespace-nowrap transition-colors duration-state-change"
            >
              Continue on Free
            </Link>
          </div>
        </article>

        {/* Premium Plan Summary */}
        <article className="bg-surface border-2 border-primary rounded-md p-6 flex flex-col justify-between gap-5">
          <div className="flex flex-col gap-3">
            <div className="flex items-center justify-between gap-2">
              <span className="font-label text-label-sm text-primary uppercase tracking-wider">
                Premium Plan
              </span>
              <span
                className={`px-2.5 py-0.5 rounded-full font-label text-label-sm ${
                  currentTierResolved && isAlreadyPremium
                    ? 'bg-soft-green text-on-soft-green'
                    : 'bg-soft-teal text-primary-navy'
                }`}
              >
                {premiumBadgeText}
              </span>
            </div>
            <div className="flex flex-col gap-1">
              <h2 className="font-headline text-headline-md text-primary-navy">
                Expanded AI &amp; Analytics
              </h2>
              <p className="font-body text-body-sm text-text-secondary">
                <span className="font-medium text-primary-navy tabular-nums">
                  {monthlyPricing.amountText} {monthlyPricing.periodText}
                </span>{' '}
                or{' '}
                <span className="font-medium text-primary-navy tabular-nums">
                  {annualPricing.amountText} {annualPricing.periodText}
                </span>
                . Adds higher configurable quotas, frequent AI rebalancing, extended history, and
                export tools.
              </p>
            </div>
          </div>
          <div className="pt-3 border-t border-border flex flex-wrap items-center justify-between gap-3">
            <span className="font-body text-body-sm text-text-secondary">
              Rate &amp; interval confirmed before checkout
            </span>
            {isAlreadyPremium ? (
              <Link
                to={WORKSPACE_ROUTES.BILLING}
                className="h-9 px-4 inline-flex items-center justify-center gap-1.5 rounded bg-surface-subtle text-primary-navy border border-border hover:bg-border/40 font-label text-label-md whitespace-nowrap transition-colors duration-state-change"
              >
                <span>Manage Subscription</span>
              </Link>
            ) : (
              <Link
                to={WORKSPACE_ROUTES.BILLING_UPGRADE}
                className="h-9 px-4 inline-flex items-center justify-center gap-1.5 rounded bg-primary text-on-primary hover:bg-primary-navy font-label text-label-md transition-colors duration-state-change whitespace-nowrap"
              >
                <span>Upgrade to Premium</span>
                <span className="material-symbols-outlined text-[16px]" aria-hidden="true">
                  arrow_forward
                </span>
              </Link>
            )}
          </div>
        </article>
      </section>

      {/* Category Filter Bar */}
      <section
        className="flex flex-wrap items-center justify-between gap-3"
        aria-label="Filter comparison by category"
      >
        <div className="flex flex-wrap items-center gap-2" role="group" aria-label="Feature categories">
          {COMPARISON_FILTER_CATEGORIES.map((cat) => {
            const active = selectedCategory === cat.key;
            return (
              <button
                key={cat.key}
                type="button"
                aria-pressed={active}
                onClick={() => setSelectedCategory(cat.key)}
                className={
                  active
                    ? 'h-8 px-3 rounded-full bg-primary text-on-primary font-label text-label-md transition-colors duration-state-change cursor-pointer'
                    : 'h-8 px-3 rounded-full bg-surface border border-border text-text-secondary hover:text-primary-navy font-label text-label-md transition-colors duration-state-change cursor-pointer'
                }
              >
                {cat.label}
              </button>
            );
          })}
        </div>
        <span className="font-body text-body-sm text-text-secondary">
          {planCatalog.source === 'backend'
            ? 'Entitlements synced with active backend plan catalog.'
            : 'Quotas reflect centralized plan configuration.'}
        </span>
      </section>

      {/* Detailed Feature-by-Feature Comparison Table */}
      <section
        className="bg-surface border border-border rounded-md overflow-hidden"
        aria-labelledby="table-heading"
      >
        <div className="px-5 py-3.5 border-b border-border bg-surface">
          <h2 id="table-heading" className="font-headline text-title-md text-primary-navy">
            Feature-by-feature comparison
          </h2>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead className="bg-primary-navy text-on-primary-navy">
              <tr>
                <th scope="col" className="px-5 py-3.5 font-label text-label-md w-[44%]">
                  Feature &amp; Description
                </th>
                <th scope="col" className="px-5 py-3.5 font-label text-label-md w-[28%]">
                  {currentTierResolved && !isAlreadyPremium ? 'Free (Current)' : 'Free'}
                </th>
                <th
                  scope="col"
                  className="px-5 py-3.5 font-label text-label-md w-[28%] bg-primary text-on-primary"
                >
                  {currentTierResolved && isAlreadyPremium ? 'Premium (Current)' : 'Premium'}
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border bg-surface">
              {visibleSections.map((section) => (
                <Fragment key={section.category}>
                  <tr className="bg-surface-subtle">
                    <th
                      colSpan={3}
                      scope="colgroup"
                      className="px-5 py-2.5 font-headline text-title-sm text-primary-navy"
                    >
                      {section.heading}
                    </th>
                  </tr>
                  {section.rows.map((row) => (
                    <tr key={row.key}>
                      <td className="px-5 py-4 align-top">
                        <div className="font-label text-label-lg text-primary-navy">
                          {row.title}
                        </div>
                        <p className="font-body text-body-sm text-text-secondary mt-0.5">
                          {row.description}
                        </p>
                      </td>
                      <td className="px-5 py-4 align-top">
                        <div className="flex items-start gap-2">
                          <span
                            className={`material-symbols-outlined text-[18px] shrink-0 mt-0.5 ${
                              row.freeMuted ? 'text-text-secondary' : 'text-primary'
                            }`}
                            aria-hidden="true"
                          >
                            {row.freeIcon}
                          </span>
                          <span
                            className={`font-body text-body-sm ${
                              row.freeMuted ? 'text-text-secondary' : 'text-primary-navy'
                            }`}
                          >
                            {row.freeText}
                          </span>
                        </div>
                      </td>
                      <td className="px-5 py-4 align-top bg-soft-teal/20">
                        <div className="flex items-start gap-2">
                          <span
                            className="material-symbols-outlined text-[18px] text-primary shrink-0 mt-0.5"
                            aria-hidden="true"
                          >
                            check_circle
                          </span>
                          <span className="font-body text-body-sm text-primary-navy font-medium">
                            {row.premiumText}
                          </span>
                        </div>
                      </td>
                    </tr>
                  ))}
                </Fragment>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      {/* Billing Policy & Clear Upgrade Action */}
      <section
        id="upgrade-action"
        className="bg-surface border border-border rounded-md p-6 flex flex-col gap-5"
        aria-labelledby="policy-heading"
      >
        <div className="flex flex-col gap-0.5 pb-3 border-b border-border">
          <h2 id="policy-heading" className="font-headline text-title-md text-primary-navy">
            Billing policy &amp; plan continuity
          </h2>
          <p className="font-body text-body-sm text-text-secondary">
            Transparent terms for upgrading, managing quotas, or returning to Free.
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div className="p-4 rounded bg-background border border-border flex flex-col gap-1.5">
            <div className="flex items-center gap-2">
              <span
                className="material-symbols-outlined text-[18px] text-primary"
                aria-hidden="true"
              >
                receipt_long
              </span>
              <h3 className="font-headline text-title-sm text-primary-navy">Clear checkout terms</h3>
            </div>
            <p className="font-body text-body-sm text-text-secondary">
              Applicable commercial rates, taxes, and Monthly or Annual billing interval terms are
              displayed in full prior to checkout authorization.
            </p>
          </div>

          <div className="p-4 rounded bg-background border border-border flex flex-col gap-1.5">
            <div className="flex items-center gap-2">
              <span
                className="material-symbols-outlined text-[18px] text-primary"
                aria-hidden="true"
              >
                sync_alt
              </span>
              <h3 className="font-headline text-title-sm text-primary-navy">
                Cancellation &amp; data continuity
              </h3>
            </div>
            <p className="font-body text-body-sm text-text-secondary">
              You may cancel anytime. Premium features remain active until the end of your paid
              period, after which your account returns to Free with your core data intact.
            </p>
          </div>
        </div>

        <div className="pt-2 border-t border-border flex flex-wrap items-center justify-between gap-3">
          <span className="font-body text-body-sm text-text-secondary">
            No credit card is required to keep using the Free workspace.
          </span>
          <div className="flex flex-wrap items-center gap-3">
            <Link
              to={WORKSPACE_ROUTES.BILLING}
              className="h-10 px-4 inline-flex items-center justify-center rounded border border-border bg-surface text-primary-navy hover:bg-surface-subtle font-label text-label-lg whitespace-nowrap transition-colors duration-state-change"
            >
              Back to Plan Overview
            </Link>
            {isAlreadyPremium ? (
              <Link
                to={WORKSPACE_ROUTES.BILLING}
                className="h-10 px-5 inline-flex items-center justify-center gap-2 rounded bg-primary text-on-primary hover:bg-primary-navy font-label text-label-lg whitespace-nowrap transition-colors duration-state-change"
              >
                <span>Manage Premium Plan</span>
              </Link>
            ) : (
              <Link
                id="compare-upgrade-btn"
                to={WORKSPACE_ROUTES.BILLING_UPGRADE}
                className="h-10 px-5 inline-flex items-center justify-center gap-2 rounded bg-primary text-on-primary hover:bg-primary-navy font-label text-label-lg transition-colors duration-state-change whitespace-nowrap"
              >
                <span>Upgrade to Premium</span>
                <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
                  arrow_forward
                </span>
              </Link>
            )}
          </div>
        </div>
      </section>
    </WorkspaceLayout>
  );
}
