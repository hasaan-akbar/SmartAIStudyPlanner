import { Router } from 'express';
import { authenticate } from '../middleware/authenticate.js';
import adminRoutes from '../modules/admin/admin.routes.js';
import aiRoutes from '../modules/ai/ai.routes.js';
import { analyticsController } from '../modules/analytics/analytics.controller.js';
import analyticsRoutes from '../modules/analytics/analytics.routes.js';
import authRoutes from '../modules/auth/auth.routes.js';
import availabilityRoutes from '../modules/availability/availability.routes.js';
import calendarRoutes from '../modules/calendar/calendar.routes.js';
import examRoutes from '../modules/exams/exam.routes.js';
import notificationRoutes from '../modules/notifications/notification.routes.js';
import onboardingRoutes from '../modules/onboarding/onboarding.routes.js';
import paymentRoutes from '../modules/payments/payment.routes.js';
import plannerRoutes from '../modules/planner/planner.routes.js';
import searchRoutes from '../modules/search/search.routes.js';
import sessionRoutes from '../modules/sessions/session.routes.js';
import subjectRoutes from '../modules/subjects/subject.routes.js';
import subscriptionRoutes from '../modules/subscriptions/subscription.routes.js';
import supportRoutes from '../modules/support/support.routes.js';
import taskRoutes from '../modules/tasks/task.routes.js';
import userRoutes, {
  integrationsRoutes,
  privacyRoutes,
} from '../modules/users/user.routes.js';
import healthRoutes from './health.routes.js';

/**
 * Central `/api/v1` route registry uniting all 16 modular domain routers and health checks.
 * Note: Payment webhooks (`/api/v1/webhooks/payment/:provider`) are mounted directly in
 * `app.js` BEFORE JSON body parsing so raw payload signatures can be cryptographically verified.
 */
const apiRouter = Router();

apiRouter.use('/health', healthRoutes);
apiRouter.use('/auth', authRoutes);
apiRouter.use('/users', userRoutes);
apiRouter.use('/integrations', integrationsRoutes);
apiRouter.use('/privacy', privacyRoutes);
apiRouter.use('/onboarding', onboardingRoutes);
apiRouter.use('/subjects', subjectRoutes);
apiRouter.use('/tasks', taskRoutes);
apiRouter.use('/exams', examRoutes);
apiRouter.use('/availability', availabilityRoutes);
apiRouter.use('/plans', plannerRoutes);
apiRouter.use('/sessions', sessionRoutes);
apiRouter.use('/calendar', calendarRoutes);
apiRouter.use('/analytics', analyticsRoutes);
apiRouter.get('/dashboard/summary', authenticate, analyticsController.getDashboardSummary);
apiRouter.use('/notifications', notificationRoutes);
apiRouter.use('/subscriptions', subscriptionRoutes);
apiRouter.use('/billing', paymentRoutes);
apiRouter.use('/payments', paymentRoutes);
apiRouter.use('/ai', aiRoutes);
apiRouter.use('/support', supportRoutes);
apiRouter.use('/search', searchRoutes);
apiRouter.use('/admin', adminRoutes);

export default apiRouter;
