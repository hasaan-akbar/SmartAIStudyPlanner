-- Migration: 017_add_onboarding_progress_and_goals_to_user_profiles.sql
-- Purpose  : Add partial onboarding progress tracking and study-goals preference columns to user_profiles
-- SRS Refs : FR-PROF-01, FR-PROF-02, §9 Onboarding, §11 `user_profiles`
-- Depends  : 002_create_user_profiles.sql
-- Rollback : ALTER TABLE `user_profiles` DROP COLUMN `onboarding_completed_steps_json`, DROP COLUMN `onboarding_current_step`, DROP COLUMN `onboarding_skipped_at`, DROP COLUMN `onboarding_started_at`, DROP COLUMN `break_reminders_enabled`, DROP COLUMN `break_duration_minutes`, DROP COLUMN `weekly_study_goal_hours`;

ALTER TABLE `user_profiles`
  ADD COLUMN `weekly_study_goal_hours` SMALLINT UNSIGNED NULL AFTER `daily_study_goal_minutes`,
  ADD COLUMN `break_duration_minutes` TINYINT UNSIGNED NOT NULL DEFAULT 10 AFTER `preferred_session_minutes`,
  ADD COLUMN `break_reminders_enabled` TINYINT(1) NOT NULL DEFAULT 1 AFTER `break_duration_minutes`,
  ADD COLUMN `onboarding_started_at` DATETIME(3) NULL AFTER `notification_preferences_json`,
  ADD COLUMN `onboarding_skipped_at` DATETIME(3) NULL AFTER `onboarding_started_at`,
  ADD COLUMN `onboarding_current_step` VARCHAR(32) NULL AFTER `onboarding_skipped_at`,
  ADD COLUMN `onboarding_completed_steps_json` JSON NULL AFTER `onboarding_current_step`;
