-- 011_create_study_sessions.sql
-- Scheduled & manually logged study sessions (FR-SESSION-01..02, BR-04, BR-08)

CREATE TABLE IF NOT EXISTS `study_sessions` (
  `id` BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  `plan_id` BIGINT UNSIGNED NULL,
  `user_id` BIGINT UNSIGNED NOT NULL,
  `subject_id` BIGINT UNSIGNED NULL,
  `task_id` BIGINT UNSIGNED NULL,
  `title` VARCHAR(160) NULL,
  `starts_at` DATETIME(3) NOT NULL,
  `ends_at` DATETIME(3) NOT NULL,
  `planned_minutes` SMALLINT UNSIGNED NOT NULL DEFAULT 60,
  `actual_minutes` SMALLINT UNSIGNED NULL,
  `status` ENUM('scheduled', 'in_progress', 'paused', 'completed', 'skipped') NOT NULL DEFAULT 'scheduled',
  `notes` VARCHAR(1000) NULL,
  `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  `updated_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3),
  PRIMARY KEY (`id`),
  CONSTRAINT `fk_study_sessions_plan` FOREIGN KEY (`plan_id`) REFERENCES `study_plans` (`id`) ON DELETE SET NULL,
  CONSTRAINT `fk_study_sessions_user` FOREIGN KEY (`user_id`) REFERENCES `users` (`id`) ON DELETE CASCADE,
  CONSTRAINT `fk_study_sessions_subject` FOREIGN KEY (`subject_id`) REFERENCES `subjects` (`id`) ON DELETE SET NULL,
  CONSTRAINT `fk_study_sessions_task` FOREIGN KEY (`task_id`) REFERENCES `tasks` (`id`) ON DELETE SET NULL,
  CONSTRAINT `chk_study_sessions_time_order` CHECK (`starts_at` < `ends_at`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
