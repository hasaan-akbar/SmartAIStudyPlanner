/**
 * Pure normalization, strict secret/env stripping, validation, diffing, and high-impact
 * change detection for Screen 64 — Admin System Settings (`/admin/settings`).
 *
 * Security invariant:
 * - Only safe application-level configuration fields are extracted and editable.
 * - Environment variables, database credentials, API keys, SMTP passwords, and signing
 *   secrets are strictly excluded by whitelist and pattern redaction.
 */

export const SUPPORTED_SYSTEM_TIMEZONES = [
  { value: 'UTC', label: 'UTC (Coordinated Universal Time)' },
  { value: 'America/Los_Angeles', label: 'America/Los_Angeles' },
  { value: 'America/New_York', label: 'America/New_York' },
  { value: 'Europe/London', label: 'Europe/London' },
  { value: 'Asia/Karachi', label: 'Asia/Karachi' },
];

export const SUPPORTED_MAINTENANCE_MODES = [
  { value: 'Disabled', label: 'Disabled (Normal Traffic)' },
  { value: 'Enabled', label: 'Enabled (Read-Only Banner)' },
];

export const SUPPORTED_MFA_POLICIES = [
  { value: 'Enforced', label: 'Enforced (All Admins)' },
  { value: 'Hardware', label: 'Hardware Key Only' },
];

export const SETTINGS_LIMITS = {
  platformNameMin: 3,
  platformNameMax: 80,
  aiTimeoutMinMs: 3000,
  aiTimeoutMaxMs: 60000,
  auditRetentionMinDays: 90,
  auditRetentionMaxDays: 3650,
  auditReasonMin: 5,
  auditReasonMax: 300,
};

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const SECRET_LEAK_REGEX =
  /\b(?:sk-(?:proj-|live-|test-)?[A-Za-z0-9_-]{8,}|AIza[0-9A-Za-z_-]{20,}|whsec_[A-Za-z0-9]+|mysql:\/\/[^\s]+|postgres(?:ql)?:\/\/[^\s]+|Bearer\s+[A-Za-z0-9._-]+)\b/gi;
const ENV_CRED_REGEX =
  /\b(?:DB_PASS(?:WORD)?|DATABASE_URL|JWT_SECRET|SMTP_PASS(?:WORD)?|GEMINI_API_KEY|OPENAI_API_KEY|STRIPE_SECRET_KEY|WEBHOOK_SECRET)\s*[:=]\s*[^\s,;]+/gi;

/**
 * Defensively redacts any leaked infrastructure secret or environment variable assignment.
 */
export function sanitizeSettingsText(rawText) {
  if (!rawText) return '';
  return String(rawText)
    .replace(ENV_CRED_REGEX, '[redacted-env]')
    .replace(SECRET_LEAK_REGEX, '[redacted-secret]')
    .trim();
}

function formatHistoryUtc(isoStr) {
  if (!isoStr) return '—';
  const d = new Date(isoStr);
  if (Number.isNaN(d.getTime())) return String(isoStr);
  const datePart = new Intl.DateTimeFormat('en-US', {
    month: 'short',
    day: '2-digit',
    year: 'numeric',
    timeZone: 'UTC',
  }).format(d);
  const hh = String(d.getUTCHours()).padStart(2, '0');
  const mm = String(d.getUTCMinutes()).padStart(2, '0');
  return `${datePart} · ${hh}:${mm}`;
}

function formatShortUtc(isoStr) {
  if (!isoStr) return '—';
  const d = new Date(isoStr);
  if (Number.isNaN(d.getTime())) return String(isoStr);
  const datePart = new Intl.DateTimeFormat('en-US', {
    month: 'short',
    day: '2-digit',
    timeZone: 'UTC',
  }).format(d);
  const hh = String(d.getUTCHours()).padStart(2, '0');
  const mm = String(d.getUTCMinutes()).padStart(2, '0');
  return `${datePart}, ${hh}:${mm}`;
}

function normalizeBoolean(val, fallback = true) {
  if (typeof val === 'boolean') return val;
  if (typeof val === 'string') {
    const lower = val.trim().toLowerCase();
    if (['true', 'enabled', 'on', '1'].includes(lower)) return true;
    if (['false', 'disabled', 'off', '0'].includes(lower)) return false;
  }
  return fallback;
}

/**
 * Strictly whitelisted application configuration extractor.
 * Never carries forward environment variables, DB credentials, or API secrets.
 */
export function normalizeEditableSettings(raw) {
  if (!raw || typeof raw !== 'object') return null;

  const platformName = sanitizeSettingsText(raw.platform_name ?? raw.platformName ?? '');
  const supportEmail = sanitizeSettingsText(raw.support_email ?? raw.supportEmail ?? '');
  const timezone = sanitizeSettingsText(raw.system_timezone ?? raw.systemTimezone ?? raw.timezone ?? 'UTC') || 'UTC';
  const rawMaint = raw.maintenance_mode ?? raw.maintenanceMode;
  const maintenanceMode =
    rawMaint === true || String(rawMaint ?? '').trim().toLowerCase() === 'enabled'
      ? 'Enabled'
      : 'Disabled';

  const aiPlanGenerationEnabled = normalizeBoolean(
    raw.ai_plan_generation_enabled ?? raw.aiPlanGenerationEnabled,
    true
  );
  const aiStudyAssistantEnabled = normalizeBoolean(
    raw.ai_study_assistant_enabled ?? raw.aiStudyAssistantEnabled,
    true
  );
  const publicRegistrationEnabled = normalizeBoolean(
    raw.public_registration_enabled ?? raw.publicRegistrationEnabled,
    true
  );

  const aiTimeoutMs = String(
    raw.ai_timeout_ms ?? raw.aiTimeoutMs ?? ''
  ).trim();
  const auditRetentionDays = String(
    raw.audit_retention_days ?? raw.auditRetentionDays ?? ''
  ).trim();

  const rawMfa = String(raw.admin_mfa_policy ?? raw.adminMfaPolicy ?? 'Enforced').trim();
  const adminMfaPolicy = rawMfa.toLowerCase().includes('hardware') ? 'Hardware' : 'Enforced';

  return {
    platformName,
    supportEmail,
    timezone,
    maintenanceMode,
    aiPlanGenerationEnabled,
    aiStudyAssistantEnabled,
    publicRegistrationEnabled,
    aiTimeoutMs,
    auditRetentionDays,
    adminMfaPolicy,
  };
}

export function normalizeProviderHealthCard(raw, idx = 0) {
  if (!raw || typeof raw !== 'object') return null;
  const name = sanitizeSettingsText(raw.name ?? raw.provider ?? raw.service ?? '');
  if (!name) return null;

  const rawStatus = String(raw.status ?? 'Operational').trim().toLowerCase();
  let status = 'Operational';
  if (['degraded', 'warning', 'slow'].includes(rawStatus)) status = 'Degraded';
  else if (['outage', 'down', 'error', 'offline'].includes(rawStatus)) status = 'Outage';

  return {
    id: String(raw.id ?? `prov-${idx}`),
    name,
    status,
    metricLabel: sanitizeSettingsText(raw.metric_label ?? raw.metricLabel ?? raw.metric ?? 'Status monitored'),
    credentialState: sanitizeSettingsText(
      raw.credential_state ?? raw.credentialState ?? 'Secrets: Redacted'
    ),
  };
}

export function normalizeSystemHealthSummary(raw) {
  if (!raw || typeof raw !== 'object') {
    return {
      primaryDatabase: '—',
      backgroundQueue: '—',
      quotaCache: '—',
      lastCheckUtc: '—',
    };
  }

  return {
    primaryDatabase: sanitizeSettingsText(raw.primary_database ?? raw.primaryDatabase ?? '—') || '—',
    backgroundQueue: sanitizeSettingsText(raw.background_queue ?? raw.backgroundQueue ?? '—') || '—',
    quotaCache: sanitizeSettingsText(raw.quota_cache ?? raw.quotaCache ?? '—') || '—',
    lastCheckUtc: formatShortUtc(raw.last_check_at ?? raw.lastCheckAt ?? raw.checked_at),
  };
}

export function normalizeSettingsHistoryItem(raw, idx = 0) {
  if (!raw || typeof raw !== 'object') return null;
  const rawTime = raw.created_at ?? raw.createdAt ?? raw.timestamp;

  return {
    id: String(raw.id ?? `hist-${idx}`),
    timestampUtc: formatHistoryUtc(rawTime),
    shortTimestampUtc: formatShortUtc(rawTime),
    administrator: sanitizeSettingsText(
      raw.administrator ?? raw.admin_name ?? raw.adminName ?? raw.actor ?? 'Administrator'
    ),
    section: sanitizeSettingsText(raw.section ?? raw.category ?? 'Platform Configuration'),
    changeNote: sanitizeSettingsText(raw.change_note ?? raw.changeNote ?? raw.audit_reason ?? raw.reason ?? '—'),
  };
}

/**
 * Normalizes GET /api/v1/admin/system-settings response.
 * Returns `{ isUninitialized: true }` when server explicitly reports no profile initialized,
 * or `null` if the response is unreadable.
 */
export function normalizeSystemSettingsResponse(rawPayload) {
  if (!rawPayload || typeof rawPayload !== 'object' || Array.isArray(rawPayload)) {
    return null;
  }

  const root =
    rawPayload.data && typeof rawPayload.data === 'object' && !Array.isArray(rawPayload.data)
      ? rawPayload.data
      : rawPayload;

  if (root.initialized === false || root.settings === null) {
    return {
      isUninitialized: true,
      isLocked: Boolean(root.is_locked ?? root.isLocked ?? false),
      settings: null,
      providers: [],
      systemHealth: normalizeSystemHealthSummary(root.system_health ?? root.systemHealth),
      history: [],
    };
  }

  const rawSettings = root.settings ?? (root.platform_name || root.platformName ? root : null);
  if (!rawSettings || typeof rawSettings !== 'object') {
    return null;
  }

  const settings = normalizeEditableSettings(rawSettings);
  const rawProviders =
    (Array.isArray(root.providers) && root.providers) ||
    (Array.isArray(root.provider_health) && root.provider_health) ||
    [];
  const rawHistory =
    (Array.isArray(root.history) && root.history) ||
    (Array.isArray(root.configuration_history) && root.configuration_history) ||
    [];

  return {
    isUninitialized: false,
    isLocked: Boolean(root.is_locked ?? root.isLocked ?? false),
    lockReason: sanitizeSettingsText(root.lock_reason ?? root.lockReason ?? ''),
    settings,
    providers: rawProviders.map(normalizeProviderHealthCard).filter(Boolean),
    systemHealth: normalizeSystemHealthSummary(root.system_health ?? root.systemHealth),
    history: rawHistory.map(normalizeSettingsHistoryItem).filter(Boolean),
  };
}

const SETTING_FIELD_LABELS = {
  platformName: 'Platform Name',
  supportEmail: 'Support Email',
  timezone: 'System Timezone',
  maintenanceMode: 'Maintenance Mode',
  aiPlanGenerationEnabled: 'AI Study Plan Generation',
  aiStudyAssistantEnabled: 'AI Study Assistant',
  publicRegistrationEnabled: 'Public Student Registration',
  aiTimeoutMs: 'AI Timeout (ms)',
  auditRetentionDays: 'Audit Retention (days)',
  adminMfaPolicy: 'Admin MFA Policy',
};

function formatDiffValue(val) {
  if (typeof val === 'boolean') return val ? 'Enabled' : 'Disabled';
  return String(val ?? '—');
}

/**
 * Computes field-level changes between baseline and draft settings, tagging high-impact changes.
 */
export function diffSystemSettings(baseline, draft) {
  if (!baseline || !draft) return { diffs: [], hasHighImpactChanges: false };

  const diffs = [];
  for (const key of Object.keys(SETTING_FIELD_LABELS)) {
    const prev = baseline[key];
    const next = draft[key];
    if (String(prev) !== String(next)) {
      const isHighImpact =
        (key === 'maintenanceMode' && next === 'Enabled') ||
        (key === 'aiPlanGenerationEnabled' && next === false) ||
        (key === 'aiStudyAssistantEnabled' && next === false) ||
        (key === 'publicRegistrationEnabled' && next === false) ||
        key === 'adminMfaPolicy' ||
        (key === 'auditRetentionDays' && Number(next) < Number(prev));

      diffs.push({
        field: key,
        label: SETTING_FIELD_LABELS[key],
        previous: formatDiffValue(prev),
        next: formatDiffValue(next),
        isHighImpact,
      });
    }
  }

  return {
    diffs,
    hasHighImpactChanges: diffs.some((d) => d.isHighImpact),
  };
}

/**
 * Validates all editable system configuration inputs before allowing confirmation/save.
 */
export function validateSystemSettingsForm(draft = {}) {
  const errors = {};

  const platformName = String(draft.platformName ?? '').trim();
  const supportEmail = String(draft.supportEmail ?? '').trim();
  const timezone = String(draft.timezone ?? '').trim();
  const maintenanceMode = String(draft.maintenanceMode ?? 'Disabled').trim();
  const aiTimeoutNum = Number(draft.aiTimeoutMs);
  const auditRetentionNum = Number(draft.auditRetentionDays);
  const adminMfaPolicy = String(draft.adminMfaPolicy ?? 'Enforced').trim();

  if (
    platformName.length < SETTINGS_LIMITS.platformNameMin ||
    platformName.length > SETTINGS_LIMITS.platformNameMax
  ) {
    errors.platformName = `Platform name is required (${SETTINGS_LIMITS.platformNameMin}–${SETTINGS_LIMITS.platformNameMax} characters).`;
  }

  if (!supportEmail || !EMAIL_REGEX.test(supportEmail)) {
    errors.supportEmail = 'Enter a valid operational support email address.';
  }

  if (!timezone) {
    errors.timezone = 'Select a valid system timezone.';
  }

  if (!['Disabled', 'Enabled'].includes(maintenanceMode)) {
    errors.maintenanceMode = 'Select Disabled or Enabled for Maintenance Mode.';
  }

  if (
    !String(draft.aiTimeoutMs ?? '').trim() ||
    !Number.isInteger(aiTimeoutNum) ||
    aiTimeoutNum < SETTINGS_LIMITS.aiTimeoutMinMs ||
    aiTimeoutNum > SETTINGS_LIMITS.aiTimeoutMaxMs
  ) {
    errors.aiTimeoutMs = `Enter a whole number between ${SETTINGS_LIMITS.aiTimeoutMinMs.toLocaleString('en-US')} and ${SETTINGS_LIMITS.aiTimeoutMaxMs.toLocaleString('en-US')} ms.`;
  }

  if (
    !String(draft.auditRetentionDays ?? '').trim() ||
    !Number.isInteger(auditRetentionNum) ||
    auditRetentionNum < SETTINGS_LIMITS.auditRetentionMinDays ||
    auditRetentionNum > SETTINGS_LIMITS.auditRetentionMaxDays
  ) {
    errors.auditRetentionDays = `Policy requires between ${SETTINGS_LIMITS.auditRetentionMinDays} and ${SETTINGS_LIMITS.auditRetentionMaxDays.toLocaleString('en-US')} days.`;
  }

  if (!['Enforced', 'Hardware'].includes(adminMfaPolicy)) {
    errors.adminMfaPolicy = 'Select a supported administrator MFA policy.';
  }

  return {
    isValid: Object.keys(errors).length === 0,
    errors,
    payload: {
      platform_name: platformName,
      support_email: supportEmail,
      system_timezone: timezone,
      maintenance_mode: maintenanceMode === 'Enabled',
      ai_plan_generation_enabled: Boolean(draft.aiPlanGenerationEnabled),
      ai_study_assistant_enabled: Boolean(draft.aiStudyAssistantEnabled),
      public_registration_enabled: Boolean(draft.publicRegistrationEnabled),
      ai_timeout_ms: Number.isFinite(aiTimeoutNum) ? aiTimeoutNum : 0,
      audit_retention_days: Number.isFinite(auditRetentionNum) ? auditRetentionNum : 0,
      admin_mfa_policy: adminMfaPolicy.toUpperCase(),
    },
  };
}

/**
 * Validates the mandatory audit reason required for every system settings modification.
 */
export function validateSettingsAuditReason(rawReason) {
  const trimmed = String(rawReason ?? '').trim();
  if (trimmed.length < SETTINGS_LIMITS.auditReasonMin) {
    return {
      isValid: false,
      error: `Please enter an audit reason (at least ${SETTINGS_LIMITS.auditReasonMin} characters) before applying configuration changes.`,
      value: trimmed,
    };
  }
  if (trimmed.length > SETTINGS_LIMITS.auditReasonMax) {
    return {
      isValid: false,
      error: `Audit reason must be ${SETTINGS_LIMITS.auditReasonMax} characters or fewer.`,
      value: trimmed,
    };
  }
  return {
    isValid: true,
    error: null,
    value: trimmed,
  };
}
