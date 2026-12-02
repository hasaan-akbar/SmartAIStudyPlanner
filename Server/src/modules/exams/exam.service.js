import { ApiError } from '../../utils/ApiError.js';
import { examRepository } from './exam.repository.js';

/**
 * Examinations domain service (FR-EXAM-01, BR-01).
 */
export const examService = {
  repository: examRepository,

  async listExams(_userId, _filters) {
    throw ApiError.notImplemented('Exams listing (GET /api/v1/exams) is awaiting implementation.');
  },

  async getExamById(_userId, _examId) {
    throw ApiError.notImplemented('Exam detail lookup (GET /api/v1/exams/:id) is awaiting implementation.');
  },

  async createExam(_userId, _payload) {
    throw ApiError.notImplemented('Exam creation (POST /api/v1/exams) is awaiting implementation.');
  },

  async updateExam(_userId, _examId, _payload) {
    throw ApiError.notImplemented('Exam update (PATCH /api/v1/exams/:id) is awaiting implementation.');
  },

  async deleteExam(_userId, _examId) {
    throw ApiError.notImplemented('Exam deletion (DELETE /api/v1/exams/:id) is awaiting implementation.');
  },
};

export default examService;
