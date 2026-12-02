import { normalizeApiError } from '../../../services/api/errorNormalizer.js';
import httpClient from '../../../services/api/httpClient.js';
import {
  normalizeDeletionRequest,
  normalizeExportRequest,
  normalizePrivacyStatusResponse,
} from '../validations/dataPrivacyValidation.js';

function isCanceledError(error) {
  return (
    error?.code === 'ERR_CANCELED' ||
    error?.name === 'CanceledError' ||
    error?.name === 'AbortError'
  );
}

/**
 * Centralized Data & Privacy API client (SRS §12.2):
 * - GET  /api/v1/privacy/status
 * - POST /api/v1/privacy/exports
 * - PUT  /api/v1/privacy/consents
 * - POST /api/v1/privacy/deletion-requests
 */
export const dataPrivacyService = {
  async fetchPrivacyStatus({ signal } = {}) {
    try {
      const response = await httpClient.get('/privacy/status', { signal });
      return normalizePrivacyStatusResponse(response.data);
    } catch (error) {
      if (isCanceledError(error)) {
        const canceled = new Error('Privacy status request canceled');
        canceled.isCanceled = true;
        throw canceled;
      }
      throw normalizeApiError(error, 'dataPrivacy');
    }
  },

  async requestDataExport({ format = 'json' } = {}) {
    try {
      const response = await httpClient.post('/privacy/exports', {
        format: format === 'csv' ? 'csv' : 'json',
      });
      const root = response.data?.data ?? response.data ?? {};
      return normalizeExportRequest(root.export_request ?? root.export ?? root);
    } catch (error) {
      throw normalizeApiError(error, 'dataPrivacy');
    }
  },

  async updateConsents(consents) {
    try {
      const response = await httpClient.put('/privacy/consents', {
        ai_personalization: Boolean(consents.aiPersonalization),
        product_telemetry: Boolean(consents.productTelemetry),
      });
      const root = response.data?.data ?? response.data ?? {};
      const next = root.consents ?? root;
      return {
        aiPersonalization: Boolean(
          next.ai_personalization ?? next.aiPersonalization ?? consents.aiPersonalization
        ),
        productTelemetry: Boolean(
          next.product_telemetry ?? next.productTelemetry ?? consents.productTelemetry
        ),
      };
    } catch (error) {
      throw normalizeApiError(error, 'dataPrivacy');
    }
  },

  async requestAccountDeletion({ confirmationPhrase, acknowledgedRetentionPolicy, currentPassword }) {
    try {
      const body = {
        confirmation_phrase: confirmationPhrase,
        acknowledged_retention_policy: Boolean(acknowledgedRetentionPolicy),
      };
      if (currentPassword) {
        body.current_password = currentPassword;
      }
      const response = await httpClient.post('/privacy/deletion-requests', body);
      const root = response.data?.data ?? response.data ?? {};
      return normalizeDeletionRequest(root.deletion_request ?? root);
    } catch (error) {
      throw normalizeApiError(error, 'dataPrivacy');
    }
  },
};
