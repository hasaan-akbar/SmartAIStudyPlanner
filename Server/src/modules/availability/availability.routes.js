import { Router } from 'express';
import { authenticate } from '../../middleware/authenticate.js';
import { validateRequest } from '../../middleware/validateRequest.js';
import { availabilityController } from './availability.controller.js';
import {
  createExceptionSchema,
  exceptionIdSchema,
  updateAvailabilityRulesSchema,
} from './availability.validation.js';

const router = Router();

router.use(authenticate);

router.get('/rules', availabilityController.getRules);
router.put('/rules', validateRequest(updateAvailabilityRulesSchema), availabilityController.saveRules);
router.get('/exceptions', availabilityController.listExceptions);
router.post('/exceptions', validateRequest(createExceptionSchema), availabilityController.createException);
router.delete('/exceptions/:id', validateRequest(exceptionIdSchema), availabilityController.deleteException);

export default router;
