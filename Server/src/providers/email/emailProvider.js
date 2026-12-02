import { env } from '../../config/environment.js';
import { ApiError } from '../../utils/ApiError.js';
import { logger } from '../../utils/logger.js';
import { buildPasswordResetEmail } from './emailTemplates/passwordResetEmail.js';
import { buildSubscriptionEmail } from './emailTemplates/subscriptionEmail.js';
import { buildWelcomeEmail } from './emailTemplates/welcomeEmail.js';

/**
 * Provider-independent transactional email delivery adapter (FR-AUTH-06, NFR-AVAIL-01).
 *
 * NOTE: `nodemailer` is not yet installed in `Server/package.json`. Once installed
 * in the implementation phase, wire SMTP transport creation inside `sendEmail()`.
 * Never log raw reset or verification tokens in delivery logs.
 */
export class EmailProvider {
  constructor(config = env.email) {
    this.config = config;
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
   * Dispatches an email message via the configured transport.
   * @param {{ to: string, subject: string, text: string, html: string }} message
   */
  async sendEmail({ to, subject }) {
    logger.info('Email dispatch requested (adapter initialized)', {
      toDomain: typeof to === 'string' && to.includes('@') ? to.split('@')[1] : 'unknown',
      subject,
      configured: this.isConfigured(),
    });

    // TODO(phase-auth): Integrate SMTP transport (e.g., nodemailer) or transactional email API.
    throw ApiError.notImplemented(
      'Transactional email delivery transport is structurally initialized and awaiting SMTP adapter implementation.'
    );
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
