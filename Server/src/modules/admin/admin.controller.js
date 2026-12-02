import { ApiResponse } from '../../utils/ApiResponse.js';
import { asyncHandler } from '../../utils/asyncHandler.js';
import { adminService } from './admin.service.js';

/**
 * HTTP controller for isolated Administration Console endpoints.
 */
export const adminController = {
  login: asyncHandler(async (req, res) => {
    const data = await adminService.login(req.validated?.body ?? req.body);
    return ApiResponse.ok(res, data, 'Administrator authentication processed.');
  }),

  verifyMfa: asyncHandler(async (req, res) => {
    const data = await adminService.verifyMfa(req.validated?.body ?? req.body);
    return ApiResponse.ok(res, data, 'Administrator MFA verified.');
  }),

  getMe: asyncHandler(async (req, res) => {
    const data = await adminService.getCurrentAdmin(req.user);
    return ApiResponse.ok(res, data, 'Administrator identity verified.');
  }),

  getDashboardOverview: asyncHandler(async (req, res) => {
    const data = await adminService.getDashboardOverview(req.query);
    return ApiResponse.ok(res, data, 'Administration dashboard overview retrieved.');
  }),

  listUsers: asyncHandler(async (req, res) => {
    const data = await adminService.users.listUsers(req.validated?.query ?? req.query);
    return ApiResponse.ok(res, data, 'Users retrieved.');
  }),

  getUserDetail: asyncHandler(async (req, res) => {
    const data = await adminService.users.getUserDetail(req.params.userId);
    return ApiResponse.ok(res, data, 'User detail retrieved.');
  }),

  suspendUser: asyncHandler(async (req, res) => {
    const data = await adminService.users.suspendUser(req.user.id, req.params.userId, req.validated?.body ?? req.body);
    return ApiResponse.ok(res, data, 'User account suspended.');
  }),

  reactivateUser: asyncHandler(async (req, res) => {
    const data = await adminService.users.reactivateUser(req.user.id, req.params.userId, req.body);
    return ApiResponse.ok(res, data, 'User account reactivated.');
  }),

  listPlans: asyncHandler(async (_req, res) => {
    const data = await adminService.plans.listPlans();
    return ApiResponse.ok(res, data, 'Plans retrieved.');
  }),

  createPlan: asyncHandler(async (req, res) => {
    const data = await adminService.plans.createPlan(req.user.id, req.validated?.body ?? req.body);
    return ApiResponse.created(res, data, 'Plan created.');
  }),

  updatePlan: asyncHandler(async (req, res) => {
    const data = await adminService.plans.updatePlan(req.user.id, req.params.planId, req.validated?.body ?? req.body);
    return ApiResponse.ok(res, data, 'Plan updated.');
  }),

  getFeaturesQuotas: asyncHandler(async (_req, res) => {
    const data = await adminService.plans.getFeaturesAndQuotas();
    return ApiResponse.ok(res, data, 'Feature quotas retrieved.');
  }),

  updateFeaturesQuotas: asyncHandler(async (req, res) => {
    const data = await adminService.plans.updateFeaturesAndQuotas(req.user.id, req.validated?.body ?? req.body);
    return ApiResponse.ok(res, data, 'Feature quotas updated.');
  }),

  listSubscriptionEvents: asyncHandler(async (req, res) => {
    const data = await adminService.listSubscriptionEvents(req.validated?.query ?? req.query);
    return ApiResponse.ok(res, data, 'Subscription and payment events retrieved.');
  }),

  getPaymentEvent: asyncHandler(async (req, res) => {
    const data = await adminService.getPaymentEvent(req.params.transactionId);
    return ApiResponse.ok(res, data, 'Payment event retrieved.');
  }),

  reconcilePayment: asyncHandler(async (req, res) => {
    const data = await adminService.reconcilePayment(req.user.id, req.params.transactionId, req.body);
    return ApiResponse.ok(res, data, 'Payment reconciliation processed.');
  }),

  listAILogs: asyncHandler(async (req, res) => {
    const data = await adminService.aiUsage.listAILogs(req.validated?.query ?? req.query);
    return ApiResponse.ok(res, data, 'AI usage and error logs retrieved.');
  }),

  getAILogDetail: asyncHandler(async (req, res) => {
    const data = await adminService.aiUsage.getAILogById(req.params.requestId);
    return ApiResponse.ok(res, data, 'AI log detail retrieved.');
  }),

  listAuditLogs: asyncHandler(async (req, res) => {
    const data = await adminService.auditLogs.listAuditLogs(req.validated?.query ?? req.query);
    return ApiResponse.ok(res, data, 'Audit logs retrieved.');
  }),

  getAuditLogDetail: asyncHandler(async (req, res) => {
    const data = await adminService.auditLogs.getAuditLogById(req.params.auditId);
    return ApiResponse.ok(res, data, 'Audit log detail retrieved.');
  }),

  listSupportRequests: asyncHandler(async (req, res) => {
    const data = await adminService.listSupportRequests(req.validated?.query ?? req.query);
    return ApiResponse.ok(res, data, 'Support requests retrieved.');
  }),

  getSupportRequest: asyncHandler(async (req, res) => {
    const data = await adminService.getSupportRequest(req.params.ticketId);
    return ApiResponse.ok(res, data, 'Support request retrieved.');
  }),

  updateSupportRequest: asyncHandler(async (req, res) => {
    const data = await adminService.updateSupportRequest(req.user.id, req.params.ticketId, req.body);
    return ApiResponse.ok(res, data, 'Support request updated.');
  }),

  getSystemSettings: asyncHandler(async (_req, res) => {
    const data = await adminService.getSystemSettings();
    return ApiResponse.ok(res, data, 'System settings retrieved.');
  }),

  updateSystemSettings: asyncHandler(async (req, res) => {
    const data = await adminService.updateSystemSettings(req.user.id, req.validated?.body ?? req.body);
    return ApiResponse.ok(res, data, 'System settings updated.');
  }),
};

export default adminController;
