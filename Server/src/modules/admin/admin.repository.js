import { executeQuery } from '../../database/connection.js';
import { toMySqlUtcDateTime } from '../../utils/dateUtils.js';

function runSql(sql, params = [], connection = null) {
  if (connection && typeof connection.execute === 'function') {
    return connection.execute(sql, params);
  }
  return executeQuery(sql, params);
}

/**
 * Administration data-access layer (`users`, `user_sessions`, `subscription_plans`,
 * `feature_entitlements`, `subscriptions`, `payments`, `invoices`, `payment_webhook_events`,
 * `ai_requests`, `admin_audit_logs`, `support_requests`, `system_settings`).
 *
 * Security & privacy rules:
 * - `password_hash` is ONLY selected in `findUserForAdminLogin` for bcrypt verification and NEVER returned in DTOs.
 * - Private student coursework/notes/AI message contents are NEVER queried or exposed.
 * - `admin_audit_logs` has ONLY insert + read methods (strictly append-only).
 */
export const adminRepository = {
  async findUserForAdminLogin(email, connection = null) {
    const [rows] = await runSql(
      `SELECT id, name, email, password_hash, role, account_status, email_verified_at, timezone, created_at
       FROM users
       WHERE email = ?
       LIMIT 1`,
      [email],
      connection
    );
    return Array.isArray(rows) && rows[0] ? rows[0] : null;
  },

  async findAdminById(adminUserId, connection = null) {
    const [rows] = await runSql(
      `SELECT id, name, email, role, account_status, email_verified_at, timezone, created_at
       FROM users
       WHERE id = ?
       LIMIT 1`,
      [adminUserId],
      connection
    );
    return Array.isArray(rows) && rows[0] ? rows[0] : null;
  },

  async createAdminSession({ userId, tokenHash, userAgent = null, ipAddress = null, expiresAt }, connection = null) {
    const [result] = await runSql(
      `INSERT INTO user_sessions (user_id, token_hash, user_agent, ip_address, expires_at)
       VALUES (?, ?, ?, ?, ?)`,
      [userId, tokenHash, userAgent, ipAddress, toMySqlUtcDateTime(expiresAt)],
      connection
    );
    return Number(result.insertId);
  },

  async getDashboardOverviewMetrics({ fromUtc, nowUtc }, connection = null) {
    const fromSql = toMySqlUtcDateTime(fromUtc);
    const nowSql = toMySqlUtcDateTime(nowUtc);

    const [[userAgg], [subAgg], [revAgg], [aiAgg], [supAgg], [recentAudit]] = await Promise.all([
      runSql(
        `SELECT
           COUNT(id) AS total_users,
           COALESCE(SUM(CASE WHEN account_status = 'ACTIVE' THEN 1 ELSE 0 END), 0) AS active_users,
           COALESCE(SUM(CASE WHEN account_status = 'SUSPENDED' THEN 1 ELSE 0 END), 0) AS suspended_users,
           COALESCE(SUM(CASE WHEN created_at >= ? AND created_at <= ? THEN 1 ELSE 0 END), 0) AS new_users_in_range
         FROM users
         WHERE role = 'STUDENT'`,
        [fromSql, nowSql],
        connection
      ),
      runSql(
        `SELECT
           COALESCE(SUM(CASE WHEN status IN ('ACTIVE', 'CANCELLED') AND (ends_at IS NULL OR ends_at >= ?) THEN 1 ELSE 0 END), 0) AS active_premium_subscriptions,
           COALESCE(SUM(CASE WHEN status = 'PAST_DUE' THEN 1 ELSE 0 END), 0) AS past_due_subscriptions
         FROM subscriptions`,
        [nowSql],
        connection
      ),
      runSql(
        `SELECT
           COALESCE(SUM(CASE WHEN status = 'PAID' AND paid_at >= ? AND paid_at <= ? THEN amount ELSE 0 END), 0) AS verified_revenue_major,
           COALESCE(SUM(CASE WHEN status = 'PAID' AND paid_at >= ? AND paid_at <= ? THEN 1 ELSE 0 END), 0) AS paid_count,
           COALESCE(SUM(CASE WHEN status = 'FAILED' AND created_at >= ? AND created_at <= ? THEN 1 ELSE 0 END), 0) AS failed_payments
         FROM payments`,
        [fromSql, nowSql, fromSql, nowSql, fromSql, nowSql],
        connection
      ),
      runSql(
        `SELECT
           COUNT(id) AS total_ai_requests,
           COALESCE(SUM(CASE WHEN status IN ('TIMEOUT', 'VALIDATION_ERROR', 'PROVIDER_ERROR') THEN 1 ELSE 0 END), 0) AS failed_ai_requests,
           COALESCE(AVG(latency_ms), 0) AS avg_latency_ms
         FROM ai_requests
         WHERE created_at >= ? AND created_at <= ?`,
        [fromSql, nowSql],
        connection
      ),
      runSql(
        `SELECT
           COALESCE(SUM(CASE WHEN status = 'OPEN' THEN 1 ELSE 0 END), 0) AS open_requests,
           COALESCE(SUM(CASE WHEN status = 'IN_PROGRESS' THEN 1 ELSE 0 END), 0) AS in_progress_requests
         FROM support_requests`,
        [],
        connection
      ),
      runSql(
        `SELECT l.id, l.admin_user_id, u.name AS admin_name, l.action, l.target_type, l.target_id, l.reason, l.created_at
         FROM admin_audit_logs l
         LEFT JOIN users u ON u.id = l.admin_user_id
         ORDER BY l.created_at DESC, l.id DESC
         LIMIT 8`,
        [],
        connection
      ),
    ]);

    return {
      users: userAgg?.[0] || {},
      subscriptions: subAgg?.[0] || {},
      revenue: revAgg?.[0] || {},
      ai: aiAgg?.[0] || {},
      support: supAgg?.[0] || {},
      recentAudit: Array.isArray(recentAudit) ? recentAudit : [],
    };
  },

  async findUsersPaginated(
    { page = 1, limit = 10, search = '', status = '', subscription = '' } = {},
    connection = null
  ) {
    const safeLimit = Math.min(100, Math.max(1, Number(limit) || 10));
    const safePage = Math.max(1, Number(page) || 1);
    const offset = (safePage - 1) * safeLimit;

    const where = ['1 = 1'];
    const params = [];

    if (search) {
      where.push('(u.name LIKE ? OR u.email LIKE ? OR CAST(u.id AS CHAR) = ?)');
      const like = `%${search}%`;
      params.push(like, like, search);
    }

    if (status && status.toLowerCase() !== 'all') {
      where.push('u.account_status = ?');
      params.push(status.toUpperCase());
    }

    if (subscription && subscription.toLowerCase() !== 'all') {
      const subNorm = subscription.toUpperCase();
      if (subNorm === 'FREE') {
        where.push("(latest_sub.status IS NULL OR latest_sub.status IN ('FREE', 'EXPIRED', 'REFUNDED'))");
      } else if (subNorm === 'PREMIUM' || subNorm === 'ACTIVE') {
        where.push("latest_sub.status IN ('ACTIVE', 'CANCELLED')");
      } else {
        where.push('latest_sub.status = ?');
        params.push(subNorm);
      }
    }

    const latestSubJoin = `
      LEFT JOIN (
        SELECT s1.user_id, s1.status, sp.code AS plan_code, sp.name AS plan_name
        FROM subscriptions s1
        INNER JOIN (
          SELECT user_id, MAX(id) AS max_id
          FROM subscriptions
          GROUP BY user_id
        ) s2 ON s1.id = s2.max_id
        INNER JOIN subscription_plans sp ON sp.id = s1.plan_id
      ) latest_sub ON latest_sub.user_id = u.id
    `;

    const whereSql = where.join(' AND ');

    const [[rows], [countRows]] = await Promise.all([
      runSql(
        `SELECT
           u.id,
           u.name,
           u.email,
           u.role,
           u.account_status,
           u.email_verified_at,
           u.timezone,
           u.created_at,
           COALESCE(latest_sub.status, 'FREE') AS subscription_status,
           COALESCE(latest_sub.plan_code, 'free') AS plan_code,
           COALESCE(latest_sub.plan_name, 'Free') AS plan_name
         FROM users u
         ${latestSubJoin}
         WHERE ${whereSql}
         ORDER BY u.created_at DESC, u.id DESC
         LIMIT ? OFFSET ?`,
        [...params, safeLimit, offset],
        connection
      ),
      runSql(
        `SELECT COUNT(u.id) AS total
         FROM users u
         ${latestSubJoin}
         WHERE ${whereSql}`,
        params,
        connection
      ),
    ]);

    return {
      rows: Array.isArray(rows) ? rows : [],
      total: Number(countRows?.[0]?.total || 0),
      page: safePage,
      limit: safeLimit,
    };
  },

  async findUserDetailById(userId, connection = null) {
    const [userRows] = await runSql(
      `SELECT id, name, email, role, account_status, email_verified_at, timezone, created_at, updated_at
       FROM users
       WHERE id = ?
       LIMIT 1`,
      [userId],
      connection
    );
    const user = Array.isArray(userRows) && userRows[0] ? userRows[0] : null;
    if (!user) return null;

    const [[subRows], [aggRows], [auditRows]] = await Promise.all([
      runSql(
        `SELECT s.id, s.status, s.starts_at, s.ends_at, s.cancel_at_period_end, s.cancelled_at,
                sp.code AS plan_code, sp.name AS plan_name, sp.billing_interval
         FROM subscriptions s
         INNER JOIN subscription_plans sp ON sp.id = s.plan_id
         WHERE s.user_id = ?
         ORDER BY s.updated_at DESC, s.id DESC
         LIMIT 1`,
        [userId],
        connection
      ),
      runSql(
        `SELECT
           (SELECT COUNT(id) FROM subjects WHERE user_id = ? AND status = 'active') AS active_subjects_count,
           (SELECT COUNT(id) FROM tasks WHERE user_id = ? AND status <> 'completed') AS active_tasks_count,
           (SELECT COUNT(id) FROM study_sessions WHERE user_id = ? AND status = 'completed') AS completed_sessions_count,
           (SELECT COUNT(id) FROM ai_requests WHERE user_id = ?) AS ai_requests_count`,
        [userId, userId, userId, userId],
        connection
      ),
      runSql(
        `SELECT l.id, l.admin_user_id, a.name AS admin_name, l.action, l.target_type, l.target_id, l.reason, l.created_at
         FROM admin_audit_logs l
         LEFT JOIN users a ON a.id = l.admin_user_id
         WHERE l.target_type = 'user' AND l.target_id = ?
         ORDER BY l.created_at DESC, l.id DESC
         LIMIT 20`,
        [String(userId)],
        connection
      ),
    ]);

    return {
      user,
      subscription: Array.isArray(subRows) && subRows[0] ? subRows[0] : null,
      aggregates: aggRows?.[0] || {},
      auditHistory: Array.isArray(auditRows) ? auditRows : [],
    };
  },

  async updateUserAccountStatus(userId, status, connection = null) {
    const [result] = await runSql(
      `UPDATE users
       SET account_status = ?, updated_at = CURRENT_TIMESTAMP(3)
       WHERE id = ?`,
      [status, userId],
      connection
    );
    return Number(result?.affectedRows || 0) > 0;
  },

  async revokeAllUserSessions(userId, nowUtc = new Date(), connection = null) {
    await runSql(
      `UPDATE user_sessions
       SET revoked_at = COALESCE(revoked_at, ?)
       WHERE user_id = ? AND revoked_at IS NULL`,
      [toMySqlUtcDateTime(nowUtc), userId],
      connection
    );
  },

  // --- Plans & Feature Quotas ---
  async listAllPlans(connection = null) {
    const [rows] = await runSql(
      `SELECT
         p.id,
         p.code,
         p.name,
         p.price,
         p.currency,
         p.billing_interval,
         p.is_active,
         p.created_at,
         p.updated_at,
         (SELECT COUNT(s.id) FROM subscriptions s WHERE s.plan_id = p.id AND s.status IN ('ACTIVE', 'CANCELLED')) AS active_subscribers
       FROM subscription_plans p
       ORDER BY p.price ASC, p.id ASC`,
      [],
      connection
    );
    return Array.isArray(rows) ? rows : [];
  },

  async findPlanById(planId, connection = null) {
    const [rows] = await runSql(
      `SELECT id, code, name, price, currency, billing_interval, is_active, created_at, updated_at
       FROM subscription_plans
       WHERE id = ?
       LIMIT 1`,
      [planId],
      connection
    );
    return Array.isArray(rows) && rows[0] ? rows[0] : null;
  },

  async findPlanByCode(code, connection = null) {
    const [rows] = await runSql(
      `SELECT id, code, name, price, currency, billing_interval, is_active
       FROM subscription_plans
       WHERE code = ?
       LIMIT 1`,
      [code],
      connection
    );
    return Array.isArray(rows) && rows[0] ? rows[0] : null;
  },

  async createPlan({ code, name, price, currency, billing_interval, is_active }, connection = null) {
    const [result] = await runSql(
      `INSERT INTO subscription_plans (code, name, price, currency, billing_interval, is_active)
       VALUES (?, ?, ?, ?, ?, ?)`,
      [code, name, Number(price), currency, billing_interval, is_active ? 1 : 0],
      connection
    );
    return this.findPlanById(result.insertId, connection);
  },

  async updatePlan(planId, { code, name, price, currency, billing_interval, is_active }, connection = null) {
    const [result] = await runSql(
      `UPDATE subscription_plans
       SET code = ?, name = ?, price = ?, currency = ?, billing_interval = ?, is_active = ?,
           updated_at = CURRENT_TIMESTAMP(3)
       WHERE id = ?`,
      [code, name, Number(price), currency, billing_interval, is_active ? 1 : 0, planId],
      connection
    );
    if (!result || result.affectedRows === 0) return null;
    return this.findPlanById(planId, connection);
  },

  async listAllFeatureEntitlements(connection = null) {
    const [rows] = await runSql(
      `SELECT
         fe.id,
         fe.plan_id,
         sp.code AS plan_code,
         sp.name AS plan_name,
         fe.feature_key,
         fe.quota_limit,
         fe.quota_period,
         fe.is_enabled,
         fe.updated_at
       FROM feature_entitlements fe
       INNER JOIN subscription_plans sp ON sp.id = fe.plan_id
       ORDER BY fe.feature_key ASC, sp.price ASC`,
      [],
      connection
    );
    return Array.isArray(rows) ? rows : [];
  },

  async upsertFeatureEntitlement(
    { planId, featureKey, quotaLimit, quotaPeriod, isEnabled },
    connection = null
  ) {
    await runSql(
      `INSERT INTO feature_entitlements (plan_id, feature_key, quota_limit, quota_period, is_enabled)
       VALUES (?, ?, ?, ?, ?)
       ON DUPLICATE KEY UPDATE
         quota_limit = VALUES(quota_limit),
         quota_period = VALUES(quota_period),
         is_enabled = VALUES(is_enabled),
         updated_at = CURRENT_TIMESTAMP(3)`,
      [planId, featureKey, quotaLimit, quotaPeriod, isEnabled ? 1 : 0],
      connection
    );
  },

  // --- Subscriptions & Payments Events ---
  async listSubscriptionPaymentEvents(
    { page = 1, limit = 10, search = '', paymentStatus = '', provider = '' } = {},
    connection = null
  ) {
    const safeLimit = Math.min(100, Math.max(1, Number(limit) || 10));
    const safePage = Math.max(1, Number(page) || 1);
    const offset = (safePage - 1) * safeLimit;

    const where = ['1 = 1'];
    const params = [];

    if (search) {
      where.push('(p.provider_transaction_id LIKE ? OR p.checkout_session_id LIKE ? OR CAST(s.user_id AS CHAR) = ?)');
      const like = `%${search}%`;
      params.push(like, like, search);
    }
    if (paymentStatus && paymentStatus.toLowerCase() !== 'all') {
      where.push('p.status = ?');
      params.push(paymentStatus.toUpperCase());
    }
    if (provider && provider.toLowerCase() !== 'all') {
      where.push('p.provider = ?');
      params.push(provider.toLowerCase());
    }

    const whereSql = where.join(' AND ');

    const [[rows], [countRows], [summaryRows]] = await Promise.all([
      runSql(
        `SELECT
           p.id,
           p.subscription_id,
           s.user_id,
           p.provider,
           p.provider_transaction_id,
           p.checkout_session_id,
           p.amount,
           p.currency,
           p.status,
           p.paid_at,
           p.failure_reason,
           p.card_brand,
           p.card_last4,
           p.created_at,
           s.status AS subscription_status,
           sp.code AS plan_code,
           sp.name AS plan_name,
           i.invoice_number
         FROM payments p
         INNER JOIN subscriptions s ON s.id = p.subscription_id
         INNER JOIN subscription_plans sp ON sp.id = s.plan_id
         LEFT JOIN invoices i ON i.payment_id = p.id
         WHERE ${whereSql}
         ORDER BY p.created_at DESC, p.id DESC
         LIMIT ? OFFSET ?`,
        [...params, safeLimit, offset],
        connection
      ),
      runSql(
        `SELECT COUNT(p.id) AS total
         FROM payments p
         INNER JOIN subscriptions s ON s.id = p.subscription_id
         WHERE ${whereSql}`,
        params,
        connection
      ),
      runSql(
        `SELECT
           COALESCE(SUM(CASE WHEN status = 'PAID' THEN 1 ELSE 0 END), 0) AS paid_count,
           COALESCE(SUM(CASE WHEN status = 'PENDING' THEN 1 ELSE 0 END), 0) AS pending_count,
           COALESCE(SUM(CASE WHEN status = 'FAILED' THEN 1 ELSE 0 END), 0) AS failed_count,
           COALESCE(SUM(CASE WHEN status = 'REFUNDED' THEN 1 ELSE 0 END), 0) AS refunded_count
         FROM payments`,
        [],
        connection
      ),
    ]);

    return {
      rows: Array.isArray(rows) ? rows : [],
      total: Number(countRows?.[0]?.total || 0),
      summary: summaryRows?.[0] || {},
      page: safePage,
      limit: safeLimit,
    };
  },

  async findPaymentEventById(transactionId, connection = null) {
    const numericId = /^\d+$/.test(String(transactionId)) ? Number(transactionId) : -1;
    const [rows] = await runSql(
      `SELECT
         p.id,
         p.subscription_id,
         s.user_id,
         p.provider,
         p.provider_transaction_id,
         p.checkout_session_id,
         p.amount,
         p.currency,
         p.status,
         p.paid_at,
         p.failure_reason,
         p.card_brand,
         p.card_last4,
         p.created_at,
         s.status AS subscription_status,
         sp.code AS plan_code,
         sp.name AS plan_name,
         i.invoice_number,
         i.receipt_url
       FROM payments p
       INNER JOIN subscriptions s ON s.id = p.subscription_id
       INNER JOIN subscription_plans sp ON sp.id = s.plan_id
       LEFT JOIN invoices i ON i.payment_id = p.id
       WHERE p.id = ? OR p.provider_transaction_id = ? OR p.checkout_session_id = ?
       LIMIT 1`,
      [numericId, String(transactionId), String(transactionId)],
      connection
    );
    return Array.isArray(rows) && rows[0] ? rows[0] : null;
  },

  // --- AI Usage Telemetry Logs (strictly metadata only; zero raw prompts/keys) ---
  async listAIRequestLogs(
    { page = 1, limit = 10, search = '', status = '', failureCategory = '', fromUtc = null } = {},
    connection = null
  ) {
    const safeLimit = Math.min(100, Math.max(1, Number(limit) || 10));
    const safePage = Math.max(1, Number(page) || 1);
    const offset = (safePage - 1) * safeLimit;

    const where = ['1 = 1'];
    const params = [];

    if (fromUtc) {
      where.push('created_at >= ?');
      params.push(toMySqlUtcDateTime(fromUtc));
    }
    if (search) {
      where.push('(feature_key LIKE ? OR provider LIKE ? OR model LIKE ? OR CAST(id AS CHAR) = ?)');
      const like = `%${search}%`;
      params.push(like, like, like, search);
    }
    if (status && status.toLowerCase() !== 'all') {
      where.push('status = ?');
      params.push(status.toUpperCase());
    }
    if (failureCategory && failureCategory.toLowerCase() !== 'all') {
      where.push('error_category = ?');
      params.push(failureCategory);
    }

    const whereSql = where.join(' AND ');

    const [[rows], [countRows], [summaryRows]] = await Promise.all([
      runSql(
        `SELECT
           id,
           user_id,
           feature_key,
           provider,
           model,
           status,
           token_usage,
           latency_ms,
           error_category,
           created_at
         FROM ai_requests
         WHERE ${whereSql}
         ORDER BY created_at DESC, id DESC
         LIMIT ? OFFSET ?`,
        [...params, safeLimit, offset],
        connection
      ),
      runSql(
        `SELECT COUNT(id) AS total
         FROM ai_requests
         WHERE ${whereSql}`,
        params,
        connection
      ),
      runSql(
        `SELECT
           COUNT(id) AS total_requests,
           COALESCE(SUM(CASE WHEN status = 'SUCCESS' THEN 1 ELSE 0 END), 0) AS success_count,
           COALESCE(SUM(CASE WHEN status IN ('TIMEOUT', 'VALIDATION_ERROR', 'PROVIDER_ERROR') THEN 1 ELSE 0 END), 0) AS error_count,
           COALESCE(SUM(CASE WHEN status = 'QUOTA_BLOCKED' THEN 1 ELSE 0 END), 0) AS quota_blocked_count,
           COALESCE(SUM(token_usage), 0) AS total_tokens,
           COALESCE(AVG(latency_ms), 0) AS avg_latency_ms
         FROM ai_requests
         WHERE ${whereSql}`,
        params,
        connection
      ),
    ]);

    return {
      rows: Array.isArray(rows) ? rows : [],
      total: Number(countRows?.[0]?.total || 0),
      summary: summaryRows?.[0] || {},
      page: safePage,
      limit: safeLimit,
    };
  },

  async findAIRequestLogById(requestId, connection = null) {
    const [rows] = await runSql(
      `SELECT id, user_id, feature_key, provider, model, status, token_usage, latency_ms, error_category, created_at
       FROM ai_requests
       WHERE id = ?
       LIMIT 1`,
      [Number(requestId)],
      connection
    );
    return Array.isArray(rows) && rows[0] ? rows[0] : null;
  },

  // --- Immutable Append-Only Audit Log ---
  async insertAuditLog(
    { adminUserId, action, targetType, targetId, reason, metadata = null },
    connection = null
  ) {
    const [result] = await runSql(
      `INSERT INTO admin_audit_logs (
         admin_user_id,
         action,
         target_type,
         target_id,
         reason,
         metadata_json
       ) VALUES (?, ?, ?, ?, ?, ?)`,
      [
        adminUserId,
        action,
        targetType,
        String(targetId),
        reason,
        metadata ? JSON.stringify(metadata) : null,
      ],
      connection
    );
    return this.findAuditLogById(result.insertId, connection);
  },

  async listAuditLogs(
    { page = 1, limit = 10, search = '', targetType = '', actor = '' } = {},
    connection = null
  ) {
    const safeLimit = Math.min(100, Math.max(1, Number(limit) || 10));
    const safePage = Math.max(1, Number(page) || 1);
    const offset = (safePage - 1) * safeLimit;

    const where = ['1 = 1'];
    const params = [];

    if (search) {
      where.push('(l.action LIKE ? OR l.reason LIKE ? OR l.target_id LIKE ?)');
      const like = `%${search}%`;
      params.push(like, like, like);
    }
    if (targetType && targetType.toLowerCase() !== 'all') {
      where.push('l.target_type = ?');
      params.push(targetType.toLowerCase());
    }
    if (actor && actor.toLowerCase() !== 'all') {
      where.push('(CAST(l.admin_user_id AS CHAR) = ? OR u.name LIKE ?)');
      params.push(actor, `%${actor}%`);
    }

    const whereSql = where.join(' AND ');

    const [[rows], [countRows]] = await Promise.all([
      runSql(
        `SELECT
           l.id,
           l.admin_user_id,
           u.name AS admin_name,
           u.email AS admin_email,
           l.action,
           l.target_type,
           l.target_id,
           l.reason,
           l.metadata_json,
           l.created_at
         FROM admin_audit_logs l
         LEFT JOIN users u ON u.id = l.admin_user_id
         WHERE ${whereSql}
         ORDER BY l.created_at DESC, l.id DESC
         LIMIT ? OFFSET ?`,
        [...params, safeLimit, offset],
        connection
      ),
      runSql(
        `SELECT COUNT(l.id) AS total
         FROM admin_audit_logs l
         LEFT JOIN users u ON u.id = l.admin_user_id
         WHERE ${whereSql}`,
        params,
        connection
      ),
    ]);

    return {
      rows: Array.isArray(rows) ? rows : [],
      total: Number(countRows?.[0]?.total || 0),
      page: safePage,
      limit: safeLimit,
    };
  },

  async findAuditLogById(auditId, connection = null) {
    const [rows] = await runSql(
      `SELECT
         l.id,
         l.admin_user_id,
         u.name AS admin_name,
         u.email AS admin_email,
         l.action,
         l.target_type,
         l.target_id,
         l.reason,
         l.metadata_json,
         l.created_at
       FROM admin_audit_logs l
       LEFT JOIN users u ON u.id = l.admin_user_id
       WHERE l.id = ?
       LIMIT 1`,
      [Number(auditId)],
      connection
    );
    return Array.isArray(rows) && rows[0] ? rows[0] : null;
  },

  // --- Support Requests ---
  async listSupportRequests(
    { page = 1, limit = 10, search = '', status = '', category = '' } = {},
    connection = null
  ) {
    const safeLimit = Math.min(100, Math.max(1, Number(limit) || 10));
    const safePage = Math.max(1, Number(page) || 1);
    const offset = (safePage - 1) * safeLimit;

    const where = ['1 = 1'];
    const params = [];

    if (search) {
      where.push('(sr.subject LIKE ? OR sr.email LIKE ? OR sr.full_name LIKE ? OR CAST(sr.id AS CHAR) = ?)');
      const like = `%${search}%`;
      params.push(like, like, like, search);
    }
    if (status && status.toLowerCase() !== 'all') {
      where.push('sr.status = ?');
      params.push(status.toUpperCase().replace(/[\s-]+/g, '_'));
    }
    if (category && category.toLowerCase() !== 'all') {
      where.push('sr.category = ?');
      params.push(category.toLowerCase());
    }

    const whereSql = where.join(' AND ');

    const [[rows], [countRows], [summaryRows]] = await Promise.all([
      runSql(
        `SELECT
           sr.id,
           sr.user_id,
           sr.full_name,
           sr.email,
           sr.category,
           sr.subject,
           sr.message,
           sr.status,
           sr.assigned_admin_id,
           a.name AS assigned_to,
           sr.internal_note,
           sr.triage_notes_json,
           sr.created_at,
           sr.updated_at
         FROM support_requests sr
         LEFT JOIN users a ON a.id = sr.assigned_admin_id
         WHERE ${whereSql}
         ORDER BY sr.created_at DESC, sr.id DESC
         LIMIT ? OFFSET ?`,
        [...params, safeLimit, offset],
        connection
      ),
      runSql(
        `SELECT COUNT(sr.id) AS total
         FROM support_requests sr
         WHERE ${whereSql}`,
        params,
        connection
      ),
      runSql(
        `SELECT
           COALESCE(SUM(CASE WHEN status = 'OPEN' THEN 1 ELSE 0 END), 0) AS open_count,
           COALESCE(SUM(CASE WHEN status = 'IN_PROGRESS' THEN 1 ELSE 0 END), 0) AS in_progress_count,
           COALESCE(SUM(CASE WHEN status = 'RESOLVED' THEN 1 ELSE 0 END), 0) AS resolved_count
         FROM support_requests`,
        [],
        connection
      ),
    ]);

    return {
      rows: Array.isArray(rows) ? rows : [],
      total: Number(countRows?.[0]?.total || 0),
      summary: summaryRows?.[0] || {},
      page: safePage,
      limit: safeLimit,
    };
  },

  async findSupportRequestById(ticketId, connection = null) {
    const [rows] = await runSql(
      `SELECT
         sr.id,
         sr.user_id,
         sr.full_name,
         sr.email,
         sr.category,
         sr.subject,
         sr.message,
         sr.status,
         sr.assigned_admin_id,
         a.name AS assigned_to,
         sr.internal_note,
         sr.triage_notes_json,
         sr.created_at,
         sr.updated_at
       FROM support_requests sr
       LEFT JOIN users a ON a.id = sr.assigned_admin_id
       WHERE sr.id = ?
       LIMIT 1`,
      [Number(ticketId)],
      connection
    );
    return Array.isArray(rows) && rows[0] ? rows[0] : null;
  },

  async updateSupportRequest(
    ticketId,
    { status, assignedAdminId, internalNote, triageNotesJson },
    connection = null
  ) {
    const sets = ['updated_at = CURRENT_TIMESTAMP(3)'];
    const params = [];

    if (status !== undefined) {
      sets.push('status = ?');
      params.push(status);
    }
    if (assignedAdminId !== undefined) {
      sets.push('assigned_admin_id = ?');
      params.push(assignedAdminId);
    }
    if (internalNote !== undefined) {
      sets.push('internal_note = ?');
      params.push(internalNote);
    }
    if (triageNotesJson !== undefined) {
      sets.push('triage_notes_json = ?');
      params.push(JSON.stringify(triageNotesJson));
    }

    params.push(Number(ticketId));
    await runSql(`UPDATE support_requests SET ${sets.join(', ')} WHERE id = ?`, params, connection);
    return this.findSupportRequestById(ticketId, connection);
  },

  // --- System Settings ---
  async listSystemSettings(connection = null) {
    const [rows] = await runSql(
      `SELECT setting_key, value_json, updated_by, updated_at
       FROM system_settings
       ORDER BY setting_key ASC`,
      [],
      connection
    );
    return Array.isArray(rows) ? rows : [];
  },

  async upsertSystemSetting(settingKey, value, adminUserId, connection = null) {
    await runSql(
      `INSERT INTO system_settings (setting_key, value_json, updated_by)
       VALUES (?, ?, ?)
       ON DUPLICATE KEY UPDATE
         value_json = VALUES(value_json),
         updated_by = VALUES(updated_by),
         updated_at = CURRENT_TIMESTAMP(3)`,
      [settingKey, JSON.stringify(value), adminUserId],
      connection
    );
  },
};

export default adminRepository;
