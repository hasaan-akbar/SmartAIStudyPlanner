-- Migration: 020_add_task_filter_indexes.sql
-- Purpose  : Add composite indexes on tasks for subject/status and priority/due-date filtering & sorting
-- SRS Refs : FR-TASK-01..04, NFR-PERF-01, §11 `tasks`
-- Depends  : 004_create_tasks_and_subtasks.sql
-- Rollback : DROP INDEX `idx_tasks_user_priority_due` ON `tasks`; DROP INDEX `idx_tasks_user_subject_status` ON `tasks`;

CREATE INDEX `idx_tasks_user_subject_status` ON `tasks` (`user_id`, `subject_id`, `status`);
CREATE INDEX `idx_tasks_user_priority_due` ON `tasks` (`user_id`, `priority`, `due_at`);
