import { Router } from 'express';
import { authenticate } from '../../middleware/authenticate.js';
import { validateRequest } from '../../middleware/validateRequest.js';
import { examController } from './exam.controller.js';
import { createExamSchema, examIdSchema, updateExamSchema } from './exam.validation.js';

const router = Router();

router.use(authenticate);

router.get('/', examController.list);
router.post('/', validateRequest(createExamSchema), examController.create);
router.get('/:id', validateRequest(examIdSchema), examController.getById);
router.patch('/:id', validateRequest(updateExamSchema), examController.update);
router.delete('/:id', validateRequest(examIdSchema), examController.remove);

export default router;
