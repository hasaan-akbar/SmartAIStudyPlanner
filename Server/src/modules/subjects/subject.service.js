import { ApiError } from '../../utils/ApiError.js';
import { subjectRepository } from './subject.repository.js';
import { topicService } from './topic.service.js';

/**
 * Subjects domain service (FR-SUBJ-01..03, BR-01, BR-07).
 * Handles active-subject quota checks, duplicate name/code protection,
 * subject overview aggregation, and safe linked-record archival/deletion.
 */
export const subjectService = {
  repository: subjectRepository,
  topics: topicService,

  async listSubjects(_userId) {
    throw ApiError.notImplemented('Subjects listing (GET /api/v1/subjects) is awaiting implementation.');
  },

  async getSubjectOverview(_userId, _subjectId) {
    // TODO(phase-subjects): Return subject record alongside linked topics, tasks, exams, and studyHistory
    // to satisfy both Subject Edit and Subject Overview frontend screens.
    throw ApiError.notImplemented('Subject overview (GET /api/v1/subjects/:id) is awaiting implementation.');
  },

  async createSubject(_userId, _payload) {
    throw ApiError.notImplemented('Subject creation (POST /api/v1/subjects) is awaiting implementation.');
  },

  async updateSubject(_userId, _subjectId, _payload) {
    throw ApiError.notImplemented('Subject update (PATCH /api/v1/subjects/:id) is awaiting implementation.');
  },

  async deleteSubject(_userId, _subjectId) {
    // TODO(phase-subjects): Enforce BR-07 linked-record handling before deleting or archiving a subject.
    throw ApiError.notImplemented('Subject deletion (DELETE /api/v1/subjects/:id) is awaiting implementation.');
  },
};

export default subjectService;
