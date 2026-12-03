-- Migration: 024_add_focus_tracking_and_idempotency_to_study_sessions.sql
-- Purpose  : Add server-authoritative focus timer tracking timestamps, accumulated elapsed seconds,
--            and per-user idempotency key on study_sessions for accurate duration calculation,
--            interrupted-connection recovery, and duplicate submission prevention
-- SRS Refs : FR-SESSION-01..02, BR-04, BR-08, §11 `study_sessions`, §12.2 `/sessions`
-- Depends  : 008_create_study_sessions.sql
-- Rollback : ALTER TABLE `study_sessions`
--              DROP INDEX `idx_study_sessions_user_active`,
--              DROP INDEX `uq_study_sessions_user_idempotency`,
--              DROP COLUMN `idempotency_key`,
--              DROP COLUMN `accumulated_seconds`,
--              DROP COLUMN `segment_started_at`,
--              DROP COLUMN `actual_ended_at`,
--              DROP COLUMN `actual_started_at`;

ALTER TABLE `study_sessions`
  ADD COLUMN `actual_started_at` DATETIME(3) NULL AFTER `actual_minutes`,
  ADD COLUMN `actual_ended_at` DATETIME(3) NULL AFTER `actual_started_at`,
  ADD COLUMN `segment_started_at` DATETIME(3) NULL AFTER `actual_ended_at`,
  ADD COLUMN `accumulated_seconds` INT UNSIGNED NOT NULL DEFAULT 0 AFTER `segment_started_at`,
  ADD COLUMN `idempotency_key` VARCHAR(128) NULL AFTER `accumulated_seconds`,
  ADD UNIQUE KEY `uq_study_sessions_user_idempotency` (`user_id`, `idempotency_key`),
  ADD INDEX `idx_study_sessions_user_active` (`user_id`, `status`, `updated_at`);
