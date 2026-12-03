import { Router } from 'express';
import { FEATURE_KEYS } from '../../constants/subscriptionPlans.js';
import { authenticate } from '../../middleware/authenticate.js';
import { checkEntitlement } from '../../middleware/checkEntitlement.js';
import { validateRequest } from '../../middleware/validateRequest.js';
import {
  createSubjectController,
  subjectController as defaultSubjectController,
} from './subject.controller.js';
import {
  createSubjectSchema,
  createTopicSchema,
  listSubjectsQuerySchema,
  subjectIdSchema,
  topicIdParamsSchema,
  updateSubjectSchema,
  updateTopicSchema,
} from './subject.validation.js';

/**
 * Builds the Subjects & Topics router mounted at `/api/v1/subjects`.
 * Every endpoint requires authentication (`authenticate`) and scopes strictly to `req.user.id`.
 */
export function createSubjectRouter({
  controller = defaultSubjectController,
  authMiddleware = authenticate,
  entitlementMiddleware = checkEntitlement(FEATURE_KEYS.MAX_ACTIVE_SUBJECTS),
} = {}) {
  const router = Router();

  router.use(authMiddleware);

  router.get('/', validateRequest(listSubjectsQuerySchema), controller.list);
  router.post(
    '/',
    entitlementMiddleware,
    validateRequest(createSubjectSchema),
    controller.create
  );
  router.get('/:id', validateRequest(subjectIdSchema), controller.getById);
  router.patch('/:id', validateRequest(updateSubjectSchema), controller.update);
  router.delete('/:id', validateRequest(subjectIdSchema), controller.remove);

  // Nested syllabus topic endpoints
  router.get('/:id/topics', validateRequest(subjectIdSchema), controller.listTopics);
  router.post('/:id/topics', validateRequest(createTopicSchema), controller.createTopic);
  router.patch(
    '/:id/topics/:topicId',
    validateRequest(updateTopicSchema),
    controller.updateTopic
  );
  router.delete(
    '/:id/topics/:topicId',
    validateRequest(topicIdParamsSchema),
    controller.deleteTopic
  );

  return router;
}

export { createSubjectController };

const router = createSubjectRouter();

export default router;
