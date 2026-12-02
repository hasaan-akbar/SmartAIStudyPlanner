/**
 * Pure Connected Services normalization, OAuth callback parsing, and scope registry (Screen 40).
 * Strictly scopes active integrations to SRS/Stitch supported services and strips sensitive credentials.
 */

export const SUPPORTED_INTEGRATION_CATALOG = {
  icalendar: {
    provider: 'icalendar',
    name: 'iCalendar (.ics) Read-Only Feed',
    iconConnected: 'rss_feed',
    iconAvailable: 'calendar_month',
    authType: 'feed_url',
    availableDescription:
      'Generates a private read-only calendar feed URL for confirmed study sessions and exams. Permissions: Read-only schedule export; no write access to your personal calendar.',
    permissionsSummary:
      'Permissions: Read-only export of confirmed study sessions and exam dates. Cannot modify external calendars.',
    disconnectWarning:
      'Disconnecting will revoke the read-only feed URL. External calendar apps subscribed to this feed will stop receiving updates, while your saved sessions in Smart AI Study Planner remain intact.',
  },
};

/**
 * Planned future-release integrations explicitly disclosed as "Not yet available" in Stitch & SRS.
 * Never shown as connectable or connected.
 */
export const PLANNED_FUTURE_INTEGRATIONS = [
  {
    key: 'google_calendar',
    name: 'Google Calendar',
    icon: 'event',
    description: 'Planned: Two-way event sync and automatic busy-time import.',
  },
  {
    key: 'microsoft_outlook',
    name: 'Microsoft Outlook / 365',
    icon: 'mail',
    description: 'Planned: University Outlook calendar and exam schedule import.',
  },
  {
    key: 'lms',
    name: 'Canvas / Blackboard LMS',
    icon: 'school',
    description: 'Planned: Read-only import of course assignment due dates.',
  },
];

/**
 * Validates that a backend-issued OAuth authorization redirect URL uses HTTPS (or localhost in dev).
 */
export function validateOAuthRedirectUrl(url) {
  if (typeof url !== 'string' || !url.trim()) return null;
  try {
    const parsed = new URL(url.trim());
    if (parsed.protocol === 'https:') return parsed.toString();
    if (
      parsed.protocol === 'http:' &&
      (parsed.hostname === 'localhost' || parsed.hostname === '127.0.0.1')
    ) {
      return parsed.toString();
    }
    return null;
  } catch {
    return null;
  }
}

/**
 * Normalizes a single backend integration item while explicitly stripping any OAuth tokens or secrets.
 */
export function normalizeIntegrationItem(raw) {
  if (!raw || typeof raw !== 'object') return null;
  const provider = String(raw.provider ?? raw.id ?? raw.key ?? '')
    .trim()
    .toLowerCase();
  if (!provider) return null;

  const catalogMeta = SUPPORTED_INTEGRATION_CATALOG[provider] || null;
  const rawStatus = String(raw.status ?? (raw.connected ? 'connected' : 'not_connected'))
    .trim()
    .toLowerCase();
  const isConnected = rawStatus === 'connected' || rawStatus === 'active' || raw.connected === true;
  const isError = rawStatus === 'error' || rawStatus === 'permission_revoked' || rawStatus === 'expired';

  return {
    provider,
    name: String(raw.name ?? catalogMeta?.name ?? provider).trim(),
    status: isConnected ? 'connected' : isError ? rawStatus : 'not_connected',
    isConnected,
    authType: String(raw.auth_type ?? raw.authType ?? catalogMeta?.authType ?? 'oauth').toLowerCase(),
    accountLabel: String(raw.account_label ?? raw.accountLabel ?? raw.external_email ?? '').trim(),
    permissionsSummary: String(
      raw.permissions_summary ??
        raw.permissionsSummary ??
        catalogMeta?.permissionsSummary ??
        'Permissions scoped strictly to authorized schedule synchronization.'
    ).trim(),
    availableDescription: String(
      raw.description ??
        catalogMeta?.availableDescription ??
        'Connect through secure backend authorization.'
    ).trim(),
    disconnectWarning: String(
      raw.disconnect_warning ??
        catalogMeta?.disconnectWarning ??
        'Disconnecting revokes external access immediately while preserving all data inside Smart AI Study Planner.'
    ).trim(),
    iconConnected: catalogMeta?.iconConnected || 'link',
    iconAvailable: catalogMeta?.iconAvailable || 'extension',
    feedUrl: validateOAuthRedirectUrl(raw.feed_url ?? raw.feedUrl ?? '') || null,
    connectedAt: raw.connected_at ?? raw.connectedAt ?? null,
    lastSyncedAt: raw.last_synced_at ?? raw.lastSyncedAt ?? null,
    errorMessage: String(raw.error_message ?? raw.errorMessage ?? '').trim(),
  };
}

/**
 * Normalizes GET /api/v1/integrations response into connected vs available lists.
 * Always includes the SRS-scoped iCalendar (.ics) feed in available if server omits explicit catalog entries.
 */
export function normalizeIntegrationsResponse(rawPayload) {
  const root =
    rawPayload && typeof rawPayload === 'object'
      ? rawPayload.data && typeof rawPayload.data === 'object' && !Array.isArray(rawPayload.data)
        ? rawPayload.data
        : rawPayload
      : {};

  const rawList = Array.isArray(rawPayload)
    ? rawPayload
    : Array.isArray(rawPayload?.data)
      ? rawPayload.data
      : Array.isArray(root.integrations)
        ? root.integrations
        : Array.isArray(root.services)
          ? root.services
          : [];

  const normalizedMap = new Map();
  for (const item of rawList) {
    const parsed = normalizeIntegrationItem(item);
    if (parsed) {
      normalizedMap.set(parsed.provider, parsed);
    }
  }

  // Ensure the SRS-supported iCalendar feed appears in catalog unless backend explicitly disabled it
  const caps = root.capabilities && typeof root.capabilities === 'object' ? root.capabilities : {};
  const icalDisabled = caps.icalendar === false || caps.ical_feed === false;
  if (!normalizedMap.has('icalendar') && !icalDisabled) {
    normalizedMap.set(
      'icalendar',
      normalizeIntegrationItem({
        provider: 'icalendar',
        status: 'not_connected',
      })
    );
  }

  const allItems = Array.from(normalizedMap.values());
  const connected = allItems.filter((item) => item.isConnected);
  const available = allItems.filter((item) => !item.isConnected);

  return {
    connected,
    available,
    totalConnected: connected.length,
  };
}

/**
 * Parses sanitized OAuth callback feedback query parameters after a backend OAuth redirect returns.
 * Intentionally ignores raw authorization codes or tokens.
 */
export function parseOAuthCallbackParams(searchParams) {
  if (!searchParams) return null;
  const status = String(
    searchParams.get('oauth_status') || searchParams.get('status') || ''
  )
    .trim()
    .toLowerCase();
  const error = String(searchParams.get('oauth_error') || searchParams.get('error') || '').trim();
  const provider = String(searchParams.get('provider') || '').trim();
  const errorDescription = String(
    searchParams.get('error_description') || searchParams.get('message') || ''
  ).trim();

  if (!status && !error) return null;

  if (error || status === 'error' || status === 'denied') {
    const denied = error === 'access_denied' || status === 'denied';
    return {
      ok: false,
      provider,
      title: denied ? 'Connection authorization cancelled' : 'Integration connection failed',
      message:
        errorDescription ||
        (denied
          ? 'You declined the authorization request. No external service was connected.'
          : 'The external authorization callback could not be completed. Please try again.'),
    };
  }

  if (status === 'connected' || status === 'success') {
    const label =
      SUPPORTED_INTEGRATION_CATALOG[provider.toLowerCase()]?.name ||
      provider ||
      'External service';
    return {
      ok: true,
      provider,
      message: `${label} connected and verified through secure authorization.`,
    };
  }

  return null;
}
