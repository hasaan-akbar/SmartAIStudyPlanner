-- Migration: 018_add_profile_preferences_integrations_and_privacy.sql
-- Purpose  : Add subject/privacy JSON columns on user_profiles and create user_integrations, data_export_requests, and account_deletion_requests tables
-- SRS Refs : FR-PROF-01, FR-PROF-02, FR-ACCOUNT-01, BR-14, §11, §12.2
-- Depends  : 001_create_users_and_rbac.sql, 002_create_user_profiles.sql, 017_add_onboarding_progress_and_goals_to_user_profiles.sql
-- Rollback : DROP TABLE IF EXISTS account_deletion_requests, data_export_requests, user_integrations; ALTER TABLE `user_profiles` DROP COLUMN `privacy_consents_json`, DROP COLUMN `subject_study_preferences_json`;

ALTER TABLE `user_profiles`
  ADD COLUMN `subject_study_preferences_json` JSON NULL AFTER `scheduling_priority`,
  ADD COLUMN `privacy_consents_json` JSON NULL AFTER `notification_preferences_json`;

CREATE TABLE IF NOT EXISTS `user_integrations` (
  `id` BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  `user_id` BIGINT UNSIGNED NOT NULL,
  `provider` VARCHAR(40) NOT NULL,
  `status` ENUM('connected', 'disconnected', 'error') NOT NULL DEFAULT 'connected',
  `feed_token_hash` CHAR(64) NULL,
  `account_label` VARCHAR(160) NULL,
  `permissions_summary` VARCHAR(255) NULL,
  `connected_at` DATETIME(3) NULL,
  `last_synced_at` DATETIME(3) NULL,
  `revoked_at` DATETIME(3) NULL,
  `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  `updated_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3),
  PRIMARY KEY (`id`),
  UNIQUE KEY `uq_user_integrations_user_provider` (`user_id`, `provider`),
  UNIQUE KEY `uq_user_integrations_feed_token_hash` (`feed_token_hash`),
  CONSTRAINT `fk_user_integrations_user`
    FOREIGN KEY (`user_id`) REFERENCES `users` (`id`)
    ON DELETE CASCADE ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `data_export_requests` (
  `id` BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  `user_id` BIGINT UNSIGNED NOT NULL,
  `format` ENUM('json', 'csv') NOT NULL DEFAULT 'json',
  `status` ENUM('queued', 'processing', 'completed', 'failed', 'expired') NOT NULL DEFAULT 'queued',
  `requested_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  `completed_at` DATETIME(3) NULL,
  `expires_at` DATETIME(3) NULL,
  `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  PRIMARY KEY (`id`),
  KEY `idx_data_export_requests_user_requested` (`user_id`, `requested_at`),
  CONSTRAINT `fk_data_export_requests_user`
    FOREIGN KEY (`user_id`) REFERENCES `users` (`id`)
    ON DELETE CASCADE ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `account_deletion_requests` (
  `id` BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  `user_id` BIGINT UNSIGNED NOT NULL,
  `status` ENUM('pending', 'scheduled', 'cancelled', 'completed') NOT NULL DEFAULT 'scheduled',
  `reason` VARCHAR(300) NULL,
  `requested_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  `scheduled_for` DATETIME(3) NOT NULL,
  `completed_at` DATETIME(3) NULL,
  `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  PRIMARY KEY (`id`),
  KEY `idx_account_deletion_requests_user_status` (`user_id`, `status`),
  CONSTRAINT `fk_account_deletion_requests_user`
    FOREIGN KEY (`user_id`) REFERENCES `users` (`id`)
    ON DELETE RESTRICT ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
