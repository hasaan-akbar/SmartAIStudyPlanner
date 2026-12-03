import { executeQuery } from '../../database/connection.js';
import { toMySqlUtcDateTime } from '../../utils/dateUtils.js';

function runSql(sql, params = [], connection = null) {
  if (connection && typeof connection.execute === 'function') {
    return connection.execute(sql, params);
  }
  return executeQuery(sql, params);
}

/**
 * Payments, invoices, subscriptions-checkout, and webhook deduplication repository
 * (`payments`, `invoices`, `payment_webhook_events`, `subscriptions`, `subscription_plans`)
 * (SRS §8.3, §11, BR-10, BR-13).
 *
 * Security rule: NEVER persist raw card numbers, CVV, or payment credentials.
 */
export const paymentRepository = {
  async findPlanByCode(planCode, connection = null) {
    const [rows] = await runSql(
      `SELECT id, code, name, price, currency, billing_interval, is_active
       FROM subscription_plans
       WHERE code = ?
       LIMIT 1`,
      [planCode],
      connection
    );
    return Array.isArray(rows) && rows[0] ? rows[0] : null;
  },

  async findUserById(userId, connection = null) {
    const [rows] = await runSql(
      `SELECT id, email, full_name
       FROM users
       WHERE id = ?
       LIMIT 1`,
      [userId],
      connection
    );
    return Array.isArray(rows) && rows[0] ? rows[0] : null;
  },

  async findActivePaidSubscriptionForUser(userId, connection = null) {
    const [rows] = await runSql(
      `SELECT
         s.id,
         s.user_id,
         s.plan_id,
         s.status,
         s.starts_at,
         s.ends_at,
         s.provider_reference,
         s.provider_customer_id,
         s.cancel_at_period_end,
         p.code AS plan_code,
         p.name AS plan_name,
         p.price AS plan_price,
         p.currency AS plan_currency,
         p.billing_interval AS plan_billing_interval
       FROM subscriptions s
       INNER JOIN subscription_plans p ON p.id = s.plan_id
       WHERE s.user_id = ?
         AND s.status IN ('ACTIVE', 'PAST_DUE', 'CANCELLED')
       ORDER BY s.updated_at DESC, s.id DESC
       LIMIT 1`,
      [userId],
      connection
    );
    return Array.isArray(rows) && rows[0] ? rows[0] : null;
  },

  async findPaymentByIdempotencyKeyForUser(userId, idempotencyKey, connection = null) {
    if (!idempotencyKey) return null;
    const [rows] = await runSql(
      `SELECT
         p.id,
         p.subscription_id,
         p.provider,
         p.provider_transaction_id,
         p.checkout_session_id,
         p.idempotency_key,
         p.amount,
         p.currency,
         p.status,
         p.paid_at,
         p.failure_reason,
         p.created_at,
         s.user_id,
         s.status AS subscription_status,
         sp.code AS plan_code,
         sp.name AS plan_name,
         sp.billing_interval AS billing_interval
       FROM payments p
       INNER JOIN subscriptions s ON s.id = p.subscription_id
       INNER JOIN subscription_plans sp ON sp.id = s.plan_id
       WHERE p.idempotency_key = ? AND s.user_id = ?
       LIMIT 1`,
      [idempotencyKey, userId],
      connection
    );
    return Array.isArray(rows) && rows[0] ? rows[0] : null;
  },

  async createPendingSubscription(userId, planId, nowUtc = new Date(), connection = null) {
    const [result] = await runSql(
      `INSERT INTO subscriptions (user_id, plan_id, status, starts_at)
       VALUES (?, ?, 'PENDING', ?)`,
      [userId, planId, toMySqlUtcDateTime(nowUtc)],
      connection
    );
    return Number(result.insertId);
  },

  async createPendingPayment(
    {
      subscriptionId,
      provider,
      providerTransactionId,
      checkoutSessionId,
      idempotencyKey = null,
      amount,
      currency = 'USD',
    },
    connection = null
  ) {
    const [result] = await runSql(
      `INSERT INTO payments (
         subscription_id,
         provider,
         provider_transaction_id,
         checkout_session_id,
         idempotency_key,
         amount,
         currency,
         status
       ) VALUES (?, ?, ?, ?, ?, ?, ?, 'PENDING')`,
      [
        subscriptionId,
        provider,
        providerTransactionId,
        checkoutSessionId,
        idempotencyKey,
        Number(amount),
        String(currency).toUpperCase(),
      ],
      connection
    );
    return Number(result.insertId);
  },

  async findCheckoutSessionForUser(userId, sessionId, connection = null) {
    const [rows] = await runSql(
      `SELECT
         p.id,
         p.subscription_id,
         p.provider,
         p.provider_transaction_id,
         p.checkout_session_id,
         p.amount,
         p.currency,
         p.status,
         p.paid_at,
         p.failure_reason,
         p.created_at,
         s.user_id,
         s.status AS subscription_status,
         sp.code AS plan_code,
         sp.name AS plan_name,
         sp.billing_interval AS billing_interval
       FROM payments p
       INNER JOIN subscriptions s ON s.id = p.subscription_id
       INNER JOIN subscription_plans sp ON sp.id = s.plan_id
       WHERE s.user_id = ?
         AND (p.checkout_session_id = ? OR p.provider_transaction_id = ?)
       ORDER BY p.created_at DESC
       LIMIT 1`,
      [userId, sessionId, sessionId],
      connection
    );
    return Array.isArray(rows) && rows[0] ? rows[0] : null;
  },

  async findTransactionsByUser(
    userId,
    { page = 1, limit = 10, status = 'ALL' } = {},
    connection = null
  ) {
    const safeLimit = Math.min(50, Math.max(1, Number(limit) || 10));
    const safePage = Math.max(1, Number(page) || 1);
    const offset = (safePage - 1) * safeLimit;

    const where = ['s.user_id = ?'];
    const params = [userId];

    if (status && status !== 'ALL') {
      where.push('p.status = ?');
      params.push(status);
    }

    const whereSql = where.join(' AND ');

    const [[rows], [countRows]] = await Promise.all([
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
           sp.code AS plan_code,
           sp.name AS plan_name,
           i.invoice_number,
           i.receipt_url,
           i.status AS invoice_status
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
    ]);

    return {
      rows: Array.isArray(rows) ? rows : [],
      total: Number(countRows?.[0]?.total || 0),
      page: safePage,
      limit: safeLimit,
    };
  },

  async findTransactionReceiptForUser(userId, transactionId, connection = null) {
    const numericId = /^\d+$/.test(String(transactionId)) ? Number(transactionId) : -1;
    const [rows] = await runSql(
      `SELECT
         p.id,
         s.user_id,
         p.status,
         p.provider_transaction_id,
         i.invoice_number,
         i.receipt_url,
         i.status AS invoice_status
       FROM payments p
       INNER JOIN subscriptions s ON s.id = p.subscription_id
       LEFT JOIN invoices i ON i.payment_id = p.id
       WHERE s.user_id = ?
         AND (p.id = ? OR p.provider_transaction_id = ? OR i.invoice_number = ?)
       LIMIT 1`,
      [userId, numericId, String(transactionId), String(transactionId)],
      connection
    );
    return Array.isArray(rows) && rows[0] ? rows[0] : null;
  },

  async recordWebhookEventIfNew(
    { provider, eventId, eventType, payloadSummary },
    connection = null
  ) {
    try {
      const [result] = await runSql(
        `INSERT INTO payment_webhook_events (
           provider,
           event_id,
           event_type,
           status,
           payload_summary_json
         ) VALUES (?, ?, ?, 'RECEIVED', ?)`,
        [provider, eventId, eventType, JSON.stringify(payloadSummary || {})],
        connection
      );
      return { isDuplicate: false, webhookRecordId: Number(result.insertId) };
    } catch (error) {
      if (error?.code === 'ER_DUP_ENTRY') {
        return { isDuplicate: true, webhookRecordId: null };
      }
      throw error;
    }
  },

  async updateWebhookEventStatus(webhookRecordId, status, nowUtc = new Date(), connection = null) {
    if (!webhookRecordId) return;
    await runSql(
      `UPDATE payment_webhook_events
       SET status = ?,
           processed_at = ?
       WHERE id = ?`,
      [status, toMySqlUtcDateTime(nowUtc), webhookRecordId],
      connection
    );
  },

  async findPaymentForWebhookEvent(
    { provider, checkoutSessionId, providerTransactionId, subscriptionId },
    connection = null
  ) {
    if (checkoutSessionId) {
      const [rows] = await runSql(
        `SELECT p.*, s.user_id, s.plan_id, s.status AS subscription_status,
                sp.code AS plan_code, sp.price AS plan_price, sp.currency AS plan_currency, sp.billing_interval
         FROM payments p
         INNER JOIN subscriptions s ON s.id = p.subscription_id
         INNER JOIN subscription_plans sp ON sp.id = s.plan_id
         WHERE p.provider = ? AND p.checkout_session_id = ?
         LIMIT 1`,
        [provider, checkoutSessionId],
        connection
      );
      if (Array.isArray(rows) && rows[0]) return rows[0];
    }

    if (providerTransactionId) {
      const [rows] = await runSql(
        `SELECT p.*, s.user_id, s.plan_id, s.status AS subscription_status,
                sp.code AS plan_code, sp.price AS plan_price, sp.currency AS plan_currency, sp.billing_interval
         FROM payments p
         INNER JOIN subscriptions s ON s.id = p.subscription_id
         INNER JOIN subscription_plans sp ON sp.id = s.plan_id
         WHERE p.provider = ? AND p.provider_transaction_id = ?
         LIMIT 1`,
        [provider, providerTransactionId],
        connection
      );
      if (Array.isArray(rows) && rows[0]) return rows[0];
    }

    if (subscriptionId) {
      const [rows] = await runSql(
        `SELECT p.*, s.user_id, s.plan_id, s.status AS subscription_status,
                sp.code AS plan_code, sp.price AS plan_price, sp.currency AS plan_currency, sp.billing_interval
         FROM payments p
         INNER JOIN subscriptions s ON s.id = p.subscription_id
         INNER JOIN subscription_plans sp ON sp.id = s.plan_id
         WHERE p.subscription_id = ?
         ORDER BY p.created_at DESC
         LIMIT 1`,
        [Number(subscriptionId)],
        connection
      );
      if (Array.isArray(rows) && rows[0]) return rows[0];
    }

    return null;
  },

  async findSubscriptionByProviderReferenceOrId(
    { providerSubscriptionId, subscriptionId },
    connection = null
  ) {
    if (providerSubscriptionId) {
      const [rows] = await runSql(
        `SELECT s.*, sp.code AS plan_code, sp.price AS plan_price, sp.currency AS plan_currency, sp.billing_interval
         FROM subscriptions s
         INNER JOIN subscription_plans sp ON sp.id = s.plan_id
         WHERE s.provider_reference = ?
         LIMIT 1`,
        [providerSubscriptionId],
        connection
      );
      if (Array.isArray(rows) && rows[0]) return rows[0];
    }

    if (subscriptionId) {
      const [rows] = await runSql(
        `SELECT s.*, sp.code AS plan_code, sp.price AS plan_price, sp.currency AS plan_currency, sp.billing_interval
         FROM subscriptions s
         INNER JOIN subscription_plans sp ON sp.id = s.plan_id
         WHERE s.id = ?
         LIMIT 1`,
        [Number(subscriptionId)],
        connection
      );
      if (Array.isArray(rows) && rows[0]) return rows[0];
    }

    return null;
  },

  async updatePaymentFromWebhook(
    paymentId,
    { status, paidAt = null, failureReason = null, cardBrand = null, cardLast4 = null, providerTransactionId = null },
    connection = null
  ) {
    await runSql(
      `UPDATE payments
       SET status = ?,
           paid_at = COALESCE(?, paid_at),
           failure_reason = ?,
           card_brand = COALESCE(?, card_brand),
           card_last4 = COALESCE(?, card_last4),
           provider_transaction_id = COALESCE(?, provider_transaction_id),
           updated_at = CURRENT_TIMESTAMP(3)
       WHERE id = ?`,
      [
        status,
        paidAt ? toMySqlUtcDateTime(paidAt) : null,
        failureReason,
        cardBrand,
        cardLast4,
        providerTransactionId,
        paymentId,
      ],
      connection
    );
  },

  async updateSubscriptionFromWebhook(
    subscriptionId,
    {
      status,
      startsAt = null,
      endsAt = null,
      providerReference = null,
      providerCustomerId = null,
      cancelAtPeriodEnd = null,
      cancelledAt = null,
    },
    connection = null
  ) {
    await runSql(
      `UPDATE subscriptions
       SET status = ?,
           starts_at = COALESCE(?, starts_at),
           ends_at = COALESCE(?, ends_at),
           provider_reference = COALESCE(?, provider_reference),
           provider_customer_id = COALESCE(?, provider_customer_id),
           cancel_at_period_end = COALESCE(?, cancel_at_period_end),
           cancelled_at = COALESCE(?, cancelled_at),
           updated_at = CURRENT_TIMESTAMP(3)
       WHERE id = ?`,
      [
        status,
        startsAt ? toMySqlUtcDateTime(startsAt) : null,
        endsAt ? toMySqlUtcDateTime(endsAt) : null,
        providerReference,
        providerCustomerId,
        cancelAtPeriodEnd === null ? null : cancelAtPeriodEnd ? 1 : 0,
        cancelledAt ? toMySqlUtcDateTime(cancelledAt) : null,
        subscriptionId,
      ],
      connection
    );
  },

  async upsertInvoiceForPayment(
    { subscriptionId, paymentId, invoiceNumber, amount, currency = 'USD', status = 'PAID', receiptUrl = null, issuedAt = new Date() },
    connection = null
  ) {
    await runSql(
      `INSERT INTO invoices (
         subscription_id,
         payment_id,
         invoice_number,
         amount,
         currency,
         issued_at,
         status,
         receipt_url
       ) VALUES (?, ?, ?, ?, ?, ?, ?, ?)
       ON DUPLICATE KEY UPDATE
         status = VALUES(status),
         receipt_url = COALESCE(VALUES(receipt_url), receipt_url)`,
      [
        subscriptionId,
        paymentId,
        invoiceNumber,
        Number(amount),
        String(currency).toUpperCase(),
        toMySqlUtcDateTime(issuedAt),
        status,
        receiptUrl,
      ],
      connection
    );
  },

  async voidInvoiceForPayment(paymentId, connection = null) {
    await runSql(
      `UPDATE invoices
       SET status = 'VOID'
       WHERE payment_id = ?`,
      [paymentId],
      connection
    );
  },
};

export default paymentRepository;
