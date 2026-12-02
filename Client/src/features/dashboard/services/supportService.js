import { normalizeApiError } from '../../../services/api/errorNormalizer.js';
import httpClient from '../../../services/api/httpClient.js';
import {
  buildSupportRequestPayload,
  normalizeSupportSubmissionResponse,
} from '../validations/supportValidation.js';

/**
 * Support Request API boundary (Screen 50):
 * - POST /api/v1/support/requests
 *
 * Uses Idempotency-Key header to prevent duplicate ticket creation on retries/double-clicks,
 * and passes authenticated user context (via httpClient JWT header + optional user_id) when signed in.
 */
export const supportService = {
  async submitSupportRequest({
    fullName,
    email,
    category,
    subject,
    message,
    authenticatedUser = null,
    idempotencyKey,
  }) {
    try {
      const payload = buildSupportRequestPayload({
        fullName,
        email,
        category,
        subject,
        message,
        authenticatedUser,
      });
      const headers = idempotencyKey ? { 'Idempotency-Key': idempotencyKey } : undefined;
      const response = await httpClient.post('/support/requests', payload, { headers });
      return normalizeSupportSubmissionResponse(response.data, email);
    } catch (error) {
      throw normalizeApiError(error, 'support');
    }
  },
};
