import { ApiError } from '../../utils/ApiError.js';
import { adminRepository } from './admin.repository.js';
import { adminAIUsageService } from './aiUsage.service.js';
import { auditLogService } from './auditLog.service.js';
import { planManagementService } from './planManagement.service.js';
import { userManagementService } from './userManagement.service.js';

/**
 * Primary Administration Console facade service (FR-ADMIN-01..04).
 */
export const adminService = {
  repository: adminRepository,
  users: userManagementService,
  plans: planManagementService,
  aiUsage: adminAIUsageService,
  auditLogs: auditLogService,

  async login(_payload) {
    throw ApiError.notImplemented('Administrator sign-in (POST /api/v1/admin/auth/login) is awaiting implementation.');
  },

  async verifyMfa(_payload) {
    throw ApiError.notImplemented('Administrator MFA verification (POST /api/v1/admin/auth/mfa/verify) is awaiting implementation.');
  },

  async getCurrentAdmin(_adminUser) {
    throw ApiError.notImplemented('Administrator session verification (GET /api/v1/admin/auth/me) is awaiting implementation.');
  },

  async getDashboardOverview(_query) {
    throw ApiError.notImplemented('Admin dashboard overview (GET /api/v1/admin/dashboard/overview) is awaiting implementation.');
  },

  async listSubscriptionEvents(_query) {
    throw ApiError.notImplemented('Admin subscription & payment events (GET /api/v1/admin/subscriptions/events) is awaiting implementation.');
  },

  async getPaymentEvent(_transactionId) {
    throw ApiError.notImplemented('Admin payment event detail (GET /api/v1/admin/payments/:transactionId) is awaiting implementation.');
  },

  async reconcilePayment(_adminUserId, _transactionId, _payload) {
    throw ApiError.notImplemented('Admin payment reconciliation (POST /api/v1/admin/payments/:transactionId/reconcile) is awaiting implementation.');
  },

  async listSupportRequests(_query) {
    throw ApiError.notImplemented('Admin support requests (GET /api/v1/admin/support/requests) is awaiting implementation.');
  },

  async getSupportRequest(_ticketId) {
    throw ApiError.notImplemented('Admin support ticket detail (GET /api/v1/admin/support/requests/:ticketId) is awaiting implementation.');
  },

  async updateSupportRequest(_adminUserId, _ticketId, _payload) {
    throw ApiError.notImplemented('Admin support ticket triage (PATCH /api/v1/admin/support/requests/:ticketId) is awaiting implementation.');
  },

  async getSystemSettings() {
    throw ApiError.notImplemented('Admin system settings (GET /api/v1/admin/system-settings) is awaiting implementation.');
  },

  async updateSystemSettings(_adminUserId, _payload) {
    throw ApiError.notImplemented('Admin system settings update (PUT /api/v1/admin/system-settings) is awaiting implementation.');
  },
};

export default adminService;
