import { Link } from 'react-router-dom';
import { BILLING_CYCLES } from '../../../app/constants/plans';
import { PUBLIC_ROUTES, WORKSPACE_ROUTES } from '../../../app/constants/routes';
import PublicLayout from '../../../components/layout/PublicLayout';
import { usePublicPricing } from '../hooks/usePublicPricing';
import { PUBLIC_PRICING_FAQS } from '../validations/pricingHelpers';

/**
 * Screen 53 — Public Pricing Page (`/pricing`).
 * Displays Free & Premium plans powered by the centralized plan catalog (and live
 * `GET /api/v1/plans` overrides), feature comparison matrix, billing transparency,
 * subscription FAQs, and context-aware CTAs for both public and authenticated users.
 */
export default function PricingPage() {
  const {
    isAuthenticated,
    planCatalog,
    selectedCycle,
    setSelectedCycle,
    isLoading,
    catalogNotice,
    comparisonRows,
    ctaConfig,
  } = usePublicPricing();

  const freeLimits = planCatalog?.free?.limits || {};
  const freeAiLimitNote = freeLimits.aiGenerationsPerWeek
    ? `up to ${freeLimits.aiGenerationsPerWeek} AI-assisted study plan generations per week`
    : 'generate AI-assisted study plans within standard usage limits';

  return (
    <PublicLayout>
      {/* Editorial Pricing Hero */}
      <section className="bg-surface border-b border-border">
        <div className="max-w-[1200px] mx-auto px-4 sm:px-6 lg:px-8 py-14 lg:py-20">
          <div className="max-w-3xl flex flex-col gap-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="font-label text-label-md text-primary uppercase tracking-wider">
                Subscription Plans
              </span>
              {isAuthenticated ? (
                <Link
                  to={WORKSPACE_ROUTES.DASHBOARD}
                  className="inline-flex items-center gap-1 font-label text-label-md text-primary hover:text-primary-navy transition-colors focus-visible:outline focus-visible:outline-2 focus-visible:outline-primary rounded"
                >
                  <span className="material-symbols-outlined text-[16px]" aria-hidden="true">
                    arrow_back
                  </span>
                  <span>Return to Workspace</span>
                </Link>
              ) : null}
            </div>
            <h1 className="font-display text-display-lg-mobile sm:text-display-lg text-primary-navy text-balance">
              Simple, transparent plans for every semester
            </h1>
            <p className="font-body text-body-lg text-text-secondary text-pretty max-w-prose">
              Start on the Free plan with complete core academic planning, and upgrade your
              existing student account to Premium whenever you want expanded AI planning, extended
              history, and deeper analytics.
            </p>
          </div>
        </div>
      </section>

      {/* Two-Tier Plan Cards */}
      <section
        id="plans"
        className="max-w-[1200px] mx-auto px-4 sm:px-6 lg:px-8 py-14 lg:py-20 flex flex-col gap-8"
      >
        {/* Same-Account Upgrade Notice & Billing Cycle Toggle */}
        <div className="bg-surface border border-border rounded-md px-5 py-4 flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div className="flex items-start sm:items-center gap-3">
            <span className="inline-flex items-center justify-center w-8 h-8 rounded bg-soft-teal text-primary-navy shrink-0">
              <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
                account_circle
              </span>
            </span>
            <p className="font-body text-body-md text-on-surface">
              <strong className="font-semibold">One student account:</strong> Upgrading to Premium
              unlocks additional features directly on your existing account—your subjects,
              timetable, and study history stay right where they are.
            </p>
          </div>

          <div
            className="inline-flex items-center p-1 rounded border border-border bg-background shrink-0 self-start md:self-center"
            role="group"
            aria-label="Billing interval"
          >
            <button
              type="button"
              aria-pressed={selectedCycle === BILLING_CYCLES.MONTHLY}
              onClick={() => setSelectedCycle(BILLING_CYCLES.MONTHLY)}
              className={
                selectedCycle === BILLING_CYCLES.MONTHLY
                  ? 'px-3 py-1.5 rounded bg-primary text-on-primary font-label text-label-md transition-colors duration-state-change focus-visible:outline focus-visible:outline-2 focus-visible:outline-primary cursor-pointer'
                  : 'px-3 py-1.5 rounded text-text-secondary hover:text-primary-navy font-label text-label-md transition-colors duration-state-change focus-visible:outline focus-visible:outline-2 focus-visible:outline-primary cursor-pointer'
              }
            >
              Monthly
            </button>
            <button
              type="button"
              aria-pressed={selectedCycle === BILLING_CYCLES.ANNUAL}
              onClick={() => setSelectedCycle(BILLING_CYCLES.ANNUAL)}
              className={
                selectedCycle === BILLING_CYCLES.ANNUAL
                  ? 'px-3 py-1.5 rounded bg-primary text-on-primary font-label text-label-md transition-colors duration-state-change focus-visible:outline focus-visible:outline-2 focus-visible:outline-primary cursor-pointer'
                  : 'px-3 py-1.5 rounded text-text-secondary hover:text-primary-navy font-label text-label-md transition-colors duration-state-change focus-visible:outline focus-visible:outline-2 focus-visible:outline-primary cursor-pointer'
              }
            >
              Annual
            </button>
          </div>
        </div>

        {/* Honest Reference Pricing Notice if Live Catalog Unavailable */}
        {!isLoading && catalogNotice ? (
          <div
            role="status"
            className="px-4 py-3 rounded bg-surface-subtle border border-border flex items-center gap-2.5 font-body text-body-sm text-text-secondary"
          >
            <span
              className="material-symbols-outlined text-[18px] text-primary shrink-0"
              aria-hidden="true"
            >
              info
            </span>
            <span>{catalogNotice}</span>
          </div>
        ) : null}

        {/* Tier Cards Grid */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6 items-stretch">
          {/* FREE TIER */}
          <article className="bg-surface border border-border rounded-md p-6 sm:p-8 flex flex-col justify-between gap-8 h-full">
            <div className="flex flex-col gap-5">
              <div className="flex items-center justify-between gap-3">
                <div className="flex flex-col gap-1">
                  <span className="font-label text-label-md text-text-secondary uppercase tracking-wider">
                    Free
                  </span>
                  <h2 className="font-headline text-headline-md text-primary-navy">
                    Core Academic Workspace
                  </h2>
                </div>
                <span className="px-2.5 py-0.5 rounded-full bg-surface-subtle text-text-secondary font-label text-label-md whitespace-nowrap">
                  {ctaConfig.freeBadge}
                </span>
              </div>

              <div className="py-4 border-y border-border flex flex-col gap-1">
                <div className="flex items-baseline gap-2">
                  <span className="font-headline text-headline-lg text-primary-navy">
                    No subscription fee
                  </span>
                </div>
                <span className="font-body text-body-sm text-text-secondary">
                  Available to every student upon registration
                </span>
              </div>

              <p className="font-body text-body-md text-text-secondary text-pretty">
                Everything needed to organize courses, manage assignments and exams, and maintain a
                structured weekly study routine.
              </p>

              <ul className="flex flex-col gap-3">
                <li className="flex items-start gap-2.5 text-body-md text-on-surface">
                  <span
                    className="material-symbols-outlined text-[18px] text-primary mt-0.5 shrink-0"
                    aria-hidden="true"
                  >
                    check
                  </span>
                  <span>
                    <strong>Core subject and task management</strong> — organize courses, syllabus
                    topics, assignments, and exams
                  </span>
                </li>
                <li className="flex items-start gap-2.5 text-body-md text-on-surface">
                  <span
                    className="material-symbols-outlined text-[18px] text-primary mt-0.5 shrink-0"
                    aria-hidden="true"
                  >
                    check
                  </span>
                  <span>
                    <strong>Manual timetable</strong> — build and adjust your weekly study blocks
                    directly
                  </span>
                </li>
                <li className="flex items-start gap-2.5 text-body-md text-on-surface">
                  <span
                    className="material-symbols-outlined text-[18px] text-primary mt-0.5 shrink-0"
                    aria-hidden="true"
                  >
                    check
                  </span>
                  <span>
                    <strong>Essential dashboard</strong> — daily schedule, upcoming deadlines, and
                    focus timer
                  </span>
                </li>
                <li className="flex items-start gap-2.5 text-body-md text-on-surface">
                  <span
                    className="material-symbols-outlined text-[18px] text-primary mt-0.5 shrink-0"
                    aria-hidden="true"
                  >
                    check
                  </span>
                  <span>
                    <strong>Limited AI plan generation</strong> — {freeAiLimitNote}
                  </span>
                </li>
                <li className="flex items-start gap-2.5 text-body-md text-on-surface">
                  <span
                    className="material-symbols-outlined text-[18px] text-primary mt-0.5 shrink-0"
                    aria-hidden="true"
                  >
                    check
                  </span>
                  <span>
                    <strong>Basic progress tracking</strong> — monitor topic completion and logged
                    study hours
                  </span>
                </li>
              </ul>
            </div>

            <Link
              to={ctaConfig.freeCta.to}
              className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded bg-surface text-on-surface border border-border hover:bg-surface-subtle focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary transition-colors duration-state-change ease-state-change"
            >
              <span className="font-label text-label-lg">{ctaConfig.freeCta.label}</span>
            </Link>
          </article>

          {/* PREMIUM TIER */}
          <article className="bg-surface border-2 border-primary rounded-md p-6 sm:p-8 flex flex-col justify-between gap-8 h-full">
            <div className="flex flex-col gap-5">
              <div className="flex items-center justify-between gap-3">
                <div className="flex flex-col gap-1">
                  <span className="font-label text-label-md text-primary uppercase tracking-wider">
                    Premium
                  </span>
                  <h2 className="font-headline text-headline-md text-primary-navy">
                    Expanded AI &amp; Analytics
                  </h2>
                </div>
                <span className="px-2.5 py-0.5 rounded-full bg-soft-teal text-primary-navy font-label text-label-md whitespace-nowrap min-w-0">
                  {ctaConfig.premiumBadge}
                </span>
              </div>

              <div className="py-4 border-y border-border flex flex-col gap-1">
                {isLoading ? (
                  <div className="h-9 w-40 rounded bg-surface-subtle animate-pulse" />
                ) : (
                  <div className="flex items-baseline gap-1.5">
                    <span className="font-headline text-headline-lg text-primary-navy tabular-nums">
                      {ctaConfig.premiumPricing.amountText}
                    </span>
                    <span className="font-body text-body-md text-text-secondary">
                      {ctaConfig.premiumPricing.periodText}
                    </span>
                  </div>
                )}
                <span className="font-body text-body-sm text-text-secondary">
                  {ctaConfig.premiumPricing.billingNote}
                </span>
              </div>

              <p className="font-body text-body-md text-text-secondary text-pretty">
                Built for intensive semesters—adds higher configurable limits, expanded AI
                planning, deeper analytics, and export tools to your existing workspace.
              </p>

              <ul className="flex flex-col gap-3">
                <li className="flex items-start gap-2.5 text-body-md text-on-surface">
                  <span
                    className="material-symbols-outlined text-[18px] text-primary mt-0.5 shrink-0"
                    aria-hidden="true"
                  >
                    check
                  </span>
                  <span>
                    <strong>Higher configurable usage limits</strong> — expanded capacity for
                    subjects, tasks, and AI generations
                  </span>
                </li>
                <li className="flex items-start gap-2.5 text-body-md text-on-surface">
                  <span
                    className="material-symbols-outlined text-[18px] text-primary mt-0.5 shrink-0"
                    aria-hidden="true"
                  >
                    check
                  </span>
                  <span>
                    <strong>Expanded AI planning</strong> — frequent schedule generation and
                    priority rebalancing
                  </span>
                </li>
                <li className="flex items-start gap-2.5 text-body-md text-on-surface">
                  <span
                    className="material-symbols-outlined text-[18px] text-primary mt-0.5 shrink-0"
                    aria-hidden="true"
                  >
                    check
                  </span>
                  <span>
                    <strong>Extended plan history</strong> — review past weekly study plans and
                    completed term logs
                  </span>
                </li>
                <li className="flex items-start gap-2.5 text-body-md text-on-surface">
                  <span
                    className="material-symbols-outlined text-[18px] text-primary mt-0.5 shrink-0"
                    aria-hidden="true"
                  >
                    check
                  </span>
                  <span>
                    <strong>Advanced analytics</strong> — subject-level time distribution and
                    consistency trends
                  </span>
                </li>
                <li className="flex items-start gap-2.5 text-body-md text-on-surface">
                  <span
                    className="material-symbols-outlined text-[18px] text-primary mt-0.5 shrink-0"
                    aria-hidden="true"
                  >
                    check
                  </span>
                  <span>
                    <strong>Advanced reminders</strong> — configurable exam and deadline alert
                    windows
                  </span>
                </li>
                <li className="flex items-start gap-2.5 text-body-md text-on-surface">
                  <span
                    className="material-symbols-outlined text-[18px] text-primary mt-0.5 shrink-0"
                    aria-hidden="true"
                  >
                    check
                  </span>
                  <span>
                    <strong>PDF/CSV export where implemented</strong> — export study schedules and
                    session logs
                  </span>
                </li>
              </ul>
            </div>

            <div className="flex flex-col gap-2.5">
              <Link
                to={ctaConfig.premiumCta.to}
                className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded bg-primary text-on-primary hover:bg-primary-navy focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary transition-colors duration-state-change ease-state-change"
              >
                <span className="font-label text-label-lg">{ctaConfig.premiumCta.label}</span>
              </Link>

              {ctaConfig.premiumCta.secondaryLoginTo ? (
                <p className="text-center font-body text-body-sm text-text-secondary">
                  Already have an account?{' '}
                  <Link
                    to={ctaConfig.premiumCta.secondaryLoginTo}
                    className="text-primary font-medium hover:underline"
                  >
                    Sign in to upgrade
                  </Link>
                </p>
              ) : null}
            </div>
          </article>
        </div>
      </section>

      {/* Detailed Feature Comparison Table */}
      <section className="bg-surface border-y border-border">
        <div className="max-w-[1200px] mx-auto px-4 sm:px-6 lg:px-8 py-16 lg:py-20 flex flex-col gap-8">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
            <div className="max-w-xl flex flex-col gap-2">
              <span className="font-label text-label-md text-primary uppercase tracking-wider">
                Comparison
              </span>
              <h2 className="font-headline text-headline-lg text-primary-navy">
                Compare Free and Premium capabilities
              </h2>
            </div>
            {isAuthenticated ? (
              <Link
                to={WORKSPACE_ROUTES.BILLING_COMPARE}
                className="inline-flex items-center gap-1.5 font-label text-label-lg text-primary hover:underline self-start sm:self-auto whitespace-nowrap"
              >
                <span>Open detailed workspace comparison</span>
                <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
                  arrow_forward
                </span>
              </Link>
            ) : null}
          </div>

          <div className="bg-background border border-border rounded-md overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead className="bg-surface-subtle border-b border-border">
                <tr>
                  <th scope="col" className="px-5 py-3.5 font-label text-label-md text-text-secondary">
                    Feature
                  </th>
                  <th scope="col" className="px-5 py-3.5 font-label text-label-md text-on-surface">
                    Free
                  </th>
                  <th scope="col" className="px-5 py-3.5 font-label text-label-md text-primary">
                    Premium
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border bg-surface">
                {comparisonRows.map((row) => (
                  <tr key={row.key}>
                    <td className="px-5 py-3.5 font-body text-body-md text-on-surface">
                      {row.feature}
                    </td>
                    <td className="px-5 py-3.5 font-body text-body-md text-text-secondary">
                      {row.free}
                    </td>
                    <td
                      className={`px-5 py-3.5 font-body text-body-md font-medium ${
                        row.premiumAccent ? 'text-primary' : 'text-on-surface'
                      }`}
                    >
                      {row.premium}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </section>

      {/* Billing Transparency Section */}
      <section className="max-w-[1200px] mx-auto px-4 sm:px-6 lg:px-8 py-16">
        <div className="bg-surface border border-border rounded-md p-6 sm:p-8 grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
          <div className="lg:col-span-5 flex flex-col gap-2">
            <span className="font-label text-label-md text-primary uppercase tracking-wider">
              Billing Transparency
            </span>
            <h2 className="font-headline text-headline-md text-primary-navy">
              Clear subscription terms, no surprises
            </h2>
            <p className="font-body text-body-md text-text-secondary text-pretty">
              Your current plan tier, usage limits, and renewal details are always visible inside
              your Student Workspace under Plan &amp; Billing.
            </p>
          </div>
          <div className="lg:col-span-7 grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="bg-background border border-border rounded p-4 flex flex-col gap-1.5">
              <span className="font-title text-title-sm text-on-surface">
                Confirmed before checkout
              </span>
              <p className="font-body text-body-sm text-text-secondary text-pretty">
                Exact pricing, billing interval, and applicable taxes are displayed clearly before
                any upgrade is confirmed.
              </p>
            </div>
            <div className="bg-background border border-border rounded p-4 flex flex-col gap-1.5">
              <span className="font-title text-title-sm text-on-surface">
                Manage from your workspace
              </span>
              <p className="font-body text-body-sm text-text-secondary text-pretty">
                View your active plan status and manage your subscription directly from your
                student account settings.
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* Subscription FAQ */}
      <section id="subscription-faq" className="bg-surface border-t border-border">
        <div className="max-w-[1200px] mx-auto px-4 sm:px-6 lg:px-8 py-16 lg:py-20 flex flex-col gap-8">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
            <div className="max-w-xl flex flex-col gap-2">
              <span className="font-label text-label-md text-primary uppercase tracking-wider">
                FAQ
              </span>
              <h2 className="font-headline text-headline-lg text-primary-navy">
                Questions about plans &amp; upgrades
              </h2>
            </div>
            <Link
              to={PUBLIC_ROUTES.FAQ}
              className="inline-flex items-center gap-1.5 font-label text-label-lg text-primary hover:underline self-start sm:self-auto whitespace-nowrap"
            >
              <span>Visit full FAQ &amp; Help Center</span>
              <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
                arrow_forward
              </span>
            </Link>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
            {PUBLIC_PRICING_FAQS.map((item) => (
              <div
                key={item.id}
                className="bg-background border border-border rounded-md p-5 flex flex-col gap-2"
              >
                <h3 className="font-headline text-title-md text-primary-navy">{item.question}</h3>
                <p className="font-body text-body-md text-text-secondary text-pretty">
                  {item.answer}
                </p>
              </div>
            ))}
          </div>
        </div>
      </section>
    </PublicLayout>
  );
}
