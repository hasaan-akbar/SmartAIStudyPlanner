import { Link } from 'react-router-dom';
import { AUTH_ROUTES } from '../../../app/constants/routes';
import {
  EXPORT_FORMAT_OPTIONS,
  formatPrivacyTimestamp,
  getExportStatusPresentation,
} from '../validations/dataPrivacyValidation';

/**
 * Stitch Section 1 — Request Data Export.
 * Displays real backend export status and capability gating without fabricated request IDs.
 */
export function DataExportSection({
  privacyStatus,
  resolvedEmail,
  exportFormat,
  exportSupported,
  isExportInProgress,
  isLoading,
  loadError,
  isRequestingExport,
  onChangeFormat,
  onRequestExport,
  onRetryLoad,
}) {
  const latestExport = privacyStatus?.latestExport ?? null;
  const presentation = getExportStatusPresentation(
    latestExport,
    !loadError && exportSupported
  );
  const canRequest =
    !isLoading && !loadError && exportSupported && !isExportInProgress && !isRequestingExport;

  return (
    <section
      className="bg-surface border border-border rounded-md p-6 flex flex-col gap-5"
      aria-labelledby="export-heading"
    >
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-border">
        <div className="flex flex-col gap-0.5">
          <h2 id="export-heading" className="font-headline text-title-md text-primary-navy">
            Export your personal data
          </h2>
          <p className="font-body text-body-sm text-text-secondary">
            Request an archive of your profile, subjects, tasks, exams, study plans, and completed
            focus sessions.
          </p>
        </div>

        {!isLoading ? (
          <span
            id="export-status-badge"
            className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full font-label text-label-sm self-start sm:self-center shrink-0 ${presentation.badgeClass}`}
          >
            <span className="material-symbols-outlined text-[14px]" aria-hidden="true">
              {presentation.badgeIcon}
            </span>
            <span id="export-badge-label">{presentation.badgeLabel}</span>
          </span>
        ) : null}
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <div className="flex flex-col gap-1.5">
          <label htmlFor="export-format" className="font-label text-label-md text-primary-navy">
            Export format
          </label>
          <select
            id="export-format"
            value={exportFormat}
            disabled={!canRequest}
            onChange={(event) => onChangeFormat(event.target.value)}
            className="h-10 px-3 rounded border border-border bg-surface text-on-surface font-body text-body-md focus:outline-none focus:border-primary focus:ring-1 focus:ring-primary disabled:bg-surface-subtle disabled:opacity-70"
          >
            {EXPORT_FORMAT_OPTIONS.map((opt) => (
              <option key={opt.value} value={opt.value}>
                {opt.label}
              </option>
            ))}
          </select>
        </div>

        <div className="flex flex-col gap-1.5">
          <span className="font-label text-label-md text-primary-navy">Delivery method</span>
          <div className="h-10 px-3 rounded border border-border bg-surface-subtle flex items-center gap-2 font-body text-body-sm text-text-secondary">
            <span
              className="material-symbols-outlined text-[16px] text-primary shrink-0"
              aria-hidden="true"
            >
              mail
            </span>
            <span className="truncate">
              {resolvedEmail
                ? `Verified email: ${resolvedEmail}`
                : 'Verified account email required'}
            </span>
          </div>
        </div>
      </div>

      {/* Export Request Status Box */}
      <div className="p-4 rounded bg-background border border-border flex flex-col gap-3">
        {isLoading ? (
          <div className="flex flex-col gap-2.5 animate-pulse" aria-busy="true">
            <div className="h-4 w-48 rounded bg-surface-subtle" />
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div className="h-10 rounded bg-surface-subtle" />
              <div className="h-10 rounded bg-surface-subtle" />
              <div className="h-10 rounded bg-surface-subtle" />
            </div>
          </div>
        ) : loadError ? (
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="flex items-start gap-2.5">
              <span
                className="material-symbols-outlined text-[18px] text-text-secondary shrink-0 mt-0.5"
                aria-hidden="true"
              >
                {loadError.status === 401 ? 'lock' : 'cloud_off'}
              </span>
              <div className="flex flex-col gap-0.5">
                <span className="font-label text-label-md text-primary-navy">
                  {loadError.title}
                </span>
                <span className="font-body text-body-sm text-text-secondary">
                  {loadError.message}
                </span>
              </div>
            </div>
            {loadError.status === 401 ? (
              <Link
                to={AUTH_ROUTES.LOGIN}
                className="h-9 px-3.5 rounded bg-primary text-on-primary hover:bg-primary-navy font-label text-label-md inline-flex items-center justify-center shrink-0"
              >
                Sign In
              </Link>
            ) : (
              <button
                type="button"
                onClick={onRetryLoad}
                className="h-9 px-3.5 rounded border border-border bg-surface text-primary-navy hover:bg-surface-subtle font-label text-label-md shrink-0 cursor-pointer"
              >
                Retry
              </button>
            )}
          </div>
        ) : !exportSupported ? (
          <p className="font-body text-body-sm text-text-secondary">
            Automated personal data exports are not currently enabled on the configured backend
            server.
          </p>
        ) : latestExport ? (
          <>
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="font-label text-label-md text-primary-navy">
                Latest export request status
              </span>
              <span
                id="export-timestamp"
                className="font-body text-body-sm text-text-secondary tabular-nums"
              >
                {latestExport.requestedAt
                  ? `Requested ${formatPrivacyTimestamp(latestExport.requestedAt)}`
                  : 'Timestamp pending'}
              </span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-body-sm">
              <div className="flex flex-col gap-0.5">
                <span className="font-label text-label-sm text-text-secondary uppercase">
                  Request ID
                </span>
                <span
                  id="export-request-id"
                  className="font-body text-body-sm text-primary-navy tabular-nums"
                >
                  {latestExport.requestId}
                </span>
              </div>
              <div className="flex flex-col gap-0.5">
                <span className="font-label text-label-sm text-text-secondary uppercase">
                  Status
                </span>
                <span id="export-state-text" className={`font-body text-body-sm ${presentation.stateClass}`}>
                  {presentation.stateText}
                </span>
              </div>
              <div className="flex flex-col gap-0.5">
                <span className="font-label text-label-sm text-text-secondary uppercase">
                  Link validity
                </span>
                <span id="export-expiry-text" className="font-body text-body-sm text-primary-navy">
                  {latestExport.expiresAt
                    ? `Expires ${formatPrivacyTimestamp(latestExport.expiresAt, false)}`
                    : isExportInProgress
                      ? 'Pending completion'
                      : '—'}
                </span>
              </div>
            </div>
          </>
        ) : (
          <p className="font-body text-body-sm text-text-secondary">
            No personal data export has been requested for this account yet.
          </p>
        )}

        <p className="font-body text-body-sm text-text-secondary">
          For security, export archives are prepared asynchronously on our servers and delivered via
          a time-limited link to your verified email address.
        </p>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
        <span className="font-body text-body-sm text-text-secondary">
          You can request a fresh export once every 24 hours.
        </span>
        <button
          id="request-export-btn"
          type="button"
          disabled={!canRequest}
          onClick={onRequestExport}
          className="h-10 px-4 rounded bg-primary text-on-primary hover:bg-primary-navy font-label text-label-lg transition-colors duration-state-change focus-visible:outline focus-visible:outline-2 focus-visible:outline-primary whitespace-nowrap cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
        >
          {isRequestingExport
            ? 'Requesting Export...'
            : isExportInProgress
              ? 'Export In Progress'
              : 'Request Data Export'}
        </button>
      </div>
    </section>
  );
}

/**
 * Stitch Section 2 — Data Retention & Legal Obligations (+ optional server-backed consent controls).
 */
export function DataRetentionSection({ consents, isSavingConsents, onToggleConsent }) {
  return (
    <section
      className="bg-surface border border-border rounded-md p-6 flex flex-col gap-4"
      aria-labelledby="retention-heading"
    >
      <div className="flex flex-col gap-0.5 pb-3 border-b border-border">
        <h2 id="retention-heading" className="font-headline text-title-md text-primary-navy">
          Data retention &amp; legal obligations
        </h2>
        <p className="font-body text-body-sm text-text-secondary">
          How Smart AI Study Planner handles your records during active use and after an account
          deletion request.
        </p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <div className="p-4 rounded bg-background border border-border flex flex-col gap-2">
          <div className="flex items-center gap-2">
            <span className="material-symbols-outlined text-[18px] text-primary" aria-hidden="true">
              delete_sweep
            </span>
            <h3 className="font-headline text-title-sm text-primary-navy">
              Deleted upon account closure
            </h3>
          </div>
          <ul className="flex flex-col gap-1.5 font-body text-body-sm text-text-secondary list-disc pl-5">
            <li>Profile details, academic preferences, and availability rules</li>
            <li>Subjects, tasks, exams, and generated study schedules</li>
            <li>Focus timer logs, analytics history, and notification preferences</li>
          </ul>
        </div>

        <div className="p-4 rounded bg-background border border-border flex flex-col gap-2">
          <div className="flex items-center gap-2">
            <span
              className="material-symbols-outlined text-[18px] text-primary-navy"
              aria-hidden="true"
            >
              gavel
            </span>
            <h3 className="font-headline text-title-sm text-primary-navy">
              Retained per policy &amp; law
            </h3>
          </div>
          <ul className="flex flex-col gap-1.5 font-body text-body-sm text-text-secondary list-disc pl-5">
            <li>
              Subscription invoices, billing receipts, and tax records (retained up to 7 years per
              financial regulations)
            </li>
            <li>
              Security, authentication, and abuse-prevention audit logs (retained per compliance and
              audit policies)
            </li>
            <li>Aggregated, non-identifiable system telemetry</li>
          </ul>
        </div>
      </div>

      {/* Consent Preferences (rendered only when server returns consent controls) */}
      {consents ? (
        <div className="pt-2 border-t border-border flex flex-col gap-3">
          <h3 className="font-headline text-title-sm text-primary-navy">
            Data processing consents
          </h3>
          <div className="divide-y divide-border rounded border border-border bg-background px-4">
            <div className="py-3 flex items-center justify-between gap-4">
              <div className="flex flex-col gap-0.5 min-w-0">
                <label
                  htmlFor="consent-ai-personalization"
                  className="font-label text-label-md text-primary-navy cursor-pointer"
                >
                  AI study plan personalization
                </label>
                <span className="font-body text-body-sm text-text-secondary">
                  Allow your recorded study history to inform AI workload and scheduling
                  recommendations.
                </span>
              </div>
              <input
                id="consent-ai-personalization"
                type="checkbox"
                checked={Boolean(consents.aiPersonalization)}
                disabled={isSavingConsents}
                onChange={() => onToggleConsent('aiPersonalization')}
                className="h-5 w-5 rounded border-border text-primary focus:ring-primary shrink-0 cursor-pointer disabled:opacity-50"
              />
            </div>

            <div className="py-3 flex items-center justify-between gap-4">
              <div className="flex flex-col gap-0.5 min-w-0">
                <label
                  htmlFor="consent-product-telemetry"
                  className="font-label text-label-md text-primary-navy cursor-pointer"
                >
                  Aggregated product telemetry
                </label>
                <span className="font-body text-body-sm text-text-secondary">
                  Share anonymized feature reliability metrics to help improve planner performance.
                </span>
              </div>
              <input
                id="consent-product-telemetry"
                type="checkbox"
                checked={Boolean(consents.productTelemetry)}
                disabled={isSavingConsents}
                onChange={() => onToggleConsent('productTelemetry')}
                className="h-5 w-5 rounded border-border text-primary focus:ring-primary shrink-0 cursor-pointer disabled:opacity-50"
              />
            </div>
          </div>
        </div>
      ) : null}

      <div className="p-3.5 rounded bg-soft-amber text-on-soft-amber flex items-start gap-2.5">
        <span className="material-symbols-outlined text-[18px] shrink-0 mt-0.5" aria-hidden="true">
          policy
        </span>
        <p className="font-body text-body-sm">
          Deleting your account permanently removes your study data, but financial and audit records
          required by law or internal compliance policies are not automatically erased.
        </p>
      </div>
    </section>
  );
}
