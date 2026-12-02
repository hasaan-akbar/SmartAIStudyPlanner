import { ApiResponse } from '../../utils/ApiResponse.js';
import { asyncHandler } from '../../utils/asyncHandler.js';
import { calendarService } from './calendar.service.js';

/**
 * HTTP controller for timetable aggregation and calendar events.
 */
export const calendarController = {
  getTimetable: asyncHandler(async (req, res) => {
    const data = await calendarService.getTimetable(req.user.id, req.query);
    return ApiResponse.ok(res, data, 'Timetable retrieved.');
  }),

  listEvents: asyncHandler(async (req, res) => {
    const data = await calendarService.listEvents(req.user.id, req.query);
    return ApiResponse.ok(res, data, 'Calendar events retrieved.');
  }),

  createEvent: asyncHandler(async (req, res) => {
    const data = await calendarService.createEvent(req.user.id, req.body);
    return ApiResponse.created(res, data, 'Calendar event created.');
  }),

  deleteEvent: asyncHandler(async (req, res) => {
    await calendarService.deleteEvent(req.user.id, req.params.id);
    return ApiResponse.noContent(res);
  }),
};

export default calendarController;
