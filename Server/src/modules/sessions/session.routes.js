import { Router } from 'express';
import { authenticate } from '../../middleware/authenticate.js';
import { validateRequest } from '../../middleware/validateRequest.js';
import { sessionController } from './session.controller.js';
import {
  completeSessionSchema,
  createSessionSchema,
  sessionIdSchema,
  updateSessionSchema,
} from './session.validation.js';

const router = Router();

router.use(authenticate);

router.get('/', sessionController.list);
router.post('/', validateRequest(createSessionSchema), sessionController.create);
router.get('/:id', validateRequest(sessionIdSchema), sessionController.getById);
router.patch('/:id', validateRequest(updateSessionSchema), sessionController.update);
router.post('/:id/complete', validateRequest(completeSessionSchema), sessionController.complete);

export default router;
