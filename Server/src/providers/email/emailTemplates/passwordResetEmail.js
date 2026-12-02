/**
 * Password reset email template builder (FR-AUTH-06).
 *
 * @param {{ name?: string, resetUrl: string, expiresInMinutes?: number }} params
 * @returns {{ subject: string, text: string, html: string }}
 */
export function buildPasswordResetEmail({ name = 'Student', resetUrl = '', expiresInMinutes = 30 } = {}) {
  const safeName = String(name).replace(/[<>]/g, '');
  const subject = 'Reset Your Smart AI Study Planner Password';

  const text = [
    `Hello ${safeName},`,
    '',
    'We received a request to reset the password for your Smart AI Study Planner account.',
    'Use the single-use link below to set a new password:',
    resetUrl,
    '',
    `This link expires in ${expiresInMinutes} minutes.`,
    'If you did not request a password reset, no action is required and your password remains unchanged.',
  ].join('\n');

  const html = `
    <div style="font-family: Inter, Arial, sans-serif; color: #14243A; line-height: 1.6;">
      <h2 style="color: #14243A;">Password Reset Request</h2>
      <p>Hello ${safeName},</p>
      <p>We received a request to reset your password. Use the single-use link below:</p>
      <p><a href="${resetUrl}" style="color: #0F766E; font-weight: 600;">Reset Password</a></p>
      <p style="font-size: 13px; color: #64748B;">
        This link expires in ${expiresInMinutes} minutes. If you did not request this change, you can safely ignore this email.
      </p>
    </div>
  `.trim();

  return { subject, text, html };
}

export default buildPasswordResetEmail;
