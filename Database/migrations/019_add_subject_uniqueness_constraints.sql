-- Migration: 019_add_subject_uniqueness_constraints.sql
-- Purpose  : Enforce per-user case-insensitive uniqueness on subject name and non-null course code
-- SRS Refs : FR-SUBJ-01, FR-SUBJ-02, BR-01, §11 `subjects`
-- Depends  : 003_create_subjects_and_topics.sql
-- Rollback : ALTER TABLE `subjects` DROP INDEX `uq_subjects_user_code`, DROP INDEX `uq_subjects_user_name`;

ALTER TABLE `subjects`
  ADD UNIQUE KEY `uq_subjects_user_name` (`user_id`, `name`),
  ADD UNIQUE KEY `uq_subjects_user_code` (`user_id`, `code`);
