import crypto from 'node:crypto';
import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { env } from '../../config/environment.js';
import { ERROR_CODES } from '../../constants/errorCodes.js';
import { HTTP_STATUS } from '../../constants/httpStatus.js';
import { ACCOUNT_STATUSES, ROLES } from '../../constants/roles.js';
import { withTransaction } from '../../database/connection.js';
import { ApiError } from '../../utils/ApiError.js';
import { addDays } from '../../utils/dateUtils.js';
import { comparePassword } from '../../utils/passwordUtils.js';
import { generateOpaqueToken } from '../../utils/tokenUtils.js';
import { userRepository as defaultUserRepository } from './user.repository.js';
import {
  ALLOWED_AVATAR_MIME_TYPES,
  MAX_AVATAR_SIZE_BYTES,
  SUPPORTED_INTEGRATION_PROVIDERS,
  hasValidImageMagicBytes,
  isSafeAvatarUrl,
} from './user.validation.js';

const MODULE_DIR = path.dirname(fileURLToPath(import.meta.url));
const DEFAULT_AVATAR_DIR = path.resolve(MODULE_DIR, '../../../uploads/avatars');

const EXPORT_COOLDOWN_MS = 24 * 60 * 60 * 1000; // 24 hours
const EXPORT_LINK_TTL_DAYS = 7;
const ACCOUNT_DELETION_GRACE_DAYS = 30;

const ICALENDAR_CATALOG_ENTRY = Object.freeze({
  provider: 'icalendar',
  name: 'iCalendar (.ics) Read-Only Feed',
  auth_type: 'feed_url',
  permissions_summary:
    'Permissions: Read-only export of confirmed study sessions and exam dates. Cannot modify external calendars.',
  description:
    'Generates a private read-only calendar feed URL for confirmed study sessions and exams.',
});

const MIME_TO_EXTENSION = Object.freeze({
  'image/png': 'png',
  'image/jpeg': 'jpg',
  'image/webp': 'webp',
});

function safeParseJson(value, fallback) {
  if (value === null || value === undefined) return fallback;
  if (typeof value === 'object') return value;
  if (typeof value === 'string') {
    try {
      return JSON.parse(value);
    } catch {
      return fallback;
    }
  }
  return fallback;
}

function toIsoTimestamp(value) {
  if (!value) return null;
  if (value instanceof Date) return value.toISOString();
  const parsed = new Date(value);
  return Number.isNaN(parsed.getTime()) ? String(value) : parsed.toISOString();
}

function formatCurrentUser(row) {
  return {
    id: row.id,
    name: row.name,
    full_name: row.name,
    email: row.email,
    role: String(row.role || ROLES.STUDENT).toUpperCase(),
    accountStatus: row.account_status || ACCOUNT_STATUSES.ACTIVE,
    emailVerified: Boolean(row.email_verified_at),
    email_verified_at: toIsoTimestamp(row.email_verified_at),
    onboardingCompleted: Boolean(row.onboarding_completed_at),
    onboarding_completed_at: toIsoTimestamp(row.onboarding_completed_at),
    timezone: row.timezone || 'UTC',
    avatar_url: row.avatar_url ?? null,
    plan_tier: row.plan_tier || 'Free',
    created_at: toIsoTimestamp(row.created_at),
  };
}

function formatProfile(row) {
  return {
    id: row.id,
    account_code: `STU-${String(row.id).padStart(5, '0')}`,
    full_name: row.name,
    name: row.name,
    email: row.email,
    email_verified: Boolean(row.email_verified_at),
    email_verified_at: toIsoTimestamp(row.email_verified_at),
    academic_program: row.program ?? '',
    program: row.program ?? '',
    institution: row.institution ?? '',
    education_level: row.education_level ?? null,
    semester: row.semester ?? null,
    academic_period: row.academic_period ?? null,
    timezone: row.timezone || 'UTC',
    avatar_url: row.avatar_url ?? null,
    plan_tier: row.plan_tier || 'Free',
    auth_provider: 'Email & Password',
    onboardingCompleted: Boolean(row.onboarding_completed_at),
    created_at: toIsoTimestamp(row.created_at),
    capabilities: {
      avatar_upload: true,
    },
  };
}

function formatPreferences(row) {
  const dailyMinutes = Number(row.daily_study_goal_minutes ?? 180);
  const dailyCapacityHours = Number((dailyMinutes / 60).toFixed(1));
  const weeklyHours =
    row.weekly_study_goal_hours !== null && row.weekly_study_goal_hours !== undefined
      ? Number(row.weekly_study_goal_hours)
      : null;

  return {
    daily_capacity_hours: dailyCapacityHours,
    daily_study_goal_minutes: dailyMinutes,
    weekly_study_goal_hours: weeklyHours,
    preferred_session_minutes: Number(row.preferred_session_minutes ?? 60),
    break_duration_minutes: Number(row.break_duration_minutes ?? 10),
    break_reminders_enabled:
      row.break_reminders_enabled === undefined || row.break_reminders_enabled === null
        ? true
        : Boolean(row.break_reminders_enabled),
    default_horizon_days: Number(row.default_horizon_days ?? 14),
    scheduling_priority: row.scheduling_priority || 'balanced',
    timezone: row.timezone || 'UTC',
    subject_study_preferences: safeParseJson(row.subject_study_preferences_json, {}),
    notification_preferences: safeParseJson(row.notification_preferences_json, null),
  };
}

function formatPrivacyConsents(row) {
  const raw = safeParseJson(row?.privacy_consents_json, null);
  return {
    ai_personalization:
      raw && typeof raw.ai_personalization === 'boolean' ? raw.ai_personalization : true,
    product_telemetry:
      raw && typeof raw.product_telemetry === 'boolean' ? raw.product_telemetry : false,
  };
}

function formatExportRequest(row) {
  if (!row) return null;
  return {
    request_id: `EXP-${row.id}`,
    id: row.id,
    format: row.format === 'csv' ? 'csv' : 'json',
    status: row.status || 'queued',
    requested_at: toIsoTimestamp(row.requested_at),
    completed_at: toIsoTimestamp(row.completed_at),
    expires_at: toIsoTimestamp(row.expires_at),
  };
}

function formatDeletionRequest(row) {
  if (!row) return null;
  return {
    request_id: `DEL-${row.id}`,
    id: row.id,
    status: row.status || 'scheduled',
    requested_at: toIsoTimestamp(row.requested_at),
    scheduled_for: toIsoTimestamp(row.scheduled_for),
    deleted_immediately: row.status === 'completed',
  };
}

function formatIcalendarIntegration(record, feedUrl = null) {
  const isConnected = record && record.status === 'connected';
  return {
    provider: ICALENDAR_CATALOG_ENTRY.provider,
    name: ICALENDAR_CATALOG_ENTRY.name,
    status: isConnected ? 'connected' : 'not_connected',
    connected: Boolean(isConnected),
    auth_type: ICALENDAR_CATALOG_ENTRY.auth_type,
    account_label: isConnected ? record.account_label || 'Private iCalendar Feed' : '',
    permissions_summary:
      record?.permissions_summary || ICALENDAR_CATALOG_ENTRY.permissions_summary,
    description: ICALENDAR_CATALOG_ENTRY.description,
    feed_url: feedUrl,
    connected_at: isConnected ? toIsoTimestamp(record.connected_at) : null,
    last_synced_at: isConnected ? toIsoTimestamp(record.last_synced_at) : null,
  };
}

/**
 * Default filesystem avatar storage writing validated image buffers into `Server/uploads/avatars/`.
 */
export const defaultAvatarStorage = {
  async save({ userId, buffer, mimeType }) {
    const ext = MIME_TO_EXTENSION[String(mimeType).toLowerCase()];
    if (!ext) {
      throw ApiError.badRequest(
        'Unsupported image format. Please choose a PNG, JPG, or WebP file.',
        { avatar: 'Unsupported image format.' },
        ERROR_CODES.VALIDATION_ERROR
      );
    }
    await fs.mkdir(DEFAULT_AVATAR_DIR, { recursive: true });
    const filename = `user-${userId}-${crypto.randomBytes(12).toString('hex')}.${ext}`;
    const fullPath = path.join(DEFAULT_AVATAR_DIR, filename);
    await fs.writeFile(fullPath, buffer);
    return `/uploads/avatars/${filename}`;
  },
};

/**
 * Factory creating the Student Profile, Preferences, Connected Services, and Data Privacy
 * service with injectable dependencies for clean automated testing.
 */
export function createUserService({
  repository = defaultUserRepository,
  transactionRunner = withTransaction,
  avatarStorage = defaultAvatarStorage,
  getNow = () => new Date(),
  appBaseUrl = () => env.appUrl || 'http://localhost:5000',
} = {}) {
  async function requireAuthenticatedUser(userId, connection = null) {
    if (!userId) {
      throw ApiError.unauthorized('Authentication is required.', ERROR_CODES.UNAUTHORIZED);
    }
    const row = await repository.findById(userId, connection);
    if (!row) {
      throw ApiError.unauthorized(
        'Authenticated user account could not be found.',
        ERROR_CODES.UNAUTHORIZED
      );
    }
    return row;
  }

  return {
    repository,

    /**
     * GET /api/v1/users/me
     */
    async getCurrentUser(userId) {
      const row = await requireAuthenticatedUser(userId);
      return formatCurrentUser(row);
    },

    /**
     * GET /api/v1/users/me/profile
     */
    async getProfile(userId) {
      const row = await requireAuthenticatedUser(userId);
      return formatProfile(row);
    },

    /**
     * PUT /api/v1/users/me/profile and PATCH /api/v1/users/me
     * Supports partial updates, rejects privileged account fields with 403 FORBIDDEN,
     * and atomically updates `users` + `user_profiles` inside a transaction.
     */
    async updateProfile(userId, payload = {}) {
      const privileged = Array.isArray(payload?.attemptedPrivilegedFields)
        ? payload.attemptedPrivilegedFields
        : [];
      if (privileged.length > 0) {
        throw ApiError.forbidden(
          'You are not authorized to modify privileged account fields through profile settings.',
          ERROR_CODES.FORBIDDEN
        );
      }

      const fields = payload?.fields || payload || {};

      return transactionRunner(async (connection) => {
        const current = await requireAuthenticatedUser(userId, connection);

        let emailChanged = false;
        if (fields.email !== undefined) {
          const normalizedIncoming = fields.email.toLowerCase();
          const currentEmail = String(current.email || '').toLowerCase();
          if (normalizedIncoming !== currentEmail) {
            const existing = await repository.findByEmailExcludingUser(
              normalizedIncoming,
              userId,
              connection
            );
            if (existing) {
              throw ApiError.conflict(
                'An account with this email address already exists.',
                ERROR_CODES.EMAIL_ALREADY_EXISTS
              );
            }
            emailChanged = true;
          }
        }

        await repository.ensureUserProfile(userId, connection);

        if (
          fields.name !== undefined ||
          fields.email !== undefined ||
          fields.timezone !== undefined
        ) {
          await repository.updateUserRecord(
            userId,
            {
              name: fields.name,
              email: fields.email,
              emailChanged,
              timezone: fields.timezone,
            },
            connection
          );
        }

        await repository.updateProfileRecord(userId, fields, connection);

        const refreshed = await requireAuthenticatedUser(userId, connection);
        return formatProfile(refreshed);
      });
    },

    /**
     * GET /api/v1/users/me/preferences
     */
    async getPreferences(userId) {
      const row = await requireAuthenticatedUser(userId);
      return formatPreferences(row);
    },

    /**
     * PATCH /api/v1/users/me/preferences
     * Supports partial updates preserving existing preferences and validating merged
     * cross-field constraints inside a transaction.
     */
    async updatePreferences(userId, payload = {}) {
      const privileged = Array.isArray(payload?.attemptedPrivilegedFields)
        ? payload.attemptedPrivilegedFields
        : [];
      if (privileged.length > 0) {
        throw ApiError.forbidden(
          'You are not authorized to modify privileged account fields through preferences.',
          ERROR_CODES.FORBIDDEN
        );
      }

      const fields = payload?.fields || payload || {};

      return transactionRunner(async (connection) => {
        const current = await requireAuthenticatedUser(userId, connection);

        const mergedDailyMinutes =
          fields.daily_study_goal_minutes ?? Number(current.daily_study_goal_minutes ?? 180);
        const mergedSessionMinutes =
          fields.preferred_session_minutes ?? Number(current.preferred_session_minutes ?? 60);

        if (mergedSessionMinutes > mergedDailyMinutes) {
          throw ApiError.badRequest(
            'Preferred session length cannot exceed your daily study capacity.',
            {
              preferred_session_minutes:
                'Preferred session length cannot exceed your daily study capacity.',
            },
            ERROR_CODES.VALIDATION_ERROR
          );
        }

        await repository.ensureUserProfile(userId, connection);
        await repository.updatePreferencesRecord(userId, fields, connection);

        if (fields.timezone !== undefined) {
          await repository.updateUserRecord(userId, { timezone: fields.timezone }, connection);
        }

        const refreshed = await requireAuthenticatedUser(userId, connection);
        return formatPreferences(refreshed);
      });
    },

    /**
     * POST /api/v1/users/me/avatar
     * Supports validated binary image uploads (PNG/JPEG/WebP <= 2 MB) or safe HTTPS avatar URLs.
     */
    async uploadAvatar(userId, avatarInput) {
      if (!avatarInput) {
        throw ApiError.badRequest(
          'Please provide a PNG, JPG, or WebP avatar image (max 2 MB).',
          { avatar: 'Avatar image or safe avatar_url is required.' },
          ERROR_CODES.VALIDATION_ERROR
        );
      }

      let resolvedUrl = null;

      if (avatarInput.buffer) {
        const mimeType = String(avatarInput.mimeType || '').toLowerCase();
        if (!ALLOWED_AVATAR_MIME_TYPES.includes(mimeType)) {
          throw ApiError.badRequest(
            'Unsupported image format. Please choose a PNG, JPG, or WebP file.',
            { avatar: 'Unsupported image format.' },
            ERROR_CODES.VALIDATION_ERROR
          );
        }
        if (avatarInput.buffer.length <= 0 || avatarInput.buffer.length > MAX_AVATAR_SIZE_BYTES) {
          throw new ApiError(
            HTTP_STATUS.PAYLOAD_TOO_LARGE,
            'Image file must be 2 MB or smaller.',
            { code: ERROR_CODES.PAYLOAD_TOO_LARGE }
          );
        }
        if (!hasValidImageMagicBytes(avatarInput.buffer, mimeType)) {
          throw ApiError.badRequest(
            'Uploaded file content does not match a valid PNG, JPEG, or WebP image.',
            { avatar: 'Invalid image file signature.' },
            ERROR_CODES.VALIDATION_ERROR
          );
        }

        await requireAuthenticatedUser(userId);
        resolvedUrl = await avatarStorage.save({
          userId,
          buffer: avatarInput.buffer,
          mimeType,
        });
      } else if (typeof avatarInput.avatarUrl === 'string') {
        if (!isSafeAvatarUrl(avatarInput.avatarUrl)) {
          throw ApiError.badRequest(
            'Avatar URL must be a valid HTTPS URL (max 512 characters).',
            { avatar_url: 'Invalid or unsafe avatar URL.' },
            ERROR_CODES.VALIDATION_ERROR
          );
        }
        resolvedUrl = avatarInput.avatarUrl.trim();
      } else {
        throw ApiError.badRequest(
          'Please provide a valid avatar image.',
          { avatar: 'Avatar image is required.' },
          ERROR_CODES.VALIDATION_ERROR
        );
      }

      return transactionRunner(async (connection) => {
        await requireAuthenticatedUser(userId, connection);
        await repository.ensureUserProfile(userId, connection);
        await repository.updateAvatarUrl(userId, resolvedUrl, connection);
        return { avatar_url: resolvedUrl };
      });
    },

    /**
     * DELETE /api/v1/users/me/avatar
     */
    async deleteAvatar(userId) {
      await transactionRunner(async (connection) => {
        await requireAuthenticatedUser(userId, connection);
        await repository.ensureUserProfile(userId, connection);
        await repository.updateAvatarUrl(userId, null, connection);
      });
    },

    // --- Connected Services (strictly limited to genuinely supported `icalendar` feed) ---

    /**
     * GET /api/v1/integrations
     */
    async listIntegrations(userId) {
      await requireAuthenticatedUser(userId);
      const records = await repository.findIntegrationsByUserId(userId);
      const icalRecord = records.find((r) => r.provider === 'icalendar') || null;

      return {
        integrations: [formatIcalendarIntegration(icalRecord, null)],
        capabilities: {
          icalendar: true,
        },
      };
    },

    /**
     * POST /api/v1/integrations/:provider/connect
     */
    async connectIntegration(userId, provider) {
      const normalizedProvider = String(provider || '').trim().toLowerCase();
      if (!SUPPORTED_INTEGRATION_PROVIDERS.has(normalizedProvider)) {
        throw ApiError.badRequest(
          `Integration "${normalizedProvider}" is not available in this release. Only the iCalendar (.ics) read-only feed is currently supported.`,
          { provider: 'Unsupported integration provider.' },
          ERROR_CODES.BAD_REQUEST
        );
      }

      const now = getNow();
      return transactionRunner(async (connection) => {
        const user = await requireAuthenticatedUser(userId, connection);
        const existing = await repository.findIntegrationByProvider(
          userId,
          normalizedProvider,
          connection
        );

        if (existing && existing.status === 'connected') {
          throw ApiError.conflict(
            'iCalendar (.ics) read-only feed is already connected.',
            ERROR_CODES.INTEGRATION_ALREADY_CONNECTED
          );
        }

        const { rawToken: rawFeedToken, tokenHash: feedTokenHash } = generateOpaqueToken(32);
        const base = String(appBaseUrl()).replace(/\/+$/, '');
        const feedUrl = `${base}${env.apiPrefix}/calendar/feed/${rawFeedToken}.ics`;

        const saved = await repository.upsertIntegrationConnection(
          userId,
          {
            provider: normalizedProvider,
            feedTokenHash,
            accountLabel: `${user.email} (.ics feed)`,
            permissionsSummary: ICALENDAR_CATALOG_ENTRY.permissions_summary,
            connectedAt: now,
          },
          connection
        );

        return {
          integration: formatIcalendarIntegration(saved, feedUrl),
        };
      });
    },

    /**
     * DELETE /api/v1/integrations/:provider
     */
    async disconnectIntegration(userId, provider) {
      const normalizedProvider = String(provider || '').trim().toLowerCase();
      if (!SUPPORTED_INTEGRATION_PROVIDERS.has(normalizedProvider)) {
        throw ApiError.badRequest(
          `Integration "${normalizedProvider}" is not supported.`,
          { provider: 'Unsupported integration provider.' },
          ERROR_CODES.BAD_REQUEST
        );
      }

      const now = getNow();
      await transactionRunner(async (connection) => {
        await requireAuthenticatedUser(userId, connection);
        const affected = await repository.disconnectIntegration(
          userId,
          normalizedProvider,
          { revokedAt: now },
          connection
        );
        if (!affected) {
          throw ApiError.notFound(
            'No active integration connection was found for this provider.',
            ERROR_CODES.RESOURCE_NOT_FOUND
          );
        }
      });
    },

    // --- Data Privacy (Exports, Consents, Account Deletion) ---

    /**
     * GET /api/v1/privacy/status
     */
    async getPrivacyStatus(userId) {
      const row = await requireAuthenticatedUser(userId);
      const [latestExport, activeDeletion] = await Promise.all([
        repository.findLatestDataExport(userId),
        repository.findActiveDeletionRequest(userId),
      ]);

      let nextExportAvailableAt = null;
      if (latestExport?.requested_at) {
        const requestedMs = new Date(latestExport.requested_at).getTime();
        if (!Number.isNaN(requestedMs) && requestedMs + EXPORT_COOLDOWN_MS > getNow().getTime()) {
          nextExportAvailableAt = new Date(requestedMs + EXPORT_COOLDOWN_MS).toISOString();
        }
      }

      return {
        verified_email: row.email,
        email_verified: Boolean(row.email_verified_at),
        latest_export: formatExportRequest(latestExport),
        deletion_request: formatDeletionRequest(activeDeletion),
        next_export_available_at: nextExportAvailableAt,
        consents: formatPrivacyConsents(row),
        capabilities: {
          data_export: true,
          account_deletion: true,
          require_password_for_deletion: true,
        },
      };
    },

    /**
     * POST /api/v1/privacy/exports
     */
    async requestDataExport(userId, { format = 'json' } = {}) {
      const now = getNow();
      return transactionRunner(async (connection) => {
        await requireAuthenticatedUser(userId, connection);
        const latest = await repository.findLatestDataExport(userId, connection);

        if (latest && (latest.status === 'queued' || latest.status === 'processing')) {
          throw ApiError.conflict(
            'A data export request is already in progress for your account.',
            ERROR_CODES.EXPORT_IN_PROGRESS
          );
        }

        if (latest?.requested_at) {
          const requestedMs = new Date(latest.requested_at).getTime();
          if (!Number.isNaN(requestedMs) && now.getTime() - requestedMs < EXPORT_COOLDOWN_MS) {
            throw new ApiError(
              HTTP_STATUS.TOO_MANY_REQUESTS,
              'You can request a new data export once every 24 hours.',
              { code: ERROR_CODES.EXPORT_COOLDOWN_ACTIVE }
            );
          }
        }

        const created = await repository.createDataExportRequest(
          userId,
          {
            format: format === 'csv' ? 'csv' : 'json',
            status: 'queued',
            requestedAt: now,
            expiresAt: addDays(now, EXPORT_LINK_TTL_DAYS),
          },
          connection
        );

        return {
          export_request: formatExportRequest(created),
        };
      });
    },

    /**
     * PUT /api/v1/privacy/consents
     */
    async updatePrivacyConsents(userId, consents) {
      const normalized = {
        ai_personalization: Boolean(consents.ai_personalization),
        product_telemetry: Boolean(consents.product_telemetry),
      };

      return transactionRunner(async (connection) => {
        await requireAuthenticatedUser(userId, connection);
        await repository.ensureUserProfile(userId, connection);
        await repository.updatePrivacyConsents(userId, normalized, connection);
        return { consents: normalized };
      });
    },

    /**
     * POST /api/v1/privacy/deletion-requests & POST /api/v1/users/me/deletion-request
     * Verifies current password before scheduling account deletion, marks account
     * `DELETION_PENDING`, and revokes all active sessions atomically inside a transaction.
     */
    async requestAccountDeletion(userId, payload) {
      const now = getNow();
      return transactionRunner(async (connection) => {
        const creds = await repository.findAuthCredentialsById(userId, connection);
        if (!creds) {
          throw ApiError.unauthorized(
            'Authenticated user account could not be found.',
            ERROR_CODES.UNAUTHORIZED
          );
        }

        const passwordMatches = await comparePassword(
          payload.current_password,
          creds.password_hash
        );
        if (!passwordMatches) {
          throw ApiError.unauthorized(
            'The current password you entered is incorrect.',
            ERROR_CODES.INVALID_CURRENT_PASSWORD
          );
        }

        const existing = await repository.findActiveDeletionRequest(userId, connection);
        if (existing || creds.account_status === ACCOUNT_STATUSES.DELETION_PENDING) {
          throw ApiError.conflict(
            'An account deletion request is already scheduled for your account.',
            ERROR_CODES.DELETION_ALREADY_PENDING
          );
        }

        const scheduledFor = addDays(now, ACCOUNT_DELETION_GRACE_DAYS);
        const created = await repository.createDeletionRequest(
          userId,
          {
            status: 'scheduled',
            reason: payload.reason ?? null,
            requestedAt: now,
            scheduledFor,
          },
          connection
        );

        await repository.markAccountDeletionPending(userId, connection);
        await repository.revokeAllUserSessions(userId, connection);

        return {
          deletion_request: formatDeletionRequest(created),
        };
      });
    },
  };
}

export const userService = createUserService();

export default userService;
