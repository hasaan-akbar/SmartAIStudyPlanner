-- seed_subscription_plans.sql
-- Idempotent seed for configurable subscription plans and default feature entitlements (SRS §8, Appendix B)
-- Commercial pricing and numeric quota values are configurable via Admin console & DB updates.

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

-- Default Free tier entitlements (aligned with Client/src/app/constants/plans.js defaults)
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

-- Default Premium (Monthly & Annual) entitlements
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
