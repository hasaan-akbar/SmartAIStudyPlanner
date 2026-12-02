import { useEffect } from 'react';
import { Link } from 'react-router-dom';
import {
  BILLING_CYCLES,
  formatCurrencyAmount,
  formatPlanPricing,
  PLAN_COMPARISON_ROWS,
  PREMIUM_BENEFITS,
} from '../../../app/constants/plans';
import { AUTH_ROUTES, WORKSPACE_ROUTES } from '../../../app/constants/routes';
import { formatBillingDate } from '../validations/subscriptionUtils';

/**
 * Stitch Current Plan & Quotas Card.
 * Reflects authoritative backend subscription state (Free, Existing Premium, Pending, or Honest Load Error).
 */
export function CurrentPlanStatusSection({
  userEmail,
  subscription,
  planCatalog,
  isAlreadyPremium,
  isPendingVerification,
  isLoading,
  loadError,
  onRetry,
}) {
  if (isLoading) {
    return (
      <section
        className="bg-surface border border-border rounded-md p-6 flex flex-col gap-5 animate-pulse"
        role="status"
        aria-label="Loading current subscription status"
      >
        <div className="flex items-center justify-between pb-4 border-b border-border">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded bg-surface-subtle" />
            <div className="flex flex-col gap-2">
              <div className="h-4 w-44 rounded bg-surface-subtle" />
              <div className="h-3.5 w-72 max-w-full rounded bg-surface-subtle" />
            </div>
          </div>
          <div className="h-4 w-20 rounded bg-surface-subtle" />
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          {[0, 1, 2].map((i) => (
            <div key={i} className="h-24 rounded bg-surface-subtle/70" />
          ))}
        </div>
      </section>
    );
  }

  if (loadError || !subscription) {
    const isAuthError = loadError?.status === 401;
    return (
      <section
        role="alert"
        className="bg-surface border border-border rounded-md p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
      >
        <div className="flex items-start gap-3">
          <span
            className="material-symbols-outlined text-[22px] text-error shrink-0 mt-0.5"
            aria-hidden="true"
          >
            {isAuthError ? 'lock' : 'cloud_off'}
          </span>
          <div className="flex flex-col gap-1">
            <h2 className="font-headline text-title-md text-primary-navy">
              {loadError?.title || 'Unable to verify current plan'}
            </h2>
            <p className="font-body text-body-sm text-text-secondary text-pretty">
              {loadError?.message ||
                'Your current subscription tier could not be confirmed from the backend. Checkout is disabled until your account state is verified.'}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2.5 shrink-0">
          {isAuthError ? (
            <Link
              to={AUTH_ROUTES.LOGIN}
              className="h-9 px-4 rounded bg-primary text-on-primary hover:bg-primary-navy font-label text-label-md inline-flex items-center justify-center"
            >
              Sign In
            </Link>
          ) : (
            <button
              type="button"
              onClick={onRetry}
              className="h-9 px-4 rounded border border-border bg-surface text-primary-navy hover:bg-surface-subtle font-label text-label-md cursor-pointer"
            >
              Retry
            </button>
          )}
        </div>
      </section>
    );
  }

  const freeLimits = planCatalog.free.limits;
  const freePriceText = `${formatCurrencyAmount(planCatalog.free.amountCents, planCatalog.free.currency)} / month`;

  if (isAlreadyPremium) {
    const renewalLabel = formatBillingDate(subscription.renewalDate, '');
    return (
      <section
        className="bg-surface border border-success/35 rounded-md p-6 flex flex-col gap-4"
        aria-labelledby="current-plan-heading"
      >
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-start gap-3">
            <span className="inline-flex items-center justify-center w-10 h-10 rounded bg-soft-green text-on-soft-green shrink-0">
              <span className="material-symbols-outlined text-[20px]" aria-hidden="true">
                workspace_premium
              </span>
            </span>
            <div className="flex flex-col gap-1">
              <div className="flex flex-wrap items-center gap-2">
                <h2 id="current-plan-heading" className="font-headline text-title-md text-primary-navy">
                  Current plan: {subscription.planName || 'Premium'}
                </h2>
                <span className="px-2.5 py-0.5 rounded-full bg-soft-green text-on-soft-green font-label text-label-sm">
                  {subscription.status}
                </span>
              </div>
              <p className="font-body text-body-sm text-text-secondary">
                Your account{userEmail ? ` (${userEmail})` : ''} already has active Premium
                entitlements
                {renewalLabel ? ` through ${renewalLabel}` : ''}. Manage billing cycle, invoices,
                or cancellation in Subscription Overview.
              </p>
            </div>
          </div>

          <Link
            to={WORKSPACE_ROUTES.BILLING}
            className="h-10 px-4 inline-flex items-center justify-center rounded border border-border bg-surface text-primary-navy hover:bg-surface-subtle font-label text-label-md shrink-0 whitespace-nowrap"
          >
            Manage Subscription
          </Link>
        </div>
      </section>
    );
  }

  if (isPendingVerification) {
    return (
      <section
        className="bg-surface border border-warning/40 rounded-md p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
        aria-labelledby="current-plan-heading"
      >
        <div className="flex items-start gap-3">
          <span className="inline-flex items-center justify-center w-10 h-10 rounded bg-soft-amber text-warning shrink-0">
            <span className="material-symbols-outlined text-[20px]" aria-hidden="true">
              hourglass_top
            </span>
          </span>
          <div className="flex flex-col gap-1">
            <div className="flex flex-wrap items-center gap-2">
              <h2 id="current-plan-heading" className="font-headline text-title-md text-primary-navy">
                Upgrade payment pending verification
              </h2>
              <span className="px-2.5 py-0.5 rounded-full bg-soft-amber text-on-soft-amber font-label text-label-sm">
                PENDING
              </span>
            </div>
            <p className="font-body text-body-sm text-text-secondary">
              A recent checkout submission is awaiting payment confirmation from the server. New
              checkout attempts are paused to prevent duplicate billing.
            </p>
          </div>
        </div>
        <Link
          to={WORKSPACE_ROUTES.BILLING}
          className="h-10 px-4 inline-flex items-center justify-center rounded bg-primary text-on-primary hover:bg-primary-navy font-label text-label-md shrink-0 whitespace-nowrap"
        >
          Check Status
        </Link>
      </section>
    );
  }

  return (
    <section
      className="bg-surface border border-border rounded-md p-6 flex flex-col gap-5"
      aria-labelledby="current-plan-heading"
    >
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-4 border-b border-border">
        <div className="flex items-start gap-3">
          <span className="inline-flex items-center justify-center w-10 h-10 rounded bg-surface-subtle text-primary-navy shrink-0">
            <span className="material-symbols-outlined text-[20px]" aria-hidden="true">
              workspace_premium
            </span>
          </span>
          <div className="flex flex-col gap-0.5">
            <div className="flex flex-wrap items-center gap-2">
              <h2 id="current-plan-heading" className="font-headline text-title-md text-primary-navy">
                Current plan: {planCatalog.free.name}
              </h2>
              <span
                id="current-plan-badge"
                className="px-2.5 py-0.5 rounded-full bg-surface-subtle text-primary-navy font-label text-label-sm"
              >
                {subscription.status}
              </span>
            </div>
            <p className="font-body text-body-sm text-text-secondary">
              Core Academic Workspace
              {userEmail ? (
                <>
                  {' '}
                  on <span className="font-medium text-primary-navy">{userEmail}</span>
                </>
              ) : null}
              . Upgrading keeps all existing subjects, tasks, and study history intact.
            </p>
          </div>
        </div>
        <span className="font-label text-label-md text-text-secondary whitespace-nowrap self-start sm:self-center tabular-nums">
          {freePriceText}
        </span>
      </div>

      {/* Free Plan Limits & Restrictions Overview */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="p-3.5 rounded bg-background border border-border flex flex-col gap-1.5">
          <span className="font-label text-label-sm text-text-secondary uppercase">
            Active subjects limit
          </span>
          <span className="font-headline text-title-md text-primary-navy tabular-nums">
            Up to {freeLimits.maxActiveSubjects} subjects
          </span>
          <span className="font-body text-body-sm text-text-secondary">
            {subscription.entitlements?.subjectsTasksQuota ||
              `Free tier allows up to ${freeLimits.maxActiveSubjects} concurrent active subjects`}
          </span>
        </div>

        <div className="p-3.5 rounded bg-background border border-border flex flex-col gap-1.5">
          <span className="font-label text-label-sm text-text-secondary uppercase">
            AI plan generations
          </span>
          <span className="font-headline text-title-md text-primary-navy tabular-nums">
            {freeLimits.aiGenerationsPerWeek} per week
          </span>
          <span className="font-body text-body-sm text-text-secondary">
            {subscription.entitlements?.aiPlanning || 'Standard weekly AI plan generation quota'}
          </span>
        </div>

        <div className="p-3.5 rounded bg-background border border-border flex flex-col gap-1.5">
          <span className="font-label text-label-sm text-text-secondary uppercase">
            Plan history window
          </span>
          <span className="font-headline text-title-md text-primary-navy tabular-nums">
            {freeLimits.historyWindowDays} days
          </span>
          <span className="font-body text-body-sm text-text-secondary">
            {subscription.entitlements?.historyWindow ||
              'Older weekly plans require Premium archive access'}
          </span>
        </div>
      </div>
    </section>
  );
}

/**
 * Stitch Premium Plan Conversion Card driven strictly by central/backend plan configuration.
 */
export function PremiumOfferCard({
  selectedCycle,
  selectedPlan,
  isAlreadyPremium,
  isPendingVerification,
  canInitiateUpgrade,
  onSelectCycle,
  onOpenUpgradeDialog,
}) {
  const pricing = formatPlanPricing(selectedPlan);

  return (
    <section
      className="bg-surface border-2 border-primary rounded-md overflow-hidden flex flex-col"
      aria-labelledby="premium-offer-heading"
    >
      {/* Subtle Navy Header Strip */}
      <div className="bg-primary-navy text-on-primary-navy px-6 py-5 flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div className="flex flex-col gap-1">
          <div className="flex items-center gap-2">
            <span className="px-2.5 py-0.5 rounded-full bg-primary text-on-primary font-label text-label-sm uppercase tracking-wider">
              {selectedPlan?.name || 'Premium'}
            </span>
            <span className="font-label text-label-sm text-on-primary-navy/80">
              {selectedPlan?.tagline || 'Expanded AI & Analytics'}
            </span>
          </div>
          <h2 id="premium-offer-heading" className="font-headline text-headline-md text-on-primary-navy">
            Built for full course loads and exam weeks
          </h2>
        </div>

        {/* Billing Cycle Toggle */}
        <div
          className="inline-flex items-center p-1 rounded bg-on-primary-navy/10 border border-on-primary-navy/15 self-start md:self-center shrink-0"
          role="group"
          aria-label="Billing cycle"
        >
          <button
            id="cycle-monthly-btn"
            type="button"
            aria-pressed={selectedCycle === BILLING_CYCLES.MONTHLY}
            onClick={() => onSelectCycle(BILLING_CYCLES.MONTHLY)}
            className={
              selectedCycle === BILLING_CYCLES.MONTHLY
                ? 'px-3 py-1.5 rounded bg-primary text-on-primary font-label text-label-md transition-colors duration-state-change cursor-pointer'
                : 'px-3 py-1.5 rounded text-on-primary-navy/80 hover:text-on-primary-navy font-label text-label-md transition-colors duration-state-change cursor-pointer'
            }
          >
            Monthly
          </button>
          <button
            id="cycle-annual-btn"
            type="button"
            aria-pressed={selectedCycle === BILLING_CYCLES.ANNUAL}
            onClick={() => onSelectCycle(BILLING_CYCLES.ANNUAL)}
            className={
              selectedCycle === BILLING_CYCLES.ANNUAL
                ? 'px-3 py-1.5 rounded bg-primary text-on-primary font-label text-label-md transition-colors duration-state-change cursor-pointer'
                : 'px-3 py-1.5 rounded text-on-primary-navy/80 hover:text-on-primary-navy font-label text-label-md transition-colors duration-state-change cursor-pointer'
            }
          >
            Annual
          </button>
        </div>
      </div>

      <div className="p-6 flex flex-col gap-6">
        {/* Price & CTA Row */}
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-5 pb-5 border-b border-border">
          <div className="flex flex-col gap-1">
            <div className="flex items-baseline gap-2">
              <span
                id="premium-price-amount"
                className="font-headline text-display-lg-mobile text-primary-navy tabular-nums"
              >
                {pricing.amountText}
              </span>
              <span id="premium-price-period" className="font-body text-body-md text-text-secondary">
                {pricing.periodText}
              </span>
            </div>
            <p id="premium-billing-note" className="font-body text-body-sm text-text-secondary">
              {pricing.billingNote}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <a
              href="#plan-comparison"
              className="h-10 px-4 inline-flex items-center justify-center rounded border border-border bg-surface text-primary-navy hover:bg-surface-subtle font-label text-label-lg transition-colors duration-state-change whitespace-nowrap"
            >
              Compare Free vs. Premium
            </a>

            {isAlreadyPremium ? (
              <Link
                to={WORKSPACE_ROUTES.BILLING}
                className="h-10 px-5 inline-flex items-center justify-center gap-2 rounded bg-surface-subtle text-primary-navy border border-border hover:bg-border/40 font-label text-label-lg whitespace-nowrap"
              >
                <span>Premium Active — Manage Plan</span>
              </Link>
            ) : isPendingVerification ? (
              <Link
                to={WORKSPACE_ROUTES.BILLING}
                className="h-10 px-5 inline-flex items-center justify-center gap-2 rounded bg-primary text-on-primary hover:bg-primary-navy font-label text-label-lg whitespace-nowrap"
              >
                <span>Check Verification Status</span>
              </Link>
            ) : (
              <button
                id="open-upgrade-dialog-btn"
                type="button"
                disabled={!canInitiateUpgrade}
                onClick={onOpenUpgradeDialog}
                className="h-10 px-5 inline-flex items-center justify-center gap-2 rounded bg-primary text-on-primary hover:bg-primary-navy font-label text-label-lg transition-colors duration-state-change whitespace-nowrap cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed focus-visible:outline focus-visible:outline-2 focus-visible:outline-primary"
              >
                <span>Upgrade to Premium</span>
                <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
                  arrow_forward
                </span>
              </button>
            )}
          </div>
        </div>

        {/* Premium Benefits Grid */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {PREMIUM_BENEFITS.map((benefit) => (
            <div
              key={benefit.key}
              className="p-4 rounded bg-background border border-border flex flex-col gap-2"
            >
              <div className="flex items-center gap-2">
                <span className="inline-flex items-center justify-center w-8 h-8 rounded bg-soft-teal text-primary shrink-0">
                  <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
                    {benefit.icon}
                  </span>
                </span>
                <h3 className="font-headline text-title-sm text-primary-navy">{benefit.title}</h3>
              </div>
              <p className="font-body text-body-sm text-text-secondary">{benefit.description}</p>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}

/**
 * Stitch Free vs. Premium Comparison Table.
 */
export function PlanComparisonTable({ isAlreadyPremium = false }) {
  return (
    <section
      id="plan-comparison"
      className="bg-surface border border-border rounded-md overflow-hidden flex flex-col"
      aria-labelledby="comparison-heading"
    >
      <div className="px-6 py-4 border-b border-border flex flex-col gap-0.5">
        <h2 id="comparison-heading" className="font-headline text-title-md text-primary-navy">
          Compare Free and Premium
        </h2>
        <p className="font-body text-body-sm text-text-secondary">
          Your core workspace stays free. Premium expands limits, AI planning frequency, history
          depth, and analytics.
        </p>
      </div>

      <div className="overflow-x-auto">
        <table className="w-full text-left border-collapse">
          <thead className="bg-surface-subtle border-b border-border">
            <tr>
              <th scope="col" className="px-6 py-3 font-label text-label-md text-text-secondary">
                Capability
              </th>
              <th scope="col" className="px-6 py-3 font-label text-label-md text-primary-navy">
                {isAlreadyPremium ? 'Free' : 'Free (Current)'}
              </th>
              <th scope="col" className="px-6 py-3 font-label text-label-md text-primary">
                {isAlreadyPremium ? 'Premium (Current)' : 'Premium'}
              </th>
            </tr>
          </thead>
          <tbody className="divide-y divide-border bg-surface">
            {PLAN_COMPARISON_ROWS.map((row) => (
              <tr key={row.key}>
                <td className="px-6 py-3.5 font-body text-body-md text-primary-navy">
                  {row.capability}
                </td>
                <td className="px-6 py-3.5 font-body text-body-sm text-text-secondary">
                  {row.free}
                </td>
                <td className="px-6 py-3.5 font-body text-body-sm text-primary-navy font-medium">
                  {row.premium}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  );
}

/**
 * Stitch Upgrade Confirmation Dialog initiating real backend checkout.
 */
export function UpgradeConfirmDialog({
  open,
  selectedCycle,
  selectedPlan,
  userEmail,
  isSubmitting = false,
  onClose,
  onConfirm,
}) {
  useEffect(() => {
    if (!open) return undefined;
    const handleKeyDown = (event) => {
      if (event.key === 'Escape' && !isSubmitting) {
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [open, isSubmitting, onClose]);

  if (!open) return null;

  const pricing = formatPlanPricing(selectedPlan);
  const cycleLabel = selectedCycle === BILLING_CYCLES.ANNUAL ? 'Annual' : 'Monthly';

  return (
    <div
      id="upgrade-dialog"
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-primary-navy/50"
      role="dialog"
      aria-modal="true"
      aria-labelledby="upgrade-dialog-title"
    >
      <div className="w-full max-w-md bg-surface border border-border rounded-lg shadow-lg overflow-hidden flex flex-col">
        <div className="px-5 py-4 bg-primary-navy text-on-primary-navy flex items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <span
              className="material-symbols-outlined text-[20px] text-soft-teal"
              aria-hidden="true"
            >
              workspace_premium
            </span>
            <h3 id="upgrade-dialog-title" className="font-headline text-title-md text-on-primary-navy">
              Confirm Premium upgrade
            </h3>
          </div>
          <button
            id="upgrade-dialog-close"
            type="button"
            disabled={isSubmitting}
            onClick={onClose}
            aria-label="Close dialog"
            className="inline-flex items-center justify-center w-8 h-8 rounded text-on-primary-navy/80 hover:text-on-primary-navy hover:bg-on-primary-navy/10 cursor-pointer disabled:opacity-50"
          >
            <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
              close
            </span>
          </button>
        </div>

        <div className="p-5 flex flex-col gap-4">
          <div className="p-3.5 rounded bg-background border border-border flex items-center justify-between gap-3">
            <div className="flex flex-col min-w-0">
              <span className="font-label text-label-md text-primary-navy">
                Smart AI Study Planner — {selectedPlan?.name || 'Premium'}
              </span>
              <span
                id="dialog-cycle-summary"
                className="font-body text-body-sm text-text-secondary truncate"
              >
                {cycleLabel} plan{userEmail ? ` for ${userEmail}` : ''}
              </span>
            </div>
            <span
              id="dialog-price-summary"
              className="font-headline text-title-md text-primary-navy tabular-nums shrink-0"
            >
              {pricing.shortSummary}
            </span>
          </div>

          <ul className="flex flex-col gap-1.5 font-body text-body-sm text-text-secondary list-disc pl-5">
            <li>
              Expanded AI planning, higher usage limits, and full history unlock upon server-side
              payment verification.
            </li>
            <li>Your current subjects, tasks, exams, and study sessions remain unchanged.</li>
            <li>
              You can cancel anytime from Plan &amp; Billing; access continues through the end of
              the current period.
            </li>
          </ul>
        </div>

        <div className="px-5 py-4 bg-surface-subtle border-t border-border flex items-center justify-end gap-2.5">
          <button
            id="upgrade-dialog-cancel"
            type="button"
            disabled={isSubmitting}
            onClick={onClose}
            className="h-9 px-3.5 rounded border border-border bg-surface text-primary-navy hover:bg-background font-label text-label-md cursor-pointer disabled:opacity-50"
          >
            Cancel
          </button>
          <button
            id="upgrade-dialog-confirm"
            type="button"
            disabled={isSubmitting}
            onClick={onConfirm}
            className="h-9 px-4 rounded bg-primary text-on-primary hover:bg-primary-navy font-label text-label-md transition-colors duration-state-change cursor-pointer disabled:opacity-60"
          >
            {isSubmitting ? 'Starting Checkout...' : 'Continue to Checkout'}
          </button>
        </div>
      </div>
    </div>
  );
}
