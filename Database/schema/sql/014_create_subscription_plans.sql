-- 014_create_subscription_plans.sql
-- Configurable subscription plans & server-side feature entitlements (SRS §8, FR-PLAN-TIER-01)
-- Monetary values strictly use DECIMAL(10,2) per SRS §11.1 (never FLOAT/DOUBLE).

CREATE TABLE IF NOT EXISTS `subscription_plans` (
  `id` SMALLINT UNSIGNED NOT NULL AUTO_INCREMENT,
  `code` VARCHAR(64) NOT NULL,
  `name` VARCHAR(100) NOT NULL,
  `price` DECIMAL(10, 2) NOT NULL DEFAULT 0.00,
  `currency` CHAR(3) NOT NULL DEFAULT 'USD',
  `billing_interval` ENUM('monthly', 'annual') NOT NULL DEFAULT 'monthly',
  `is_active` TINYINT(1) NOT NULL DEFAULT 1,
  `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  `updated_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3),
  PRIMARY KEY (`id`),
  UNIQUE KEY `uq_subscription_plans_code` (`code`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `feature_entitlements` (
  `id` INT UNSIGNED NOT NULL AUTO_INCREMENT,
  `plan_id` SMALLINT UNSIGNED NOT NULL,
  `feature_key` VARCHAR(80) NOT NULL,
  `quota_limit` INT UNSIGNED NULL COMMENT 'NULL denotes unlimited / expanded fair-use access',
  `quota_period` ENUM('daily', 'weekly', 'monthly', 'lifetime') NOT NULL DEFAULT 'monthly',
  `is_enabled` TINYINT(1) NOT NULL DEFAULT 1,
  `updated_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3),
  PRIMARY KEY (`id`),
  UNIQUE KEY `uq_feature_entitlements_plan_feature` (`plan_id`, `feature_key`),
  CONSTRAINT `fk_feature_entitlements_plan` FOREIGN KEY (`plan_id`) REFERENCES `subscription_plans` (`id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
