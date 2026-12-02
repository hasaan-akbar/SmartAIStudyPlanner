-- 003_create_academic_profiles.sql
-- Learner academic profile, onboarding status, and scheduling/notification preferences
-- Canonical SRS §11 table name: `user_profiles` (FR-PROF-01..02)

CREATE TABLE IF NOT EXISTS `user_profiles` (
  `user_id` BIGINT UNSIGNED NOT NULL,
  `avatar_url` VARCHAR(512) NULL,
  `education_level` VARCHAR(40) NULL,
  `institution` VARCHAR(120) NULL,
  `program` VARCHAR(120) NULL,
  `semester` VARCHAR(60) NULL,
  `academic_period` VARCHAR(80) NULL,
  `daily_study_goal_minutes` SMALLINT UNSIGNED NOT NULL DEFAULT 180,
  `preferred_session_minutes` SMALLINT UNSIGNED NOT NULL DEFAULT 60,
  `default_horizon_days` SMALLINT UNSIGNED NOT NULL DEFAULT 14,
  `scheduling_priority` ENUM('exam-first', 'deadline-first', 'difficulty-first', 'balanced') NOT NULL DEFAULT 'balanced',
  `notification_preferences_json` JSON NULL,
  `onboarding_completed_at` DATETIME(3) NULL,
  `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  `updated_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3),
  PRIMARY KEY (`user_id`),
  CONSTRAINT `fk_user_profiles_user` FOREIGN KEY (`user_id`) REFERENCES `users` (`id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
