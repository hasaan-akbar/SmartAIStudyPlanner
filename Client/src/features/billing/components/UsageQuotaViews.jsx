import { Link } from 'react-router-dom';
import { AUTH_ROUTES, PUBLIC_ROUTES, WORKSPACE_ROUTES } from '../../../app/constants/routes';

/**
 * Loading skeleton matching Screen 48 card geometry.
 */
export function UsageQuotaLoadingSkeleton() {
  return (
    <div className="flex flex-col gap-6 animate-pulse" role="status" aria-label="Loading usage and quota details">
      <section className="bg-surface border border-border rounded-md p-6 flex flex-col gap-4">
        <div className="flex items-center justify-between gap-3 pb-3 border-b border-border">
          <div className="flex flex-col gap-2">
            <div className="h-3 w-36 rounded bg-surface-subtle" />
            <div className="h-6 w-64 rounded bg-surface-subtle" />
          </div>
          <div className="h-9 w-32 rounded bg-surface-subtle" />
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          {[0, 1, 2].map((i) => (
            <div key={i} className="h-14 rounded bg-surface-subtle" />
          ))}
        </div>
      </section>

      <section className="bg-surface border border-border rounded-md p-6 flex flex-col gap-4">
        <div className="flex items-center justify-between gap-3">
          <div className="h-6 w-52 rounded bg-surface-subtle" />
          <div className="h-5 w-24 rounded bg-surface-subtle" />
        </div>
        <div className="h-2.5 w-full rounded-full bg-surface-subtle" />
        <div className="flex justify-between gap-2">
          <div className="h-4 w-56 rounded bg-surface-subtle" />
          <div className="h-4 w-36 rounded bg-surface-subtle" />
        </div>
      </section>

      <section className="bg-surface border border-border rounded-md p-6 flex flex-col gap-4">
        <div className="h-5 w-60 rounded bg-surface-subtle" />
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {[0, 1, 2, 3].map((i) => (
            <div key={i} className="h-28 rounded bg-surface-subtle" />
          ))}
        </div>
      </section>
    </div>
  );
}

/**
 * Honest Error / Unauthorized / Unavailable Quota Information Card.
 */
export function UsageQuotaUnavailableCard({ error, onRetry }) {
  const isUnauthorized = error?.status === 401;
  const isForbidden = error?.status === 403;

  const heading = isUnauthorized
    ? 'Sign in required'
    : isForbidden
      ? 'Quota details restricted'
      : error?.title || 'Usage and quota information unavailable';

  const message = isUnauthorized
    ? 'Your session has expired or you are not signed in. Sign in to view your account usage and entitlement quotas.'
    : isForbidden
      ? 'Usage and quota details are restricted to the authenticated account owner.'
      : error?.message ||
        'Authoritative usage calculations could not be retrieved from the backend right now. No estimated counts are displayed.';

  return (
    <section
      role="alert"
      className="bg-surface border border-border rounded-md p-8 sm:p-10 text-center flex flex-col items-center gap-4"
    >
      <span
        className={`inline-flex items-center justify-center w-12 h-12 rounded-full ${
          isUnauthorized || isForbidden ? 'bg-soft-amber text-on-soft-amber' : 'bg-soft-red text-error'
        }`}
      >
        <span className="material-symbols-outlined text-[24px]" aria-hidden="true">
          {isUnauthorized ? 'lock' : isForbidden ? 'gpp_bad' : 'cloud_off'}
        </span>
      </span>

      <div className="flex flex-col gap-1.5 max-w-lg">
        <h2 className="font-headline text-headline-sm text-primary-navy">{heading}</h2>
        <p className="font-body text-body-sm text-text-secondary text-pretty">{message}</p>
        {error?.requestId ? (
          <p className="font-label text-label-md text-text-muted">
            Reference ID: <span className="font-mono">{error.requestId}</span>
          </p>
        ) : null}
      </div>

      <div className="flex flex-wrap items-center justify-center gap-2.5 pt-1">
        {isUnauthorized ? (
          <Link
            to={AUTH_ROUTES.LOGIN}
            className="h-9 px-4 inline-flex items-center justify-center rounded bg-primary text-on-primary hover:bg-primary-navy font-label text-label-md transition-colors duration-state-change focus-visible:ring-2 focus-visible:ring-primary"
          >
            Sign In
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
            <span>Try Again</span>
          </button>
        )}

        <Link
          to={WORKSPACE_ROUTES.BILLING}
          className="h-9 px-4 inline-flex items-center justify-center rounded border border-border bg-surface text-primary-navy hover:bg-surface-subtle font-label text-label-md transition-colors duration-state-change focus-visible:ring-2 focus-visible:ring-primary"
        >
          Back to Subscription Overview
        </Link>

        <Link
          to={WORKSPACE_ROUTES.BILLING_COMPARE}
          className="h-9 px-4 inline-flex items-center justify-center rounded border border-border bg-surface text-primary-navy hover:bg-surface-subtle font-label text-label-md transition-colors duration-state-change focus-visible:ring-2 focus-visible:ring-primary"
        >
          Compare Plans
        </Link>
      </div>
    </section>
  );
}

/**
 * Quota Exceeded Alert Banner matching Stitch Screen 48.
 */
export function QuotaExceededAlertBanner({ quotaDetails }) {
  const ai = quotaDetails?.aiQuota;
  const reachedFeatures = (quotaDetails?.featureQuotas || []).filter((f) => f.isExceeded);
  const aiExceeded = Boolean(ai?.isExceeded);

  if (!aiExceeded && reachedFeatures.length === 0) return null;

  const heading = aiExceeded
    ? 'AI plan generation quota reached for this period'
    : `${reachedFeatures[0].name} quota limit reached`;

  const description = aiExceeded
    ? `You have used ${ai.used} of ${ai.limit} ${ai.unit}. ${
        quotaDetails.resetAt
          ? `Your quota resets on ${quotaDetails.resetDateLabel}`
          : 'No automatic reset date is currently scheduled'
      }${quotaDetails.showUpgradeCta ? ', or you can upgrade for expanded access.' : '.'}`
    : `You have reached the configured limit for ${reachedFeatures
        .map((f) => f.name)
        .join(', ')}.${
        quotaDetails.showUpgradeCta ? ' Upgrade to Premium to expand your workspace capacity.' : ''
      }`;

  return (
    <div
      role="alert"
      className="p-4 rounded bg-soft-red border border-error/40 text-on-soft-red flex flex-col sm:flex-row sm:items-center justify-between gap-4"
    >
      <div className="flex items-start gap-3">
        <span
          className="material-symbols-outlined text-[20px] text-error shrink-0 mt-0.5"
          aria-hidden="true"
        >
          error
        </span>
        <div className="flex flex-col gap-0.5">
          <span className="font-label text-label-md text-on-soft-red">{heading}</span>
          <p className="font-body text-body-sm text-text-secondary text-pretty">{description}</p>
        </div>
      </div>

      {quotaDetails.showUpgradeCta ? (
        <Link
          to={WORKSPACE_ROUTES.BILLING_UPGRADE}
          className="h-9 px-4 inline-flex items-center justify-center rounded bg-primary text-on-primary hover:bg-primary-navy font-label text-label-md shrink-0 self-start sm:self-center whitespace-nowrap transition-colors duration-state-change focus-visible:ring-2 focus-visible:ring-primary"
        >
          Upgrade to Premium
        </Link>
      ) : null}
    </div>
  );
}

/**
 * Displays applicable subscription restrictions (e.g., PENDING, PAST_DUE, CANCELLED, EXPIRED, SUSPENDED).
 */
export function SubscriptionRestrictionBanner({ notice, serverRestrictions = [] }) {
  if (!notice && serverRestrictions.length === 0) return null;

  const styleBySeverity = {
    error: 'bg-soft-red/60 border-error/35 text-primary-navy',
    warning: 'bg-soft-amber/50 border-warning/35 text-primary-navy',
    info: 'bg-soft-teal/40 border-primary/25 text-primary-navy',
  };
  const iconBySeverity = {
    error: { name: 'block', cls: 'text-error' },
    warning: { name: 'warning', cls: 'text-warning' },
    info: { name: 'info', cls: 'text-primary' },
  };

  const severity = notice?.severity || 'info';
  const icon = iconBySeverity[severity] || iconBySeverity.info;

  return (
    <section
      aria-label="Subscription restrictions"
      className={`p-4 rounded border flex flex-col sm:flex-row sm:items-start justify-between gap-4 ${
        styleBySeverity[severity] || styleBySeverity.info
      }`}
    >
      <div className="flex items-start gap-3">
        <span
          className={`material-symbols-outlined text-[20px] shrink-0 mt-0.5 ${icon.cls}`}
          aria-hidden="true"
        >
          {icon.name}
        </span>
        <div className="flex flex-col gap-1">
          {notice?.title ? (
            <span className="font-label text-label-md text-primary-navy">{notice.title}</span>
          ) : (
            <span className="font-label text-label-md text-primary-navy">
              Active subscription restrictions
            </span>
          )}
          {notice?.description ? (
            <p className="font-body text-body-sm text-text-secondary text-pretty">
              {notice.description}
            </p>
          ) : null}
          {serverRestrictions.length > 0 ? (
            <ul className="list-disc pl-4 font-body text-body-sm text-text-secondary flex flex-col gap-0.5 mt-0.5">
              {serverRestrictions.map((item) => (
                <li key={item}>{item}</li>
              ))}
            </ul>
          ) : null}
        </div>
      </div>

      {notice?.ctaType === 'manage' ? (
        <Link
          to={WORKSPACE_ROUTES.BILLING_MANAGE}
          className="h-9 px-3.5 inline-flex items-center justify-center rounded border border-border bg-surface text-primary-navy hover:bg-surface-subtle font-label text-label-md shrink-0 self-start whitespace-nowrap"
        >
          Manage Renewal
        </Link>
      ) : notice?.ctaType === 'upgrade' ? (
        <Link
          to={WORKSPACE_ROUTES.BILLING_UPGRADE}
          className="h-9 px-3.5 inline-flex items-center justify-center rounded bg-primary text-on-primary hover:bg-primary-navy font-label text-label-md shrink-0 self-start whitespace-nowrap"
        >
          Renew Premium
        </Link>
      ) : notice?.ctaType === 'support' ? (
        <Link
          to={PUBLIC_ROUTES.CONTACT}
          className="h-9 px-3.5 inline-flex items-center justify-center rounded border border-border bg-surface text-primary-navy hover:bg-surface-subtle font-label text-label-md shrink-0 self-start whitespace-nowrap"
        >
          Contact Support
        </Link>
      ) : null}
    </section>
  );
}

/**
 * Current Tier & Usage Period Summary Card matching Stitch Screen 48.
 */
export function TierQuotaSummaryCard({ quotaDetails }) {
  const ai = quotaDetails.aiQuota;
  const availableAiText = !ai || ai.isUnavailable
    ? 'Unavailable'
    : ai.isUnlimited
      ? 'Unlimited'
      : ai.remaining !== null
        ? `${ai.remaining} remaining`
        : 'Unavailable';

  return (
    <section
      className="bg-surface border border-border rounded-md p-6 flex flex-col gap-4"
      aria-labelledby="tier-summary-heading"
    >
      <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-border">
        <div className="flex flex-col gap-0.5">
          <span className="font-label text-label-sm text-text-secondary uppercase tracking-wider">
            Current Subscription Tier
          </span>
          <div className="flex flex-wrap items-center gap-2.5">
            <h2 id="tier-summary-heading" className="font-headline text-headline-md text-primary-navy">
              {quotaDetails.tierName}
            </h2>
            <span
              className={`px-2.5 py-0.5 rounded-full font-label text-label-sm ${quotaDetails.tierBadgeClass}`}
            >
              {quotaDetails.tierBadgeLabel}
            </span>
          </div>
        </div>

        {quotaDetails.showUpgradeCta ? (
          <Link
            to={WORKSPACE_ROUTES.BILLING_UPGRADE}
            className="h-9 px-4 inline-flex items-center justify-center gap-1.5 rounded bg-primary text-on-primary hover:bg-primary-navy font-label text-label-md transition-colors duration-state-change focus-visible:ring-2 focus-visible:ring-primary whitespace-nowrap"
          >
            <span>Upgrade Plan</span>
            <span className="material-symbols-outlined text-[16px]" aria-hidden="true">
              arrow_forward
            </span>
          </Link>
        ) : (
          <Link
            to={WORKSPACE_ROUTES.BILLING_MANAGE}
            className="h-9 px-4 inline-flex items-center justify-center gap-1.5 rounded border border-border bg-surface text-primary-navy hover:bg-surface-subtle font-label text-label-md transition-colors duration-state-change focus-visible:ring-2 focus-visible:ring-primary whitespace-nowrap"
          >
            <span>Manage Plan</span>
          </Link>
        )}
      </div>

      <dl className="grid grid-cols-1 sm:grid-cols-3 gap-4 p-4 rounded bg-background border border-border">
        <div className="flex flex-col gap-0.5">
          <dt className="font-label text-label-sm text-text-secondary uppercase">Usage Period</dt>
          <dd className="font-body text-body-sm font-medium text-primary-navy tabular-nums">
            {quotaDetails.usagePeriodLabel}
          </dd>
        </div>
        <div className="flex flex-col gap-0.5">
          <dt className="font-label text-label-sm text-text-secondary uppercase">
            Quota Reset Date
          </dt>
          <dd className="font-body text-body-sm font-medium text-primary-navy tabular-nums">
            {quotaDetails.resetDateLabel}
          </dd>
        </div>
        <div className="flex flex-col gap-0.5">
          <dt className="font-label text-label-sm text-text-secondary uppercase">
            Available AI Quota
          </dt>
          <dd className="font-body text-body-sm font-medium text-primary-navy tabular-nums">
            {availableAiText}
          </dd>
        </div>
      </dl>
    </section>
  );
}

/**
 * Primary AI Plan Generation Usage Card matching Stitch Screen 48.
 */
export function PrimaryAIUsageCard({ aiQuota, resetDateLabel }) {
  if (!aiQuota) return null;

  const isUnavailable = aiQuota.isUnavailable;
  const isUnlimited = aiQuota.isUnlimited;
  const isExceeded = aiQuota.isExceeded;

  const numbersLabel = isUnavailable
    ? 'Unavailable'
    : isUnlimited
      ? `${aiQuota.used ?? 0} used (Unlimited)`
      : `${aiQuota.used ?? 0} / ${aiQuota.limit} used`;

  const fillClass = isUnlimited
    ? 'h-full rounded-full bg-soft-teal border border-primary/30 transition-all duration-surface-enter'
    : isExceeded
      ? 'h-full rounded-full bg-error transition-all duration-surface-enter'
      : 'h-full rounded-full bg-primary transition-all duration-surface-enter';

  const detailText = isUnavailable
    ? 'AI generation usage counts were not provided by the server.'
    : isUnlimited
      ? `${aiQuota.used ?? 0} AI study plans generated this billing period.`
      : `${aiQuota.remaining ?? 0} of ${aiQuota.limit} ${aiQuota.unit} available in this period.`;

  const resetDetailText = isUnavailable
    ? 'Check back shortly'
    : isUnlimited
      ? 'No cap configured'
      : `Resets ${aiQuota.resetLabel || resetDateLabel}`;

  return (
    <section
      className="bg-surface border border-border rounded-md p-6 flex flex-col gap-4"
      aria-labelledby="ai-usage-heading"
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2.5">
          <span className="inline-flex items-center justify-center w-9 h-9 rounded bg-soft-teal text-primary shrink-0">
            <span className="material-symbols-outlined text-[20px]" aria-hidden="true">
              auto_awesome
            </span>
          </span>
          <div className="flex flex-col">
            <h2 id="ai-usage-heading" className="font-headline text-title-md text-primary-navy">
              {aiQuota.name || 'AI plan generation usage'}
            </h2>
            <span className="font-body text-body-sm text-text-secondary">
              {aiQuota.description ||
                'Automated study schedule generations and priority rebalancing'}
            </span>
          </div>
        </div>
        <span className="font-headline text-title-md text-primary-navy tabular-nums">
          {numbersLabel}
        </span>
      </div>

      <div className="flex flex-col gap-2">
        <div
          className="w-full h-2.5 rounded-full bg-surface-subtle border border-border overflow-hidden"
          role="progressbar"
          aria-label="AI plan generation usage"
          aria-valuemin={0}
          aria-valuemax={100}
          aria-valuenow={isUnavailable ? 0 : aiQuota.percent}
        >
          <div
            className={fillClass}
            style={{ width: `${isUnavailable ? 0 : aiQuota.percent}%` }}
          />
        </div>
        <div className="flex flex-wrap items-center justify-between gap-2 font-body text-body-sm text-text-secondary">
          <span>{detailText}</span>
          <span className="tabular-nums">{resetDetailText}</span>
        </div>
      </div>
    </section>
  );
}

/**
 * Other Configurable Feature Quotas Card matching Stitch Screen 48.
 */
export function FeatureQuotasGridCard({ featureQuotas = [] }) {
  return (
    <section
      className="bg-surface border border-border rounded-md p-6 flex flex-col gap-4"
      aria-labelledby="other-quotas-heading"
    >
      <div className="flex flex-col gap-0.5 pb-3 border-b border-border">
        <h2 id="other-quotas-heading" className="font-headline text-title-md text-primary-navy">
          Other configurable feature quotas
        </h2>
        <p className="font-body text-body-sm text-text-secondary">
          Exact usage and configured capacity for your current tier.
        </p>
      </div>

      {featureQuotas.length === 0 ? (
        <div className="p-6 rounded bg-background border border-border text-center">
          <p className="font-body text-body-sm text-text-secondary">
            No additional feature quota categories were returned by the server for your account.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {featureQuotas.map((feature) => {
            if (feature.isUnavailable) {
              return (
                <div
                  key={feature.key}
                  className="p-4 rounded bg-background border border-border flex flex-col gap-2"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-headline text-title-sm text-primary-navy">
                      {feature.name}
                    </span>
                    <span className="px-2 py-0.5 rounded-full bg-surface-subtle text-text-secondary font-label text-label-sm">
                      Unavailable
                    </span>
                  </div>
                  {feature.description ? (
                    <p className="font-body text-body-sm text-text-secondary">
                      {feature.description}
                    </p>
                  ) : null}
                  <span className="font-body text-body-sm text-text-muted">
                    Usage counts are currently unavailable from the server.
                  </span>
                </div>
              );
            }

            if (feature.isUnlimited) {
              return (
                <div
                  key={feature.key}
                  className="p-4 rounded bg-background border border-border flex flex-col gap-2.5"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-headline text-title-sm text-primary-navy">
                      {feature.name}
                    </span>
                    <span className="px-2 py-0.5 rounded-full bg-soft-teal text-primary-navy font-label text-label-sm">
                      Unlimited
                    </span>
                  </div>
                  {feature.description ? (
                    <p className="font-body text-body-sm text-text-secondary">
                      {feature.description}
                    </p>
                  ) : null}
                  <div className="pt-1 flex items-center justify-between gap-2 font-body text-body-sm">
                    <span className="font-medium text-primary-navy tabular-nums">
                      {feature.used ?? 0} {feature.unit} logged
                    </span>
                    <span className="text-text-secondary">No limit</span>
                  </div>
                </div>
              );
            }

            const barColor = feature.isExceeded ? 'bg-error' : 'bg-primary';
            return (
              <div
                key={feature.key}
                className="p-4 rounded bg-background border border-border flex flex-col gap-2.5"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="font-headline text-title-sm text-primary-navy">
                    {feature.name}
                  </span>
                  {feature.isExceeded ? (
                    <span className="px-2 py-0.5 rounded-full bg-soft-red text-on-soft-red font-label text-label-sm">
                      Limit reached
                    </span>
                  ) : (
                    <span className="font-label text-label-md text-primary-navy tabular-nums">
                      {feature.used ?? 0} / {feature.limit}
                    </span>
                  )}
                </div>

                {feature.description ? (
                  <p className="font-body text-body-sm text-text-secondary">
                    {feature.description}
                  </p>
                ) : null}

                <div
                  className="w-full h-1.5 rounded-full bg-border overflow-hidden"
                  role="progressbar"
                  aria-label={`${feature.name} usage`}
                  aria-valuemin={0}
                  aria-valuemax={100}
                  aria-valuenow={feature.percent}
                >
                  <div className={`h-full rounded-full ${barColor}`} style={{ width: `${feature.percent}%` }} />
                </div>

                <div className="flex flex-wrap items-center justify-between gap-2 font-body text-body-sm text-text-secondary">
                  <span className="tabular-nums">
                    {feature.used ?? 0} of {feature.limit} {feature.unit}
                  </span>
                  <span className="tabular-nums">
                    {feature.isWindow
                      ? 'Configured window'
                      : `${feature.remaining ?? 0} available`}
                  </span>
                </div>

                {feature.resetLabel ? (
                  <span className="font-body text-[12px] leading-4 text-text-muted tabular-nums">
                    Resets {feature.resetLabel}
                  </span>
                ) : null}
              </div>
            );
          })}
        </div>
      )}
    </section>
  );
}
