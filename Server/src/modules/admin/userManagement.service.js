import { ApiError } from '../../utils/ApiError.js';
import { adminRepository } from './admin.repository.js';
import { auditLogService } from './auditLog.service.js';

/**
 * Admin user management & moderation service (FR-ADMIN-01, FR-ADMIN-03, BR-15).
 */
export const userManagementService = {
  repository: adminRepository,
  auditLog: auditLogService,

  async listUsers(_query) {
    throw ApiError.notImplemented('Admin user search (GET /api/v1/admin/users) is awaiting implementation.');
  },

  async getUserDetail(_userId) {
    throw ApiError.notImplemented('Admin user detail (GET /api/v1/admin/users/:userId) is awaiting implementation.');
  },

  async suspendUser(_adminUserId, _targetUserId, _payload) {
    throw ApiError.notImplemented('User suspension (POST /api/v1/admin/users/:userId/suspend) is awaiting implementation.');
  },

  async reactivateUser(_adminUserId, _targetUserId, _payload) {
    throw ApiError.notImplemented('User reactivation (POST /api/v1/admin/users/:userId/reactivate) is awaiting implementation.');
  },
};

export default userManagementService;
