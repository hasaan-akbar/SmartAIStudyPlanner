import crypto from 'node:crypto';
import { env } from '../../config/environment.js';
import { ERROR_CODES } from '../../constants/errorCodes.js';
import { ApiError } from '../../utils/ApiError.js';
import { timingSafeCompare } from '../../utils/tokenUtils.js';
import { PaymentProviderInterface } from './paymentProvider.interface.js';

const STRIPE_API_BASE = 'https://api.stripe.com/v1';
const WEBHOOK_TOLERANCE_SECONDS = 300;
const LAST4_REGEX = /^\d{4}$/;

function isPlaceholder(value) {
  if (typeof value !== 'string') return true;
  const trimmed = value.trim();
  return (
    trimmed.length === 0 ||
    trimmed === 'unconfigured' ||
    trimmed.startsWith('your_') ||
    trimmed.startsWith('replace_with_')
  );
}

function sanitizeLast4(value) {
  const s = String(value ?? '').trim();
  return LAST4_REGEX.test(s) ? s : null;
}

function unixSecondsToIso(value) {
  const n = Number(value);
  if (!Number.isFinite(n) || n <= 0) return null;
  return new Date(n * 1000).toISOString();
}

function parseStripeSignatureHeader(headerValue) {
  const parts = String(headerValue || '')
    .split(',')
    .map((part) => part.trim())
    .filter(Boolean);

  let timestamp = null;
  const signatures = [];

  for (const part of parts) {
    const [key, val] = part.split('=', 2);
    if (key === 't' && val) timestamp = Number(val);
    if (key === 'v1' && val) signatures.push(val.trim());
  }

  return { timestamp, signatures };
}

/**
 * Configured payment gateway adapter (SRS §8.3, BR-10, BR-13, §15).
 *
 * Security & honesty guarantees:
 * - Never collects, accepts, logs, or stores raw payment card numbers or CVV values.
 * - Supports Stripe's REST API directly over native `fetch` when `PAYMENT_PROVIDER=stripe`
 *   and real credentials are configured; degrades safely with `503 PAYMENT_PROVIDER_ERROR`
 *   when unconfigured — NEVER simulates a fake successful payment.
 * - Verifies webhook signatures in constant time (both Stripe `t=...,v1=...` signatures
 *   with replay protection and generic `x-webhook-signature` HMAC-SHA256 headers).
 */
export class ConfiguredPaymentProvider extends PaymentProviderInterface {
  constructor(config = env.payment, { fetchImpl = globalThis.fetch, nowProvider = () => new Date() } = {}) {
    super({ providerName: config.provider || 'unconfigured' });
    this.config = config;
    this.fetchImpl = fetchImpl;
    this.nowProvider = nowProvider;
  }

  isConfigured() {
    return !isPlaceholder(this.providerName) && !isPlaceholder(this.config.secretKey);
  }

  hasWebhookSecret() {
    return !isPlaceholder(this.config.webhookSecret);
  }

  ensureConfigured() {
    if (!this.isConfigured()) {
      throw ApiError.serviceUnavailable(
        'Hosted payment provider is not configured on this server. Configure PAYMENT_PROVIDER and PAYMENT_PROVIDER_SECRET_KEY before initiating checkout.',
        ERROR_CODES.PAYMENT_PROVIDER_ERROR,
        { provider: this.providerName, configured: false }
      );
    }
  }

  async stripeRequest(method, path, { formParams = null, idempotencyKey = null } = {}) {
    this.ensureConfigured();
    if (String(this.providerName).toLowerCase() !== 'stripe') {
      throw ApiError.serviceUnavailable(
        `Payment provider '${this.providerName}' requires a dedicated gateway adapter.`,
        ERROR_CODES.PAYMENT_PROVIDER_ERROR,
        { provider: this.providerName }
      );
    }

    const headers = {
      Authorization: `Bearer ${this.config.secretKey}`,
    };
    let body;

    if (formParams) {
      headers['Content-Type'] = 'application/x-www-form-urlencoded';
      const encoded = new URLSearchParams();
      for (const [k, v] of Object.entries(formParams)) {
        if (v !== undefined && v !== null) encoded.append(k, String(v));
      }
      body = encoded.toString();
    }

    if (idempotencyKey) {
      headers['Idempotency-Key'] = String(idempotencyKey).slice(0, 128);
    }

    let response;
    try {
      response = await this.fetchImpl(`${STRIPE_API_BASE}${path}`, {
        method,
        headers,
        body,
      });
    } catch {
      throw ApiError.serviceUnavailable(
        'Unable to reach the configured payment provider. Please try again shortly.',
        ERROR_CODES.PAYMENT_PROVIDER_ERROR,
        { provider: this.providerName }
      );
    }

    let payload = null;
    try {
      payload = await response.json();
    } catch {
      payload = null;
    }

    if (!response.ok) {
      throw ApiError.serviceUnavailable(
        payload?.error?.message || 'The payment provider rejected the request.',
        ERROR_CODES.PAYMENT_PROVIDER_ERROR,
        {
          provider: this.providerName,
          provider_status: response.status,
          provider_code: payload?.error?.code || null,
        }
      );
    }

    return payload;
  }

  /**
   * Verifies webhook HMAC-SHA256 signatures in constant time.
   * Supports Stripe's `stripe-signature` (`t=...,v1=...` with ±5 min replay window)
   * and standard `x-webhook-signature` hex HMAC-SHA256 headers.
   */
  verifyWebhookSignature(rawBody, headers = {}) {
    if (!this.hasWebhookSecret()) {
      return false;
    }

    const rawBuffer = Buffer.isBuffer(rawBody) ? rawBody : Buffer.from(String(rawBody ?? ''), 'utf8');
    const stripeSig = headers['stripe-signature'];
    if (stripeSig) {
      const { timestamp, signatures } = parseStripeSignatureHeader(stripeSig);
      if (!timestamp || !Number.isFinite(timestamp) || signatures.length === 0) {
        return false;
      }

      const nowSeconds = Math.floor(this.nowProvider().getTime() / 1000);
      if (Math.abs(nowSeconds - timestamp) > WEBHOOK_TOLERANCE_SECONDS) {
        return false;
      }

      const signedPayload = `${timestamp}.${rawBuffer.toString('utf8')}`;
      const expected = crypto
        .createHmac('sha256', this.config.webhookSecret)
        .update(signedPayload)
        .digest('hex');

      return signatures.some((sig) => timingSafeCompare(expected, sig));
    }

    const genericSig = String(headers['x-webhook-signature'] || '').trim();
    if (!genericSig) {
      return false;
    }

    const normalizedSig = genericSig.startsWith('sha256=') ? genericSig.slice(7) : genericSig;
    const expected = crypto
      .createHmac('sha256', this.config.webhookSecret)
      .update(rawBuffer)
      .digest('hex');

    return timingSafeCompare(expected, normalizedSig);
  }

  /**
   * Parses a verified raw webhook body into a canonical provider-agnostic billing event.
   */
  parseWebhookEvent(rawBody, providerOverride = null) {
    const text = Buffer.isBuffer(rawBody) ? rawBody.toString('utf8') : String(rawBody ?? '');
    let parsed;
    try {
      parsed = JSON.parse(text);
    } catch {
      throw ApiError.badRequest('Webhook payload must be valid JSON.', ERROR_CODES.BAD_REQUEST);
    }

    if (!parsed || typeof parsed !== 'object') {
      throw ApiError.badRequest('Webhook payload must be a JSON object.', ERROR_CODES.BAD_REQUEST);
    }

    const provider = String(providerOverride || this.providerName || 'unknown').trim().toLowerCase();
    const eventId = String(parsed.id ?? parsed.event_id ?? parsed.eventId ?? '').trim();
    const rawType = String(parsed.type ?? parsed.event_type ?? parsed.eventType ?? '').trim();

    if (!eventId || !rawType) {
      throw ApiError.badRequest(
        'Webhook event must include both event id and event type.',
        ERROR_CODES.BAD_REQUEST
      );
    }

    const obj = parsed.data?.object && typeof parsed.data.object === 'object' ? parsed.data.object : parsed.data || parsed;
    const metadata = obj.metadata && typeof obj.metadata === 'object' ? obj.metadata : {};

    let canonicalType = rawType;
    let paymentStatus = null;
    let subscriptionStatus = null;

    switch (rawType) {
      case 'checkout.session.completed':
      case 'invoice.paid':
      case 'payment.succeeded':
        canonicalType = rawType;
        paymentStatus = 'PAID';
        subscriptionStatus = 'ACTIVE';
        break;
      case 'checkout.session.expired':
      case 'payment.cancelled':
        canonicalType = rawType;
        paymentStatus = 'CANCELLED';
        subscriptionStatus = 'EXPIRED';
        break;
      case 'invoice.payment_failed':
      case 'payment_intent.payment_failed':
      case 'payment.failed':
        canonicalType = rawType;
        paymentStatus = 'FAILED';
        subscriptionStatus = 'PAST_DUE';
        break;
      case 'charge.refunded':
      case 'payment.refunded':
        canonicalType = rawType;
        paymentStatus = 'REFUNDED';
        subscriptionStatus = 'REFUNDED';
        break;
      case 'customer.subscription.deleted':
      case 'subscription.expired':
        canonicalType = rawType;
        subscriptionStatus = 'EXPIRED';
        break;
      case 'subscription.cancelled':
        canonicalType = rawType;
        subscriptionStatus = 'CANCELLED';
        break;
      case 'subscription.past_due':
        canonicalType = rawType;
        subscriptionStatus = 'PAST_DUE';
        break;
      case 'subscription.suspended':
        canonicalType = rawType;
        subscriptionStatus = 'SUSPENDED';
        break;
      case 'customer.subscription.updated': {
        const subStat = String(obj.status || '').toLowerCase();
        if (subStat === 'active') {
          subscriptionStatus = obj.cancel_at_period_end ? 'CANCELLED' : 'ACTIVE';
        } else if (subStat === 'past_due' || subStat === 'unpaid') {
          subscriptionStatus = 'PAST_DUE';
        } else if (subStat === 'canceled' || subStat === 'cancelled') {
          subscriptionStatus = 'EXPIRED';
        } else if (subStat === 'paused') {
          subscriptionStatus = 'SUSPENDED';
        }
        break;
      }
      default:
        break;
    }

    const amountCentsRaw =
      obj.amount_total ?? obj.amount_paid ?? obj.amount_cents ?? obj.amountCents ?? null;
    const amountMajorRaw =
      amountCentsRaw !== null && Number.isFinite(Number(amountCentsRaw))
        ? Number(amountCentsRaw) / 100
        : obj.amount !== undefined && Number.isFinite(Number(obj.amount))
          ? Number(obj.amount)
          : null;

    const currency = String(obj.currency || 'USD').trim().toUpperCase();

    return {
      provider,
      eventId,
      eventType: canonicalType,
      paymentStatus,
      subscriptionStatus,
      checkoutSessionId:
        rawType.startsWith('checkout.session.')
          ? String(obj.id || '').trim() || null
          : String(obj.checkout_session_id ?? metadata.checkout_session_id ?? '').trim() || null,
      providerTransactionId:
        String(
          obj.payment_intent ??
            obj.charge ??
            obj.provider_transaction_id ??
            obj.transaction_id ??
            obj.id ??
            eventId
        ).trim(),
      providerSubscriptionId:
        String(obj.subscription ?? obj.provider_subscription_id ?? metadata.provider_subscription_id ?? '').trim() ||
        (rawType.startsWith('customer.subscription.') ? String(obj.id || '').trim() || null : null),
      providerCustomerId: String(obj.customer ?? obj.provider_customer_id ?? '').trim() || null,
      userId: metadata.user_id ?? obj.client_reference_id ?? obj.user_id ?? null,
      subscriptionId: metadata.subscription_id ?? obj.subscription_id ?? null,
      planCode: metadata.plan_code ?? obj.plan_code ?? null,
      amount: amountMajorRaw,
      amountCents: amountMajorRaw !== null ? Math.round(amountMajorRaw * 100) : null,
      currency,
      periodStart:
        obj.period_start && typeof obj.period_start === 'string'
          ? obj.period_start
          : unixSecondsToIso(obj.current_period_start ?? obj.period_start),
      periodEnd:
        obj.period_end && typeof obj.period_end === 'string'
          ? obj.period_end
          : unixSecondsToIso(obj.current_period_end ?? obj.period_end),
      cancelAtPeriodEnd: Boolean(obj.cancel_at_period_end),
      invoiceNumber: String(obj.number ?? obj.invoice_number ?? '').trim() || null,
      receiptUrl:
        String(obj.hosted_invoice_url ?? obj.receipt_url ?? obj.invoice_pdf ?? '').trim() || null,
      failureReason:
        String(obj.last_payment_error?.message ?? obj.failure_reason ?? '').trim() || null,
      cardBrand:
        String(obj.payment_method_details?.card?.brand ?? obj.card_brand ?? '').trim() || null,
      cardLast4: sanitizeLast4(obj.payment_method_details?.card?.last4 ?? obj.card_last4),
    };
  }

  async createCheckoutSession({
    userId,
    userEmail,
    subscriptionId,
    planCode,
    planName,
    amountCents,
    currency = 'USD',
    billingInterval = 'monthly',
    successUrl,
    cancelUrl,
    idempotencyKey,
  }) {
    const stripeInterval = billingInterval === 'annual' ? 'year' : 'month';
    const session = await this.stripeRequest('POST', '/checkout/sessions', {
      idempotencyKey,
      formParams: {
        mode: 'subscription',
        success_url: successUrl,
        cancel_url: cancelUrl,
        client_reference_id: String(userId),
        customer_email: userEmail || undefined,
        'line_items[0][quantity]': 1,
        'line_items[0][price_data][currency]': String(currency).toLowerCase(),
        'line_items[0][price_data][unit_amount]': Math.round(Number(amountCents)),
        'line_items[0][price_data][recurring][interval]': stripeInterval,
        'line_items[0][price_data][product_data][name]': planName,
        'metadata[user_id]': String(userId),
        'metadata[plan_code]': planCode,
        'metadata[subscription_id]': String(subscriptionId),
        'subscription_data[metadata][user_id]': String(userId),
        'subscription_data[metadata][plan_code]': planCode,
        'subscription_data[metadata][subscription_id]': String(subscriptionId),
      },
    });

    return {
      sessionId: String(session.id),
      checkoutUrl: String(session.url || ''),
      status: String(session.payment_status || session.status || 'unpaid').toLowerCase(),
      provider: this.providerName,
    };
  }

  async retrieveCheckoutSession(sessionId) {
    const session = await this.stripeRequest(
      'GET',
      `/checkout/sessions/${encodeURIComponent(String(sessionId))}`
    );

    const rawPaymentStatus = String(session.payment_status || '').toLowerCase();
    const rawSessionStatus = String(session.status || '').toLowerCase();

    let status = 'pending';
    if (rawPaymentStatus === 'paid' && rawSessionStatus === 'complete') {
      status = 'verified';
    } else if (rawSessionStatus === 'expired') {
      status = 'expired';
    }

    return {
      sessionId: String(session.id),
      status,
      providerSubscriptionId: session.subscription ? String(session.subscription) : null,
      providerCustomerId: session.customer ? String(session.customer) : null,
      amountCents: Number.isFinite(Number(session.amount_total)) ? Number(session.amount_total) : null,
      currency: session.currency ? String(session.currency).toUpperCase() : 'USD',
    };
  }

  async createBillingPortalSession({ providerCustomerId, returnUrl }) {
    if (!providerCustomerId) {
      throw ApiError.conflict(
        'No external billing customer profile exists for this account yet.',
        ERROR_CODES.SUBSCRIPTION_STATE_CONFLICT
      );
    }

    const portal = await this.stripeRequest('POST', '/billing_portal/sessions', {
      formParams: {
        customer: providerCustomerId,
        return_url: returnUrl,
      },
    });

    return {
      portalUrl: String(portal.url || ''),
    };
  }

  async cancelSubscription(providerReference, { cancelAtPeriodEnd = true } = {}) {
    if (!providerReference) return { updated: false };
    await this.stripeRequest('POST', `/subscriptions/${encodeURIComponent(String(providerReference))}`, {
      formParams: {
        cancel_at_period_end: cancelAtPeriodEnd ? 'true' : 'false',
      },
    });
    return { updated: true, cancelAtPeriodEnd };
  }

  async resumeSubscription(providerReference) {
    return this.cancelSubscription(providerReference, { cancelAtPeriodEnd: false });
  }
}

export const paymentProvider = new ConfiguredPaymentProvider();

export default paymentProvider;
