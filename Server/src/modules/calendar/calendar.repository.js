import { executeQuery } from '../../database/connection.js';
import { ApiError } from '../../utils/ApiError.js';

/**
 * Calendar & timetable data-access layer (`calendar_events`, plus read aggregation across
 * `study_sessions`, `tasks`, and `exams`) (SRS §9, STRUCTURE_DECISIONS.md alignment).
 */
export const calendarRepository = {
  async findEventsInRangeForUser(userId, fromIso, toIso) {
    const sql = `
      SELECT id, user_id, title, event_type, starts_at, ends_at, reference_type, reference_id, notes, created_at
      FROM calendar_events
      WHERE user_id = ? AND starts_at >= ? AND starts_at <= ?
      ORDER BY starts_at ASC
    `;
    const [rows] = await executeQuery(sql, [userId, fromIso, toIso]);
    return rows;
  },

  async createEventForUser(_userId, _eventData) {
    throw ApiError.notImplemented('calendarRepository.createEventForUser is awaiting implementation.');
  },

  async deleteEventForUser(_eventId, _userId) {
    throw ApiError.notImplemented('calendarRepository.deleteEventForUser is awaiting implementation.');
  },
};

export default calendarRepository;
