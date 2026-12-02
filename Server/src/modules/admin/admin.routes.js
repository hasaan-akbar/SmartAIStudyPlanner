import { Router } from 'express';
import { ROLES } from '../../constants/roles.js';
import { authenticate } from '../../middleware/authenticate.js';
import { authorize } from '../../middleware/authorize.js';
import { authRateLimiter } from '../../middleware/rateLimiter.js';
import { validateRequest } from '../../middleware/validateRequest.js';
import { adminController } from './admin.controller.js';
import {
  adminLoginSchema,
  adminMfaVerifySchema,
  adminPaginationQuerySchema,
  adminPlanIdSchema,
  adminPlanUpsertSchema,
  adminQuotaUpdateSchema,
  adminSystemSettingsSchema,
  adminUserIdSchema,
  suspendUserSchema,
} from './admin.validation.js';

const router = Router();

// Isolated administrator authentication endpoints (rate-limited)
router.post('/auth/login', authRateLimiter, validateRequest(adminLoginSchema), adminController.login);
router.post('/auth/mfa/verify', authRateLimiter, validateRequest(adminMfaVerifySchema), adminController.verifyMfa);

// All remaining admin routes strictly enforce authenticated ADMIN role
router.use(authenticate, authorize(ROLES.ADMIN));

router.get('/auth/me', adminController.getMe);
router.get('/dashboard/overview', adminController.getDashboardOverview);

// User governance
router.get('/users', validateRequest(adminPaginationQuerySchema), adminController.listUsers);
router.get('/users/:userId', validateRequest(adminUserIdSchema), adminController.getUserDetail);
router.post('/users/:userId/suspend', validateRequest(suspendUserSchema), adminController.suspendUser);
router.post('/users/:userId/reactivate', validateRequest(adminUserIdSchema), adminController.reactivateUser);

// Plan pricing & feature quotas
router.get('/plans', adminController.listPlans);
router.post('/plans', validateRequest(adminPlanUpsertSchema), adminController.createPlan);
router.put('/plans/:planId', validateRequest({ ...adminPlanIdSchema, ...adminPlanUpsertSchema }), adminController.updatePlan);
router.get('/features-quotas', adminController.getFeaturesQuotas);
router.put('/features-quotas', validateRequest(adminQuotaUpdateSchema), adminController.updateFeaturesQuotas);

// Subscriptions & payment reconciliation
router.get('/subscriptions/events', validateRequest(adminPaginationQuerySchema), adminController.listSubscriptionEvents);
router.get('/payments/:transactionId', adminController.getPaymentEvent);
router.post('/payments/:transactionId/reconcile', adminController.reconcilePayment);

// AI usage & audit logs
router.get('/ai-logs', validateRequest(adminPaginationQuerySchema), adminController.listAILogs);
router.get('/ai-logs/:requestId', adminController.getAILogDetail);
router.get('/audit-logs', validateRequest(adminPaginationQuerySchema), adminController.listAuditLogs);
router.get('/audit-logs/:auditId', adminController.getAuditLogDetail);

// Support triage & platform settings
router.get('/support/requests', validateRequest(adminPaginationQuerySchema), adminController.listSupportRequests);
router.get('/support/requests/:ticketId', adminController.getSupportRequest);
router.patch('/support/requests/:ticketId', adminController.updateSupportRequest);
router.get('/system-settings', adminController.getSystemSettings);
router.put('/system-settings', validateRequest(adminSystemSettingsSchema), adminController.updateSystemSettings);

export default router;
