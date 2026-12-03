-- Migration: 023_add_idempotency_key_to_study_plans.sql
-- Purpose  : Add optional per-user idempotency_key column and unique index on study_plans
--            to prevent duplicate plan generation and double quota charges on client retries
-- SRS Refs : FR-PLAN-01, FR-PLAN-05, BR-09, §11 `study_plans`, §12.2 `/plans/generate`
-- Depends  : 007_create_study_plans.sql
-- Rollback : ALTER TABLE `study_plans` DROP INDEX `uq_study_plans_user_idempotency`, DROP COLUMN `idempotency_key`;

ALTER TABLE `study_plans`
  ADD COLUMN `idempotency_key` VARCHAR(128) NULL AFTER `version_no`,
  ADD UNIQUE KEY `uq_study_plans_user_idempotency` (`user_id`, `idempotency_key`);
