import { ApiResponse } from '../../utils/ApiResponse.js';
import { asyncHandler } from '../../utils/asyncHandler.js';
import { subjectService as defaultSubjectService } from './subject.service.js';
import { topicService as defaultTopicService } from './topic.service.js';

/**
 * Factory creating the thin HTTP controller for subjects and nested syllabus topics.
 * Every operation scopes strictly to `req.user.id`.
 */
export function createSubjectController({
  service = defaultSubjectService,
  topics = service?.topics || defaultTopicService,
} = {}) {
  return {
    list: asyncHandler(async (req, res) => {
      const query = req.validated?.query ?? req.query;
      const data = await service.listSubjects(req.user.id, query);
      return ApiResponse.ok(res, data, 'Subjects retrieved.');
    }),

    getById: asyncHandler(async (req, res) => {
      const data = await service.getSubjectOverview(req.user.id, req.params.id);
      return ApiResponse.ok(res, data, 'Subject details retrieved.');
    }),

    create: asyncHandler(async (req, res) => {
      const data = await service.createSubject(req.user.id, req.validated?.body ?? req.body);
      return ApiResponse.created(res, data, 'Subject created.');
    }),

    update: asyncHandler(async (req, res) => {
      const data = await service.updateSubject(
        req.user.id,
        req.params.id,
        req.validated?.body ?? req.body
      );
      return ApiResponse.ok(res, data, 'Subject updated.');
    }),

    remove: asyncHandler(async (req, res) => {
      await service.deleteSubject(req.user.id, req.params.id);
      return ApiResponse.noContent(res);
    }),

    listTopics: asyncHandler(async (req, res) => {
      const data = await topics.listTopics(req.user.id, req.params.id);
      return ApiResponse.ok(res, data, 'Subject topics retrieved.');
    }),

    createTopic: asyncHandler(async (req, res) => {
      const data = await topics.createTopic(
        req.user.id,
        req.params.id,
        req.validated?.body ?? req.body
      );
      return ApiResponse.created(res, data, 'Topic created.');
    }),

    updateTopic: asyncHandler(async (req, res) => {
      const data = await topics.updateTopic(
        req.user.id,
        req.params.id,
        req.params.topicId,
        req.validated?.body ?? req.body
      );
      return ApiResponse.ok(res, data, 'Topic updated.');
    }),

    deleteTopic: asyncHandler(async (req, res) => {
      await topics.deleteTopic(req.user.id, req.params.id, req.params.topicId);
      return ApiResponse.noContent(res);
    }),
  };
}

export const subjectController = createSubjectController();

export default subjectController;
