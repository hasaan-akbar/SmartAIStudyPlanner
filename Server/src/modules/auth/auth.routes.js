import { Router } from 'express';
import { authenticate } from '../../middleware/authenticate.js';
import { authRateLimiter } from '../../middleware/rateLimiter.js';
import { validateRequest } from '../../middleware/validateRequest.js';
import { authController } from './auth.controller.js';
import {
  changePasswordSchema,
  emailOnlySchema,
  loginSchema,
  registerSchema,
  resetPasswordSchema,
  sessionIdParamSchema,
  tokenOnlySchema,
} from './auth.validation.js';

const router = Router();

// Public authentication & recovery endpoints (rate-limited per FR-AUTH-07)
router.post('/register', authRateLimiter, validateRequest(registerSchema), authController.register);
router.post('/login', authRateLimiter, validateRequest(loginSchema), authController.login);
router.post('/refresh', authRateLimiter, authController.refresh);
router.post('/forgot-password', authRateLimiter, validateRequest(emailOnlySchema), authController.forgotPassword);
router.post('/reset-password/verify', authRateLimiter, validateRequest(tokenOnlySchema), authController.verifyResetToken);
router.post('/reset-password', authRateLimiter, validateRequest(resetPasswordSchema), authController.resetPassword);
router.post('/verify-email', authRateLimiter, validateRequest(tokenOnlySchema), authController.verifyEmail);
router.post('/resend-verification', authRateLimiter, validateRequest(emailOnlySchema), authController.resendVerification);

// Authenticated account security endpoints
router.post('/logout', authenticate, authController.logout);
router.post('/change-password', authenticate, authRateLimiter, validateRequest(changePasswordSchema), authController.changePassword);
router.get('/sessions', authenticate, authController.listSessions);
router.delete('/sessions/:id', authenticate, validateRequest(sessionIdParamSchema), authController.revokeSession);
router.post('/sessions/revoke-others', authenticate, authController.revokeOtherSessions);

export default router;
