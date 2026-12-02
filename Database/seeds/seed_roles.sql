-- seed_roles.sql
-- Idempotent reference seed for system roles (SRS §4.1)
-- NOTE: Premium is a subscription entitlement, NOT an authentication role.

INSERT INTO `roles` (`code`, `name`, `description`)
VALUES
  ('STUDENT', 'Student Learner', 'Authenticated learner with self-scoped workspace access (Free or Premium entitlement)'),
  ('ADMIN', 'Administrator', 'Privileged platform operator with access to isolated administration console and audit logs')
ON DUPLICATE KEY UPDATE
  `name` = VALUES(`name`),
  `description` = VALUES(`description`);
