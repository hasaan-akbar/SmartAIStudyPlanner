import { Link, NavLink, useLocation } from 'react-router-dom';
import { AUTH_ROUTES, WORKSPACE_ROUTES } from '../../../app/constants/routes';
import WorkspaceLayout from '../../../components/layout/WorkspaceLayout';
import {
  CurrentPlanStatusSection,
  PlanComparisonTable,
  PremiumOfferCard,
  UpgradeConfirmDialog,
} from '../components/UpgradeSections';
import { useUpgradeToPremium } from '../hooks/useUpgradeToPremium';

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
 * Screen 42 — Upgrade to Premium (`/billing/upgrade`).
 * Presents SRS-defined Premium capabilities, live backend/centralized plan pricing,
 * Free vs. Premium restrictions, existing-subscriber safeguards, and real checkout initiation.
 */
export default function UpgradeToPremiumPage() {
  const { pathname } = useLocation();
  const {
    userEmail,
    subscription,
    planCatalog,
    selectedCycle,
    selectedPlan,
    isAlreadyPremium,
    isPendingVerification,
    canInitiateUpgrade,
    isLoading,
    loadError,
    catalogNotice,
    upgradeDialogOpen,
    isStartingCheckout,
    checkoutError,
    setSelectedCycle,
    openUpgradeDialog,
    closeUpgradeDialog,
    proceedToCheckout,
    reloadUpgradeData,
  } = useUpgradeToPremium();

  return (
    <WorkspaceLayout
      pageTitle="Settings"
      pageSubtitle="Upgrade to Premium"
      hideHeaderSearch
      mainClassName="max-w-5xl px-4 sm:px-6 lg:px-8 py-6 lg:py-8 gap-6"
    >
      {/* Page Heading & Settings Sub-Nav */}
      <section className="flex flex-col gap-4">
        <div className="flex flex-col gap-1">
          <h1 className="font-headline text-headline-lg text-primary-navy">Upgrade to Premium</h1>
          <p className="font-body text-body-md text-text-secondary">
            Expand your AI planning capacity, analytics depth, and plan history on your existing
            student account.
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

      {/* Honest Checkout Initiation Error Banner */}
      {checkoutError ? (
        <div
          role="alert"
          aria-live="assertive"
          className="p-4 rounded bg-soft-red text-on-soft-red border border-error/30 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
        >
          <div className="flex items-start gap-3">
            <span
              className="material-symbols-outlined text-[20px] text-error shrink-0 mt-0.5"
              aria-hidden="true"
            >
              error
            </span>
            <div className="flex flex-col gap-0.5">
              <span className="font-title text-title-sm">{checkoutError.title}</span>
              <span className="font-body text-body-sm">{checkoutError.message}</span>
              {checkoutError.requestId ? (
                <span className="font-label text-label-md opacity-80">
                  Reference ID: <span className="font-mono">{checkoutError.requestId}</span>
                </span>
              ) : null}
            </div>
          </div>

          {checkoutError.status === 401 ? (
            <Link
              to={AUTH_ROUTES.LOGIN}
              className="h-9 px-3.5 rounded bg-primary text-on-primary hover:bg-primary-navy font-label text-label-md inline-flex items-center justify-center shrink-0"
            >
              Sign In
            </Link>
          ) : null}
        </div>
      ) : null}

      {/* Central Plan Pricing Disclosure when Live /plans Catalog Cannot Be Fetched */}
      {!isLoading && catalogNotice ? (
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
          <span>{catalogNotice}</span>
        </div>
      ) : null}

      {/* Current Plan Status + Usage/Restrictions Overview */}
      <CurrentPlanStatusSection
        userEmail={userEmail}
        subscription={subscription}
        planCatalog={planCatalog}
        isAlreadyPremium={isAlreadyPremium}
        isPendingVerification={isPendingVerification}
        isLoading={isLoading}
        loadError={loadError}
        onRetry={reloadUpgradeData}
      />

      {/* Premium Plan Conversion Card */}
      <PremiumOfferCard
        selectedCycle={selectedCycle}
        selectedPlan={selectedPlan}
        isAlreadyPremium={isAlreadyPremium}
        isPendingVerification={isPendingVerification}
        canInitiateUpgrade={canInitiateUpgrade}
        onSelectCycle={setSelectedCycle}
        onOpenUpgradeDialog={openUpgradeDialog}
      />

      {/* Free vs. Premium Comparison Table */}
      <PlanComparisonTable isAlreadyPremium={isAlreadyPremium} />

      {/* Upgrade Confirmation Dialog */}
      <UpgradeConfirmDialog
        open={upgradeDialogOpen}
        selectedCycle={selectedCycle}
        selectedPlan={selectedPlan}
        userEmail={userEmail}
        isSubmitting={isStartingCheckout}
        onClose={closeUpgradeDialog}
        onConfirm={proceedToCheckout}
      />
    </WorkspaceLayout>
  );
}
