import { ApiResponse } from '../../utils/ApiResponse.js';
import { asyncHandler } from '../../utils/asyncHandler.js';
import { authService } from './auth.service.js';

/**
 * HTTP controller for authentication and session security endpoints.
 * Keeps request/response formatting strictly separated from business logic.
 */
export const authController = {
  register: asyncHandler(async (req, res) => {
    const result = await authService.register(req.validated?.body ?? req.body);
    return ApiResponse.created(res, result, 'Account registered successfully.');
  }),

  login: asyncHandler(async (req, res) => {
    const result = await authService.login(req.validated?.body ?? req.body, {
      ip: req.ip,
      userAgent: req.get('user-agent') || '',
    });
    return ApiResponse.ok(res, result, 'Signed in successfully.');
  }),

  refresh: asyncHandler(async (req, res) => {
    const result = await authService.refreshSession(req.body?.refreshToken, {
      ip: req.ip,
      userAgent: req.get('user-agent') || '',
    });
    return ApiResponse.ok(res, result, 'Session refreshed.');
  }),

  logout: asyncHandler(async (req, res) => {
    await authService.logout(req.user?.id, req.user?.sessionId);
    return ApiResponse.ok(res, { loggedOut: true }, 'Signed out successfully.');
  }),

  forgotPassword: asyncHandler(async (req, res) => {
    const result = await authService.forgotPassword((req.validated?.body ?? req.body).email);
    return ApiResponse.ok(res, result, 'If an account exists, password reset instructions have been sent.');
  }),

  verifyResetToken: asyncHandler(async (req, res) => {
    const result = await authService.verifyResetToken((req.validated?.body ?? req.body).token);
    return ApiResponse.ok(res, result, 'Reset token validated.');
  }),

  resetPassword: asyncHandler(async (req, res) => {
    const result = await authService.resetPassword(req.validated?.body ?? req.body);
    return ApiResponse.ok(res, result, 'Password updated successfully.');
  }),

  verifyEmail: asyncHandler(async (req, res) => {
    const result = await authService.verifyEmail((req.validated?.body ?? req.body).token);
    return ApiResponse.ok(res, result, 'Email verified successfully.');
  }),

  resendVerification: asyncHandler(async (req, res) => {
    const result = await authService.resendVerification((req.validated?.body ?? req.body).email);
    return ApiResponse.ok(res, result, 'Verification email request processed.');
  }),

  changePassword: asyncHandler(async (req, res) => {
    const result = await authService.changePassword(req.user.id, req.validated?.body ?? req.body);
    return ApiResponse.ok(res, result, 'Password changed successfully.');
  }),

  listSessions: asyncHandler(async (req, res) => {
    const result = await authService.listSessions(req.user.id, req.user.sessionId);
    return ApiResponse.ok(res, result, 'Active sessions retrieved.');
  }),

  revokeSession: asyncHandler(async (req, res) => {
    await authService.revokeSession(req.user.id, req.params.id);
    return ApiResponse.noContent(res);
  }),

  revokeOtherSessions: asyncHandler(async (req, res) => {
    const result = await authService.revokeOtherSessions(req.user.id, req.user.sessionId);
    return ApiResponse.ok(res, result, 'Other active sessions revoked.');
  }),
};

export default authController;
