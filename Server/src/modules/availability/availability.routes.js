import { Router } from 'express';
import { authenticate } from '../../middleware/authenticate.js';
import { validateRequest } from '../../middleware/validateRequest.js';
import {
  createAvailabilityController,
  availabilityController as defaultAvailabilityController,
} from './availability.controller.js';
import {
  createExceptionSchema,
  exceptionIdSchema,
  updateAvailabilityRulesSchema,
} from './availability.validation.js';

/**
 * Builds the Weekly Availability & Exceptions router mounted at `/api/v1/availability`.
 * Every endpoint requires authentication (`authenticate`) and scopes strictly to `req.user.id`.
 */
export function createAvailabilityRouter({
  controller = defaultAvailabilityController,
  authMiddleware = authenticate,
} = {}) {
  const router = Router();

  router.use(authMiddleware);

  router.get('/rules', controller.getRules);
  router.put('/rules', validateRequest(updateAvailabilityRulesSchema), controller.saveRules);
  router.get('/exceptions', controller.listExceptions);
  router.post(
    '/exceptions',
    validateRequest(createExceptionSchema),
    controller.createException
  );
  router.delete(
    '/exceptions/:id',
    validateRequest(exceptionIdSchema),
    controller.deleteException
  );

  return router;
}

export { createAvailabilityController };

const router = createAvailabilityRouter();

export default router;
