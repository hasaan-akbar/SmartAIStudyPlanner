import { ApiResponse } from '../../utils/ApiResponse.js';
import { asyncHandler } from '../../utils/asyncHandler.js';
import { userService } from './user.service.js';

/**
 * HTTP controller for authenticated learner profile and preference endpoints.
 */
export const userController = {
  getMe: asyncHandler(async (req, res) => {
    const data = await userService.getCurrentUser(req.user.id);
    return ApiResponse.ok(res, data, 'User profile retrieved.');
  }),

  getProfile: asyncHandler(async (req, res) => {
    const data = await userService.getProfile(req.user.id);
    return ApiResponse.ok(res, data, 'Profile settings retrieved.');
  }),

  updateProfile: asyncHandler(async (req, res) => {
    const data = await userService.updateProfile(req.user.id, req.validated?.body ?? req.body);
    return ApiResponse.ok(res, data, 'Profile settings updated.');
  }),

  getPreferences: asyncHandler(async (req, res) => {
    const data = await userService.getPreferences(req.user.id);
    return ApiResponse.ok(res, data, 'Schedule preferences retrieved.');
  }),

  updatePreferences: asyncHandler(async (req, res) => {
    const data = await userService.updatePreferences(req.user.id, req.validated?.body ?? req.body);
    return ApiResponse.ok(res, data, 'Schedule preferences updated.');
  }),

  uploadAvatar: asyncHandler(async (req, res) => {
    const data = await userService.uploadAvatar(req.user.id, req.file || null);
    return ApiResponse.ok(res, data, 'Avatar uploaded.');
  }),

  deleteAvatar: asyncHandler(async (req, res) => {
    await userService.deleteAvatar(req.user.id);
    return ApiResponse.noContent(res);
  }),

  requestAccountDeletion: asyncHandler(async (req, res) => {
    const data = await userService.requestAccountDeletion(req.user.id, req.validated?.body ?? req.body);
    return ApiResponse.accepted(res, data, 'Account deletion request submitted.');
  }),
};

export default userController;
