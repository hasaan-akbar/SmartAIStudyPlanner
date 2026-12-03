import { Router } from 'express';
import { authenticate } from '../../middleware/authenticate.js';
import { validateRequest } from '../../middleware/validateRequest.js';
import {
  createOnboardingController,
  onboardingController as defaultOnboardingController,
} from './onboarding.controller.js';
import {
  academicProfileSchema,
  completeOnboardingSchema,
  onboardingAvailabilitySchema,
  onboardingSubjectsSchema,
  studyGoalsSchema,
} from './onboarding.validation.js';

/**
 * Builds the User Onboarding router mounted at `/api/v1/onboarding`.
 * Every endpoint requires a valid authenticated session (`authenticate`).
 */
export function createOnboardingRouter({
  controller = defaultOnboardingController,
  authMiddleware = authenticate,
} = {}) {
  const router = Router();

  router.use(authMiddleware);

  // Stage 1: Welcome & Progress Tracking
  router.get('/status', controller.getStatus);
  router.post('/start', controller.start);
  router.post('/skip', controller.skip);

  // Stage 2: Academic Profile Setup
  router.get('/academic-profile', controller.getAcademicProfile);
  router.put(
    '/academic-profile',
    validateRequest(academicProfileSchema),
    controller.saveAcademicProfile
  );

  // Stage 3: Initial Subjects Setup (reuses canonical `subjects` table)
  router.get('/subjects', controller.getOnboardingSubjects);
  router.put(
    '/subjects',
    validateRequest(onboardingSubjectsSchema),
    controller.saveOnboardingSubjects
  );

  // Stage 4: Study Goals & Scheduling Preferences (reuses `user_profiles` + `users.timezone`)
  router.get('/goals', controller.getStudyGoals);
  router.put('/goals', validateRequest(studyGoalsSchema), controller.saveStudyGoals);

  // Stage 5: Weekly Availability Setup (reuses canonical `availability_rules` table)
  router.get('/availability', controller.getOnboardingAvailability);
  router.put(
    '/availability',
    validateRequest(onboardingAvailabilitySchema),
    controller.saveOnboardingAvailability
  );

  // Stage 6: Onboarding Completion & Notification Preferences
  router.post(
    '/complete',
    validateRequest(completeOnboardingSchema),
    controller.complete
  );

  return router;
}

export { createOnboardingController };

const router = createOnboardingRouter();

export default router;
