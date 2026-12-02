import { Router } from 'express';
import { FEATURE_KEYS } from '../../constants/subscriptionPlans.js';
import { authenticate } from '../../middleware/authenticate.js';
import { checkEntitlement } from '../../middleware/checkEntitlement.js';
import { validateRequest } from '../../middleware/validateRequest.js';
import { taskController } from './task.controller.js';
import {
  createTaskSchema,
  listTasksQuerySchema,
  taskIdSchema,
  updateTaskSchema,
  updateTaskStatusSchema,
} from './task.validation.js';

const router = Router();

router.use(authenticate);

router.get('/', validateRequest(listTasksQuerySchema), taskController.list);
router.post(
  '/',
  checkEntitlement(FEATURE_KEYS.MAX_ACTIVE_TASKS),
  validateRequest(createTaskSchema),
  taskController.create
);
router.get('/:id', validateRequest(taskIdSchema), taskController.getById);
router.patch('/:id', validateRequest(updateTaskSchema), taskController.update);
router.patch('/:id/status', validateRequest(updateTaskStatusSchema), taskController.updateStatus);
router.delete('/:id', validateRequest(taskIdSchema), taskController.remove);

export default router;
