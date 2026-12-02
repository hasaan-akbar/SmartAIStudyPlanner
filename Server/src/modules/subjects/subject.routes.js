import { Router } from 'express';
import { FEATURE_KEYS } from '../../constants/subscriptionPlans.js';
import { authenticate } from '../../middleware/authenticate.js';
import { checkEntitlement } from '../../middleware/checkEntitlement.js';
import { validateRequest } from '../../middleware/validateRequest.js';
import { subjectController } from './subject.controller.js';
import {
  createSubjectSchema,
  createTopicSchema,
  subjectIdSchema,
  updateSubjectSchema,
} from './subject.validation.js';

const router = Router();

router.use(authenticate);

router.get('/', subjectController.list);
router.post(
  '/',
  checkEntitlement(FEATURE_KEYS.MAX_ACTIVE_SUBJECTS),
  validateRequest(createSubjectSchema),
  subjectController.create
);
router.get('/:id', validateRequest(subjectIdSchema), subjectController.getById);
router.patch('/:id', validateRequest(updateSubjectSchema), subjectController.update);
router.delete('/:id', validateRequest(subjectIdSchema), subjectController.remove);

// Nested syllabus topic endpoints
router.get('/:id/topics', validateRequest(subjectIdSchema), subjectController.listTopics);
router.post('/:id/topics', validateRequest(createTopicSchema), subjectController.createTopic);

export default router;
