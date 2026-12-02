import { Link } from 'react-router-dom';
import { AUTH_ROUTES, WORKSPACE_ROUTES } from '../../../app/constants/routes';
import WorkspaceLayout from '../../../components/layout/WorkspaceLayout';
import { usePremiumFeatureRestriction } from '../hooks/usePremiumFeatureRestriction';

function RestrictionLoadingSkeleton() {
  return (
    <section
      className="w-full max-w-2xl mx-auto bg-surface border border-border rounded-lg shadow-sm overflow-hidden animate-pulse"
      role="status"
      aria-label="Verifying subscription entitlements"
    >
      <div className="h-12 bg-surface-subtle border-b border-border" />
      <div className="p-6 flex flex-col gap-4">
        <div className="flex items-start gap-3">
          <div className="w-10 h-10 rounded bg-surface-subtle shrink-0" />
          <div className="flex flex-col gap-2 flex-1">
            <div className="h-3 w-28 rounded bg-surface-subtle" />
            <div className="h-6 w-3/4 rounded bg-surface-subtle" />
          </div>
        </div>
        <div className="h-12 w-full rounded bg-surface-subtle" />
        <div className="h-24 w-full rounded bg-surface-subtle" />
        <div className="h-12 w-full rounded bg-surface-subtle" />
      </div>
      <div className="h-16 bg-surface-subtle border-t border-border" />
    </section>
  );
}

/**
 * Screen 65 — Premium Feature Locked / Quota Exceeded
 * (`/billing/feature-locked`, `/billing/quota-exceeded`).
 *
 * Verifies the student's actual plan and quota status directly against backend billing
 * endpoints, clearly explains the restriction or quota reset schedule, preserves workspace
 * context, and guides the student to Upgrade, Plan Comparison, Usage & Quotas, or Return.
 */
export default function PremiumFeatureLockedPage({ defaultMode = 'locked' }) {
  const {
    mode,
    featureMeta,
    planName,
    isPremium,
    quota,
    hasBackendVerification,
    returnPath,
    draftSummary,
    serverMessageHint,
    isLoading,
    loadError,
    retryVerification,
  } = usePremiumFeatureRestriction({ defaultMode });

  const isExceeded = mode === 'exceeded';
  const isUnlocked = mode === 'unlocked';

  const breadcrumb = (
    <div className="flex items-center gap-2.5 min-w-0">
      <span className="font-headline text-title-md text-primary-navy whitespace-nowrap">
        {featureMeta.sectionLabel}
      </span>
      <span className="hidden sm:inline text-border" aria-hidden="true">
        |
      </span>
      <span className="hidden sm:inline font-body text-body-sm text-text-secondary truncate">
        {isUnlocked
          ? 'Entitlement Active'
          : isExceeded
            ? 'Usage Quota Status'
            : 'Feature Access'}
      </span>
    </div>
  );

  const cardTitle = isUnlocked
    ? `${featureMeta.title} Is Available`
    : isExceeded
      ? featureMeta.exceededTitle || `${featureMeta.title} Quota Reached`
      : featureMeta.title;

  const explanationText = (() => {
    if (isUnlocked) {
      return `Your current ${planName} subscription includes active access to ${featureMeta.title}. You can return to your workspace to continue.`;
    }
    if (serverMessageHint) return serverMessageHint;
    if (isExceeded) {
      const resetSentence = quota?.resetLabel
        ? ` Your quota resets on ${quota.resetLabel}.`
        : '';
      return `You have used all available ${featureMeta.title.toLowerCase()} capacity for this period on your ${planName} plan.${resetSentence}`;
    }
    return featureMeta.lockedDescription;
  })();

  return (
    <WorkspaceLayout
      breadcrumb={breadcrumb}
      mainClassName="w-full max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-6 lg:py-8 flex flex-col gap-6"
    >
      {/* Preserved Context Summary Bar */}
      <section
        className="bg-surface border border-border rounded-md p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
        aria-label="Preserved workspace context"
      >
        <div className="flex items-start gap-3 min-w-0">
          <span className="inline-flex items-center justify-center w-9 h-9 rounded bg-surface-subtle text-primary-navy shrink-0">
            <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
              edit_calendar
            </span>
          </span>
          <div className="flex flex-col gap-0.5 min-w-0">
            <span className="font-label text-label-sm text-text-secondary uppercase tracking-wider">
              Preserved Workspace Context
            </span>
            <span className="font-body text-body-sm font-medium text-primary-navy">
              {draftSummary || `${featureMeta.sectionLabel} — Your current progress remains saved`}
            </span>
          </div>
        </div>
        <span className="px-2.5 py-0.5 rounded-full bg-soft-teal text-primary-navy font-label text-label-sm self-start sm:self-center shrink-0">
          Draft Saved
        </span>
      </section>

      {isLoading ? (
        <RestrictionLoadingSkeleton />
      ) : loadError && !hasBackendVerification ? (
        <section
          className="w-full max-w-2xl mx-auto bg-surface border border-border rounded-lg shadow-sm overflow-hidden flex flex-col"
          role="alert"
        >
          <div className="px-5 py-3 bg-soft-amber border-b border-border flex items-center justify-between gap-2">
            <span className="font-label text-label-sm text-on-soft-amber uppercase tracking-wider">
              Entitlement Verification Required
            </span>
            {loadError.status ? (
              <span className="font-label text-label-sm text-on-soft-amber tabular-nums">
                HTTP {loadError.status}
              </span>
            ) : null}
          </div>

          <div className="p-6 flex flex-col gap-4">
            <div className="flex items-start gap-3">
              <span className="inline-flex items-center justify-center w-10 h-10 rounded bg-soft-amber text-on-soft-amber shrink-0">
                <span className="material-symbols-outlined text-[20px]" aria-hidden="true">
                  {loadError.status === 401 ? 'lock_clock' : 'cloud_off'}
                </span>
              </span>
              <div className="flex flex-col gap-1">
                <h1 className="font-headline text-headline-md text-primary-navy">
                  {loadError.title}
                </h1>
                <p className="font-body text-body-md text-text-secondary">{loadError.message}</p>
              </div>
            </div>

            <p className="p-3 rounded bg-background border border-border font-body text-body-sm text-text-secondary">
              Feature eligibility is verified directly with the backend policy service rather than
              trusted from local browser state.
            </p>
          </div>

          <div className="px-6 py-4 bg-surface-subtle border-t border-border flex flex-wrap items-center justify-between gap-3">
            <Link
              to={returnPath}
              className="h-10 px-4 inline-flex items-center justify-center rounded border border-border bg-surface text-primary-navy hover:bg-background font-label text-label-md"
            >
              {featureMeta.returnLabel}
            </Link>
            <div className="flex items-center gap-2.5">
              {loadError.status === 401 ? (
                <Link
                  to={AUTH_ROUTES.LOGIN}
                  className="h-10 px-4 inline-flex items-center justify-center rounded bg-primary text-on-primary hover:bg-primary-navy font-label text-label-md"
                >
                  Sign In Again
                </Link>
              ) : (
                <>
                  <button
                    type="button"
                    onClick={retryVerification}
                    className="h-10 px-4 inline-flex items-center justify-center rounded bg-primary text-on-primary hover:bg-primary-navy font-label text-label-md"
                  >
                    Retry Verification
                  </button>
                  <Link
                    to={WORKSPACE_ROUTES.BILLING_COMPARE}
                    className="h-10 px-3.5 inline-flex items-center justify-center rounded border border-border bg-surface text-primary-navy hover:bg-background font-label text-label-md"
                  >
                    Compare Plans
                  </Link>
                </>
              )}
            </div>
          </div>
        </section>
      ) : (
        /* Contextual Feature Locked / Quota Exceeded / Verified Active Prompt Card */
        <section
          className="w-full max-w-2xl mx-auto bg-surface border border-border rounded-lg shadow-sm overflow-hidden flex flex-col"
          role="region"
          aria-labelledby="restriction-title"
        >
          {/* Authoritative Entitlement Status Header */}
          <div className="px-5 py-3 bg-surface-subtle border-b border-border flex flex-wrap items-center justify-between gap-2">
            <span className="font-label text-label-sm text-text-secondary uppercase tracking-wider">
              Server-Verified Entitlement Status
            </span>
            <span
              className={`px-2.5 py-0.5 rounded-full font-label text-label-sm ${
                isUnlocked
                  ? 'bg-soft-green text-on-soft-green'
                  : isExceeded
                    ? 'bg-soft-amber text-on-soft-amber'
                    : 'bg-soft-teal text-on-soft-teal'
              }`}
            >
              {isUnlocked ? 'Access Active' : isExceeded ? 'Quota Exceeded' : 'Feature Locked'}
            </span>
          </div>

          {/* Prompt Body */}
          <div className="p-6 flex flex-col gap-4">
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-start gap-3 min-w-0">
                <span
                  className={`inline-flex items-center justify-center w-10 h-10 rounded shrink-0 ${
                    isUnlocked
                      ? 'bg-soft-green text-on-soft-green'
                      : isExceeded
                        ? 'bg-soft-amber text-on-soft-amber'
                        : 'bg-soft-teal text-primary'
                  }`}
                >
                  <span className="material-symbols-outlined text-[20px]" aria-hidden="true">
                    {isUnlocked ? 'check_circle' : isExceeded ? 'hourglass_disabled' : 'lock'}
                  </span>
                </span>
                <div className="flex flex-col gap-0.5 min-w-0">
                  <span
                    className={`font-label text-label-sm uppercase tracking-wider ${
                      isUnlocked
                        ? 'text-on-soft-green'
                        : isExceeded
                          ? 'text-warning'
                          : 'text-primary'
                    }`}
                  >
                    {isUnlocked
                      ? 'Entitlement Verified'
                      : isExceeded
                        ? 'Quota Exceeded'
                        : 'Premium Feature'}
                  </span>
                  <h1
                    id="restriction-title"
                    className="font-headline text-headline-md text-primary-navy"
                  >
                    {cardTitle}
                  </h1>
                </div>
              </div>
              <span className="px-2.5 py-0.5 rounded-full bg-surface-subtle text-primary-navy font-label text-label-sm shrink-0">
                {planName}
              </span>
            </div>

            <p className="font-body text-body-md text-text-secondary">{explanationText}</p>

            {/* Authoritative Quota Usage & Reset Strip (when quota metrics or reset schedule exist) */}
            {isExceeded && quota ? (
              <div className="p-4 rounded bg-background border border-border grid grid-cols-1 sm:grid-cols-2 gap-3 font-body text-body-sm">
                <div className="flex flex-col gap-0.5">
                  <span className="font-label text-label-sm text-text-secondary uppercase tracking-wider">
                    Current Period Usage
                  </span>
                  <span className="font-headline text-title-md text-primary-navy tabular-nums">
                    {quota.used !== null && quota.limit !== null
                      ? `${quota.used.toLocaleString('en-US')} / ${quota.limit.toLocaleString('en-US')} ${quota.unit}`
                      : 'Limit reached'}
                  </span>
                </div>
                <div className="flex flex-col gap-0.5">
                  <span className="font-label text-label-sm text-text-secondary uppercase tracking-wider">
                    Next Quota Reset
                  </span>
                  <span className="font-medium text-primary-navy tabular-nums">
                    {quota.resetLabel || 'Scheduled at next billing cycle'}
                  </span>
                </div>
              </div>
            ) : null}

            {/* Relevant Premium Benefit Box */}
            {!isUnlocked ? (
              <div className="p-4 rounded bg-background border border-border flex flex-col gap-1.5">
                <div className="flex items-center gap-2">
                  <span className="material-symbols-outlined text-[18px] text-primary" aria-hidden="true">
                    auto_awesome
                  </span>
                  <span className="font-label text-label-md text-primary-navy">
                    {isExceeded ? featureMeta.exceededBenefitTitle : featureMeta.benefitTitle}
                  </span>
                </div>
                <p className="font-body text-body-sm text-text-secondary">
                  {isExceeded
                    ? featureMeta.exceededBenefitDescription
                    : featureMeta.benefitDescription}
                </p>
              </div>
            ) : null}

            {/* Preserved Context Assurance */}
            <div className="p-3 rounded bg-soft-teal/40 border border-primary/25 flex items-center gap-2.5">
              <span
                className="material-symbols-outlined text-[18px] text-primary shrink-0"
                aria-hidden="true"
              >
                bookmark_added
              </span>
              <span className="font-body text-body-sm text-primary-navy">
                {draftSummary
                  ? `Your current draft (${draftSummary}) is saved and will remain intact.`
                  : featureMeta.defaultContextNote}
              </span>
            </div>
          </div>

          {/* Prompt Footer Actions */}
          <div className="px-6 py-4 bg-surface-subtle border-t border-border flex flex-wrap items-center justify-between gap-3">
            <Link
              to={returnPath}
              className="h-10 px-4 inline-flex items-center justify-center rounded border border-border bg-surface text-primary-navy hover:bg-background font-label text-label-md focus-visible:ring-2 focus-visible:ring-primary"
            >
              {featureMeta.returnLabel}
            </Link>

            <div className="flex flex-wrap items-center gap-2.5">
              {isUnlocked ? (
                <Link
                  to={returnPath}
                  className="h-10 px-4 inline-flex items-center justify-center gap-1.5 rounded bg-primary text-on-primary hover:bg-primary-navy font-label text-label-md transition-colors duration-state-change focus-visible:ring-2 focus-visible:ring-primary"
                >
                  <span>Continue to Feature</span>
                  <span className="material-symbols-outlined text-[16px]" aria-hidden="true">
                    arrow_forward
                  </span>
                </Link>
              ) : (
                <>
                  <Link
                    to={
                      isExceeded
                        ? WORKSPACE_ROUTES.BILLING_USAGE
                        : WORKSPACE_ROUTES.BILLING_COMPARE
                    }
                    className="h-10 px-3.5 inline-flex items-center justify-center rounded border border-border bg-surface text-primary-navy hover:bg-background font-label text-label-md focus-visible:ring-2 focus-visible:ring-primary"
                  >
                    {isExceeded ? 'View Usage & Quotas' : 'Compare Plans'}
                  </Link>

                  {!isPremium ? (
                    <Link
                      to={WORKSPACE_ROUTES.BILLING_UPGRADE}
                      state={{
                        sourceFeature: featureMeta.key,
                        returnTo: returnPath,
                      }}
                      className="h-10 px-4 inline-flex items-center justify-center gap-1.5 rounded bg-primary text-on-primary hover:bg-primary-navy font-label text-label-md transition-colors duration-state-change focus-visible:ring-2 focus-visible:ring-primary"
                    >
                      <span>Upgrade to Premium</span>
                      <span className="material-symbols-outlined text-[16px]" aria-hidden="true">
                        arrow_forward
                      </span>
                    </Link>
                  ) : (
                    <Link
                      to={WORKSPACE_ROUTES.BILLING}
                      className="h-10 px-4 inline-flex items-center justify-center gap-1.5 rounded bg-primary text-on-primary hover:bg-primary-navy font-label text-label-md transition-colors duration-state-change focus-visible:ring-2 focus-visible:ring-primary"
                    >
                      <span>Manage Subscription</span>
                    </Link>
                  )}
                </>
              )}
            </div>
          </div>
        </section>
      )}
    </WorkspaceLayout>
  );
}
