import { ApiResponse } from '../../utils/ApiResponse.js';
import { asyncHandler } from '../../utils/asyncHandler.js';
import { subjectService } from './subject.service.js';
import { topicService } from './topic.service.js';

/**
 * HTTP controller for subjects and nested syllabus topics.
 */
export const subjectController = {
  list: asyncHandler(async (req, res) => {
    const data = await subjectService.listSubjects(req.user.id);
    return ApiResponse.ok(res, data, 'Subjects retrieved.');
  }),

  getById: asyncHandler(async (req, res) => {
    const data = await subjectService.getSubjectOverview(req.user.id, req.params.id);
    return ApiResponse.ok(res, data, 'Subject details retrieved.');
  }),

  create: asyncHandler(async (req, res) => {
    const data = await subjectService.createSubject(req.user.id, req.validated?.body ?? req.body);
    return ApiResponse.created(res, data, 'Subject created.');
  }),

  update: asyncHandler(async (req, res) => {
    const data = await subjectService.updateSubject(req.user.id, req.params.id, req.validated?.body ?? req.body);
    return ApiResponse.ok(res, data, 'Subject updated.');
  }),

  remove: asyncHandler(async (req, res) => {
    await subjectService.deleteSubject(req.user.id, req.params.id);
    return ApiResponse.noContent(res);
  }),

  listTopics: asyncHandler(async (req, res) => {
    const data = await topicService.listTopics(req.user.id, req.params.id);
    return ApiResponse.ok(res, data, 'Subject topics retrieved.');
  }),

  createTopic: asyncHandler(async (req, res) => {
    const data = await topicService.createTopic(req.user.id, req.params.id, req.validated?.body ?? req.body);
    return ApiResponse.created(res, data, 'Topic created.');
  }),
};

export default subjectController;
