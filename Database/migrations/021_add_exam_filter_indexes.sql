-- Migration: 021_add_exam_filter_indexes.sql
-- Purpose  : Add composite date-based indexes on exams for subject and exam-type date-range queries
-- SRS Refs : FR-EXAM-01, NFR-PERF-01, §11 `exams`
-- Depends  : 005_create_exams.sql
-- Rollback : DROP INDEX `idx_exams_user_importance_starts` ON `exams`; DROP INDEX `idx_exams_user_subject_starts` ON `exams`;

CREATE INDEX `idx_exams_user_subject_starts` ON `exams` (`user_id`, `subject_id`, `starts_at`);
CREATE INDEX `idx_exams_user_importance_starts` ON `exams` (`user_id`, `importance`, `starts_at`);
