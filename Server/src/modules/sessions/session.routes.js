import { Router } from 'express';
import { authenticate } from '../../middleware/authenticate.js';
import { validateRequest } from '../../middleware/validateRequest.js';
import {
  createSessionController,
  sessionController as defaultSessionController,
} from './session.controller.js';
import {
  completeSessionSchema,
  createSessionSchema,
  listSessionsSchema,
  sessionActionSchema,
  sessionIdSchema,
  startFocusSessionSchema,
  updateSessionSchema,
} from './session.validation.js';

export function createSessionRouter({
  controller = defaultSessionController,
  service = null,
} = {}) {
  const ctrl = service ? createSessionController(service) : controller;
  const router = Router();

  router.use(authenticate);

  // Active focus session lookup & ad-hoc immediate start (mounted before /:id)
  router.get('/active', ctrl.getActive);
  router.post('/start', validateRequest(startFocusSessionSchema), ctrl.startAdhoc);

  // Collection listing & creation
  router.get('/', validateRequest(listSessionsSchema), ctrl.list);
  router.post('/', validateRequest(createSessionSchema), ctrl.create);

  // Individual session inspection, updates & lifecycle transitions
  router.get('/:id', validateRequest(sessionIdSchema), ctrl.getById);
  router.patch('/:id', validateRequest(updateSessionSchema), ctrl.update);
  router.post('/:id/start', validateRequest(sessionActionSchema), ctrl.startById);
  router.post('/:id/pause', validateRequest(sessionActionSchema), ctrl.pause);
  router.post('/:id/interrupt', validateRequest(sessionActionSchema), ctrl.interrupt);
  router.post('/:id/resume', validateRequest(sessionActionSchema), ctrl.resume);
  router.post('/:id/complete', validateRequest(completeSessionSchema), ctrl.complete);
  router.post('/:id/cancel', validateRequest(sessionActionSchema), ctrl.cancel);

  return router;
}

const router = createSessionRouter();

export default router;
