import { ApiResponse } from '../../utils/ApiResponse.js';
import { asyncHandler } from '../../utils/asyncHandler.js';
import { onboardingService } from './onboarding.service.js';

/**
 * HTTP controller for learner onboarding wizard endpoints.
 */
export const onboardingController = {
  getStatus: asyncHandler(async (req, res) => {
    const data = await onboardingService.getStatus(req.user.id);
    return ApiResponse.ok(res, data, 'Onboarding status retrieved.');
  }),

  start: asyncHandler(async (req, res) => {
    const data = await onboardingService.startOnboarding(req.user.id);
    return ApiResponse.ok(res, data, 'Onboarding started.');
  }),

  skip: asyncHandler(async (req, res) => {
    const data = await onboardingService.skipOnboarding(req.user.id);
    return ApiResponse.ok(res, data, 'Onboarding skipped.');
  }),

  getAcademicProfile: asyncHandler(async (req, res) => {
    const data = await onboardingService.getAcademicProfile(req.user.id);
    return ApiResponse.ok(res, data, 'Academic profile retrieved.');
  }),

  saveAcademicProfile: asyncHandler(async (req, res) => {
    const data = await onboardingService.saveAcademicProfile(req.user.id, req.validated?.body ?? req.body);
    return ApiResponse.ok(res, data, 'Academic profile saved.');
  }),

  complete: asyncHandler(async (req, res) => {
    const data = await onboardingService.completeOnboarding(req.user.id, req.validated?.body ?? req.body);
    return ApiResponse.ok(res, data, 'Onboarding completed.');
  }),
};

export default onboardingController;
