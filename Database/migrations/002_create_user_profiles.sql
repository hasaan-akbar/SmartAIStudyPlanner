-- Migration: 002_create_user_profiles.sql
-- Purpose  : Create 1:1 learner academic profile, onboarding status, and schedule/notification preferences
-- SRS Refs : FR-PROF-01, FR-PROF-02, §9 Onboarding, §11 `user_profiles`
-- Depends  : 001_create_users_and_rbac.sql
-- Rollback : DROP TABLE IF EXISTS user_profiles;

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
  CONSTRAINT `fk_user_profiles_user`
    FOREIGN KEY (`user_id`) REFERENCES `users` (`id`)
    ON DELETE CASCADE ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
