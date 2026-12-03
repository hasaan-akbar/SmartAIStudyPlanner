-- Migration: 025_add_calendar_range_indexes.sql
-- Purpose  : Add composite range and event-type indexes on study_sessions and calendar_events
--            to optimize date-range timetable queries (starts_at <= to AND ends_at >= from)
-- SRS Refs : §9 Timetable/Calendar views, §11.1, NFR-PERF-01, NFR-SCALE-01
-- Depends  : 008_create_study_sessions.sql, 009_create_calendar_events.sql
-- Rollback : DROP INDEX `idx_calendar_events_user_type_starts` ON `calendar_events`;
--            DROP INDEX `idx_calendar_events_user_range` ON `calendar_events`;
--            DROP INDEX `idx_study_sessions_user_range` ON `study_sessions`;

CREATE INDEX `idx_study_sessions_user_range`
  ON `study_sessions` (`user_id`, `starts_at`, `ends_at`);

CREATE INDEX `idx_calendar_events_user_range`
  ON `calendar_events` (`user_id`, `starts_at`, `ends_at`);

CREATE INDEX `idx_calendar_events_user_type_starts`
  ON `calendar_events` (`user_id`, `event_type`, `starts_at`);
