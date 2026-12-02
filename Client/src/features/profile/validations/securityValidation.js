/**
 * Pure Account Security validation & session normalization utilities (Screen 38).
 * Enforces the Stitch 12-character strong password checklist and strips any sensitive fields.
 */

export const PASSWORD_REQUIREMENT_ITEMS = [
  { key: 'minLength', id: 'req-len', label: 'At least 12 characters' },
  { key: 'mixedCase', id: 'req-case', label: 'Uppercase and lowercase letters' },
  { key: 'hasNumber', id: 'req-num', label: 'At least one number (0–9)' },
  { key: 'hasSymbol', id: 'req-sym', label: 'At least one symbol (!@#$%^&*)' },
];

export function evaluateAccountPasswordRules(password) {
  const value = String(password ?? '');
  const minLength = value.length >= 12;
  const mixedCase = /[a-z]/.test(value) && /[A-Z]/.test(value);
  const hasNumber = /[0-9]/.test(value);
  const hasSymbol = /[^A-Za-z0-9]/.test(value);

  return {
    minLength,
    mixedCase,
    hasNumber,
    hasSymbol,
    meetsAll: minLength && mixedCase && hasNumber && hasSymbol,
  };
}

export function validateChangePasswordForm({
  currentPassword,
  newPassword,
  confirmPassword,
}) {
  const errors = {};
  const current = String(currentPassword ?? '');
  const next = String(newPassword ?? '');
  const confirm = String(confirmPassword ?? '');

  if (!current.trim()) {
    errors.currentPassword = 'Current password is required.';
  }

  const rules = evaluateAccountPasswordRules(next);
  if (!rules.meetsAll) {
    errors.newPassword = 'New password does not meet all requirements.';
  } else if (current && next === current) {
    errors.newPassword = 'New password must be different from your current password.';
  }

  if (!confirm || confirm !== next) {
    errors.confirmPassword = 'Passwords do not match.';
  }

  return {
    isValid: Object.keys(errors).length === 0,
    errors,
    rules,
  };
}

export function mapSecurityServerFieldErrors(fieldErrors = {}) {
  if (!fieldErrors || typeof fieldErrors !== 'object') return {};
  const mapped = {};
  if (fieldErrors.current_password || fieldErrors.currentPassword) {
    mapped.currentPassword = fieldErrors.current_password || fieldErrors.currentPassword;
  }
  if (fieldErrors.new_password || fieldErrors.newPassword || fieldErrors.password) {
    mapped.newPassword =
      fieldErrors.new_password || fieldErrors.newPassword || fieldErrors.password;
  }
  if (fieldErrors.confirm_password || fieldErrors.confirmPassword) {
    mapped.confirmPassword = fieldErrors.confirm_password || fieldErrors.confirmPassword;
  }
  return mapped;
}

export function formatSessionDate(isoString) {
  if (!isoString) return '';
  const date = new Date(isoString);
  if (Number.isNaN(date.getTime())) return String(isoString);
  return new Intl.DateTimeFormat('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  }).format(date);
}

/**
 * Normalizes GET /api/v1/auth/sessions payloads strictly without retaining tokens or secrets.
 */
export function normalizeActiveSessionsResponse(rawPayload) {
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
      : Array.isArray(root.sessions)
        ? root.sessions
        : [];

  const rawCaps =
    root.capabilities && typeof root.capabilities === 'object' ? root.capabilities : {};

  const sessions = rawList
    .filter((item) => item && typeof item === 'object' && (item.id ?? item.session_id))
    .map((item) => ({
      id: String(item.id ?? item.session_id),
      isCurrent: Boolean(item.is_current ?? item.isCurrent ?? false),
      deviceType: String(item.device_type ?? item.deviceType ?? 'desktop').toLowerCase(),
      deviceLabel: String(
        item.device_label ?? item.deviceLabel ?? item.browser_os ?? item.user_agent_summary ?? 'Web Browser'
      ).trim(),
      location: String(item.location ?? item.city_region ?? '').trim(),
      authMethod: String(
        item.auth_method ?? item.authMethod ?? 'Verified Email Auth'
      ).trim(),
      createdAt: item.created_at ?? item.createdAt ?? item.signed_in_at ?? null,
      lastActiveAt: item.last_active_at ?? item.lastActiveAt ?? null,
    }))
    .sort((a, b) => Number(b.isCurrent) - Number(a.isCurrent));

  return {
    sessions,
    capabilities: {
      sessionRevocation:
        typeof rawCaps.session_revocation === 'boolean'
          ? rawCaps.session_revocation
          : typeof rawCaps.sessionRevocation === 'boolean'
            ? rawCaps.sessionRevocation
            : true,
    },
  };
}
