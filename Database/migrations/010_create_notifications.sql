-- Migration: 010_create_notifications.sql
-- Purpose  : Create in-app notifications for study reminders, deadlines, account, and billing events
-- SRS Refs : FR-NOTIF-01, FR-NOTIF-02, §11 `notifications`
-- Depends  : 001_create_users_and_rbac.sql
-- Rollback : DROP TABLE IF EXISTS notifications;

CREATE TABLE IF NOT EXISTS `notifications` (
  `id` BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  `user_id` BIGINT UNSIGNED NOT NULL,
  `type` ENUM('reminder', 'deadline', 'subscription', 'account', 'system') NOT NULL DEFAULT 'reminder',
  `entity_type` VARCHAR(40) NULL,
  `entity_id` BIGINT UNSIGNED NULL,
  `title` VARCHAR(160) NOT NULL,
  `body` TEXT NOT NULL,
  `action_url` VARCHAR(255) NULL,
  `read_at` DATETIME(3) NULL,
  `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  PRIMARY KEY (`id`),
  CONSTRAINT `fk_notifications_user`
    FOREIGN KEY (`user_id`) REFERENCES `users` (`id`)
    ON DELETE CASCADE ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
