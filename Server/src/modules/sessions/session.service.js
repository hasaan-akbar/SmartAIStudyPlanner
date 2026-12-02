import { ApiError } from '../../utils/ApiError.js';
import { sessionRepository } from './session.repository.js';

/**
 * Study session execution, focus tracking, and rescheduling service (FR-SESSION-01..02, BR-04).
 */
export const sessionService = {
  repository: sessionRepository,

  async listSessions(_userId, _filters) {
    throw ApiError.notImplemented('Study sessions listing (GET /api/v1/sessions) is awaiting implementation.');
  },

  async getSessionById(_userId, _sessionId) {
    throw ApiError.notImplemented('Study session lookup (GET /api/v1/sessions/:id) is awaiting implementation.');
  },

  async createSession(_userId, _payload) {
    // TODO(phase-sessions): Check overlapping confirmed sessions (BR-04) and support idempotency key header.
    throw ApiError.notImplemented('Study session creation (POST /api/v1/sessions) is awaiting implementation.');
  },

  async updateSession(_userId, _sessionId, _payload) {
    throw ApiError.notImplemented('Study session update (PATCH /api/v1/sessions/:id) is awaiting implementation.');
  },

  async completeSession(_userId, _sessionId, _payload) {
    // TODO(phase-sessions): Record actual_minutes and reflection notes atomically (FR-SESSION-02).
    throw ApiError.notImplemented('Study session completion (POST /api/v1/sessions/:id/complete) is awaiting implementation.');
  },
};

export default sessionService;
