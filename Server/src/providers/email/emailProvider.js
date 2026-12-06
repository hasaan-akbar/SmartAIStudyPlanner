
import { Resend } from 'resend';
import { env } from '../../config/environment.js';
import { logger } from '../../utils/logger.js';
import { buildPasswordResetEmail } from './emailTemplates/passwordResetEmail.js';
import { buildSubscriptionEmail } from './emailTemplates/subscriptionEmail.js';
import { buildWelcomeEmail } from './emailTemplates/welcomeEmail.js';

export class EmailProvider {
  constructor(config = env.email, { client = null } = {}) {
    this.config = config;

    this.client =
      client ||
      (config.resendApiKey
        ? new Resend(config.resendApiKey)
        : null);
  }

  isConfigured() {
    return Boolean(
      this.config.resendApiKey &&
      this.config.resendFromEmail &&
      this.client &&
      typeof this.client.emails?.send === 'function'
    );
  }

  async sendEmail({ to, subject, text, html }) {
    const toDomain =
      typeof to === 'string' && to.includes('@')
        ? to.split('@')[1]
        : 'unknown';

    if (!this.isConfigured()) {
      logger.warn('Transactional email skipped because Resend is unconfigured', {
        toDomain,
        subject,
        mode: 'unconfigured',
      });

      return { delivered: false, mode: 'unconfigured' };
    }

    const { data, error } = await this.client.emails.send({
      from: `${this.config.fromName} <${this.config.resendFromEmail}>`,
      to,
      subject,
      text,
      html,
    });

    if (error) {
      logger.error('Transactional email delivery failed via Resend', {
        toDomain,
        subject,
        error: error.message,
      });

      throw new Error(`Resend email delivery failed: ${error.message}`);
    }

    logger.info('Transactional email accepted by Resend', {
      toDomain,
      subject,
      emailId: data?.id,
    });

    return {
      delivered: true,
      mode: 'resend',
      emailId: data?.id,
    };
  }

  async sendWelcomeEmail({ to, name, verificationUrl, expiresInHours }) {
    const template = buildWelcomeEmail({
      name,
      verificationUrl,
      expiresInHours,
    });

    return this.sendEmail({ to, ...template });
  }

  async sendPasswordResetEmail({
    to,
    name,
    resetUrl,
    expiresInMinutes,
  }) {
    const template = buildPasswordResetEmail({
      name,
      resetUrl,
      expiresInMinutes,
    });

    return this.sendEmail({ to, ...template });
  }

  async sendSubscriptionEmail({
    to,
    name,
    planName,
    eventType,
    effectiveDate,
    billingPortalUrl,
  }) {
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

export const emailProvider = new EmailProvider(env.email);

export default emailProvider;
