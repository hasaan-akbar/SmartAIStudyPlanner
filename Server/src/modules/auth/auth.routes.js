import { Router } from 'express';
import { authenticate, optionalAuthenticate } from '../../middleware/authenticate.js';
import { authRateLimiter } from '../../middleware/rateLimiter.js';
import { validateRequest } from '../../middleware/validateRequest.js';
import { authController as defaultAuthController, createAuthController } from './auth.controller.js';
import {
  changePasswordSchema,
  emailOnlySchema,
  loginSchema,
  registerSchema,
  resetPasswordSchema,
  sessionIdParamSchema,
  tokenOnlySchema,
} from './auth.validation.js';

/**
 * Builds the authentication router (injectable controller/rateLimiter for isolated tests).
 */
export function createAuthRouter({
  controller = defaultAuthController,
  rateLimiter = authRateLimiter,
} = {}) {
  const router = Router();

  // Public authentication & recovery endpoints (rate-limited per FR-AUTH-07)
  router.post('/register', rateLimiter, validateRequest(registerSchema), controller.register);
  router.post('/login', rateLimiter, validateRequest(loginSchema), controller.login);
  router.post('/refresh', rateLimiter, controller.refresh);
  router.post('/forgot-password', rateLimiter, validateRequest(emailOnlySchema), controller.forgotPassword);
  router.post('/reset-password/verify', rateLimiter, validateRequest(tokenOnlySchema), controller.verifyResetToken);
  router.post('/reset-password', rateLimiter, validateRequest(resetPasswordSchema), controller.resetPassword);
  router.post('/verify-email', rateLimiter, validateRequest(tokenOnlySchema), controller.verifyEmail);
  router.post('/resend-verification', rateLimiter, validateRequest(emailOnlySchema), controller.resendVerification);

  // Logout accepts valid Bearer JWT and/or HttpOnly refresh cookie to cleanly revoke sessions even after access expiry
  router.post('/logout', optionalAuthenticate, controller.logout);

  // Account security endpoints (deferred to Profile/Account Security module)
  router.post('/change-password', authenticate, rateLimiter, validateRequest(changePasswordSchema), controller.changePassword);
  router.get('/sessions', authenticate, controller.listSessions);
  router.delete('/sessions/:id', authenticate, validateRequest(sessionIdParamSchema), controller.revokeSession);
  router.post('/sessions/revoke-others', authenticate, controller.revokeOtherSessions);

  return router;
}

export { createAuthController };

const router = createAuthRouter();

export default router;
