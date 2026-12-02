import { normalizeApiError } from '../../../services/api/errorNormalizer.js';
import httpClient from '../../../services/api/httpClient.js';
import {
  normalizeIntegrationItem,
  normalizeIntegrationsResponse,
  validateOAuthRedirectUrl,
} from '../validations/connectedServicesUtils.js';

function isCanceledError(error) {
  return (
    error?.code === 'ERR_CANCELED' ||
    error?.name === 'CanceledError' ||
    error?.name === 'AbortError'
  );
}

/**
 * Centralized Connected Services API client (SRS §12.2):
 * - GET    /api/v1/integrations
 * - POST   /api/v1/integrations/:provider/connect
 * - DELETE /api/v1/integrations/:provider
 */
export const connectedServicesService = {
  async listIntegrations({ signal } = {}) {
    try {
      const response = await httpClient.get('/integrations', { signal });
      return normalizeIntegrationsResponse(response.data);
    } catch (error) {
      if (isCanceledError(error)) {
        const canceled = new Error('Integrations request canceled');
        canceled.isCanceled = true;
        throw canceled;
      }
      throw normalizeApiError(error, 'integrations');
    }
  },

  async connectIntegration(provider) {
    try {
      const response = await httpClient.post(
        `/integrations/${encodeURIComponent(String(provider))}/connect`
      );
      const root = response.data?.data ?? response.data ?? {};
      const authUrl = validateOAuthRedirectUrl(
        root.authorization_url ?? root.authorizationUrl ?? root.redirect_url ?? ''
      );
      if (authUrl) {
        return { requiresRedirect: true, authorizationUrl: authUrl };
      }

      const item = normalizeIntegrationItem(root.integration ?? root.service ?? root);
      return { requiresRedirect: false, integration: item };
    } catch (error) {
      throw normalizeApiError(error, 'integrations');
    }
  },

  async disconnectIntegration(provider) {
    try {
      await httpClient.delete(`/integrations/${encodeURIComponent(String(provider))}`);
      return { disconnectedProvider: String(provider) };
    } catch (error) {
      throw normalizeApiError(error, 'integrations');
    }
  },
};
