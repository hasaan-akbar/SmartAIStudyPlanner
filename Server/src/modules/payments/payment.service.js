import { env } from '../../config/environment.js';
import { ERROR_CODES } from '../../constants/errorCodes.js';
import {
  BILLING_CYCLES,
  PLAN_CODES,
  SUBSCRIPTION_STATUSES,
} from '../../constants/subscriptionPlans.js';
import { withTransaction } from '../../database/connection.js';
import { paymentProvider as defaultPaymentProvider } from '../../providers/payment/configuredPaymentProvider.js';
import { ApiError } from '../../utils/ApiError.js';
import { addDays } from '../../utils/dateUtils.js';
import { logger } from '../../utils/logger.js';
import { paymentRepository as defaultPaymentRepository } from './payment.repository.js';

function toIso(value) {
  if (!value) return null;
  const dt = value instanceof Date ? value : new Date(value);
  return Number.isNaN(dt.getTime()) ? null : dt.toISOString();
}

function resolveRequestedPlanCode({ planCode, billingCycle }) {
  if (planCode) return String(planCode).trim().toLowerCase();
  if (billingCycle === BILLING_CYCLES.ANNUAL) return PLAN_CODES.PREMIUM_ANNUAL;
  if (billingCycle === BILLING_CYCLES.MONTHLY) return PLAN_CODES.PREMIUM_MONTHLY;
  return null;
}

function mapPaymentRowToCheckoutStatus(row) {
  const status = String(row.status || 'PENDING').toUpperCase();
  if (status === 'PAID') return 'verified';
  if (status === 'FAILED') return 'failed';
  if (status === 'CANCELLED') return 'cancelled';
  if (status === 'REFUNDED') return 'failed';
  return 'pending';
}

function serializeCheckoutRow(row, checkoutUrl = null) {
  const amountMajor = Number(row.amount ?? 0);
  return {
    session_id: row.checkout_session_id || row.provider_transaction_id,
    reference_code: row.checkout_session_id || row.provider_transaction_id,
    status: mapPaymentRowToCheckoutStatus(row),
    provider_name: row.provider,
    plan_code: row.plan_code,
    plan_name: row.plan_name,
    billing_cycle: row.billing_interval || 'monthly',
    amount: amountMajor,
    amount_cents: Math.round(amountMajor * 100),
    currency: String(row.currency || 'USD').toUpperCase(),
    checkout_url: checkoutUrl || null,
    failure_reason: row.failure_reason || null,
    created_at: toIso(row.created_at),
    verified_at: row.status === 'PAID' ? toIso(row.paid_at) : null,
  };
}

function serializeTransactionRow(row) {
  const amountMajor = Number(row.amount ?? 0);
  const status = String(row.status || 'PENDING').toUpperCase();
  return {
    id: Number(row.id),
    user_id: Number(row.user_id),
    subscription_id: Number(row.subscription_id),
    invoice_number: row.invoice_number || row.provider_transaction_id || `TXN-${row.id}`,
    reference_code: row.provider_transaction_id,
    provider: row.provider,
    plan_code: row.plan_code || null,
    plan_name: row.plan_name || 'Premium',
    amount: amountMajor,
    amount_cents: Math.round(amountMajor * 100),
    currency: String(row.currency || 'USD').toUpperCase(),
    status,
    billing_date: toIso(row.paid_at || row.created_at),
    paid_at: toIso(row.paid_at),
    created_at: toIso(row.created_at),
    failure_reason: row.failure_reason || null,
    card_brand: row.card_brand || null,
    card_last4: row.card_last4 || null,
    receipt_url: row.receipt_url || null,
    receipt_available: Boolean(row.receipt_url),
  };
}

/**
 * Factory creating the Payments, Checkout, Billing History, and Webhook service
 * (SRS §8.3, BR-10, BR-13).
 *
 * Security invariants:
 * - Checkout prices & currencies are ALWAYS resolved from `subscription_plans` on the server.
 * - Paid entitlements activate ONLY via cryptographically verified provider webhooks.
 * - Duplicate webhook events are handled idempotently inside a MySQL transaction.
 * - Unconfigured providers fail safely with `503 PAYMENT_PROVIDER_ERROR` (never fake-success).
 */
export function createPaymentService({
  repository = defaultPaymentRepository,
  provider = defaultPaymentProvider,
  transactionRunner = withTransaction,
  clientBaseUrl = env.appClientUrl,
  nowProvider = () => new Date(),
} = {}) {
  return {
    repository,
    provider,

    async createCheckoutSession(userId, payload = {}, headerIdempotencyKey = null) {
      const idempotencyKey =
        String(headerIdempotencyKey || payload.idempotencyKey || '').trim().slice(0, 128) || null;

      // Return idempotently if this exact user + idempotency key already created a checkout session.
      if (idempotencyKey) {
        const existing = await repository.findPaymentByIdempotencyKeyForUser(userId, idempotencyKey);
        if (existing) {
          return serializeCheckoutRow(existing);
        }
      }

      const targetPlanCode = resolveRequestedPlanCode(payload);
      if (!targetPlanCode || targetPlanCode === PLAN_CODES.FREE) {
        throw ApiError.badRequest(
          'Checkout requires an active paid Premium plan code.',
          ERROR_CODES.BAD_REQUEST,
          { plan_code: targetPlanCode }
        );
      }

      const plan = await repository.findPlanByCode(targetPlanCode);
      if (!plan || !plan.is_active || Number(plan.price) <= 0) {
        throw ApiError.badRequest(
          'Selected subscription plan is not available for checkout.',
          ERROR_CODES.BAD_REQUEST,
          { plan_code: targetPlanCode }
        );
      }

      const activeSub = await repository.findActivePaidSubscriptionForUser(userId);
      if (
        activeSub &&
        activeSub.status === SUBSCRIPTION_STATUSES.ACTIVE &&
        String(activeSub.plan_code).toLowerCase() === String(plan.code).toLowerCase()
      ) {
        throw ApiError.conflict(
          'Your account already has an active subscription on this plan.',
          ERROR_CODES.SUBSCRIPTION_STATE_CONFLICT,
          { plan_code: plan.code, subscription_id: Number(activeSub.id) }
        );
      }

      // Enforce real provider configuration — never simulate a fake paid checkout.
      if (typeof provider.isConfigured === 'function' && !provider.isConfigured()) {
        throw ApiError.serviceUnavailable(
          'Hosted payment provider is not configured on this server. Checkout cannot be started until PAYMENT_PROVIDER and PAYMENT_PROVIDER_SECRET_KEY are configured.',
          ERROR_CODES.PAYMENT_PROVIDER_ERROR,
          { provider: provider.providerName, configured: false }
        );
      }

      const user = await repository.findUserById(userId);
      const amountMajor = Number(plan.price);
      const amountCents = Math.round(amountMajor * 100);
      const currency = String(plan.currency || 'USD').toUpperCase();
      const now = nowProvider();

      // Step 1: Create PENDING subscription record so provider metadata carries authoritative subscription_id
      const subscriptionId = await repository.createPendingSubscription(userId, plan.id, now);

      const safeBase = String(clientBaseUrl || 'http://localhost:5173').replace(/\/+$/, '');
      const successUrl = `${safeBase}/billing/checkout-pending?session_id={CHECKOUT_SESSION_ID}`;
      const cancelUrl = `${safeBase}/billing/payment-result?status=cancelled`;

      // Step 2: Request hosted checkout session from trusted payment provider
      const providerSession = await provider.createCheckoutSession({
        userId,
        userEmail: user?.email || undefined,
        subscriptionId,
        planCode: plan.code,
        planName: plan.name,
        amountCents,
        currency,
        billingInterval: plan.billing_interval,
        successUrl,
        cancelUrl,
        idempotencyKey,
      });

      // Step 3: Record PENDING payment referencing the provider's checkout session ID
      await repository.createPendingPayment({
        subscriptionId,
        provider: providerSession.provider || provider.providerName,
        providerTransactionId: providerSession.sessionId,
        checkoutSessionId: providerSession.sessionId,
        idempotencyKey,
        amount: amountMajor,
        currency,
      });

      return {
        session_id: providerSession.sessionId,
        reference_code: providerSession.sessionId,
        status: 'pending',
        provider_name: providerSession.provider || provider.providerName,
        plan_code: plan.code,
        plan_name: plan.name,
        billing_cycle: plan.billing_interval,
        amount: amountMajor,
        amount_cents: amountCents,
        currency,
        checkout_url: providerSession.checkoutUrl,
        created_at: now.toISOString(),
        verified_at: null,
      };
    },

    async getCheckoutSessionStatus(userId, sessionId) {
      const row = await repository.findCheckoutSessionForUser(userId, sessionId);
      if (!row) {
        throw ApiError.notFound('Checkout session was not found.');
      }

      // If still PENDING in DB and provider supports read-only status verification, check provider
      // (Note: does NOT grant Premium locally without authoritative webhook/provider paid confirmation).
      if (
        String(row.status).toUpperCase() === 'PENDING' &&
        typeof provider.isConfigured === 'function' &&
        provider.isConfigured() &&
        typeof provider.retrieveCheckoutSession === 'function'
      ) {
        try {
          const remote = await provider.retrieveCheckoutSession(row.checkout_session_id || sessionId);
          if (remote?.status === 'expired' || remote?.status === 'cancelled') {
            await repository.updatePaymentFromWebhook(row.id, {
              status: 'CANCELLED',
              failureReason: 'Checkout session expired before payment completion.',
            });
            return serializeCheckoutRow({ ...row, status: 'CANCELLED' });
          }
        } catch (error) {
          logger.warn('Provider checkout session status refresh failed; returning persisted state', {
            userId,
            sessionId,
            errorCode: error?.code || 'PAYMENT_PROVIDER_ERROR',
          });
        }
      }

      return serializeCheckoutRow(row);
    },

    async createBillingPortalSession(userId) {
      const activeSub = await repository.findActivePaidSubscriptionForUser(userId);
      if (!activeSub || !activeSub.provider_customer_id) {
        throw ApiError.conflict(
          'No active external billing profile exists for this account yet.',
          ERROR_CODES.SUBSCRIPTION_STATE_CONFLICT
        );
      }

      if (typeof provider.isConfigured === 'function' && !provider.isConfigured()) {
        throw ApiError.serviceUnavailable(
          'Hosted billing portal is unavailable because payment provider credentials are not configured.',
          ERROR_CODES.PAYMENT_PROVIDER_ERROR,
          { provider: provider.providerName }
        );
      }

      const safeBase = String(clientBaseUrl || 'http://localhost:5173').replace(/\/+$/, '');
      const portal = await provider.createBillingPortalSession({
        providerCustomerId: activeSub.provider_customer_id,
        returnUrl: `${safeBase}/settings/billing/manage`,
      });

      return {
        portal_url: portal.portalUrl,
      };
    },

    async listTransactions(userId, query = {}) {
      const result = await repository.findTransactionsByUser(userId, {
        page: query.page ?? 1,
        limit: query.limit ?? 10,
        status: query.status ?? 'ALL',
      });

      const transactions = result.rows.map(serializeTransactionRow);
      const totalPages = result.total > 0 ? Math.ceil(result.total / result.limit) : 1;

      return {
        transactions,
        pagination: {
          page: result.page,
          page_size: result.limit,
          total_items: result.total,
          total_pages: totalPages,
        },
      };
    },

    async getTransactionReceipt(userId, transactionId) {
      const row = await repository.findTransactionReceiptForUser(userId, transactionId);
      if (!row) {
        throw ApiError.notFound('Billing transaction was not found.');
      }

      if (!row.receipt_url) {
        throw ApiError.notFound(
          'No verified invoice or receipt link is available for this transaction yet.',
          'RECEIPT_UNAVAILABLE'
        );
      }

      return {
        transaction_id: Number(row.id),
        invoice_number: row.invoice_number,
        receipt_url: row.receipt_url,
      };
    },

    /**
     * Authoritative server-to-server webhook processor (SRS §8.3, BR-10, BR-13).
     * 1. Cryptographically verifies signature against raw bytes.
     * 2. Deduplicates `(provider, event_id)` atomically inside a MySQL transaction.
     * 3. Validates payment amount & currency before activating Premium entitlements.
     */
    async processProviderWebhook(providerName, rawBody, headers = {}) {
      const normalizedProvider = String(providerName || '').trim().toLowerCase();
      if (!normalizedProvider) {
        throw ApiError.badRequest('Payment provider path parameter is required.');
      }

      const isValid = provider.verifyWebhookSignature(rawBody, headers);
      if (!isValid) {
        throw ApiError.unauthorized(
          'Payment webhook cryptographic signature verification failed.',
          ERROR_CODES.WEBHOOK_SIGNATURE_INVALID,
          { provider: normalizedProvider }
        );
      }

      const event = provider.parseWebhookEvent(rawBody, normalizedProvider);
      const now = nowProvider();

      return transactionRunner(async (connection) => {
        const dedupe = await repository.recordWebhookEventIfNew(
          {
            provider: normalizedProvider,
            eventId: event.eventId,
            eventType: event.eventType,
            payloadSummary: {
              eventType: event.eventType,
              paymentStatus: event.paymentStatus,
              subscriptionStatus: event.subscriptionStatus,
              amount: event.amount,
              currency: event.currency,
              checkoutSessionId: event.checkoutSessionId,
            },
          },
          connection
        );

        if (dedupe.isDuplicate) {
          logger.info('Duplicate payment webhook event ignored idempotently', {
            provider: normalizedProvider,
            eventId: event.eventId,
            eventType: event.eventType,
          });
          return {
            received: true,
            duplicate: true,
            event_id: event.eventId,
            event_type: event.eventType,
          };
        }

        const paymentRow = await repository.findPaymentForWebhookEvent(
          {
            provider: normalizedProvider,
            checkoutSessionId: event.checkoutSessionId,
            providerTransactionId: event.providerTransactionId,
            subscriptionId: event.subscriptionId,
          },
          connection
        );

        const subscriptionRow = paymentRow
          ? {
              id: paymentRow.subscription_id,
              user_id: paymentRow.user_id,
              plan_id: paymentRow.plan_id,
              status: paymentRow.subscription_status,
              plan_code: paymentRow.plan_code,
              plan_price: paymentRow.plan_price,
              plan_currency: paymentRow.plan_currency,
              billing_interval: paymentRow.billing_interval,
            }
          : await repository.findSubscriptionByProviderReferenceOrId(
              {
                providerSubscriptionId: event.providerSubscriptionId,
                subscriptionId: event.subscriptionId,
              },
              connection
            );

        if (!paymentRow && !subscriptionRow) {
          await repository.updateWebhookEventStatus(dedupe.webhookRecordId, 'FAILED', now, connection);
          logger.warn('Verified webhook event did not match any local payment or subscription', {
            provider: normalizedProvider,
            eventId: event.eventId,
            eventType: event.eventType,
          });
          return {
            received: true,
            duplicate: false,
            processed: false,
            event_id: event.eventId,
            event_type: event.eventType,
          };
        }

        if (event.paymentStatus === 'PAID') {
          const expectedAmount = Number(paymentRow?.amount ?? subscriptionRow?.plan_price ?? 0);
          const expectedCurrency = String(
            paymentRow?.currency ?? subscriptionRow?.plan_currency ?? 'USD'
          ).toUpperCase();

          // Reject tampered or mismatched charge amounts before granting Premium entitlements
          if (
            event.amount !== null &&
            (Math.abs(Number(event.amount) - expectedAmount) > 0.01 ||
              event.currency !== expectedCurrency)
          ) {
            await repository.updateWebhookEventStatus(
              dedupe.webhookRecordId,
              'FAILED',
              now,
              connection
            );
            throw ApiError.badRequest(
              'Verified webhook payment amount or currency does not match authoritative plan pricing.',
              ERROR_CODES.BAD_REQUEST,
              {
                expected_amount: expectedAmount,
                expected_currency: expectedCurrency,
              }
            );
          }

          if (paymentRow) {
            await repository.updatePaymentFromWebhook(
              paymentRow.id,
              {
                status: 'PAID',
                paidAt: now,
                failureReason: null,
                cardBrand: event.cardBrand,
                cardLast4: event.cardLast4,
                providerTransactionId: event.providerTransactionId,
              },
              connection
            );
          }

          const durationDays =
            String(subscriptionRow.billing_interval || 'monthly') === 'annual' ? 365 : 30;
          const periodStart = event.periodStart ? new Date(event.periodStart) : now;
          const periodEnd = event.periodEnd ? new Date(event.periodEnd) : addDays(periodStart, durationDays);

          await repository.updateSubscriptionFromWebhook(
            subscriptionRow.id,
            {
              status: SUBSCRIPTION_STATUSES.ACTIVE,
              startsAt: periodStart,
              endsAt: periodEnd,
              providerReference: event.providerSubscriptionId,
              providerCustomerId: event.providerCustomerId,
              cancelAtPeriodEnd: false,
              cancelledAt: null,
            },
            connection
          );

          if (paymentRow) {
            const invoiceNumber =
              event.invoiceNumber || `INV-${subscriptionRow.id}-${paymentRow.id}`;
            await repository.upsertInvoiceForPayment(
              {
                subscriptionId: subscriptionRow.id,
                paymentId: paymentRow.id,
                invoiceNumber,
                amount: expectedAmount,
                currency: expectedCurrency,
                status: 'PAID',
                receiptUrl: event.receiptUrl,
                issuedAt: now,
              },
              connection
            );
          }
        } else if (event.paymentStatus === 'FAILED') {
          if (paymentRow) {
            await repository.updatePaymentFromWebhook(
              paymentRow.id,
              {
                status: 'FAILED',
                failureReason: event.failureReason || 'Payment authorization failed.',
                cardBrand: event.cardBrand,
                cardLast4: event.cardLast4,
              },
              connection
            );
          }
          if (subscriptionRow) {
            const nextSubStatus =
              subscriptionRow.status === SUBSCRIPTION_STATUSES.ACTIVE
                ? SUBSCRIPTION_STATUSES.PAST_DUE
                : subscriptionRow.status === SUBSCRIPTION_STATUSES.PENDING
                  ? SUBSCRIPTION_STATUSES.EXPIRED
                  : SUBSCRIPTION_STATUSES.PAST_DUE;
            await repository.updateSubscriptionFromWebhook(
              subscriptionRow.id,
              { status: nextSubStatus },
              connection
            );
          }
        } else if (event.paymentStatus === 'CANCELLED') {
          if (paymentRow) {
            await repository.updatePaymentFromWebhook(
              paymentRow.id,
              {
                status: 'CANCELLED',
                failureReason: event.failureReason || 'Checkout was cancelled or expired.',
              },
              connection
            );
          }
          if (subscriptionRow && subscriptionRow.status === SUBSCRIPTION_STATUSES.PENDING) {
            await repository.updateSubscriptionFromWebhook(
              subscriptionRow.id,
              { status: SUBSCRIPTION_STATUSES.EXPIRED },
              connection
            );
          }
        } else if (event.paymentStatus === 'REFUNDED') {
          if (paymentRow) {
            await repository.updatePaymentFromWebhook(
              paymentRow.id,
              {
                status: 'REFUNDED',
                failureReason: event.failureReason || 'Payment refunded.',
              },
              connection
            );
            await repository.voidInvoiceForPayment(paymentRow.id, connection);
          }
          if (subscriptionRow) {
            await repository.updateSubscriptionFromWebhook(
              subscriptionRow.id,
              {
                status: SUBSCRIPTION_STATUSES.REFUNDED,
                cancelAtPeriodEnd: true,
              },
              connection
            );
          }
        } else if (event.subscriptionStatus && subscriptionRow) {
          await repository.updateSubscriptionFromWebhook(
            subscriptionRow.id,
            {
              status: event.subscriptionStatus,
              endsAt: event.periodEnd ? new Date(event.periodEnd) : null,
              cancelAtPeriodEnd:
                event.subscriptionStatus === SUBSCRIPTION_STATUSES.CANCELLED
                  ? true
                  : event.subscriptionStatus === SUBSCRIPTION_STATUSES.ACTIVE
                    ? false
                    : null,
              cancelledAt:
                event.subscriptionStatus === SUBSCRIPTION_STATUSES.CANCELLED ? now : null,
            },
            connection
          );
        }

        await repository.updateWebhookEventStatus(dedupe.webhookRecordId, 'PROCESSED', now, connection);

        return {
          received: true,
          duplicate: false,
          processed: true,
          event_id: event.eventId,
          event_type: event.eventType,
        };
      });
    },
  };
}

export const paymentService = createPaymentService();

export default paymentService;
