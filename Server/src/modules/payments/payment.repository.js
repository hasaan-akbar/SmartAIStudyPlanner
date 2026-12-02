import { executeQuery } from '../../database/connection.js';
import { ApiError } from '../../utils/ApiError.js';

/**
 * Payments, invoices, and webhook deduplication repository
 * (`payments`, `invoices`, `payment_webhook_events`) (SRS §8.3, §11, BR-13).
 *
 * Security rule: NEVER persist raw card numbers, CVV, or payment credentials.
 */
export const paymentRepository = {
  async findTransactionsByUser(userId, { limit = 10, offset = 0 } = {}) {
    const sql = `
      SELECT p.id, p.subscription_id, p.provider, p.provider_transaction_id, p.amount,
             p.currency, p.status, p.paid_at, i.invoice_number, i.receipt_url
      FROM payments p
      INNER JOIN subscriptions s ON s.id = p.subscription_id
      LEFT JOIN invoices i ON i.subscription_id = p.subscription_id
      WHERE s.user_id = ?
      ORDER BY p.created_at DESC
      LIMIT ? OFFSET ?
    `;
    const [rows] = await executeQuery(sql, [userId, limit, offset]);
    return rows;
  },

  async findWebhookEventByProviderEventId(_provider, _eventId) {
    throw ApiError.notImplemented('paymentRepository.findWebhookEventByProviderEventId is awaiting implementation.');
  },

  async recordWebhookEvent(_eventData, _connection) {
    throw ApiError.notImplemented('paymentRepository.recordWebhookEvent is awaiting implementation.');
  },

  async createPaymentAndInvoice(_paymentData, _connection) {
    throw ApiError.notImplemented('paymentRepository.createPaymentAndInvoice is awaiting implementation.');
  },
};

export default paymentRepository;
