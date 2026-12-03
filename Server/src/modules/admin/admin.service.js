import { env } from '../../config/environment.js';
import { ERROR_CODES } from '../../constants/errorCodes.js';
import { ACCOUNT_STATUSES, ROLES } from '../../constants/roles.js';
import { withTransaction } from '../../database/connection.js';
import { emailProvider as defaultEmailProvider } from '../../providers/email/emailProvider.js';
import { paymentProvider as defaultPaymentProvider } from '../../providers/payment/configuredPaymentProvider.js';
import { ApiError } from '../../utils/ApiError.js';
import { addDays } from '../../utils/dateUtils.js';
import { comparePassword } from '../../utils/passwordUtils.js';
import {
  hashToken,
  signAccessToken,
  signRefreshToken,
  verifyAccessToken,
} from '../../utils/tokenUtils.js';
import { adminRepository as defaultAdminRepository } from './admin.repository.js';
import { ALLOWED_SYSTEM_SETTING_KEYS } from './admin.validation.js';
import { createAdminAIUsageService } from './aiUsage.service.js';
import { createAuditLogService } from './auditLog.service.js';
import { createPlanManagementService } from './planManagement.service.js';
import { createUserManagementService } from './userManagement.service.js';

const DEFAULT_SYSTEM_SETTINGS = Object.freeze({
  platform_name: 'Smart AI Study Planner',
  support_email: 'support@smartstudyplanner.edu',
  system_timezone: 'UTC',
  maintenance_mode: 'Disabled',
  ai_plan_generation_enabled: true,
  ai_study_assistant_enabled: true,
  public_registration_enabled: true,
  ai_timeout_ms: 25000,
  audit_retention_days: 365,
  admin_mfa_policy: 'Enforced',
});

function safeParseJson(raw, fallback = null) {
  if (!raw) return fallback;
  if (typeof raw === 'object') return raw;
  try {
    return JSON.parse(String(raw));
  } catch {
    return fallback;
  }
}

function toIso(value) {
  if (!value) return null;
  const dt = value instanceof Date ? value : new Date(value);
  return Number.isNaN(dt.getTime()) ? null : dt.toISOString();
}

function serializeAdminIdentity(userRow) {
  return {
    id: Number(userRow.id),
    name: userRow.name,
    full_name: userRow.name,
    email: userRow.email,
    role: String(userRow.role).toUpperCase(),
    account_status: String(userRow.account_status).toUpperCase(),
    email_verified: Boolean(userRow.email_verified_at),
    timezone: userRow.timezone || 'UTC',
  };
}

function serializePaymentEvent(row) {
  if (!row) return null;
  const amountMajor = Number(row.amount ?? 0);
  return {
    id: Number(row.id),
    transaction_id: row.provider_transaction_id || String(row.id),
    subscription_id: Number(row.subscription_id),
    user_id: Number(row.user_id),
    provider: row.provider,
    checkout_session_id: row.checkout_session_id || null,
    plan_code: row.plan_code || null,
    plan_name: row.plan_name || 'Premium',
    subscription_status: String(row.subscription_status || 'FREE').toUpperCase(),
    amount: amountMajor,
    amount_cents: Math.round(amountMajor * 100),
    currency: String(row.currency || 'USD').toUpperCase(),
    status: String(row.status || 'PENDING').toUpperCase(),
    payment_status: String(row.status || 'PENDING').toUpperCase(),
    invoice_number: row.invoice_number || null,
    receipt_url: row.receipt_url || null,
    failure_reason: row.failure_reason || null,
    card_brand: row.card_brand || null,
    card_last4: row.card_last4 || null,
    paid_at: toIso(row.paid_at),
    created_at: toIso(row.created_at),
  };
}

function serializeSupportTicket(row) {
  if (!row) return null;
  const notes = safeParseJson(row.triage_notes_json, []);
  return {
    id: Number(row.id),
    ticket_id: `SUP-${row.id}`,
    user_id: row.user_id !== null && row.user_id !== undefined ? Number(row.user_id) : null,
    full_name: row.full_name,
    email: row.email,
    category: row.category,
    subject: row.subject,
    message: row.message,
    status: String(row.status || 'OPEN').toUpperCase(),
    assigned_admin_id:
      row.assigned_admin_id !== null && row.assigned_admin_id !== undefined
        ? Number(row.assigned_admin_id)
        : null,
    assigned_to: row.assigned_to || null,
    internal_note: row.internal_note || '',
    notes: Array.isArray(notes) ? notes : [],
    created_at: toIso(row.created_at),
    updated_at: toIso(row.updated_at),
  };
}

/**
 * Factory creating the Administration Console facade service (FR-ADMIN-01..04, BR-15).
 * Strictly enforces server-side ADMIN role verification, least-privilege outputs,
 * immutable audit trails, and zero hardcoded credentials.
 */
export function createAdminService({
  repository = defaultAdminRepository,
  paymentProvider = defaultPaymentProvider,
  emailProvider = defaultEmailProvider,
  transactionRunner = withTransaction,
  nowProvider = () => new Date(),
  jwtConfig = null,
  aiConfig = env.ai,
} = {}) {
  const auditLogs = createAuditLogService({ repository });
  const users = createUserManagementService({
    repository,
    auditService: auditLogs,
    transactionRunner,
    nowProvider,
  });
  const plans = createPlanManagementService({
    repository,
    auditService: auditLogs,
    transactionRunner,
    nowProvider,
  });
  const aiUsage = createAdminAIUsageService({ repository, nowProvider, aiConfig });

  function getJwtSecrets() {
    return {
      accessSecret: jwtConfig?.accessSecret || process.env.JWT_SECRET || env.jwt.accessSecret,
      refreshSecret:
        jwtConfig?.refreshSecret ||
        process.env.JWT_REFRESH_SECRET ||
        env.jwt.refreshSecret ||
        process.env.JWT_SECRET ||
        env.jwt.accessSecret,
      accessExpiresIn: jwtConfig?.accessExpiresIn || env.jwt.accessExpiresIn || '15m',
      refreshExpiresIn: jwtConfig?.refreshExpiresIn || env.jwt.refreshExpiresIn || '7d',
    };
  }

  return {
    repository,
    users,
    plans,
    aiUsage,
    auditLogs,

    /**
     * POST /api/v1/admin/auth/login
     * Isolated admin sign-in (never permits public admin registration or student role login).
     */
    async login(payload = {}, requestMeta = {}) {
      const email = String(payload.email || '').trim().toLowerCase();
      const password = String(payload.password || '');

      const userRow = await repository.findUserForAdminLogin(email);
      if (!userRow || !userRow.password_hash) {
        throw ApiError.unauthorized('Invalid administrator email or password.', ERROR_CODES.INVALID_CREDENTIALS);
      }

      const passwordMatches = await comparePassword(password, userRow.password_hash);
      if (!passwordMatches) {
        throw ApiError.unauthorized('Invalid administrator email or password.', ERROR_CODES.INVALID_CREDENTIALS);
      }

      // Strictly reject non-ADMIN accounts even if password is valid (never trust client flags!)
      if (String(userRow.role || '').toUpperCase() !== ROLES.ADMIN) {
        throw ApiError.forbidden(
          'This account does not have administrator privileges. Use Student Sign In to access the learner workspace.',
          ERROR_CODES.ADMIN_ACCESS_DENIED
        );
      }

      if (userRow.account_status === ACCOUNT_STATUSES.SUSPENDED) {
        throw ApiError.forbidden(
          'This administrator account is suspended.',
          ERROR_CODES.ACCOUNT_SUSPENDED
        );
      }
      if (userRow.account_status !== ACCOUNT_STATUSES.ACTIVE) {
        throw ApiError.forbidden(
          'Administrator account is not active.',
          ERROR_CODES.ADMIN_ACCESS_DENIED
        );
      }

      const secrets = getJwtSecrets();
      if (!secrets.accessSecret) {
        throw ApiError.internal('Authentication signing secret is not configured.');
      }

      const now = nowProvider();
      const accessToken = signAccessToken(
        { sub: Number(userRow.id), email: userRow.email, role: ROLES.ADMIN },
        secrets.accessSecret,
        secrets.accessExpiresIn
      );
      const { token: refreshToken } = signRefreshToken(
        { sub: Number(userRow.id), role: ROLES.ADMIN },
        secrets.refreshSecret,
        secrets.refreshExpiresIn
      );

      await repository.createAdminSession({
        userId: Number(userRow.id),
        tokenHash: hashToken(refreshToken),
        userAgent: requestMeta.userAgent ? String(requestMeta.userAgent).slice(0, 255) : null,
        ipAddress: requestMeta.ipAddress ? String(requestMeta.ipAddress).slice(0, 45) : null,
        expiresAt: addDays(now, 7),
      });

      await auditLogs.recordAuditEvent({
        adminUserId: Number(userRow.id),
        action: 'ADMIN_LOGIN',
        targetType: 'admin_session',
        targetId: String(userRow.id),
        reason: 'Administrator authenticated via isolated admin sign-in.',
        metadata: {
          ip_address: requestMeta.ipAddress || null,
        },
      });

      return {
        mfaRequired: false,
        user: serializeAdminIdentity(userRow),
        accessToken,
        refreshToken,
      };
    },

    /**
     * POST /api/v1/admin/auth/mfa/verify
     * Verifies a signed short-lived admin MFA challenge token when MFA challenges are issued.
     */
    async verifyMfa(payload = {}) {
      const secrets = getJwtSecrets();
      let decoded;
      try {
        decoded = verifyAccessToken(payload.challengeToken, secrets.accessSecret);
      } catch {
        throw ApiError.unauthorized(
          'MFA challenge token is invalid or expired.',
          ERROR_CODES.INVALID_MFA_CODE
        );
      }

      if (decoded?.purpose !== 'admin_mfa' || String(decoded?.role || '').toUpperCase() !== ROLES.ADMIN) {
        throw ApiError.unauthorized('Invalid MFA challenge token.', ERROR_CODES.INVALID_MFA_CODE);
      }

      // Challenge code must match verified challenge expectation (never accepts arbitrary codes)
      if (!decoded.expectedCodeHash || hashToken(payload.code) !== decoded.expectedCodeHash) {
        throw ApiError.unauthorized('Invalid verification code.', ERROR_CODES.INVALID_MFA_CODE);
      }

      const adminRow = await repository.findAdminById(Number(decoded.sub));
      if (
        !adminRow ||
        String(adminRow.role).toUpperCase() !== ROLES.ADMIN ||
        adminRow.account_status !== ACCOUNT_STATUSES.ACTIVE
      ) {
        throw ApiError.forbidden('Administrator access denied.', ERROR_CODES.ADMIN_ACCESS_DENIED);
      }

      const accessToken = signAccessToken(
        { sub: Number(adminRow.id), email: adminRow.email, role: ROLES.ADMIN },
        secrets.accessSecret,
        secrets.accessExpiresIn
      );

      return {
        user: serializeAdminIdentity(adminRow),
        accessToken,
      };
    },

    /**
     * GET /api/v1/admin/auth/me
     * Re-verifies administrator role & active status directly against DB (never trusts client claims).
     */
    async getCurrentAdmin(authUser) {
      const adminRow = await repository.findAdminById(Number(authUser.id));
      if (
        !adminRow ||
        String(adminRow.role).toUpperCase() !== ROLES.ADMIN ||
        adminRow.account_status !== ACCOUNT_STATUSES.ACTIVE
      ) {
        throw ApiError.forbidden(
          'Administrator privileges are required to access this resource.',
          ERROR_CODES.ADMIN_ACCESS_DENIED
        );
      }
      return {
        user: serializeAdminIdentity(adminRow),
      };
    },

    /**
     * GET /api/v1/admin/dashboard/overview?range=7d|30d|90d
     * Aggregated, PII-free platform operational KPIs derived strictly from stored records.
     */
    async getDashboardOverview(query = {}) {
      const range = ['7d', '30d', '90d'].includes(query.range) ? query.range : '7d';
      const days = range === '90d' ? 90 : range === '30d' ? 30 : 7;
      const now = nowProvider();
      const fromUtc = addDays(now, -days);

      const metrics = await repository.getDashboardOverviewMetrics({ fromUtc, nowUtc: now });

      const totalAi = Number(metrics.ai.total_ai_requests || 0);
      const failedAi = Number(metrics.ai.failed_ai_requests || 0);
      const aiErrorRate = totalAi > 0 ? Math.round((failedAi / totalAi) * 1000) / 10 : 0;

      const paidCount = Number(metrics.revenue.paid_count || 0);
      const verifiedRevenueMajor = Number(metrics.revenue.verified_revenue_major || 0);

      return {
        range,
        from: fromUtc.toISOString(),
        to: now.toISOString(),
        kpis: {
          total_users: Number(metrics.users.total_users || 0),
          active_users: Number(metrics.users.active_users || 0),
          suspended_users: Number(metrics.users.suspended_users || 0),
          new_users_in_range: Number(metrics.users.new_users_in_range || 0),
          active_premium_subscriptions: Number(metrics.subscriptions.active_premium_subscriptions || 0),
          past_due_subscriptions: Number(metrics.subscriptions.past_due_subscriptions || 0),
          verified_revenue_cents: Math.round(verifiedRevenueMajor * 100),
          verified_revenue_currency: 'USD',
          ledger_verified: paidCount > 0,
          paid_transactions_in_range: paidCount,
          failed_payments_in_range: Number(metrics.revenue.failed_payments || 0),
          ai_requests_in_range: totalAi,
          ai_error_rate_percent: aiErrorRate,
          ai_avg_latency_ms: Math.round(Number(metrics.ai.avg_latency_ms || 0)),
          open_support_requests: Number(metrics.support.open_requests || 0),
          in_progress_support_requests: Number(metrics.support.in_progress_requests || 0),
        },
        recent_audit_events: metrics.recentAudit.map((row) => ({
          id: Number(row.id),
          administrator: row.admin_name || 'Administrator',
          action: row.action,
          target_type: row.target_type,
          target_id: String(row.target_id),
          created_at: toIso(row.created_at),
        })),
      };
    },

    // --- Subscriptions & Payments Visibility + Provider-Verified Reconciliation ---
    async listSubscriptionEvents(query = {}) {
      const result = await repository.listSubscriptionPaymentEvents({
        page: query.page ?? 1,
        limit: query.limit ?? 10,
        search: query.search || '',
        paymentStatus: query.paymentStatus || '',
        provider: query.provider || '',
      });
      const events = result.rows.map(serializePaymentEvent);
      const totalPages = result.total > 0 ? Math.ceil(result.total / result.limit) : 1;

      return {
        events,
        summary: {
          paid_count: Number(result.summary.paid_count || 0),
          pending_count: Number(result.summary.pending_count || 0),
          failed_count: Number(result.summary.failed_count || 0),
          refunded_count: Number(result.summary.refunded_count || 0),
        },
        pagination: {
          page: result.page,
          page_size: result.limit,
          total_items: result.total,
          total_pages: totalPages,
        },
      };
    },

    async getPaymentEvent(transactionId) {
      const row = await repository.findPaymentEventById(transactionId);
      if (!row) {
        throw ApiError.notFound('Payment transaction record was not found.');
      }
      return {
        event: serializePaymentEvent(row),
      };
    },

    async reconcilePayment(adminUserId, transactionId, payload = {}) {
      const row = await repository.findPaymentEventById(transactionId);
      if (!row) {
        throw ApiError.notFound('Payment transaction record was not found.');
      }

      // Never allow fake/manual overrides: require configured payment provider verification
      if (typeof paymentProvider?.isConfigured !== 'function' || !paymentProvider.isConfigured()) {
        throw ApiError.serviceUnavailable(
          'Payment provider credentials are not configured; server-verified reconciliation cannot run.',
          ERROR_CODES.PAYMENT_PROVIDER_ERROR
        );
      }

      const remote = await paymentProvider.retrieveCheckoutSession(
        row.checkout_session_id || row.provider_transaction_id
      );

      const auditEntry = await auditLogs.recordAuditEvent({
        adminUserId,
        action: 'PAYMENT_RECONCILE_CHECKED',
        targetType: 'payment',
        targetId: String(row.id),
        reason: payload.audit_note,
        metadata: {
          provider: row.provider,
          local_status: row.status,
          provider_verified_status: remote?.status || 'unknown',
        },
      });

      return {
        message: 'Provider verification completed and recorded in the administrative audit log.',
        event: serializePaymentEvent(row),
        provider_status: remote?.status || 'unknown',
        audit_log_id: auditEntry?.id ?? null,
      };
    },

    // --- Support Requests Management ---
    async listSupportRequests(query = {}) {
      const result = await repository.listSupportRequests({
        page: query.page ?? 1,
        limit: query.limit ?? 10,
        search: query.search || '',
        status: query.status || '',
        category: query.category || '',
      });
      const requests = result.rows.map(serializeSupportTicket);
      const totalPages = result.total > 0 ? Math.ceil(result.total / result.limit) : 1;

      return {
        requests,
        summary: {
          open_count: Number(result.summary.open_count || 0),
          in_progress_count: Number(result.summary.in_progress_count || 0),
          resolved_count: Number(result.summary.resolved_count || 0),
        },
        pagination: {
          page: result.page,
          page_size: result.limit,
          total_items: result.total,
          total_pages: totalPages,
        },
      };
    },

    async getSupportRequest(ticketId) {
      const row = await repository.findSupportRequestById(Number(ticketId));
      if (!row) {
        throw ApiError.notFound('Support request was not found.');
      }
      return {
        request: serializeSupportTicket(row),
      };
    },

    async updateSupportRequest(adminUserId, ticketId, payload = {}) {
      const existing = await repository.findSupportRequestById(Number(ticketId));
      if (!existing) {
        throw ApiError.notFound('Support request was not found.');
      }

      const adminRow = await repository.findAdminById(adminUserId);
      const existingNotes = safeParseJson(existing.triage_notes_json, []);
      const nextNotes = Array.isArray(existingNotes) ? [...existingNotes] : [];

      if (payload.internal_note) {
        nextNotes.push({
          id: `note_${nowProvider().getTime()}`,
          admin_user_id: Number(adminUserId),
          author: adminRow?.name || 'Administrator',
          body: payload.internal_note,
          created_at: nowProvider().toISOString(),
        });
      }

      return transactionRunner(async (connection) => {
        const updated = await repository.updateSupportRequest(
          Number(ticketId),
          {
            status: payload.status,
            assignedAdminId: payload.assigned_admin_id,
            internalNote: payload.internal_note,
            triageNotesJson: payload.internal_note ? nextNotes : undefined,
          },
          connection
        );

        const auditEntry = await auditLogs.recordAuditEvent(
          {
            adminUserId,
            action: 'SUPPORT_REQUEST_UPDATED',
            targetType: 'support_request',
            targetId: String(ticketId),
            reason:
              payload.internal_note ||
              `Support request status updated from ${existing.status} to ${updated.status}.`,
            metadata: {
              previous_status: existing.status,
              new_status: updated.status,
              assigned_admin_id: updated.assigned_admin_id,
            },
          },
          connection
        );

        return {
          request: serializeSupportTicket(updated),
          audit_log_id: auditEntry?.id ?? null,
        };
      });
    },

    // --- Controlled Whitelisted System Settings ---
    async getSystemSettings() {
      const [rows, auditHistory] = await Promise.all([
        repository.listSystemSettings(),
        auditLogs.listAuditLogs({ page: 1, limit: 15, targetType: 'system_settings' }),
      ]);

      const settings = { ...DEFAULT_SYSTEM_SETTINGS };
      for (const row of rows) {
        if (ALLOWED_SYSTEM_SETTING_KEYS.includes(row.setting_key)) {
          settings[row.setting_key] = safeParseJson(row.value_json, row.value_json);
        }
      }

      const aiConfigured =
        Boolean(aiConfig?.provider) &&
        aiConfig.provider !== 'unconfigured' &&
        Boolean(aiConfig?.apiKey) &&
        !String(aiConfig.apiKey).startsWith('your_');
      const paymentConfigured =
        typeof paymentProvider?.isConfigured === 'function'
          ? Boolean(paymentProvider.isConfigured())
          : false;
      const emailConfigured =
        typeof emailProvider?.isConfigured === 'function'
          ? Boolean(emailProvider.isConfigured())
          : false;

      return {
        settings,
        // Read-only operational health status — NEVER exposes keys, hosts, passwords, or env vars!
        provider_health: [
          {
            id: 'ai',
            name: 'AI Provider',
            status: aiConfigured ? 'Operational' : 'Unconfigured',
            configured: aiConfigured,
          },
          {
            id: 'payments',
            name: 'Payment Gateway',
            status: paymentConfigured ? 'Operational' : 'Unconfigured',
            configured: paymentConfigured,
          },
          {
            id: 'email',
            name: 'Transactional Email',
            status: emailConfigured ? 'Operational' : 'Unconfigured',
            configured: emailConfigured,
          },
        ],
        history: auditHistory.records,
      };
    },

    async updateSystemSettings(adminUserId, payload = {}) {
      const changes = payload.settings || {};

      return transactionRunner(async (connection) => {
        for (const [key, val] of Object.entries(changes)) {
          if (!ALLOWED_SYSTEM_SETTING_KEYS.includes(key)) continue;
          await repository.upsertSystemSetting(key, val, adminUserId, connection);
        }

        await auditLogs.recordAuditEvent(
          {
            adminUserId,
            action: 'SYSTEM_SETTINGS_UPDATED',
            targetType: 'system_settings',
            targetId: 'platform',
            reason: payload.audit_reason,
            metadata: {
              updated_keys: Object.keys(changes),
              high_impact_confirmed: Boolean(payload.high_impact_confirmed),
            },
          },
          connection
        );

        return this.getSystemSettings();
      });
    },
  };
}

export const adminService = createAdminService();

export default adminService;
