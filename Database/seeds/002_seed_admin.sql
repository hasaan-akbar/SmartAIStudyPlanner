-- Seed: 002_seed_admin.sql
-- Scope : DEVELOPMENT-ONLY SEED — NEVER RUN IN PRODUCTION
-- Purpose: Insert a synthetic local development administrator and demo student account
--          along with baseline user_profiles and Free tier subscription records.
--
-- SECURITY NOTICE (FR-AUTH-03, NFR-SEC-02):
-- - No plaintext passwords or real bcrypt hashes are committed in source control.
-- - Accounts seeded below intentionally contain a non-verifiable placeholder string
--   ('REPLACE_WITH_BCRYPT_COST12_HASH_BEFORE_DEV_LOGIN') so they CANNOT be logged into
--   until a developer generates a local bcrypt hash (cost >= 12) and updates password_hash.
-- - See Database/docs/DATABASE_SEEDING_GUIDE.md for the secure hash-generation procedure.
-- Depends: 001_seed_roles.sql

INSERT INTO `users` (`name`, `email`, `password_hash`, `role`, `email_verified_at`, `account_status`, `timezone`)
VALUES
  (
    'Dev Platform Admin (Sample)',
    'dev.admin@example.test',
    'REPLACE_WITH_BCRYPT_COST12_HASH_BEFORE_DEV_LOGIN',
    'ADMIN',
    UTC_TIMESTAMP(3),
    'ACTIVE',
    'UTC'
  ),
  (
    'Demo Learner (Sample)',
    'demo.student@example.test',
    'REPLACE_WITH_BCRYPT_COST12_HASH_BEFORE_DEV_LOGIN',
    'STUDENT',
    UTC_TIMESTAMP(3),
    'ACTIVE',
    'UTC'
  )
ON DUPLICATE KEY UPDATE
  `name` = VALUES(`name`),
  `account_status` = VALUES(`account_status`);

-- Initialize 1:1 user_profiles for seeded development users
INSERT INTO `user_profiles` (
  `user_id`, `education_level`, `institution`, `program`, `semester`, `academic_period`,
  `daily_study_goal_minutes`, `preferred_session_minutes`, `default_horizon_days`,
  `scheduling_priority`, `notification_preferences_json`, `onboarding_completed_at`
)
SELECT
  u.id,
  'undergraduate',
  'Sample University (Dev)',
  'B.S. Computer Science',
  'spring',
  'Spring 2026',
  180,
  60,
  14,
  'balanced',
  JSON_OBJECT(
    'channels', JSON_OBJECT('in_app', TRUE, 'email', TRUE, 'browser', FALSE, 'sms', FALSE),
    'alerts', JSON_OBJECT('study_reminders', TRUE, 'exam_reminders', TRUE, 'task_deadlines', TRUE, 'account_alerts', TRUE, 'subscription_alerts', TRUE)
  ),
  UTC_TIMESTAMP(3)
FROM `users` u
WHERE u.email = 'demo.student@example.test'
ON DUPLICATE KEY UPDATE
  `program` = VALUES(`program`),
  `daily_study_goal_minutes` = VALUES(`daily_study_goal_minutes`);

-- Ensure demo student has an initial FREE subscription record
INSERT INTO `subscriptions` (`user_id`, `plan_id`, `status`, `starts_at`, `cancel_at_period_end`)
SELECT u.id, p.id, 'FREE', UTC_TIMESTAMP(3), 0
FROM `users` u
INNER JOIN `subscription_plans` p ON p.code = 'free'
WHERE u.email = 'demo.student@example.test'
  AND NOT EXISTS (
    SELECT 1 FROM `subscriptions` s WHERE s.user_id = u.id
  );
