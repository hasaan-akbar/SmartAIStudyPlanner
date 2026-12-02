import {
  detectLocalTimezone,
  isValidTimezone,
} from '../../availability/validations/schedulePreferencesValidation.js';

export const ALLOWED_AVATAR_MIME_TYPES = ['image/png', 'image/jpeg', 'image/webp'];
export const MAX_AVATAR_SIZE_BYTES = 2 * 1024 * 1024; // 2 MB

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export function cloneProfileFormValues(profile) {
  return {
    fullName: String(profile?.fullName ?? ''),
    email: String(profile?.email ?? ''),
    academicProgram: String(profile?.academicProgram ?? ''),
    institution: String(profile?.institution ?? ''),
    timezone: String(profile?.timezone || detectLocalTimezone()),
  };
}

/**
 * Validates editable personal profile fields matching Stitch Profile Settings.
 */
export function validateProfileForm(values) {
  const errors = {};
  const fullName = String(values?.fullName ?? '').trim();
  const email = String(values?.email ?? '').trim();
  const academicProgram = String(values?.academicProgram ?? '').trim();
  const institution = String(values?.institution ?? '').trim();
  const timezone = String(values?.timezone ?? '').trim();

  if (!fullName) {
    errors.fullName = 'Please enter your full name.';
  } else if (fullName.length < 2) {
    errors.fullName = 'Full name must be at least 2 characters.';
  } else if (fullName.length > 100) {
    errors.fullName = 'Full name must be 100 characters or fewer.';
  }

  if (!email || !EMAIL_PATTERN.test(email)) {
    errors.email = 'Enter a valid email address.';
  } else if (email.length > 254) {
    errors.email = 'Email address is too long.';
  }

  if (!academicProgram) {
    errors.academicProgram = 'Academic program is required.';
  } else if (academicProgram.length > 120) {
    errors.academicProgram = 'Academic program must be 120 characters or fewer.';
  }

  if (institution.length > 120) {
    errors.institution = 'Institution name must be 120 characters or fewer.';
  }

  if (!isValidTimezone(timezone)) {
    errors.timezone = 'Select a valid IANA timezone.';
  }

  return {
    isValid: Object.keys(errors).length === 0,
    errors,
  };
}

/**
 * Validates profile photo upload before submitting to POST /api/v1/users/me/avatar.
 */
export function validateAvatarFile(file) {
  if (!file) {
    return { isValid: false, error: 'Please select an image file to upload.' };
  }
  const type = String(file.type ?? '').toLowerCase();
  if (!ALLOWED_AVATAR_MIME_TYPES.includes(type)) {
    return {
      isValid: false,
      error: 'Unsupported image format. Please choose a PNG, JPG, or WebP file.',
    };
  }
  const size = Number(file.size ?? 0);
  if (size <= 0 || size > MAX_AVATAR_SIZE_BYTES) {
    return {
      isValid: false,
      error: 'Image file must be 2 MB or smaller.',
    };
  }
  return { isValid: true, error: '' };
}

export function haveProfileValuesChanged(saved, draft) {
  if (!saved || !draft) return false;
  return (
    String(saved.fullName ?? '').trim() !== String(draft.fullName ?? '').trim() ||
    String(saved.email ?? '').trim() !== String(draft.email ?? '').trim() ||
    String(saved.academicProgram ?? '').trim() !== String(draft.academicProgram ?? '').trim() ||
    String(saved.institution ?? '').trim() !== String(draft.institution ?? '').trim() ||
    String(saved.timezone ?? '').trim() !== String(draft.timezone ?? '').trim()
  );
}

/**
 * Normalizes GET / PUT /api/v1/users/me/profile responses into a canonical model.
 */
export function normalizeProfileResponse(rawPayload) {
  const root =
    rawPayload && typeof rawPayload === 'object'
      ? rawPayload.data && typeof rawPayload.data === 'object'
        ? rawPayload.data
        : rawPayload
      : null;

  if (!root || typeof root !== 'object') return null;

  const profileNode =
    root.profile && typeof root.profile === 'object'
      ? root.profile
      : root.user && typeof root.user === 'object'
        ? root.user
        : root;

  const rawTz = String(profileNode.timezone ?? root.timezone ?? '').trim();
  const timezone = isValidTimezone(rawTz) ? rawTz : detectLocalTimezone();

  const rawCaps =
    root.capabilities && typeof root.capabilities === 'object' ? root.capabilities : {};

  return {
    id:
      profileNode.id !== undefined && profileNode.id !== null
        ? String(profileNode.id)
        : root.id !== undefined && root.id !== null
          ? String(root.id)
          : null,
    accountCode: String(
      profileNode.account_code ??
        profileNode.accountCode ??
        profileNode.student_code ??
        profileNode.id ??
        ''
    ).trim(),
    fullName: String(
      profileNode.full_name ?? profileNode.fullName ?? profileNode.name ?? ''
    ).trim(),
    email: String(profileNode.email ?? '').trim(),
    emailVerified: Boolean(
      profileNode.email_verified ??
        profileNode.emailVerified ??
        profileNode.email_verified_at ??
        false
    ),
    academicProgram: String(
      profileNode.academic_program ??
        profileNode.academicProgram ??
        profileNode.program ??
        ''
    ).trim(),
    institution: String(profileNode.institution ?? profileNode.institution_name ?? '').trim(),
    timezone,
    avatarUrl: String(profileNode.avatar_url ?? profileNode.avatarUrl ?? '').trim() || null,
    planTier: String(
      profileNode.plan_tier ??
        profileNode.planTier ??
        profileNode.subscription_plan ??
        root.plan_tier ??
        ''
    ).trim(),
    authProvider: String(
      profileNode.auth_provider ?? profileNode.authProvider ?? 'Email & Password'
    ).trim(),
    createdAt: profileNode.created_at ?? profileNode.createdAt ?? null,
    capabilities: {
      avatarUpload:
        typeof rawCaps.avatar_upload === 'boolean'
          ? rawCaps.avatar_upload
          : typeof rawCaps.avatarUpload === 'boolean'
            ? rawCaps.avatarUpload
            : true,
    },
  };
}

export function serializeProfileUpdatePayload(values) {
  return {
    full_name: String(values.fullName ?? '').trim(),
    email: String(values.email ?? '').trim(),
    academic_program: String(values.academicProgram ?? '').trim(),
    institution: String(values.institution ?? '').trim(),
    timezone: String(values.timezone ?? '').trim(),
  };
}

export function formatAccountCreatedDate(isoString) {
  if (!isoString) return '—';
  const date = new Date(isoString);
  if (Number.isNaN(date.getTime())) return String(isoString);
  return new Intl.DateTimeFormat('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  }).format(date);
}

/**
 * Maps backend validation keys (snake_case or camelCase) onto form field names.
 */
export function mapProfileServerFieldErrors(fieldErrors = {}) {
  if (!fieldErrors || typeof fieldErrors !== 'object') return {};
  const mapped = {};
  if (fieldErrors.full_name || fieldErrors.fullName || fieldErrors.name) {
    mapped.fullName = fieldErrors.full_name || fieldErrors.fullName || fieldErrors.name;
  }
  if (fieldErrors.email) {
    mapped.email = fieldErrors.email;
  }
  if (fieldErrors.academic_program || fieldErrors.academicProgram || fieldErrors.program) {
    mapped.academicProgram =
      fieldErrors.academic_program || fieldErrors.academicProgram || fieldErrors.program;
  }
  if (fieldErrors.institution || fieldErrors.institution_name) {
    mapped.institution = fieldErrors.institution || fieldErrors.institution_name;
  }
  if (fieldErrors.timezone) {
    mapped.timezone = fieldErrors.timezone;
  }
  return mapped;
}
