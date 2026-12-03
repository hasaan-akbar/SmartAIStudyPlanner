import { Router } from 'express';
import { authenticate } from '../../middleware/authenticate.js';
import { authRateLimiter } from '../../middleware/rateLimiter.js';
import { validateRequest } from '../../middleware/validateRequest.js';
import {
  createUserController,
  userController as defaultUserController,
} from './user.controller.js';
import {
  dataExportRequestSchema,
  deletionRequestSchema,
  integrationProviderParamSchema,
  privacyConsentsSchema,
  updatePreferencesSchema,
  updateProfileSchema,
} from './user.validation.js';

/**
 * Builds the Student Profile & Preferences router mounted at `/api/v1/users`.
 */
export function createUserRouter({
  controller = defaultUserController,
  authMiddleware = authenticate,
  sensitiveRateLimiter = authRateLimiter,
} = {}) {
  const router = Router();

  router.use(authMiddleware);

  router.get('/me', controller.getMe);
  router.patch('/me', validateRequest(updateProfileSchema), controller.updateProfile);
  router.get('/me/profile', controller.getProfile);
  router.put('/me/profile', validateRequest(updateProfileSchema), controller.updateProfile);
  router.get('/me/preferences', controller.getPreferences);
  router.patch(
    '/me/preferences',
    validateRequest(updatePreferencesSchema),
    controller.updatePreferences
  );
  router.post('/me/avatar', controller.uploadAvatar);
  router.delete('/me/avatar', controller.deleteAvatar);
  router.post(
    '/me/deletion-request',
    sensitiveRateLimiter,
    validateRequest(deletionRequestSchema),
    controller.requestAccountDeletion
  );

  return router;
}

/**
 * Builds the Connected Services router mounted at `/api/v1/integrations`.
 */
export function createIntegrationsRouter({
  controller = defaultUserController,
  authMiddleware = authenticate,
} = {}) {
  const router = Router();

  router.use(authMiddleware);

  router.get('/', controller.listIntegrations);
  router.post(
    '/:provider/connect',
    validateRequest(integrationProviderParamSchema),
    controller.connectIntegration
  );
  router.delete(
    '/:provider',
    validateRequest(integrationProviderParamSchema),
    controller.disconnectIntegration
  );

  return router;
}

/**
 * Builds the Data & Privacy router mounted at `/api/v1/privacy`.
 */
export function createPrivacyRouter({
  controller = defaultUserController,
  authMiddleware = authenticate,
  sensitiveRateLimiter = authRateLimiter,
} = {}) {
  const router = Router();

  router.use(authMiddleware);

  router.get('/status', controller.getPrivacyStatus);
  router.post(
    '/exports',
    sensitiveRateLimiter,
    validateRequest(dataExportRequestSchema),
    controller.requestDataExport
  );
  router.put('/consents', validateRequest(privacyConsentsSchema), controller.updatePrivacyConsents);
  router.post(
    '/deletion-requests',
    sensitiveRateLimiter,
    validateRequest(deletionRequestSchema),
    controller.requestAccountDeletion
  );

  return router;
}

export { createUserController };

export const integrationsRoutes = createIntegrationsRouter();
export const privacyRoutes = createPrivacyRouter();

const router = createUserRouter();

export default router;
