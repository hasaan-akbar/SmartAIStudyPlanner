-- Seed: 001_seed_roles.sql
-- Scope : Reference & Development Seed (Safe & Idempotent)
-- Purpose: Populate system roles, fine-grained permissions, role-permission mappings,
--          and default Free/Premium subscription plan & entitlement catalog.
-- Note  : Kept in strict parity with standalone reference seeds:
--         seed_roles.sql, seed_permissions.sql, and seed_subscription_plans.sql.

INSERT INTO `roles` (`code`, `name`, `description`)
VALUES
  ('STUDENT', 'Student Learner', 'Authenticated learner with self-scoped workspace access (Free or Premium entitlement)'),
  ('ADMIN', 'Administrator', 'Privileged platform operator with access to isolated administration console and audit logs')
ON DUPLICATE KEY UPDATE
  `name` = VALUES(`name`),
  `description` = VALUES(`description`);

INSERT INTO `permissions` (`code`, `description`)
VALUES
  ('profile:read:own', 'Read own user profile and academic preferences'),
  ('profile:write:own', 'Update own user profile and academic preferences'),
  ('account:delete:own', 'Submit account deletion request for own account'),
  ('subjects:manage:own', 'Manage own subjects and syllabus topics'),
  ('tasks:manage:own', 'Manage own tasks and subtasks'),
  ('exams:manage:own', 'Manage own examinations and deadlines'),
  ('availability:manage:own', 'Manage own weekly availability rules and exceptions'),
  ('planner:manage:own', 'Generate, edit, confirm, and regenerate own study plans'),
  ('sessions:manage:own', 'Start, pause, complete, skip, and reschedule own study sessions'),
  ('calendar:read:own', 'View and manage own timetable and calendar events'),
  ('analytics:read:own', 'View own dashboard summaries and progress analytics'),
  ('notifications:manage:own', 'Read and configure own notifications'),
  ('billing:manage:own', 'Inspect own subscription, usage quotas, and billing history'),
  ('ai:use:own', 'Invoke AI Study Assistant and plan recommendations within active quota'),
  ('admin:dashboard:read', 'View platform-level administration metrics'),
  ('admin:users:read', 'Search and inspect user accounts without credential visibility'),
  ('admin:users:moderate', 'Suspend or reactivate accounts with mandatory audit reason'),
  ('admin:plans:manage', 'Create and update subscription plans and pricing'),
  ('admin:quotas:manage', 'Configure feature entitlements and tier quotas'),
  ('admin:subscriptions:read', 'Inspect subscription and payment event ledgers'),
  ('admin:subscriptions:override', 'Perform audited manual subscription reconciliation'),
  ('admin:ai_logs:read', 'Inspect platform AI usage, latency, and error summaries'),
  ('admin:audit_logs:read', 'Read immutable administrator audit trail'),
  ('admin:support:manage', 'Triage and resolve support requests'),
  ('admin:settings:manage', 'Configure audited platform system settings')
ON DUPLICATE KEY UPDATE
  `description` = VALUES(`description`);

INSERT IGNORE INTO `role_permissions` (`role_id`, `permission_id`)
SELECT r.id, p.id
FROM `roles` r
INNER JOIN `permissions` p ON p.code NOT LIKE 'admin:%'
WHERE r.code = 'STUDENT';

INSERT IGNORE INTO `role_permissions` (`role_id`, `permission_id`)
SELECT r.id, p.id
FROM `roles` r
INNER JOIN `permissions` p ON p.code LIKE 'admin:%'
WHERE r.code = 'ADMIN';

INSERT INTO `subscription_plans` (`code`, `name`, `price`, `currency`, `billing_interval`, `is_active`)
VALUES
  ('free', 'Free', 0.00, 'USD', 'monthly', 1),
  ('premium_monthly', 'Premium Monthly', 9.00, 'USD', 'monthly', 1),
  ('premium_annual', 'Premium Annual', 79.00, 'USD', 'annual', 1)
ON DUPLICATE KEY UPDATE
  `name` = VALUES(`name`),
  `price` = VALUES(`price`),
  `currency` = VALUES(`currency`),
  `billing_interval` = VALUES(`billing_interval`),
  `is_active` = VALUES(`is_active`);

INSERT INTO `feature_entitlements` (`plan_id`, `feature_key`, `quota_limit`, `quota_period`, `is_enabled`)
SELECT p.id, e.feature_key, e.quota_limit, e.quota_period, e.is_enabled
FROM `subscription_plans` p
JOIN (
  SELECT 'max_active_subjects' AS feature_key, 6 AS quota_limit, 'lifetime' AS quota_period, 1 AS is_enabled
  UNION ALL SELECT 'max_active_tasks', 50, 'lifetime', 1
  UNION ALL SELECT 'ai_plan_generation', 3, 'weekly', 1
  UNION ALL SELECT 'ai_study_assistant', 10, 'monthly', 1
  UNION ALL SELECT 'extended_plan_history', 14, 'lifetime', 0
  UNION ALL SELECT 'advanced_analytics', NULL, 'monthly', 0
  UNION ALL SELECT 'custom_reminders', NULL, 'monthly', 0
  UNION ALL SELECT 'schedule_export', NULL, 'monthly', 0
) e
WHERE p.code = 'free'
ON DUPLICATE KEY UPDATE
  `quota_limit` = VALUES(`quota_limit`),
  `quota_period` = VALUES(`quota_period`),
  `is_enabled` = VALUES(`is_enabled`);

INSERT INTO `feature_entitlements` (`plan_id`, `feature_key`, `quota_limit`, `quota_period`, `is_enabled`)
SELECT p.id, e.feature_key, e.quota_limit, e.quota_period, e.is_enabled
FROM `subscription_plans` p
JOIN (
  SELECT 'max_active_subjects' AS feature_key, NULL AS quota_limit, 'lifetime' AS quota_period, 1 AS is_enabled
  UNION ALL SELECT 'max_active_tasks', NULL, 'lifetime', 1
  UNION ALL SELECT 'ai_plan_generation', NULL, 'weekly', 1
  UNION ALL SELECT 'ai_study_assistant', NULL, 'monthly', 1
  UNION ALL SELECT 'extended_plan_history', NULL, 'lifetime', 1
  UNION ALL SELECT 'advanced_analytics', NULL, 'monthly', 1
  UNION ALL SELECT 'custom_reminders', NULL, 'monthly', 1
  UNION ALL SELECT 'schedule_export', NULL, 'monthly', 1
) e
WHERE p.code IN ('premium_monthly', 'premium_annual')
ON DUPLICATE KEY UPDATE
  `quota_limit` = VALUES(`quota_limit`),
  `quota_period` = VALUES(`quota_period`),
  `is_enabled` = VALUES(`is_enabled`);
