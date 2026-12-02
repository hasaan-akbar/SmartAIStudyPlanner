import { Router } from 'express';
import { authenticate } from '../../middleware/authenticate.js';
import { validateRequest } from '../../middleware/validateRequest.js';
import { onboardingController } from './onboarding.controller.js';
import { academicProfileSchema, completeOnboardingSchema } from './onboarding.validation.js';

const router = Router();

router.use(authenticate);

router.get('/status', onboardingController.getStatus);
router.post('/start', onboardingController.start);
router.post('/skip', onboardingController.skip);
router.get('/academic-profile', onboardingController.getAcademicProfile);
router.put('/academic-profile', validateRequest(academicProfileSchema), onboardingController.saveAcademicProfile);
router.post('/complete', validateRequest(completeOnboardingSchema), onboardingController.complete);

export default router;
