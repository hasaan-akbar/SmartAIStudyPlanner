import { Router } from 'express';
import { authenticate, optionalAuthenticate } from '../../middleware/authenticate.js';
import { createRateLimiter } from '../../middleware/rateLimiter.js';
import { validateRequest } from '../../middleware/validateRequest.js';
import { createSupportController, supportController } from './support.controller.js';
import {
  createSupportRequestSchema,
  listMySupportRequestsSchema,
  supportTicketIdSchema,
} from './support.validation.js';

export const supportSubmitRateLimiter = createRateLimiter({
  windowMs: 15 * 60 * 1000,
  maxRequests: 5,
  keyPrefix: 'support_submit',
  message: 'Too many support submissions from this address. Please wait before submitting again.',
});

/**
 * Factory creating the Support Requests Express router (injectable for tests).
 * - POST /api/v1/support/requests: public OR authenticated (optionalAuthenticate + abuse rate limit).
 * - GET  /api/v1/support/requests & /:ticketId: strictly authenticated & owner-scoped.
 */
export function createSupportRouter({
  controller = supportController,
  service = null,
  rateLimiter = supportSubmitRateLimiter,
} = {}) {
  const ctrl = service ? createSupportController(service) : controller;
  const router = Router();

  router.post(
    '/requests',
    optionalAuthenticate,
    rateLimiter,
    validateRequest(createSupportRequestSchema),
    ctrl.submit
  );

  router.get(
    '/requests',
    authenticate,
    validateRequest(listMySupportRequestsSchema),
    ctrl.listMine
  );

  router.get(
    '/requests/:ticketId',
    authenticate,
    validateRequest(supportTicketIdSchema),
    ctrl.getMineById
  );

  return router;
}

export const supportRouter = createSupportRouter();

export default supportRouter;
