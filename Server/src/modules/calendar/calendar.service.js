import { ApiError } from '../../utils/ApiError.js';
import { calendarRepository } from './calendar.repository.js';

/**
 * Calendar & timetable aggregation service.
 *
 * NOTE: The existing React CalendarTimetablePage currently composes its timetable by
 * querying `/sessions`, `/tasks`, `/exams`, and `/subjects` directly. This module
 * provides a dedicated server-side timetable aggregation and custom `calendar_events`
 * boundary for future optimization or external iCal feeds.
 */
export const calendarService = {
  repository: calendarRepository,

  async getTimetable(_userId, _range) {
    throw ApiError.notImplemented('Calendar timetable aggregation (GET /api/v1/calendar) is awaiting implementation.');
  },

  async listEvents(_userId, _range) {
    throw ApiError.notImplemented('Calendar events listing (GET /api/v1/calendar/events) is awaiting implementation.');
  },

  async createEvent(_userId, _payload) {
    throw ApiError.notImplemented('Calendar event creation (POST /api/v1/calendar/events) is awaiting implementation.');
  },

  async deleteEvent(_userId, _eventId) {
    throw ApiError.notImplemented('Calendar event deletion (DELETE /api/v1/calendar/events/:id) is awaiting implementation.');
  },
};

export default calendarService;
