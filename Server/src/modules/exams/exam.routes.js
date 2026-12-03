import { Router } from 'express';
import { authenticate } from '../../middleware/authenticate.js';
import { validateRequest } from '../../middleware/validateRequest.js';
import {
  createExamController,
  examController as defaultExamController,
} from './exam.controller.js';
import {
  createExamSchema,
  examIdSchema,
  listExamsQuerySchema,
  updateExamSchema,
} from './exam.validation.js';

/**
 * Builds the Examinations & Deadlines router mounted at `/api/v1/exams`.
 * Every endpoint requires authentication (`authenticate`) and scopes strictly to `req.user.id`.
 */
export function createExamRouter({
  controller = defaultExamController,
  authMiddleware = authenticate,
} = {}) {
  const router = Router();

  router.use(authMiddleware);

  router.get('/', validateRequest(listExamsQuerySchema), controller.list);
  router.post('/', validateRequest(createExamSchema), controller.create);
  router.get('/:id', validateRequest(examIdSchema), controller.getById);
  router.patch('/:id', validateRequest(updateExamSchema), controller.update);
  router.delete('/:id', validateRequest(examIdSchema), controller.remove);

  return router;
}

export { createExamController };

const router = createExamRouter();

export default router;
