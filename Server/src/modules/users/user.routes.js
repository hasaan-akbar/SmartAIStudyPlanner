import { Router } from 'express';
import { authenticate } from '../../middleware/authenticate.js';
import { validateRequest } from '../../middleware/validateRequest.js';
import { userController } from './user.controller.js';
import {
  deletionRequestSchema,
  updatePreferencesSchema,
  updateProfileSchema,
} from './user.validation.js';

const router = Router();

router.use(authenticate);

router.get('/me', userController.getMe);
router.patch('/me', validateRequest(updateProfileSchema), userController.updateProfile);
router.get('/me/profile', userController.getProfile);
router.put('/me/profile', validateRequest(updateProfileSchema), userController.updateProfile);
router.get('/me/preferences', userController.getPreferences);
router.patch('/me/preferences', validateRequest(updatePreferencesSchema), userController.updatePreferences);
router.post('/me/avatar', userController.uploadAvatar);
router.delete('/me/avatar', userController.deleteAvatar);
router.post('/me/deletion-request', validateRequest(deletionRequestSchema), userController.requestAccountDeletion);

export default router;
