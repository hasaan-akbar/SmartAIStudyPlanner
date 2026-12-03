import { env } from '../../config/environment.js';
import { logger } from '../../utils/logger.js';
import { buildPasswordResetEmail } from './emailTemplates/passwordResetEmail.js';
import { buildSubscriptionEmail } from './emailTemplates/subscriptionEmail.js';
import { buildWelcomeEmail } from './emailTemplates/welcomeEmail.js';

/**
 * Provider-independent transactional email delivery adapter (FR-AUTH-06, NFR-AVAIL-01).
 *
 * Security & resilience guarantees:
 * - NEVER logs raw verification/reset tokens, URLs containing tokens, HTML bodies, or SMTP credentials.
 * - Supports an injectable custom transport (`transport.sendMail`) for testing or future `nodemailer` SMTP wiring.
 * - Degrades gracefully when SMTP is unconfigured so auth registration/recovery flows remain testable locally
 *   without throwing unhandled errors or crashing unrelated modules.
 */
export class EmailProvider {
  constructor(config = env.email, { transport = null } = {}) {
    this.config = config;
    this.transport = transport;
  }

  isConfigured() {
    return (
      Boolean(this.config.smtpHost) &&
      !this.config.smtpHost.includes('example.com') &&
      Boolean(this.config.smtpUser) &&
      !this.config.smtpUser.startsWith('your_')
    );
  }

  /**
   * Dispatches an email message via the configured transport or records a safe non-secret fallback notice.
   * @param {{ to: string, subject: string, text: string, html: string }} message
   * @returns {Promise<{ delivered: boolean, mode: 'transport' | 'unconfigured' | 'smtp_pending_transport' }>}
   */
  async sendEmail({ to, subject, text, html }) {
    const toDomain = typeof to === 'string' && to.includes('@') ? to.split('@')[1] : 'unknown';

    if (this.transport && typeof this.transport.sendMail === 'function') {
      await this.transport.sendMail({
        from: `"${this.config.fromName}" <${this.config.fromAddress}>`,
        to,
        subject,
        text,
        html,
      });

      logger.info('Transactional email dispatched via configured transport', {
        toDomain,
        subject,
      });
      return { delivered: true, mode: 'transport' };
    }

    if (!this.isConfigured()) {
      logger.warn('Transactional email skipped because SMTP provider is unconfigured', {
        toDomain,
        subject,
        mode: 'unconfigured',
      });
      return { delivered: false, mode: 'unconfigured' };
    }

    // SMTP host/user are configured, but no runtime SMTP client (e.g., nodemailer) is attached yet.
    logger.warn('SMTP settings detected but no runtime SMTP transport library is attached', {
      toDomain,
      subject,
      smtpHost: this.config.smtpHost,
      smtpPort: this.config.smtpPort,
      mode: 'smtp_pending_transport',
    });
    return { delivered: false, mode: 'smtp_pending_transport' };
  }

  async sendWelcomeEmail({ to, name, verificationUrl, expiresInHours }) {
    const template = buildWelcomeEmail({ name, verificationUrl, expiresInHours });
    return this.sendEmail({ to, ...template });
  }

  async sendPasswordResetEmail({ to, name, resetUrl, expiresInMinutes }) {
    const template = buildPasswordResetEmail({ name, resetUrl, expiresInMinutes });
    return this.sendEmail({ to, ...template });
  }

  async sendSubscriptionEmail({ to, name, planName, eventType, effectiveDate, billingPortalUrl }) {
    const template = buildSubscriptionEmail({
      name,
      planName,
      eventType,
      effectiveDate,
      billingPortalUrl,
    });
    return this.sendEmail({ to, ...template });
  }
}

export const emailProvider = new EmailProvider();

export default emailProvider;
