/**
 * Pure Data & Privacy validations, response normalization, and formatting (Screen 39).
 * Strictly preserves backend audit IDs and capability flags without fabricating export or deletion states.
 */

export const EXPORT_FORMAT_OPTIONS = [
  { value: 'json', label: 'Structured JSON (full machine-readable archive)' },
  { value: 'csv', label: 'CSV Bundle (spreadsheet-friendly tables)' },
];

export const DELETION_CONFIRMATION_PHRASE = 'DELETE';

export function validateDeletionConfirmation({
  acknowledged = false,
  phrase = '',
  requirePassword = false,
  currentPassword = '',
}) {
  const errors = {};
  const trimmedPhrase = String(phrase ?? '').trim();

  if (!acknowledged || trimmedPhrase !== DELETION_CONFIRMATION_PHRASE) {
    errors.confirmation =
      'Please check the acknowledgment box and type DELETE in uppercase to proceed.';
  }

  if (requirePassword && !String(currentPassword ?? '').trim()) {
    errors.currentPassword = 'Enter your current password to authorize permanent account deletion.';
  }

  return {
    isValid: Object.keys(errors).length === 0,
    errors,
  };
}

export function formatPrivacyTimestamp(isoString, includeTime = true) {
  if (!isoString) return '—';
  const date = new Date(isoString);
  if (Number.isNaN(date.getTime())) return String(isoString);

  if (!includeTime) {
    return new Intl.DateTimeFormat('en-US', {
      month: 'short',
      day: '2-digit',
      year: 'numeric',
    }).format(date);
  }

  const datePart = new Intl.DateTimeFormat('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
    timeZone: 'UTC',
  }).format(date);
  const timePart = new Intl.DateTimeFormat('en-US', {
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
    timeZone: 'UTC',
  }).format(date);
  return `${datePart} at ${timePart} UTC`;
}

export function normalizeExportRequest(raw) {
  if (!raw || typeof raw !== 'object') return null;
  const id = raw.request_id ?? raw.requestId ?? raw.id;
  if (id === undefined || id === null || String(id).trim() === '') return null;

  const status = String(raw.status ?? 'processing').trim().toLowerCase();

  return {
    requestId: String(id),
    format: String(raw.format ?? 'json').toLowerCase() === 'csv' ? 'csv' : 'json',
    status,
    requestedAt: raw.requested_at ?? raw.requestedAt ?? raw.created_at ?? null,
    expiresAt: raw.expires_at ?? raw.expiresAt ?? null,
    completedAt: raw.completed_at ?? raw.completedAt ?? null,
  };
}

export function normalizeDeletionRequest(raw) {
  if (!raw || typeof raw !== 'object') return null;
  const id = raw.request_id ?? raw.requestId ?? raw.id;
  const status = String(raw.status ?? '').trim().toLowerCase();
  if (!id && !status) return null;

  return {
    requestId: id ? String(id) : null,
    status: status || 'scheduled',
    requestedAt: raw.requested_at ?? raw.requestedAt ?? raw.created_at ?? null,
    scheduledFor: raw.scheduled_for ?? raw.scheduledFor ?? null,
    deletedImmediately: Boolean(raw.deleted_immediately ?? raw.deletedImmediately ?? status === 'deleted'),
  };
}

/**
 * Normalizes GET /api/v1/privacy/status response payloads.
 */
export function normalizePrivacyStatusResponse(rawPayload) {
  const root =
    rawPayload && typeof rawPayload === 'object'
      ? rawPayload.data && typeof rawPayload.data === 'object'
        ? rawPayload.data
        : rawPayload
      : null;

  if (!root || typeof root !== 'object') return null;

  const rawCaps =
    root.capabilities && typeof root.capabilities === 'object' ? root.capabilities : {};
  const rawConsents =
    root.consents && typeof root.consents === 'object' ? root.consents : null;

  const latestExport = normalizeExportRequest(
    root.latest_export ?? root.latestExport ?? root.export_request ?? null
  );
  const deletionRequest = normalizeDeletionRequest(
    root.deletion_request ?? root.deletionRequest ?? null
  );

  return {
    verifiedEmail: String(
      root.verified_email ?? root.verifiedEmail ?? root.email ?? ''
    ).trim(),
    emailVerified:
      typeof root.email_verified === 'boolean'
        ? root.email_verified
        : typeof root.emailVerified === 'boolean'
          ? root.emailVerified
          : true,
    latestExport,
    deletionRequest,
    nextExportAvailableAt:
      root.next_export_available_at ?? root.nextExportAvailableAt ?? null,
    consents: rawConsents
      ? {
          aiPersonalization: Boolean(
            rawConsents.ai_personalization ?? rawConsents.aiPersonalization ?? true
          ),
          productTelemetry: Boolean(
            rawConsents.product_telemetry ?? rawConsents.productTelemetry ?? false
          ),
        }
      : null,
    capabilities: {
      dataExport:
        typeof rawCaps.data_export === 'boolean'
          ? rawCaps.data_export
          : typeof rawCaps.dataExport === 'boolean'
            ? rawCaps.dataExport
            : true,
      accountDeletion:
        typeof rawCaps.account_deletion === 'boolean'
          ? rawCaps.account_deletion
          : typeof rawCaps.accountDeletion === 'boolean'
            ? rawCaps.accountDeletion
            : true,
      requirePasswordForDeletion: Boolean(
        rawCaps.require_password_for_deletion ?? rawCaps.requirePasswordForDeletion ?? false
      ),
    },
  };
}

export function getExportStatusPresentation(latestExport, exportSupported = true) {
  if (!exportSupported) {
    return {
      badgeLabel: 'Unavailable',
      badgeClass: 'bg-surface-subtle text-text-secondary',
      badgeIcon: 'block',
      stateText: 'Server export is not enabled',
      stateClass: 'text-text-secondary',
    };
  }

  if (!latestExport) {
    return {
      badgeLabel: 'Ready',
      badgeClass: 'bg-soft-green text-on-soft-green',
      badgeIcon: 'check_circle',
      stateText: 'No exports requested yet',
      stateClass: 'text-text-secondary',
    };
  }

  const st = latestExport.status;
  if (st === 'queued' || st === 'processing' || st === 'pending') {
    return {
      badgeLabel: 'Processing',
      badgeClass: 'bg-soft-amber text-on-soft-amber',
      badgeIcon: 'schedule',
      stateText: `Preparing ${latestExport.format === 'csv' ? 'CSV Bundle' : 'JSON'} archive...`,
      stateClass: 'text-primary-navy font-medium',
    };
  }

  if (st === 'completed' || st === 'sent' || st === 'ready') {
    return {
      badgeLabel: 'Ready',
      badgeClass: 'bg-soft-green text-on-soft-green',
      badgeIcon: 'check_circle',
      stateText: 'Completed & sent to email',
      stateClass: 'text-on-soft-green font-medium',
    };
  }

  if (st === 'expired') {
    return {
      badgeLabel: 'Expired',
      badgeClass: 'bg-surface-subtle text-text-secondary',
      badgeIcon: 'history',
      stateText: 'Previous export link expired',
      stateClass: 'text-text-secondary',
    };
  }

  return {
    badgeLabel: 'Failed',
    badgeClass: 'bg-soft-red text-on-soft-red',
    badgeIcon: 'error',
    stateText: 'Previous export could not be completed',
    stateClass: 'text-error font-medium',
  };
}
