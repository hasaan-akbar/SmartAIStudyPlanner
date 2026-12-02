-- seed_permissions.sql
-- Idempotent reference seed for fine-grained RBAC permissions and role mappings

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

-- Map STUDENT permissions
INSERT IGNORE INTO `role_permissions` (`role_id`, `permission_id`)
SELECT r.id, p.id
FROM `roles` r
INNER JOIN `permissions` p ON p.code NOT LIKE 'admin:%'
WHERE r.code = 'STUDENT';

-- Map ADMIN permissions
INSERT IGNORE INTO `role_permissions` (`role_id`, `permission_id`)
SELECT r.id, p.id
FROM `roles` r
INNER JOIN `permissions` p ON p.code LIKE 'admin:%'
WHERE r.code = 'ADMIN';
