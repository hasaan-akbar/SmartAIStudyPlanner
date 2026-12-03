-- Migration: 029_add_idempotency_key_to_support_requests.sql
-- Purpose  : Add idempotency_key deduplication and user-scoped listing index on support_requests
-- SRS Refs : Screen 50 Contact Support, FR-ADMIN-04, BR-01, §11 `support_requests`
-- Depends  : 014_create_admin_audit_and_governance.sql, 028_add_triage_notes_to_support_requests.sql
-- Rollback : ALTER TABLE `support_requests`
--              DROP INDEX `idx_support_requests_user_created`,
--              DROP INDEX `uq_support_requests_idempotency`,
--              DROP COLUMN `idempotency_key`;

ALTER TABLE `support_requests`
  ADD COLUMN `idempotency_key` VARCHAR(128) NULL AFTER `user_id`,
  ADD UNIQUE KEY `uq_support_requests_idempotency` (`idempotency_key`),
  ADD INDEX `idx_support_requests_user_created` (`user_id`, `created_at`);
