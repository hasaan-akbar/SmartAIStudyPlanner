import { ApiError } from '../../utils/ApiError.js';
import { availabilityRepository } from './availability.repository.js';

/**
 * Availability domain service enforcing non-overlapping intervals and daily study caps (FR-AVAIL-01, BR-05).
 */
export const availabilityService = {
  repository: availabilityRepository,

  async getRules(_userId) {
    throw ApiError.notImplemented('Weekly availability lookup (GET /api/v1/availability/rules) is awaiting implementation.');
  },

  async saveRules(_userId, _payload) {
    // TODO(phase-availability): Validate non-overlapping intervals per weekday and persist atomically inside a transaction.
    throw ApiError.notImplemented('Weekly availability update (PUT /api/v1/availability/rules) is awaiting implementation.');
  },

  async listExceptions(_userId) {
    throw ApiError.notImplemented('Availability exceptions lookup (GET /api/v1/availability/exceptions) is awaiting implementation.');
  },

  async createException(_userId, _payload) {
    throw ApiError.notImplemented('Availability exception creation (POST /api/v1/availability/exceptions) is awaiting implementation.');
  },

  async deleteException(_userId, _exceptionId) {
    throw ApiError.notImplemented('Availability exception deletion (DELETE /api/v1/availability/exceptions/:id) is awaiting implementation.');
  },
};

export default availabilityService;
