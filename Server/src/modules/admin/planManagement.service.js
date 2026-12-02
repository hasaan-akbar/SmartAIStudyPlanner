import { ApiError } from '../../utils/ApiError.js';
import { adminRepository } from './admin.repository.js';
import { auditLogService } from './auditLog.service.js';

/**
 * Admin subscription plan, pricing, and feature-quota configuration service (FR-ADMIN-02, BR-15).
 */
export const planManagementService = {
  repository: adminRepository,
  auditLog: auditLogService,

  async listPlans() {
    throw ApiError.notImplemented('Admin plan catalog (GET /api/v1/admin/plans) is awaiting implementation.');
  },

  async createPlan(_adminUserId, _payload) {
    throw ApiError.notImplemented('Admin plan creation (POST /api/v1/admin/plans) is awaiting implementation.');
  },

  async updatePlan(_adminUserId, _planId, _payload) {
    throw ApiError.notImplemented('Admin plan update (PUT /api/v1/admin/plans/:planId) is awaiting implementation.');
  },

  async getFeaturesAndQuotas() {
    throw ApiError.notImplemented('Admin feature quotas (GET /api/v1/admin/features-quotas) is awaiting implementation.');
  },

  async updateFeaturesAndQuotas(_adminUserId, _payload) {
    throw ApiError.notImplemented('Admin feature quota update (PUT /api/v1/admin/features-quotas) is awaiting implementation.');
  },
};

export default planManagementService;
