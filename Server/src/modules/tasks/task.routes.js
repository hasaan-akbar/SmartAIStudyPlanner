import { Router } from 'express';
import { FEATURE_KEYS } from '../../constants/subscriptionPlans.js';
import { authenticate } from '../../middleware/authenticate.js';
import { checkEntitlement } from '../../middleware/checkEntitlement.js';
import { validateRequest } from '../../middleware/validateRequest.js';
import {
  createTaskController,
  taskController as defaultTaskController,
} from './task.controller.js';
import {
  createTaskSchema,
  listTasksQuerySchema,
  taskIdSchema,
  toggleSubtaskSchema,
  updateTaskSchema,
  updateTaskStatusSchema,
} from './task.validation.js';

/**
 * Builds the Tasks & Subtasks router mounted at `/api/v1/tasks`.
 * Every endpoint requires authentication (`authenticate`) and scopes strictly to `req.user.id`.
 */
export function createTaskRouter({
  controller = defaultTaskController,
  authMiddleware = authenticate,
  entitlementMiddleware = checkEntitlement(FEATURE_KEYS.MAX_ACTIVE_TASKS),
} = {}) {
  const router = Router();

  router.use(authMiddleware);

  router.get('/', validateRequest(listTasksQuerySchema), controller.list);
  router.post(
    '/',
    entitlementMiddleware,
    validateRequest(createTaskSchema),
    controller.create
  );
  router.get('/:id', validateRequest(taskIdSchema), controller.getById);
  router.patch('/:id', validateRequest(updateTaskSchema), controller.update);
  router.patch('/:id/status', validateRequest(updateTaskStatusSchema), controller.updateStatus);
  router.delete('/:id', validateRequest(taskIdSchema), controller.remove);

  // Nested subtask endpoints
  router.get('/:id/subtasks', validateRequest(taskIdSchema), controller.listSubtasks);
  router.patch(
    '/:id/subtasks/:subtaskId',
    validateRequest(toggleSubtaskSchema),
    controller.toggleSubtask
  );

  return router;
}

export { createTaskController };

const router = createTaskRouter();

export default router;
