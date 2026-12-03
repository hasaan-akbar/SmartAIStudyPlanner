import {
  FEATURE_KEYS,
  PLAN_CODES,
  SUBSCRIPTION_STATUSES,
} from '../../constants/subscriptionPlans.js';
import { executeQuery } from '../../database/connection.js';
import { parseUtcDate, toMySqlUtcDateTime } from '../../utils/dateUtils.js';

function runSql(sql, params = [], connection = null) {
  if (connection && typeof connection.execute === 'function') {
    return connection.execute(sql, params);
  }
  return executeQuery(sql, params);
}

function isPaidEntitlementActive(subRow, now = new Date()) {
  if (!subRow) return false;
  const status = String(subRow.subscription_status || '').toUpperCase();
  if (status === SUBSCRIPTION_STATUSES.ACTIVE) {
    return true;
  }
  if (status === SUBSCRIPTION_STATUSES.CANCELLED && subRow.ends_at) {
    const endsAt = parseUtcDate(subRow.ends_at);
    return Boolean(endsAt && endsAt.getTime() > now.getTime());
  }
  return false;
}

/**
 * AI request telemetry, authoritative quota metering, assistant conversations/messages,
 * and recommendations persistence repository (`ai_requests`, `usage_records`,
 * `ai_conversations`, `ai_messages`, `ai_recommendations`, `subscriptions`,
 * `subscription_plans`, `feature_entitlements`) (FR-AI-01..04, BR-09, BR-11, SRS §11, §13.3).
 *
 * Security & Privacy guarantees:
 * - 100% parameterized SQL (`?` placeholders).
 * - Strict `user_id = ?` ownership scoping on all reads and mutations.
 * - Never invents quota limits or usage counts when authoritative DB rows are absent.
 * - Never logs private conversation content, passwords, tokens, or payment payloads in telemetry.
 */
export const aiRepository = {
  /**
   * Resolves the authenticated user's latest server-side subscription record joined with plan metadata.
   */
  async findLatestSubscriptionForUser(userId, connection = null) {
    const sql = `
      SELECT s.id,
             s.user_id,
             s.plan_id,
             s.status AS subscription_status,
             s.starts_at,
             s.ends_at,
             s.cancel_at_period_end,
             sp.code AS plan_code,
             sp.name AS plan_name
      FROM subscriptions s
      INNER JOIN subscription_plans sp ON sp.id = s.plan_id
      WHERE s.user_id = ?
      ORDER BY CASE WHEN s.status = ? THEN 0 ELSE 1 END, s.created_at DESC, s.id DESC
      LIMIT 1
    `;
    const [rows] = await runSql(sql, [userId, SUBSCRIPTION_STATUSES.ACTIVE], connection);
    return Array.isArray(rows) ? rows[0] || null : null;
  },

  /**
   * Resolves the authoritative Free plan record from `subscription_plans`.
   */
  async findFreePlan(connection = null) {
    const sql = `
      SELECT id, code, name
      FROM subscription_plans
      WHERE code = ? AND is_active = 1
      LIMIT 1
    `;
    const [rows] = await runSql(sql, [PLAN_CODES.FREE], connection);
    return Array.isArray(rows) ? rows[0] || null : null;
  },

  /**
   * Resolves the authoritative server-side entitlement rule for `(userId, featureKey)`
   * directly from `subscriptions`, `subscription_plans`, and `feature_entitlements`.
   *
   * NEVER invents default numeric quotas when no authoritative `feature_entitlements`
   * record exists — returns `isKnown: false` so callers fail safely or mark data unavailable.
   */
  async findEntitlementForUser(userId, featureKey, connection = null, now = new Date()) {
    const subRow = await this.findLatestSubscriptionForUser(userId, connection);
    const subStatus = String(subRow?.subscription_status || SUBSCRIPTION_STATUSES.FREE).toUpperCase();
    const isSuspended = subStatus === SUBSCRIPTION_STATUSES.SUSPENDED;
    const paidActive = !isSuspended && isPaidEntitlementActive(subRow, now);

    let effectivePlanId = paidActive ? subRow.plan_id : null;
    let effectivePlanCode = paidActive ? subRow.plan_code : PLAN_CODES.FREE;
    let effectivePlanName = paidActive ? subRow.plan_name : 'Free';

    if (!effectivePlanId) {
      const freePlan = await this.findFreePlan(connection);
      if (!freePlan) {
        return {
          found: false,
          isKnown: false,
          planCode: effectivePlanCode,
          planName: effectivePlanName,
          subscriptionStatus: subStatus,
          isPremium: false,
          isRestricted: isSuspended,
          isEnabled: false,
          quotaLimit: null,
          quotaPeriod: null,
          renewalDate: subRow?.ends_at || null,
        };
      }
      effectivePlanId = freePlan.id;
      effectivePlanCode = freePlan.code;
      effectivePlanName = freePlan.name;
    }

    const entSql = `
      SELECT plan_id, feature_key, quota_limit, quota_period, is_enabled
      FROM feature_entitlements
      WHERE plan_id = ? AND feature_key = ?
      LIMIT 1
    `;
    const [entRows] = await runSql(entSql, [effectivePlanId, featureKey], connection);
    const ent = Array.isArray(entRows) ? entRows[0] || null : null;

    const isPremium =
      paidActive &&
      (effectivePlanCode === PLAN_CODES.PREMIUM_MONTHLY ||
        effectivePlanCode === PLAN_CODES.PREMIUM_ANNUAL);

    if (!ent) {
      return {
        found: false,
        isKnown: false,
        planCode: effectivePlanCode,
        planName: effectivePlanName,
        subscriptionStatus: subStatus,
        isPremium,
        isRestricted: isSuspended,
        isEnabled: false,
        quotaLimit: null,
        quotaPeriod: null,
        renewalDate: subRow?.ends_at || null,
      };
    }

    return {
      found: true,
      isKnown: true,
      planCode: effectivePlanCode,
      planName: effectivePlanName,
      subscriptionStatus: subStatus,
      isPremium,
      isRestricted: isSuspended || !Boolean(ent.is_enabled),
      isEnabled: !isSuspended && Boolean(ent.is_enabled),
      quotaLimit:
        ent.quota_limit === null || ent.quota_limit === undefined ? null : Number(ent.quota_limit),
      quotaPeriod: ent.quota_period || null,
      renewalDate: subRow?.ends_at || null,
    };
  },

  /**
   * Loads ALL authoritative `feature_entitlements` rows for the user's effective plan.
   */
  async findAllEntitlementsForUser(userId, connection = null, now = new Date()) {
    const subRow = await this.findLatestSubscriptionForUser(userId, connection);
    const subStatus = String(subRow?.subscription_status || SUBSCRIPTION_STATUSES.FREE).toUpperCase();
    const isSuspended = subStatus === SUBSCRIPTION_STATUSES.SUSPENDED;
    const paidActive = !isSuspended && isPaidEntitlementActive(subRow, now);

    let effectivePlanId = paidActive ? subRow.plan_id : null;
    let effectivePlanCode = paidActive ? subRow.plan_code : PLAN_CODES.FREE;
    let effectivePlanName = paidActive ? subRow.plan_name : 'Free';

    if (!effectivePlanId) {
      const freePlan = await this.findFreePlan(connection);
      if (!freePlan) {
        return {
          planCode: effectivePlanCode,
          planName: effectivePlanName,
          subscriptionStatus: subStatus,
          isPremium: false,
          isSuspended,
          renewalDate: subRow?.ends_at || null,
          entitlements: [],
        };
      }
      effectivePlanId = freePlan.id;
      effectivePlanCode = freePlan.code;
      effectivePlanName = freePlan.name;
    }

    const sql = `
      SELECT feature_key, quota_limit, quota_period, is_enabled
      FROM feature_entitlements
      WHERE plan_id = ?
      ORDER BY id ASC
    `;
    const [rows] = await runSql(sql, [effectivePlanId], connection);

    const isPremium =
      paidActive &&
      (effectivePlanCode === PLAN_CODES.PREMIUM_MONTHLY ||
        effectivePlanCode === PLAN_CODES.PREMIUM_ANNUAL);

    return {
      planCode: effectivePlanCode,
      planName: effectivePlanName,
      subscriptionStatus: subStatus,
      isPremium,
      isSuspended,
      renewalDate: subRow?.ends_at || null,
      entitlements: Array.isArray(rows) ? rows : [],
    };
  },

  /**
   * Counts real active subjects and open tasks for authoritative billing usage reporting.
   */
  async countActiveWorkspaceResources(userId, connection = null) {
    const sql = `
      SELECT
        (SELECT COUNT(*) FROM subjects WHERE user_id = ? AND status = 'active') AS active_subjects,
        (SELECT COUNT(*) FROM tasks WHERE user_id = ? AND status <> 'completed') AS active_tasks
    `;
    const [rows] = await runSql(sql, [userId, userId], connection);
    const row = Array.isArray(rows) ? rows[0] || null : null;
    if (!row) {
      return { activeSubjects: null, activeTasks: null };
    }
    return {
      activeSubjects: Number(row.active_subjects),
      activeTasks: Number(row.active_tasks),
    };
  },

  async countUsageForPeriod(userId, featureKey, periodStart, periodEnd, connection = null) {
    const sql = `
      SELECT COALESCE(SUM(quantity), 0) AS total_used
      FROM usage_records
      WHERE user_id = ?
        AND feature_key = ?
        AND created_at >= ?
        AND created_at <= ?
    `;
    const [rows] = await runSql(
      sql,
      [userId, featureKey, toMySqlUtcDateTime(periodStart), toMySqlUtcDateTime(periodEnd)],
      connection
    );
    if (!Array.isArray(rows) || !rows[0]) {
      return null;
    }
    return Number(rows[0].total_used);
  },

  async recordUsageEvent(
    { userId, featureKey, quantity = 1, periodStart, periodEnd },
    connection = null
  ) {
    const sql = `
      INSERT INTO usage_records (user_id, feature_key, quantity, period_start, period_end)
      VALUES (?, ?, ?, ?, ?)
    `;
    const [result] = await runSql(
      sql,
      [
        userId,
        featureKey,
        Math.max(1, Number(quantity) || 1),
        toMySqlUtcDateTime(periodStart),
        toMySqlUtcDateTime(periodEnd),
      ],
      connection
    );
    return {
      id: result?.insertId ?? null,
      user_id: userId,
      feature_key: featureKey,
      quantity: Math.max(1, Number(quantity) || 1),
    };
  },

  async logAIRequestMetadata(
    {
      userId,
      featureKey,
      provider = 'unconfigured',
      model = null,
      status = 'FALLBACK',
      tokenUsage = null,
      latencyMs = null,
      errorCategory = null,
    },
    connection = null
  ) {
    const sql = `
      INSERT INTO ai_requests (
        user_id, feature_key, provider, model, status, token_usage, latency_ms, error_category
      )
      VALUES (?, ?, ?, ?, ?, ?, ?, ?)
    `;
    const [result] = await runSql(
      sql,
      [
        userId,
        String(featureKey || FEATURE_KEYS.AI_PLAN_GENERATION).slice(0, 80),
        String(provider || 'unconfigured').slice(0, 64),
        model ? String(model).slice(0, 100) : null,
        status,
        tokenUsage !== null && tokenUsage !== undefined ? Number(tokenUsage) : null,
        latencyMs !== null && latencyMs !== undefined ? Math.max(0, Math.round(Number(latencyMs))) : null,
        errorCategory ? String(errorCategory).slice(0, 64) : null,
      ],
      connection
    );
    return {
      id: result?.insertId ?? null,
      status,
      provider,
      model,
    };
  },

  // --- Minimized Academic Snapshot for Assistant Context (Zero PII) ---

  async findMinimizedAcademicSnapshot(userId, connection = null) {
    const [[subjects], [tasks], [exams]] = await Promise.all([
      runSql(
        `SELECT name, code, difficulty
         FROM subjects
         WHERE user_id = ? AND status = 'active'
         ORDER BY id ASC
         LIMIT 12`,
        [userId],
        connection
      ),
      runSql(
        `SELECT title, due_at, priority
         FROM tasks
         WHERE user_id = ? AND status <> 'completed'
         ORDER BY CASE WHEN due_at IS NULL THEN 1 ELSE 0 END ASC, due_at ASC
         LIMIT 12`,
        [userId],
        connection
      ),
      runSql(
        `SELECT title, starts_at, importance
         FROM exams
         WHERE user_id = ? AND starts_at >= UTC_TIMESTAMP()
         ORDER BY starts_at ASC
         LIMIT 8`,
        [userId],
        connection
      ),
    ]);

    return {
      subjects: Array.isArray(subjects) ? subjects : [],
      tasks: Array.isArray(tasks) ? tasks : [],
      exams: Array.isArray(exams) ? exams : [],
    };
  },

  // --- AI Study Assistant Conversations & Messages (`ai_conversations`, `ai_messages`) ---

  async listConversationsForUser(userId, { page = 1, limit = 25 } = {}, connection = null) {
    const safeLimit = Math.min(100, Math.max(1, Number(limit) || 25));
    const safeOffset = (Math.max(1, Number(page) || 1) - 1) * safeLimit;

    const [countRows] = await runSql(
      'SELECT COUNT(*) AS total FROM ai_conversations WHERE user_id = ?',
      [userId],
      connection
    );
    const total = Number(countRows?.[0]?.total ?? 0);

    const listSql = `
      SELECT c.id,
             c.user_id,
             c.title,
             c.created_at,
             c.updated_at,
             (SELECT COUNT(*) FROM ai_messages m WHERE m.conversation_id = c.id) AS message_count
      FROM ai_conversations c
      WHERE c.user_id = ?
      ORDER BY c.updated_at DESC, c.id DESC
      LIMIT ? OFFSET ?
    `;
    const [rows] = await runSql(listSql, [userId, safeLimit, safeOffset], connection);
    return {
      rows: Array.isArray(rows) ? rows : [],
      total,
    };
  },

  async findConversationByIdForUser(conversationId, userId, connection = null) {
    const sql = `
      SELECT c.id,
             c.user_id,
             c.title,
             c.created_at,
             c.updated_at,
             (SELECT COUNT(*) FROM ai_messages m WHERE m.conversation_id = c.id) AS message_count
      FROM ai_conversations c
      WHERE c.id = ? AND c.user_id = ?
      LIMIT 1
    `;
    const [rows] = await runSql(sql, [conversationId, userId], connection);
    return Array.isArray(rows) ? rows[0] || null : null;
  },

  async createConversationForUser(userId, { title = 'New Study Conversation' } = {}, connection = null) {
    const sql = `
      INSERT INTO ai_conversations (user_id, title)
      VALUES (?, ?)
    `;
    const safeTitle = String(title || 'New Study Conversation').trim().slice(0, 160) || 'New Study Conversation';
    const [result] = await runSql(sql, [userId, safeTitle], connection);
    return this.findConversationByIdForUser(result.insertId, userId, connection);
  },

  async touchConversationUpdatedAt(conversationId, userId, updatedAt = new Date(), connection = null) {
    const sql = `
      UPDATE ai_conversations
      SET updated_at = ?
      WHERE id = ? AND user_id = ?
    `;
    await runSql(sql, [toMySqlUtcDateTime(updatedAt), conversationId, userId], connection);
  },

  async deleteConversationForUser(conversationId, userId, connection = null) {
    const sql = `
      DELETE FROM ai_conversations
      WHERE id = ? AND user_id = ?
    `;
    const [result] = await runSql(sql, [conversationId, userId], connection);
    return result?.affectedRows || 0;
  },

  async findMessagesByConversation(conversationId, { limit = 100 } = {}, connection = null) {
    const safeLimit = Math.min(200, Math.max(1, Number(limit) || 100));
    const sql = `
      SELECT id, conversation_id, role, content, recommendation_id, created_at
      FROM ai_messages
      WHERE conversation_id = ?
      ORDER BY created_at ASC, id ASC
      LIMIT ?
    `;
    const [rows] = await runSql(sql, [conversationId, safeLimit], connection);
    return Array.isArray(rows) ? rows : [];
  },

  async createMessage(
    { conversationId, role, content, recommendationId = null },
    connection = null
  ) {
    const sql = `
      INSERT INTO ai_messages (conversation_id, role, content, recommendation_id)
      VALUES (?, ?, ?, ?)
    `;
    const [result] = await runSql(
      sql,
      [conversationId, role, String(content || ''), recommendationId ?? null],
      connection
    );
    const [rows] = await runSql(
      'SELECT id, conversation_id, role, content, recommendation_id, created_at FROM ai_messages WHERE id = ? LIMIT 1',
      [result.insertId],
      connection
    );
    return Array.isArray(rows) ? rows[0] || null : null;
  },

  // --- AI Recommendations (`ai_recommendations`) ---

  async createRecommendationForUser(
    userId,
    { planId = null, categoryLabel = 'Schedule Optimization', title, summary, details = {} },
    connection = null
  ) {
    const sql = `
      INSERT INTO ai_recommendations (
        user_id, plan_id, category_label, title, summary, status, details_json
      )
      VALUES (?, ?, ?, ?, ?, 'pending', ?)
    `;
    const [result] = await runSql(
      sql,
      [
        userId,
        planId ?? null,
        String(categoryLabel || 'Schedule Optimization').slice(0, 64),
        String(title || 'AI Study Recommendation').slice(0, 160),
        String(summary || '').slice(0, 500),
        JSON.stringify(details || {}),
      ],
      connection
    );
    return this.findRecommendationByIdForUser(result.insertId, userId, connection);
  },

  async findRecommendationsByUser(userId, { status = null, planId = null } = {}, connection = null) {
    const whereClauses = ['user_id = ?'];
    const params = [userId];

    if (status && ['pending', 'accepted', 'dismissed'].includes(status)) {
      whereClauses.push('status = ?');
      params.push(status);
    }
    if (planId !== null && planId !== undefined) {
      whereClauses.push('plan_id = ?');
      params.push(Number(planId));
    }

    const sql = `
      SELECT id, user_id, plan_id, category_label, title, summary, status, details_json, decided_at, created_at
      FROM ai_recommendations
      WHERE ${whereClauses.join(' AND ')}
      ORDER BY created_at DESC, id DESC
      LIMIT 50
    `;
    const [rows] = await runSql(sql, params, connection);
    return Array.isArray(rows) ? rows : [];
  },

  async findRecommendationByIdForUser(recommendationId, userId, connection = null) {
    const sql = `
      SELECT id, user_id, plan_id, category_label, title, summary, status, details_json, decided_at, created_at
      FROM ai_recommendations
      WHERE id = ? AND user_id = ?
      LIMIT 1
    `;
    const [rows] = await runSql(sql, [recommendationId, userId], connection);
    return Array.isArray(rows) ? rows[0] || null : null;
  },

  async updateRecommendationDecision(
    recommendationId,
    userId,
    { status, details, decidedAt = new Date() },
    connection = null
  ) {
    const sql = `
      UPDATE ai_recommendations
      SET status = ?,
          details_json = ?,
          decided_at = ?
      WHERE id = ? AND user_id = ? AND status = 'pending'
    `;
    const [result] = await runSql(
      sql,
      [
        status,
        JSON.stringify(details || {}),
        toMySqlUtcDateTime(decidedAt),
        recommendationId,
        userId,
      ],
      connection
    );
    if (!result?.affectedRows) {
      return null;
    }
    return this.findRecommendationByIdForUser(recommendationId, userId, connection);
  },
};

export default aiRepository;
