import { mergeBackendPlanCatalog } from '../../../app/constants/plans.js';
import { normalizeApiError } from '../../../services/api/errorNormalizer.js';
import httpClient from '../../../services/api/httpClient.js';
import { validateOAuthRedirectUrl } from '../../profile/validations/connectedServicesUtils.js';
import {
  BILLING_HISTORY_PAGE_SIZE,
  normalizeBillingHistoryResponse,
} from '../validations/billingHistoryUtils.js';
import { normalizeCheckoutSession } from '../validations/checkoutUtils.js';
import { normalizeSubscriptionResponse } from '../validations/subscriptionUtils.js';
import { normalizeUsageQuotaDetails } from '../validations/usageQuotaUtils.js';

export const BILLING_INVALIDATE_EVENT = 'sasp:billing-invalidate';

export function emitBillingInvalidate() {
  if (typeof window !== 'undefined') {
    window.dispatchEvent(new CustomEvent(BILLING_INVALIDATE_EVENT));
  }
}

function isCanceledError(error) {
  return (
    error?.code === 'ERR_CANCELED' ||
    error?.name === 'CanceledError' ||
    error?.name === 'AbortError'
  );
}

/**
 * Centralized Subscription & Billing API client (SRS §12.2):
 * - GET  /api/v1/subscriptions/me
 * - POST /api/v1/subscriptions/cancel
 * - POST /api/v1/subscriptions/resume
 * - POST /api/v1/billing/portal-session
 */
export const billingService = {
  async fetchCurrentSubscription({ signal } = {}) {
    try {
      const response = await httpClient.get('/subscriptions/me', { signal });
      return normalizeSubscriptionResponse(response.data);
    } catch (error) {
      if (isCanceledError(error)) {
        const canceled = new Error('Subscription request canceled');
        canceled.isCanceled = true;
        throw canceled;
      }
      throw normalizeApiError(error, 'billing');
    }
  },

  async cancelSubscription({ reason, feedback } = {}) {
    try {
      const payload = {};
      if (reason) payload.reason = reason;
      if (feedback) payload.feedback = feedback;
      const response = await httpClient.post(
        '/subscriptions/cancel',
        Object.keys(payload).length > 0 ? payload : undefined
      );
      emitBillingInvalidate();
      return normalizeSubscriptionResponse(response.data);
    } catch (error) {
      throw normalizeApiError(error, 'billing');
    }
  },

  async resumeSubscription() {
    try {
      const response = await httpClient.post('/subscriptions/resume');
      emitBillingInvalidate();
      return normalizeSubscriptionResponse(response.data);
    } catch (error) {
      throw normalizeApiError(error, 'billing');
    }
  },

  async createBillingPortalSession() {
    try {
      const response = await httpClient.post('/billing/portal-session');
      const root = response.data?.data ?? response.data ?? {};
      const portalUrl = validateOAuthRedirectUrl(
        root.portal_url ?? root.portalUrl ?? root.url ?? ''
      );
      if (!portalUrl) {
        throw {
          response: {
            status: 500,
            data: {
              code: 'INVALID_PORTAL_URL',
              message: 'The billing server did not return a valid hosted payment portal URL.',
            },
          },
        };
      }
      return { portalUrl };
    } catch (error) {
      throw normalizeApiError(error, 'billing');
    }
  },

  /**
   * Plan Catalog & Checkout boundaries (Screen 42, SRS §12.2):
   * - GET  /api/v1/billing/plans
   * - POST /api/v1/billing/checkout-sessions
   */
  async fetchPlanCatalog({ signal } = {}) {
    try {
      const response = await httpClient.get('/billing/plans', { signal });
      return mergeBackendPlanCatalog(response.data);
    } catch (error) {
      if (isCanceledError(error)) {
        const canceled = new Error('Plan catalog request canceled');
        canceled.isCanceled = true;
        throw canceled;
      }
      throw normalizeApiError(error, 'billing');
    }
  },

  async createCheckoutSession({ planCode, billingCycle, idempotencyKey }) {
    try {
      const headers = idempotencyKey ? { 'Idempotency-Key': idempotencyKey } : undefined;
      const body = {
        plan_code: planCode,
        billing_cycle: billingCycle,
      };
      if (idempotencyKey) {
        body.idempotency_key = idempotencyKey;
      }
      const response = await httpClient.post('/billing/checkout-sessions', body, { headers });
      const normalized = normalizeCheckoutSession(response.data);
      const root = response.data?.data ?? response.data ?? {};
      const checkoutUrl =
        normalized?.checkoutUrl ||
        validateOAuthRedirectUrl(root.checkout_url ?? root.checkoutUrl ?? root.url ?? '');
      const sessionId =
        normalized?.sessionId ||
        String(root.session_id ?? root.sessionId ?? root.id ?? '').trim() ||
        null;
      return {
        checkoutUrl,
        sessionId,
        status: normalized?.status || String(root.status ?? 'unpaid').toLowerCase(),
        session: normalized,
      };
    } catch (error) {
      throw normalizeApiError(error, 'billing');
    }
  },

  /**
   * Server-side checkout transaction verification boundary (Screen 44):
   * - GET /api/v1/billing/checkout-sessions/:sessionId
   */
  async fetchCheckoutSessionStatus(sessionId, { signal } = {}) {
    try {
      const response = await httpClient.get(
        `/billing/checkout-sessions/${encodeURIComponent(String(sessionId))}`,
        { signal }
      );
      return normalizeCheckoutSession(response.data);
    } catch (error) {
      if (isCanceledError(error)) {
        const canceled = new Error('Checkout status request canceled');
        canceled.isCanceled = true;
        throw canceled;
      }
      throw normalizeApiError(error, 'billing');
    }
  },

  /**
   * Authenticated user's Billing History & Invoice Receipt boundaries (Screen 46):
   * - GET /api/v1/billing/transactions?page=1&page_size=5&status=...
   * - GET /api/v1/billing/transactions/:transactionId/receipt
   */
  async fetchBillingTransactions({
    page = 1,
    pageSize = BILLING_HISTORY_PAGE_SIZE,
    status = 'ALL',
    signal,
  } = {}) {
    try {
      const params = {
        page,
        page_size: pageSize,
      };
      if (status && status !== 'ALL') {
        params.status = status;
      }
      const response = await httpClient.get('/billing/transactions', {
        params,
        signal,
      });
      return normalizeBillingHistoryResponse(response.data, {
        requestedPage: page,
        requestedPageSize: pageSize,
      });
    } catch (error) {
      if (isCanceledError(error)) {
        const canceled = new Error('Billing history request canceled');
        canceled.isCanceled = true;
        throw canceled;
      }
      throw normalizeApiError(error, 'billing');
    }
  },

  async fetchTransactionReceipt(transactionId) {
    try {
      const response = await httpClient.get(
        `/billing/transactions/${encodeURIComponent(String(transactionId))}/receipt`
      );
      const root = response.data?.data ?? response.data ?? {};
      const receiptUrl = validateOAuthRedirectUrl(
        root.receipt_url ??
          root.receiptUrl ??
          root.invoice_url ??
          root.invoiceUrl ??
          root.hosted_invoice_url ??
          root.url ??
          ''
      );
      if (!receiptUrl) {
        throw {
          response: {
            status: 404,
            data: {
              code: 'RECEIPT_UNAVAILABLE',
              message: 'No verified invoice or receipt link is available for this transaction yet.',
            },
          },
        };
      }
      return { receiptUrl };
    } catch (error) {
      throw normalizeApiError(error, 'billing');
    }
  },

  /**
   * Authoritative Usage & Quota Details boundary (Screen 48):
   * - GET /api/v1/billing/usage
   */
  async fetchUsageQuotaDetails({ signal } = {}) {
    try {
      const response = await httpClient.get('/billing/usage', { signal });
      return normalizeUsageQuotaDetails(response.data);
    } catch (error) {
      if (isCanceledError(error)) {
        const canceled = new Error('Usage quota request canceled');
        canceled.isCanceled = true;
        throw canceled;
      }
      throw normalizeApiError(error, 'billing');
    }
  },
};
