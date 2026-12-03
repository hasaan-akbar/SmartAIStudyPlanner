import { ERROR_CODES } from '../../constants/errorCodes.js';
import { ApiError } from '../../utils/ApiError.js';
import { addMinutes } from '../../utils/dateUtils.js';
import { supportRepository as defaultSupportRepository } from './support.repository.js';

const DUPLICATE_BURST_WINDOW_MINUTES = 5;

function toIso(value) {
  if (!value) return null;
  const dt = value instanceof Date ? value : new Date(value);
  return Number.isNaN(dt.getTime()) ? null : dt.toISOString();
}

/**
 * Privacy-safe learner serializer (NEVER exposes admin internal triage notes).
 */
function serializeSupportRequestForUser(row) {
  if (!row) return null;
  return {
    id: Number(row.id),
    ticket_id: `SUP-${row.id}`,
    reference_id: `SUP-${row.id}`,
    user_id: row.user_id !== null && row.user_id !== undefined ? Number(row.user_id) : null,
    full_name: row.full_name,
    email: row.email,
    category: row.category,
    subject: row.subject,
    message: row.message,
    status: String(row.status || 'OPEN').toUpperCase(),
    created_at: toIso(row.created_at),
    updated_at: toIso(row.updated_at),
  };
}

/**
 * Factory creating the Support Requests domain service (Screen 50 + authenticated ticket history).
 *
 * Security invariants:
 * - `user_id` is ALWAYS derived from verified `req.user?.id ?? null` (never trusted from client body).
 * - Deduplicates via `Idempotency-Key` and rejects rapid identical spam bursts.
 * - Authenticated retrieval strictly enforces ownership (`WHERE user_id = ?`) and strips admin notes.
 */
export function createSupportService({
  repository = defaultSupportRepository,
  nowProvider = () => new Date(),
} = {}) {
  return {
    repository,

    async submitSupportRequest(payload, { authenticatedUserId = null, idempotencyKey = null } = {}) {
      const cleanIdemp =
        typeof idempotencyKey === 'string' && idempotencyKey.trim()
          ? idempotencyKey.trim().slice(0, 128)
          : null;

      if (cleanIdemp) {
        const existing = await repository.findByIdempotencyKey(cleanIdemp);
        if (existing) {
          // Ownership guard: do not leak another user's ticket if an idempotency key collides
          if (
            existing.user_id !== null &&
            authenticatedUserId !== null &&
            Number(existing.user_id) !== Number(authenticatedUserId)
          ) {
            throw ApiError.conflict(
              'This submission reference has already been used.',
              ERROR_CODES.CONFLICT
            );
          }
          return {
            ...serializeSupportRequestForUser(existing),
            duplicate: true,
          };
        }
      }

      // Spam/abuse duplicate-burst check (same email + subject within 5 minutes)
      const now = nowProvider();
      const recentDup = await repository.findRecentDuplicateSubmission({
        email: payload.email,
        subject: payload.subject,
        sinceUtc: addMinutes(now, -DUPLICATE_BURST_WINDOW_MINUTES),
      });
      if (recentDup) {
        throw ApiError.tooManyRequests(
          'A similar support request was already submitted recently. Please wait a few minutes before submitting again.',
          ERROR_CODES.RATE_LIMITED,
          { retryAfterSeconds: DUPLICATE_BURST_WINDOW_MINUTES * 60 }
        );
      }

      const result = await repository.createSupportRequest({
        userId: authenticatedUserId !== null && authenticatedUserId !== undefined ? Number(authenticatedUserId) : null,
        idempotencyKey: cleanIdemp,
        fullName: payload.full_name,
        email: payload.email,
        category: payload.category,
        subject: payload.subject,
        message: payload.message,
      });

      return {
        ...serializeSupportRequestForUser(result.row),
        duplicate: Boolean(result.duplicate),
      };
    },

    async listMySupportRequests(userId, query = {}) {
      const result = await repository.listForUser(userId, {
        page: query.page ?? 1,
        limit: query.limit ?? 10,
        status: query.status ?? 'ALL',
      });

      const requests = result.rows.map(serializeSupportRequestForUser);
      const totalPages = result.total > 0 ? Math.ceil(result.total / result.limit) : 1;

      return {
        requests,
        pagination: {
          page: result.page,
          page_size: result.limit,
          total_items: result.total,
          total_pages: totalPages,
        },
      };
    },

    async getMySupportRequest(userId, ticketId) {
      const row = await repository.findByIdForUser(Number(ticketId), Number(userId));
      if (!row) {
        throw ApiError.notFound('Support request was not found.');
      }
      return {
        request: serializeSupportRequestForUser(row),
      };
    },
  };
}

export const supportService = createSupportService();

export default supportService;
