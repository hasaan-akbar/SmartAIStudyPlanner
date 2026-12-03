-- Seed: 004_seed_sample_data.sql
-- Scope : DEVELOPMENT-ONLY SEED — NEVER RUN IN PRODUCTION
-- Purpose: Populate realistic sample tasks, subtasks, exams, weekly availability,
--          a sample study plan, study sessions, notifications, and baseline system settings
--          for `demo.student@example.test`.
-- Depends: 001_seed_roles.sql, 002_seed_admin.sql, 003_seed_subjects.sql

-- 1. Sample Tasks
INSERT INTO `tasks` (`user_id`, `subject_id`, `title`, `description`, `due_at`, `priority`, `estimated_minutes`, `status`)
SELECT u.id, s.id, v.title, v.description, v.due_at, v.priority, v.estimated_minutes, v.status
FROM `users` u
JOIN (
  SELECT 'CS-301' AS subject_code, 'Implement Dijkstra Priority Queue Lab' AS title, '[DEV SAMPLE] Write benchmarked adjacency-list solution.' AS description, TIMESTAMPADD(DAY, 4, UTC_TIMESTAMP(3)) AS due_at, 'high' AS priority, 120 AS estimated_minutes, 'in_progress' AS status
  UNION ALL
  SELECT 'CS-304', 'Design Normalized MySQL ER Schema', '[DEV SAMPLE] Complete 3NF verification and foreign key constraints.', TIMESTAMPADD(DAY, 6, UTC_TIMESTAMP(3)), 'high', 90, 'pending'
  UNION ALL
  SELECT 'CS-312', 'Review REST API Error Normalization Notes', '[DEV SAMPLE] Summarize status codes and validation contracts.', TIMESTAMPADD(DAY, 2, UTC_TIMESTAMP(3)), 'medium', 60, 'pending'
) v
INNER JOIN `subjects` s ON s.user_id = u.id AND s.code = v.subject_code
WHERE u.email = 'demo.student@example.test'
  AND NOT EXISTS (
    SELECT 1 FROM `tasks` t WHERE t.user_id = u.id AND t.title = v.title
  );

-- 2. Sample Subtasks for the first task
INSERT INTO `task_subtasks` (`task_id`, `title`, `is_completed`, `sort_order`)
SELECT t.id, st.title, st.is_completed, st.sort_order
FROM `tasks` t
INNER JOIN `users` u ON u.id = t.user_id AND u.email = 'demo.student@example.test'
JOIN (
  SELECT 'Build binary min-heap structure' AS title, 1 AS is_completed, 1 AS sort_order
  UNION ALL
  SELECT 'Write edge-relaxation loop and path reconstruction', 0, 2
  UNION ALL
  SELECT 'Add unit tests for disconnected graphs', 0, 3
) st
WHERE t.title = 'Implement Dijkstra Priority Queue Lab'
  AND NOT EXISTS (
    SELECT 1 FROM `task_subtasks` existing WHERE existing.task_id = t.id AND existing.title = st.title
  );

-- 3. Sample Upcoming Exams
INSERT INTO `exams` (`user_id`, `subject_id`, `title`, `starts_at`, `importance`, `location`, `notes`, `syllabus_topics_json`)
SELECT u.id, s.id, v.title, v.starts_at, v.importance, v.location, v.notes, v.syllabus_topics_json
FROM `users` u
JOIN (
  SELECT 'CS-301' AS subject_code, 'Algorithms Midterm Examination' AS title, TIMESTAMPADD(DAY, 12, UTC_TIMESTAMP(3)) AS starts_at, 'Midterm · High' AS importance, 'Hall B-204' AS location, '[DEV SAMPLE] Closed book; focus on trees and shortest paths.' AS notes, JSON_ARRAY('AVL Trees', 'Dijkstra', 'Dynamic Programming') AS syllabus_topics_json
  UNION ALL
  SELECT 'CS-304', 'Database Systems Quiz 2', TIMESTAMPADD(DAY, 8, UTC_TIMESTAMP(3)), 'Quiz · Standard', 'Lab 3', '[DEV SAMPLE] Covers normalization and composite indexes.', JSON_ARRAY('BCNF', 'B+ Tree Indexes', 'Transactions')
) v
INNER JOIN `subjects` s ON s.user_id = u.id AND s.code = v.subject_code
WHERE u.email = 'demo.student@example.test'
  AND NOT EXISTS (
    SELECT 1 FROM `exams` e WHERE e.user_id = u.id AND e.title = v.title
  );

-- 4. Sample Recurring Weekly Availability (Mon-Fri 18:00-21:00 UTC)
INSERT INTO `availability_rules` (`user_id`, `weekday`, `start_time`, `end_time`, `max_study_minutes`, `is_active`)
SELECT u.id, d.weekday, '18:00:00', '21:00:00', 180, 1
FROM `users` u
JOIN (
  SELECT 1 AS weekday UNION ALL SELECT 2 UNION ALL SELECT 3 UNION ALL SELECT 4 UNION ALL SELECT 5
) d
WHERE u.email = 'demo.student@example.test'
  AND NOT EXISTS (
    SELECT 1 FROM `availability_rules` r WHERE r.user_id = u.id AND r.weekday = d.weekday
  );

-- 5. Sample Study Plan
INSERT INTO `study_plans` (`user_id`, `title`, `status`, `generation_source`, `version_no`, `planning_start_date`, `planning_end_date`, `metadata_json`)
SELECT
  u.id,
  'Sample Week Study Plan (Dev)',
  'active',
  'deterministic',
  1,
  CURRENT_DATE(),
  DATE_ADD(CURRENT_DATE(), INTERVAL 14 DAY),
  JSON_OBJECT(
    'summary', '[DEV SAMPLE] Prioritizes upcoming Algorithms midterm and Database lab deadlines.',
    'warnings', JSON_ARRAY(),
    'unscheduled_items', JSON_ARRAY(),
    'assumptions', JSON_ARRAY('Uses 180-minute weekday study capacity')
  )
FROM `users` u
WHERE u.email = 'demo.student@example.test'
  AND NOT EXISTS (
    SELECT 1 FROM `study_plans` sp WHERE sp.user_id = u.id AND sp.title = 'Sample Week Study Plan (Dev)'
  );

-- 6. Sample Study Sessions (1 completed, 1 scheduled)
INSERT INTO `study_sessions` (`plan_id`, `user_id`, `subject_id`, `task_id`, `title`, `starts_at`, `ends_at`, `planned_minutes`, `actual_minutes`, `status`, `notes`)
SELECT
  sp.id,
  u.id,
  s.id,
  t.id,
  'Dijkstra Lab — Heap Implementation',
  TIMESTAMPADD(HOUR, -4, UTC_TIMESTAMP(3)),
  TIMESTAMPADD(HOUR, -3, UTC_TIMESTAMP(3)),
  60,
  58,
  'completed',
  '[DEV SAMPLE] Completed binary min-heap and basic tests.'
FROM `users` u
INNER JOIN `study_plans` sp ON sp.user_id = u.id AND sp.title = 'Sample Week Study Plan (Dev)'
INNER JOIN `subjects` s ON s.user_id = u.id AND s.code = 'CS-301'
LEFT JOIN `tasks` t ON t.user_id = u.id AND t.title = 'Implement Dijkstra Priority Queue Lab'
WHERE u.email = 'demo.student@example.test'
  AND NOT EXISTS (
    SELECT 1 FROM `study_sessions` ss WHERE ss.user_id = u.id AND ss.title = 'Dijkstra Lab — Heap Implementation'
  );

INSERT INTO `study_sessions` (`plan_id`, `user_id`, `subject_id`, `task_id`, `title`, `starts_at`, `ends_at`, `planned_minutes`, `actual_minutes`, `status`, `notes`)
SELECT
  sp.id,
  u.id,
  s.id,
  t.id,
  'Database Normalization & Indexing Review',
  TIMESTAMPADD(HOUR, 24, UTC_TIMESTAMP(3)),
  TIMESTAMPADD(HOUR, 25, UTC_TIMESTAMP(3)),
  60,
  NULL,
  'scheduled',
  '[DEV SAMPLE] Prepare for Database Systems Quiz 2.'
FROM `users` u
INNER JOIN `study_plans` sp ON sp.user_id = u.id AND sp.title = 'Sample Week Study Plan (Dev)'
INNER JOIN `subjects` s ON s.user_id = u.id AND s.code = 'CS-304'
LEFT JOIN `tasks` t ON t.user_id = u.id AND t.title = 'Design Normalized MySQL ER Schema'
WHERE u.email = 'demo.student@example.test'
  AND NOT EXISTS (
    SELECT 1 FROM `study_sessions` ss WHERE ss.user_id = u.id AND ss.title = 'Database Normalization & Indexing Review'
  );

-- 7. Sample In-App Notification
INSERT INTO `notifications` (`user_id`, `type`, `entity_type`, `title`, `body`, `action_url`)
SELECT
  u.id,
  'reminder',
  'exam',
  'Upcoming Quiz Reminder (Dev Sample)',
  'Database Systems Quiz 2 is scheduled in 8 days. Review your BCNF and indexing study sessions.',
  '/exams'
FROM `users` u
WHERE u.email = 'demo.student@example.test'
  AND NOT EXISTS (
    SELECT 1 FROM `notifications` n WHERE n.user_id = u.id AND n.title = 'Upcoming Quiz Reminder (Dev Sample)'
  );

-- 8. Baseline System Settings (non-secret defaults)
INSERT INTO `system_settings` (`setting_key`, `value_json`)
VALUES
  ('platform_defaults', JSON_OBJECT(
    'platform_name', 'Smart AI Study Planner',
    'system_timezone', 'UTC',
    'maintenance_mode', FALSE,
    'ai_plan_generation_enabled', TRUE,
    'ai_study_assistant_enabled', TRUE,
    'public_registration_enabled', TRUE,
    'ai_timeout_ms', 25000,
    'audit_retention_days', 365
  ))
ON DUPLICATE KEY UPDATE
  `value_json` = VALUES(`value_json`);
