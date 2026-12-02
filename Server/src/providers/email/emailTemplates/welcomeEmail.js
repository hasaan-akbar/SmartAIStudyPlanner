/**
 * Welcome & email verification template builder (FR-AUTH-01, FR-AUTH-06).
 *
 * @param {{ name: string, verificationUrl: string, expiresInHours?: number }} params
 * @returns {{ subject: string, text: string, html: string }}
 */
export function buildWelcomeEmail({ name = 'Student', verificationUrl = '', expiresInHours = 24 } = {}) {
  const safeName = String(name).replace(/[<>]/g, '');
  const subject = 'Welcome to Smart AI Study Planner — Verify Your Email';

  const text = [
    `Hello ${safeName},`,
    '',
    'Welcome to Smart AI Study Planner.',
    'Please verify your email address using the link below:',
    verificationUrl,
    '',
    `This link expires in ${expiresInHours} hours and can only be used once.`,
    'If you did not create this account, you may safely ignore this email.',
  ].join('\n');

  const html = `
    <div style="font-family: Inter, Arial, sans-serif; color: #14243A; line-height: 1.6;">
      <h2 style="color: #0F766E;">Welcome to Smart AI Study Planner</h2>
      <p>Hello ${safeName},</p>
      <p>Please verify your email address to complete your account setup:</p>
      <p><a href="${verificationUrl}" style="color: #0F766E; font-weight: 600;">Verify Email Address</a></p>
      <p style="font-size: 13px; color: #64748B;">
        This single-use verification link expires in ${expiresInHours} hours. If you did not create this account, you can safely ignore this message.
      </p>
    </div>
  `.trim();

  return { subject, text, html };
}

export default buildWelcomeEmail;
