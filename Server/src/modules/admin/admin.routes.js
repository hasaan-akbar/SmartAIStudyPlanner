import { Router } from 'express';
import { PERMISSIONS } from '../../constants/permissions.js';
import { ROLES } from '../../constants/roles.js';
import { authenticate } from '../../middleware/authenticate.js';
import { authorize, requirePermissions } from '../../middleware/authorize.js';
import { authRateLimiter } from '../../middleware/rateLimiter.js';
import { validateRequest } from '../../middleware/validateRequest.js';
import { adminController, createAdminController } from './admin.controller.js';
import {
  adminAuditIdSchema,
  adminDashboardQuerySchema,
  adminLoginSchema,
  adminMfaVerifySchema,
  adminPaginationQuerySchema,
  adminPlanIdSchema,
  adminPlanUpsertSchema,
  adminQuotaUpdateSchema,
  adminReconcilePaymentSchema,
  adminStringIdParamSchema,
  adminSystemSettingsSchema,
  adminTicketIdSchema,
  adminUpdateSupportSchema,
  adminUserIdSchema,
  reactivateUserSchema,
  suspendUserSchema,
} from './admin.validation.js';

/**
 * Factory creating the isolated Administration Console Express router.
 * Security invariants:
 * - Zero public admin registration endpoint.
 * - Every route beyond login/MFA enforces `authenticate` + `authorize(ROLES.ADMIN)` + fine-grained permission.
 * - Audit log endpoints are strictly read-only (`GET` only; no PUT/PATCH/DELETE).
 */
export function createAdminRouter({
  controller = adminController,
  service = null,
  rateLimiter = authRateLimiter,
} = {}) {
  const ctrl = service ? createAdminController(service) : controller;
  const router = Router();

  // Isolated administrator authentication endpoints (rate-limited; no public admin signup)
  router.post('/auth/login', rateLimiter, validateRequest(adminLoginSchema), ctrl.login);
  router.post('/auth/mfa/verify', rateLimiter, validateRequest(adminMfaVerifySchema), ctrl.verifyMfa);

  // All remaining admin routes strictly enforce authenticated ADMIN role
  router.use(authenticate, authorize(ROLES.ADMIN));

  router.get('/auth/me', ctrl.getMe);
  router.get(
    '/dashboard/overview',
    requirePermissions(PERMISSIONS.ADMIN_DASHBOARD_READ),
    validateRequest(adminDashboardQuerySchema),
    ctrl.getDashboardOverview
  );

  // User governance
  router.get(
    '/users',
    requirePermissions(PERMISSIONS.ADMIN_USERS_READ),
    validateRequest(adminPaginationQuerySchema),
    ctrl.listUsers
  );
  router.get(
    '/users/:userId',
    requirePermissions(PERMISSIONS.ADMIN_USERS_READ),
    validateRequest(adminUserIdSchema),
    ctrl.getUserDetail
  );
  router.post(
    '/users/:userId/suspend',
    requirePermissions(PERMISSIONS.ADMIN_USERS_MODERATE),
    validateRequest(suspendUserSchema),
    ctrl.suspendUser
  );
  router.post(
    '/users/:userId/reactivate',
    requirePermissions(PERMISSIONS.ADMIN_USERS_MODERATE),
    validateRequest(reactivateUserSchema),
    ctrl.reactivateUser
  );

  // Plan pricing & feature quotas
  router.get('/plans', requirePermissions(PERMISSIONS.ADMIN_PLANS_MANAGE), ctrl.listPlans);
  router.post(
    '/plans',
    requirePermissions(PERMISSIONS.ADMIN_PLANS_MANAGE),
    validateRequest(adminPlanUpsertSchema),
    ctrl.createPlan
  );
  router.put(
    '/plans/:planId',
    requirePermissions(PERMISSIONS.ADMIN_PLANS_MANAGE),
    validateRequest({ ...adminPlanIdSchema, ...adminPlanUpsertSchema }),
    ctrl.updatePlan
  );
  router.get(
    '/features-quotas',
    requirePermissions(PERMISSIONS.ADMIN_QUOTAS_MANAGE),
    ctrl.getFeaturesQuotas
  );
  router.put(
    '/features-quotas',
    requirePermissions(PERMISSIONS.ADMIN_QUOTAS_MANAGE),
    validateRequest(adminQuotaUpdateSchema),
    ctrl.updateFeaturesQuotas
  );

  // Subscriptions & payment reconciliation
  router.get(
    '/subscriptions/events',
    requirePermissions(PERMISSIONS.ADMIN_SUBSCRIPTIONS_READ),
    validateRequest(adminPaginationQuerySchema),
    ctrl.listSubscriptionEvents
  );
  router.get(
    '/payments/:transactionId',
    requirePermissions(PERMISSIONS.ADMIN_SUBSCRIPTIONS_READ),
    validateRequest(adminStringIdParamSchema('transactionId')),
    ctrl.getPaymentEvent
  );
  router.post(
    '/payments/:transactionId/reconcile',
    requirePermissions(PERMISSIONS.ADMIN_SUBSCRIPTIONS_OVERRIDE),
    validateRequest(adminReconcilePaymentSchema),
    ctrl.reconcilePayment
  );

  // AI usage telemetry & strictly read-only immutable audit logs
  router.get(
    '/ai-logs',
    requirePermissions(PERMISSIONS.ADMIN_AI_LOGS_READ),
    validateRequest(adminPaginationQuerySchema),
    ctrl.listAILogs
  );
  router.get(
    '/ai-logs/:requestId',
    requirePermissions(PERMISSIONS.ADMIN_AI_LOGS_READ),
    validateRequest(adminStringIdParamSchema('requestId')),
    ctrl.getAILogDetail
  );
  router.get(
    '/audit-logs',
    requirePermissions(PERMISSIONS.ADMIN_AUDIT_LOGS_READ),
    validateRequest(adminPaginationQuerySchema),
    ctrl.listAuditLogs
  );
  router.get(
    '/audit-logs/:auditId',
    requirePermissions(PERMISSIONS.ADMIN_AUDIT_LOGS_READ),
    validateRequest(adminAuditIdSchema),
    ctrl.getAuditLogDetail
  );

  // Support triage & whitelisted platform settings
  router.get(
    '/support/requests',
    requirePermissions(PERMISSIONS.ADMIN_SUPPORT_MANAGE),
    validateRequest(adminPaginationQuerySchema),
    ctrl.listSupportRequests
  );
  router.get(
    '/support/requests/:ticketId',
    requirePermissions(PERMISSIONS.ADMIN_SUPPORT_MANAGE),
    validateRequest(adminTicketIdSchema),
    ctrl.getSupportRequest
  );
  router.patch(
    '/support/requests/:ticketId',
    requirePermissions(PERMISSIONS.ADMIN_SUPPORT_MANAGE),
    validateRequest(adminUpdateSupportSchema),
    ctrl.updateSupportRequest
  );
  router.get(
    '/system-settings',
    requirePermissions(PERMISSIONS.ADMIN_SETTINGS_MANAGE),
    ctrl.getSystemSettings
  );
  router.put(
    '/system-settings',
    requirePermissions(PERMISSIONS.ADMIN_SETTINGS_MANAGE),
    validateRequest(adminSystemSettingsSchema),
    ctrl.updateSystemSettings
  );

  return router;
}

export const adminRouter = createAdminRouter();

export default adminRouter;
