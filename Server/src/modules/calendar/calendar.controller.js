import { ApiResponse } from '../../utils/ApiResponse.js';
import { asyncHandler } from '../../utils/asyncHandler.js';
import { calendarService as defaultCalendarService } from './calendar.service.js';

/**
 * Factory creating the HTTP controller for timetable aggregation and standalone calendar events.
 */
export function createCalendarController(service = defaultCalendarService) {
  return {
    getTimetable: asyncHandler(async (req, res) => {
      const data = await service.getTimetable(req.user.id, req.validated?.query ?? {});
      return ApiResponse.ok(res, data, 'Timetable retrieved.');
    }),

    listEvents: asyncHandler(async (req, res) => {
      const data = await service.listEvents(req.user.id, req.validated?.query ?? {});
      return ApiResponse.ok(res, data, 'Calendar events retrieved.');
    }),

    createEvent: asyncHandler(async (req, res) => {
      const data = await service.createEvent(req.user.id, req.validated?.body ?? req.body);
      return ApiResponse.created(res, data, 'Calendar event created.');
    }),

    updateEvent: asyncHandler(async (req, res) => {
      const data = await service.updateEvent(
        req.user.id,
        req.params.id,
        req.validated?.body ?? req.body
      );
      return ApiResponse.ok(res, data, 'Calendar event updated.');
    }),

    deleteEvent: asyncHandler(async (req, res) => {
      await service.deleteEvent(req.user.id, req.params.id);
      return ApiResponse.noContent(res);
    }),
  };
}

export const calendarController = createCalendarController();

export default calendarController;
