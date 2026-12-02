import { ApiError } from '../../utils/ApiError.js';
import { subjectRepository } from './subject.repository.js';

/**
 * Syllabus topic management service scoped under user-owned subjects (SRS §3.1, §11 `topics`).
 */
export const topicService = {
  repository: subjectRepository,

  async listTopics(_userId, _subjectId) {
    throw ApiError.notImplemented('Subject topics listing is awaiting implementation.');
  },

  async createTopic(_userId, _subjectId, _payload) {
    throw ApiError.notImplemented('Topic creation is awaiting implementation.');
  },

  async updateTopic(_userId, _subjectId, _topicId, _payload) {
    throw ApiError.notImplemented('Topic update is awaiting implementation.');
  },

  async deleteTopic(_userId, _subjectId, _topicId) {
    throw ApiError.notImplemented('Topic deletion is awaiting implementation.');
  },
};

export default topicService;
