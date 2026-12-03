import { ERROR_CODES } from '../../constants/errorCodes.js';
import { withTransaction } from '../../database/connection.js';
import { ApiError } from '../../utils/ApiError.js';
import { subjectRepository as defaultSubjectRepository } from './subject.repository.js';

function formatTopic(row) {
  if (!row) return null;
  return {
    id: row.id,
    subject_id: row.subject_id,
    title: row.title,
    description: row.description ?? null,
    mastery_level: Number(row.mastery_level ?? 0),
    status: row.status || 'not_started',
    created_at: row.created_at ?? null,
    updated_at: row.updated_at ?? null,
  };
}

/**
 * Factory creating the syllabus topic service scoped strictly under user-owned subjects
 * (SRS §3.1, §11 `topics`).
 */
export function createTopicService({
  repository = defaultSubjectRepository,
  transactionRunner = withTransaction,
} = {}) {
  async function requireOwnedSubject(userId, subjectId, connection = null) {
    const subject = await repository.findByIdForUser(Number(subjectId), userId, connection);
    if (!subject) {
      throw ApiError.notFound(
        'The requested subject could not be found on your account.',
        ERROR_CODES.SUBJECT_NOT_FOUND
      );
    }
    return subject;
  }

  return {
    repository,

    async listTopics(userId, subjectId) {
      await requireOwnedSubject(userId, subjectId);
      const rows = await repository.findTopicsBySubject(Number(subjectId), userId);
      return {
        topics: rows.map(formatTopic),
      };
    },

    async createTopic(userId, subjectId, payload) {
      return transactionRunner(async (connection) => {
        await requireOwnedSubject(userId, subjectId, connection);
        const created = await repository.createTopic(Number(subjectId), payload, connection);
        return formatTopic(created);
      });
    },

    async updateTopic(userId, subjectId, topicId, updates) {
      return transactionRunner(async (connection) => {
        await requireOwnedSubject(userId, subjectId, connection);
        const existing = await repository.findTopicById(
          Number(topicId),
          Number(subjectId),
          connection
        );
        if (!existing) {
          throw ApiError.notFound(
            'The requested syllabus topic was not found on this subject.',
            ERROR_CODES.RESOURCE_NOT_FOUND
          );
        }
        const updated = await repository.updateTopic(
          Number(topicId),
          Number(subjectId),
          updates,
          connection
        );
        return formatTopic(updated);
      });
    },

    async deleteTopic(userId, subjectId, topicId) {
      await transactionRunner(async (connection) => {
        await requireOwnedSubject(userId, subjectId, connection);
        const deleted = await repository.deleteTopic(
          Number(topicId),
          Number(subjectId),
          connection
        );
        if (!deleted) {
          throw ApiError.notFound(
            'The requested syllabus topic was not found on this subject.',
            ERROR_CODES.RESOURCE_NOT_FOUND
          );
        }
      });
    },
  };
}

export const topicService = createTopicService();

export default topicService;
