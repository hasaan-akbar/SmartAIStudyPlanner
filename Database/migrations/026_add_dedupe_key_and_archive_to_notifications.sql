-- Migration: 026_add_dedupe_key_and_archive_to_notifications.sql
-- Purpose  : Add deterministic per-user deduplication key, optional action CTA label,
--            soft-archive timestamp, and composite query indexes on notifications
-- SRS Refs : FR-NOTIF-01, FR-NOTIF-02, BR-01, NFR-PERF-01, §11 `notifications`
-- Depends  : 010_create_notifications.sql, 015_create_indexes.sql
-- Rollback : ALTER TABLE `notifications`
--              DROP INDEX `idx_notifications_user_type_created`,
--              DROP INDEX `idx_notifications_user_active_created`,
--              DROP INDEX `uq_notifications_user_dedupe`,
--              DROP COLUMN `archived_at`,
--              DROP COLUMN `action_label`,
--              DROP COLUMN `dedupe_key`;

ALTER TABLE `notifications`
  ADD COLUMN `dedupe_key` VARCHAR(160) NULL AFTER `entity_id`,
  ADD COLUMN `action_label` VARCHAR(80) NULL AFTER `action_url`,
  ADD COLUMN `archived_at` DATETIME(3) NULL AFTER `read_at`,
  ADD UNIQUE KEY `uq_notifications_user_dedupe` (`user_id`, `dedupe_key`),
  ADD INDEX `idx_notifications_user_active_created` (`user_id`, `archived_at`, `created_at`),
  ADD INDEX `idx_notifications_user_type_created` (`user_id`, `type`, `created_at`);
