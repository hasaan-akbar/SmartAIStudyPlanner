-- Migration: 016_create_analytics_views.sql
-- Purpose  : Create read-only SQL views for dashboard and progress analytics
--            without duplicating transactional records (FR-DASH-01, FR-DASH-02)
-- Depends  : 003_create_subjects_and_topics.sql, 004_create_tasks_and_subtasks.sql, 008_create_study_sessions.sql
-- Rollback : DROP VIEW IF EXISTS v_user_task_status_summary, v_user_subject_study_summary;

CREATE OR REPLACE VIEW `v_user_subject_study_summary` AS
SELECT
  s.user_id,
  s.id AS subject_id,
  s.name AS subject_name,
  s.color AS subject_color,
  s.target_minutes,
  COUNT(ss.id) AS total_sessions,
  SUM(CASE WHEN ss.status = 'completed' THEN 1 ELSE 0 END) AS completed_sessions,
  COALESCE(SUM(ss.planned_minutes), 0) AS total_planned_minutes,
  COALESCE(SUM(CASE WHEN ss.status = 'completed' THEN COALESCE(ss.actual_minutes, ss.planned_minutes) ELSE 0 END), 0) AS total_actual_minutes
FROM `subjects` s
LEFT JOIN `study_sessions` ss
  ON ss.subject_id = s.id AND ss.user_id = s.user_id
GROUP BY s.user_id, s.id, s.name, s.color, s.target_minutes;

CREATE OR REPLACE VIEW `v_user_task_status_summary` AS
SELECT
  t.user_id,
  COUNT(t.id) AS total_tasks,
  SUM(CASE WHEN t.status = 'pending' THEN 1 ELSE 0 END) AS pending_tasks,
  SUM(CASE WHEN t.status = 'in_progress' THEN 1 ELSE 0 END) AS in_progress_tasks,
  SUM(CASE WHEN t.status = 'completed' THEN 1 ELSE 0 END) AS completed_tasks,
  SUM(CASE WHEN t.status <> 'completed' AND t.due_at IS NOT NULL AND t.due_at < UTC_TIMESTAMP(3) THEN 1 ELSE 0 END) AS overdue_tasks
FROM `tasks` t
GROUP BY t.user_id;
