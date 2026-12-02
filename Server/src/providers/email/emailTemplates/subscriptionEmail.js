/**
 * Subscription lifecycle email template builder (SRS §8, FR-NOTIF-01).
 *
 * @param {{ name?: string, planName?: string, eventType?: 'activated'|'renewed'|'cancelled'|'payment_failed', effectiveDate?: string, billingPortalUrl?: string }} params
 * @returns {{ subject: string, text: string, html: string }}
 */
export function buildSubscriptionEmail({
  name = 'Student',
  planName = 'Premium',
  eventType = 'activated',
  effectiveDate = '',
  billingPortalUrl = '',
} = {}) {
  const safeName = String(name).replace(/[<>]/g, '');
  const safePlan = String(planName).replace(/[<>]/g, '');

  const subjectsByEvent = {
    activated: `Your ${safePlan} Subscription Is Active`,
    renewed: `Your ${safePlan} Subscription Has Renewed`,
    cancelled: `Your ${safePlan} Subscription Cancellation Confirmed`,
    payment_failed: `Action Needed: Payment Issue on Your ${safePlan} Subscription`,
  };

  const subject = subjectsByEvent[eventType] || `Subscription Update — ${safePlan}`;

  const text = [
    `Hello ${safeName},`,
    '',
    `This is a confirmation regarding your Smart AI Study Planner (${safePlan}) subscription (${eventType}).`,
    effectiveDate ? `Effective date: ${effectiveDate}` : '',
    billingPortalUrl ? `Manage billing: ${billingPortalUrl}` : '',
  ]
    .filter(Boolean)
    .join('\n');

  const html = `
    <div style="font-family: Inter, Arial, sans-serif; color: #14243A; line-height: 1.6;">
      <h2 style="color: #0F766E;">${subject}</h2>
      <p>Hello ${safeName},</p>
      <p>This is an update regarding your <strong>${safePlan}</strong> subscription.</p>
      ${effectiveDate ? `<p><strong>Effective date:</strong> ${effectiveDate}</p>` : ''}
      ${billingPortalUrl ? `<p><a href="${billingPortalUrl}" style="color: #0F766E; font-weight: 600;">Manage Plan &amp; Billing</a></p>` : ''}
    </div>
  `.trim();

  return { subject, text, html };
}

export default buildSubscriptionEmail;
