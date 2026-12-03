import { ApiResponse } from '../../utils/ApiResponse.js';
import { asyncHandler } from '../../utils/asyncHandler.js';
import { onboardingService as defaultOnboardingService } from './onboarding.service.js';

/**
 * Factory creating the Onboarding HTTP controller (injectable service for isolated tests).
 * Every handler strictly scopes operations to `req.user.id` populated by `authenticate`.
 */
export function createOnboardingController({ service = defaultOnboardingService } = {}) {
  return {
    getStatus: asyncHandler(async (req, res) => {
      const status = await service.getStatus(req.user.id);
      return ApiResponse.ok(res, status, 'Onboarding status fetched successfully.');
    }),

    start: asyncHandler(async (req, res) => {
      const result = await service.startOnboarding(req.user.id);
      return ApiResponse.ok(res, result, 'Onboarding started.');
    }),

    skip: asyncHandler(async (req, res) => {
      const result = await service.skipOnboarding(req.user.id);
      return ApiResponse.ok(res, result, 'Onboarding skipped.');
    }),

    getAcademicProfile: asyncHandler(async (req, res) => {
      const result = await service.getAcademicProfile(req.user.id);
      return ApiResponse.ok(res, result, 'Academic profile fetched successfully.');
    }),

    saveAcademicProfile: asyncHandler(async (req, res) => {
      const payload = req.validated?.body || req.body;
      const result = await service.saveAcademicProfile(req.user.id, payload);
      return ApiResponse.ok(res, result, 'Academic profile saved successfully.');
    }),

    getOnboardingSubjects: asyncHandler(async (req, res) => {
      const result = await service.getOnboardingSubjects(req.user.id);
      return ApiResponse.ok(res, result, 'Onboarding subjects fetched successfully.');
    }),

    saveOnboardingSubjects: asyncHandler(async (req, res) => {
      const payload = req.validated?.body || req.body;
      const result = await service.saveOnboardingSubjects(req.user.id, payload);
      return ApiResponse.ok(res, result, 'Initial onboarding subjects saved successfully.');
    }),

    getStudyGoals: asyncHandler(async (req, res) => {
      const result = await service.getStudyGoals(req.user.id);
      return ApiResponse.ok(res, result, 'Study goals fetched successfully.');
    }),

    saveStudyGoals: asyncHandler(async (req, res) => {
      const payload = req.validated?.body || req.body;
      const result = await service.saveStudyGoals(req.user.id, payload);
      return ApiResponse.ok(res, result, 'Study goals saved successfully.');
    }),

    getOnboardingAvailability: asyncHandler(async (req, res) => {
      const result = await service.getOnboardingAvailability(req.user.id);
      return ApiResponse.ok(res, result, 'Weekly availability fetched successfully.');
    }),

    saveOnboardingAvailability: asyncHandler(async (req, res) => {
      const payload = req.validated?.body || req.body;
      const result = await service.saveOnboardingAvailability(req.user.id, payload);
      return ApiResponse.ok(res, result, 'Weekly availability saved successfully.');
    }),

    complete: asyncHandler(async (req, res) => {
      const payload = req.validated?.body || req.body || {};
      const result = await service.completeOnboarding(req.user.id, payload);
      return ApiResponse.ok(res, result, 'Onboarding completed successfully.');
    }),
  };
}

export const onboardingController = createOnboardingController();

export default onboardingController;
