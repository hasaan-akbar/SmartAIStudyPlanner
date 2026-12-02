-- 012_create_calendar_events.sql
-- Supplementary calendar events table aligned with Server/src/modules/calendar/
-- NOTE: Primary timetable entries aggregate `study_sessions`, `tasks`, and `exams`.
-- This table supports optional user-created calendar blocks and future calendar sync.

CREATE TABLE IF NOT EXISTS `calendar_events` (
  `id` BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  `user_id` BIGINT UNSIGNED NOT NULL,
  `title` VARCHAR(160) NOT NULL,
  `event_type` ENUM('study', 'exam', 'deadline', 'personal', 'reminder') NOT NULL DEFAULT 'personal',
  `starts_at` DATETIME(3) NOT NULL,
  `ends_at` DATETIME(3) NOT NULL,
  `reference_type` VARCHAR(40) NULL,
  `reference_id` BIGINT UNSIGNED NULL,
  `notes` VARCHAR(500) NULL,
  `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  `updated_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3),
  PRIMARY KEY (`id`),
  CONSTRAINT `fk_calendar_events_user` FOREIGN KEY (`user_id`) REFERENCES `users` (`id`) ON DELETE CASCADE,
  CONSTRAINT `chk_calendar_events_time_order` CHECK (`starts_at` <= `ends_at`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
