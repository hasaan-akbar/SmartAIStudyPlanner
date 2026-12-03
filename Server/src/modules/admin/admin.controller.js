import { ApiResponse } from '../../utils/ApiResponse.js';
import { asyncHandler } from '../../utils/asyncHandler.js';
import { adminService as defaultAdminService } from './admin.service.js';

/**
 * Factory creating the isolated Administration Console HTTP controller.
 */
export function createAdminController(service = defaultAdminService) {
  return {
    login: asyncHandler(async (req, res) => {
      const data = await service.login(req.validated?.body ?? req.body, {
        ipAddress: req.ip,
        userAgent: req.get('user-agent'),
      });
      return ApiResponse.ok(res, data, 'Administrator authentication processed.');
    }),

    verifyMfa: asyncHandler(async (req, res) => {
      const data = await service.verifyMfa(req.validated?.body ?? req.body);
      return ApiResponse.ok(res, data, 'Administrator MFA verified.');
    }),

    getMe: asyncHandler(async (req, res) => {
      const data = await service.getCurrentAdmin(req.user);
      return ApiResponse.ok(res, data, 'Administrator identity verified.');
    }),

    getDashboardOverview: asyncHandler(async (req, res) => {
      const data = await service.getDashboardOverview(req.validated?.query ?? req.query);
      return ApiResponse.ok(res, data, 'Administration dashboard overview retrieved.');
    }),

    listUsers: asyncHandler(async (req, res) => {
      const data = await service.users.listUsers(req.validated?.query ?? req.query);
      return ApiResponse.ok(res, data, 'Users retrieved.');
    }),

    getUserDetail: asyncHandler(async (req, res) => {
      const userId = req.validated?.params?.userId ?? req.params.userId;
      const data = await service.users.getUserDetail(userId);
      return ApiResponse.ok(res, data, 'User detail retrieved.');
    }),

    suspendUser: asyncHandler(async (req, res) => {
      const userId = req.validated?.params?.userId ?? req.params.userId;
      const data = await service.users.suspendUser(
        req.user.id,
        userId,
        req.validated?.body ?? req.body
      );
      return ApiResponse.ok(res, data, 'User account suspended.');
    }),

    reactivateUser: asyncHandler(async (req, res) => {
      const userId = req.validated?.params?.userId ?? req.params.userId;
      const data = await service.users.reactivateUser(
        req.user.id,
        userId,
        req.validated?.body ?? req.body
      );
      return ApiResponse.ok(res, data, 'User account reactivated.');
    }),

    listPlans: asyncHandler(async (_req, res) => {
      const data = await service.plans.listPlans();
      return ApiResponse.ok(res, data, 'Plans retrieved.');
    }),

    createPlan: asyncHandler(async (req, res) => {
      const data = await service.plans.createPlan(req.user.id, req.validated?.body ?? req.body);
      return ApiResponse.created(res, data, 'Plan created.');
    }),

    updatePlan: asyncHandler(async (req, res) => {
      const planId = req.validated?.params?.planId ?? req.params.planId;
      const data = await service.plans.updatePlan(
        req.user.id,
        planId,
        req.validated?.body ?? req.body
      );
      return ApiResponse.ok(res, data, 'Plan updated.');
    }),

    getFeaturesQuotas: asyncHandler(async (_req, res) => {
      const data = await service.plans.getFeaturesAndQuotas();
      return ApiResponse.ok(res, data, 'Feature quotas retrieved.');
    }),

    updateFeaturesQuotas: asyncHandler(async (req, res) => {
      const data = await service.plans.updateFeaturesAndQuotas(
        req.user.id,
        req.validated?.body ?? req.body
      );
      return ApiResponse.ok(res, data, 'Feature quotas updated.');
    }),

    listSubscriptionEvents: asyncHandler(async (req, res) => {
      const data = await service.listSubscriptionEvents(req.validated?.query ?? req.query);
      return ApiResponse.ok(res, data, 'Subscription and payment events retrieved.');
    }),

    getPaymentEvent: asyncHandler(async (req, res) => {
      const txId = req.validated?.params?.transactionId ?? req.params.transactionId;
      const data = await service.getPaymentEvent(txId);
      return ApiResponse.ok(res, data, 'Payment event retrieved.');
    }),

    reconcilePayment: asyncHandler(async (req, res) => {
      const txId = req.validated?.params?.transactionId ?? req.params.transactionId;
      const data = await service.reconcilePayment(
        req.user.id,
        txId,
        req.validated?.body ?? req.body
      );
      return ApiResponse.ok(res, data, 'Payment reconciliation processed.');
    }),

    listAILogs: asyncHandler(async (req, res) => {
      const data = await service.aiUsage.listAILogs(req.validated?.query ?? req.query);
      return ApiResponse.ok(res, data, 'AI usage and error logs retrieved.');
    }),

    getAILogDetail: asyncHandler(async (req, res) => {
      const requestId = req.validated?.params?.requestId ?? req.params.requestId;
      const data = await service.aiUsage.getAILogById(requestId);
      return ApiResponse.ok(res, data, 'AI log detail retrieved.');
    }),

    listAuditLogs: asyncHandler(async (req, res) => {
      const data = await service.auditLogs.listAuditLogs(req.validated?.query ?? req.query);
      return ApiResponse.ok(res, data, 'Audit logs retrieved.');
    }),

    getAuditLogDetail: asyncHandler(async (req, res) => {
      const auditId = req.validated?.params?.auditId ?? req.params.auditId;
      const data = await service.auditLogs.getAuditLogById(auditId);
      return ApiResponse.ok(res, data, 'Audit log detail retrieved.');
    }),

    listSupportRequests: asyncHandler(async (req, res) => {
      const data = await service.listSupportRequests(req.validated?.query ?? req.query);
      return ApiResponse.ok(res, data, 'Support requests retrieved.');
    }),

    getSupportRequest: asyncHandler(async (req, res) => {
      const ticketId = req.validated?.params?.ticketId ?? req.params.ticketId;
      const data = await service.getSupportRequest(ticketId);
      return ApiResponse.ok(res, data, 'Support request retrieved.');
    }),

    updateSupportRequest: asyncHandler(async (req, res) => {
      const ticketId = req.validated?.params?.ticketId ?? req.params.ticketId;
      const data = await service.updateSupportRequest(
        req.user.id,
        ticketId,
        req.validated?.body ?? req.body
      );
      return ApiResponse.ok(res, data, 'Support request updated.');
    }),

    getSystemSettings: asyncHandler(async (_req, res) => {
      const data = await service.getSystemSettings();
      return ApiResponse.ok(res, data, 'System settings retrieved.');
    }),

    updateSystemSettings: asyncHandler(async (req, res) => {
      const data = await service.updateSystemSettings(
        req.user.id,
        req.validated?.body ?? req.body
      );
      return ApiResponse.ok(res, data, 'System settings updated.');
    }),
  };
}

export const adminController = createAdminController();

export default adminController;
