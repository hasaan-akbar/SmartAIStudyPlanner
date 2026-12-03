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
  `weekly_study_goal_hours` SMALLINT UNSIGNED NULL,
  `preferred_session_minutes` SMALLINT UNSIGNED NOT NULL DEFAULT 60,
  `break_duration_minutes` TINYINT UNSIGNED NOT NULL DEFAULT 10,
  `break_reminders_enabled` TINYINT(1) NOT NULL DEFAULT 1,
  `default_horizon_days` SMALLINT UNSIGNED NOT NULL DEFAULT 14,
  `scheduling_priority` ENUM('exam-first', 'deadline-first', 'difficulty-first', 'balanced') NOT NULL DEFAULT 'balanced',
  `time_format` ENUM('24h', '12h') NOT NULL DEFAULT '24h',
  `subject_study_preferences_json` JSON NULL,
  `notification_preferences_json` JSON NULL,
  `privacy_consents_json` JSON NULL,
  `onboarding_started_at` DATETIME(3) NULL,
  `onboarding_skipped_at` DATETIME(3) NULL,
  `onboarding_current_step` VARCHAR(32) NULL,
  `onboarding_completed_steps_json` JSON NULL,
  `onboarding_completed_at` DATETIME(3) NULL,
  `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  `updated_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3),
  PRIMARY KEY (`user_id`),
  CONSTRAINT `fk_user_profiles_user` FOREIGN KEY (`user_id`) REFERENCES `users` (`id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
