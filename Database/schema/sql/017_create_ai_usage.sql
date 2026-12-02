-- 017_create_ai_usage.sql
-- AI request telemetry (`ai_requests`) and feature quota metering (`usage_records`) (SRS §11, §13, BR-09)
-- Privacy rule: Do not persist unnecessary prompt PII or sensitive content in `ai_requests`.

CREATE TABLE IF NOT EXISTS `ai_requests` (
  `id` BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  `user_id` BIGINT UNSIGNED NOT NULL,
  `feature_key` VARCHAR(80) NOT NULL,
  `provider` VARCHAR(64) NOT NULL,
  `model` VARCHAR(100) NULL,
  `status` ENUM('SUCCESS', 'FALLBACK', 'TIMEOUT', 'VALIDATION_ERROR', 'PROVIDER_ERROR', 'QUOTA_BLOCKED') NOT NULL,
  `token_usage` INT UNSIGNED NULL,
  `latency_ms` INT UNSIGNED NULL,
  `error_category` VARCHAR(64) NULL,
  `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  PRIMARY KEY (`id`),
  CONSTRAINT `fk_ai_requests_user` FOREIGN KEY (`user_id`) REFERENCES `users` (`id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `usage_records` (
  `id` BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  `user_id` BIGINT UNSIGNED NOT NULL,
  `feature_key` VARCHAR(80) NOT NULL,
  `quantity` INT UNSIGNED NOT NULL DEFAULT 1,
  `period_start` DATETIME(3) NOT NULL,
  `period_end` DATETIME(3) NOT NULL,
  `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  PRIMARY KEY (`id`),
  CONSTRAINT `fk_usage_records_user` FOREIGN KEY (`user_id`) REFERENCES `users` (`id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
