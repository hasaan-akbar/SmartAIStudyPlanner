-- Migration: 022_add_time_format_to_user_profiles.sql
-- Purpose  : Persist user 24h/12h availability display time format preference on user_profiles
-- SRS Refs : FR-AVAIL-01, §11 `user_profiles`, §12.2 `/availability/rules`
-- Depends  : 002_create_user_profiles.sql
-- Rollback : ALTER TABLE `user_profiles` DROP COLUMN `time_format`;

ALTER TABLE `user_profiles`
  ADD COLUMN `time_format` ENUM('24h', '12h') NOT NULL DEFAULT '24h' AFTER `scheduling_priority`;
