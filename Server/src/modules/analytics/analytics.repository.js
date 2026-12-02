import { ApiError } from '../../utils/ApiError.js';

/**
 * Dashboard & progress analytics aggregation repository (FR-DASH-01, FR-DASH-02).
 * Queries persisted `study_sessions`, `tasks`, `exams`, and `subjects` scoped by `user_id`.
 */
export const analyticsRepository = {
  async getDashboardSnapshot(_userId, _window) {
    throw ApiError.notImplemented('analyticsRepository.getDashboardSnapshot is awaiting implementation.');
  },

  async getProgressAggregates(_userId, _range) {
    throw ApiError.notImplemented('analyticsRepository.getProgressAggregates is awaiting implementation.');
  },
};

export default analyticsRepository;
