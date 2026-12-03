-- Migration: 006_create_availability.sql
-- Purpose  : Create recurring weekly availability rules and one-off schedule exceptions
-- SRS Refs : FR-AVAIL-01, BR-05, §11 `availability_rules`, `availability_exceptions`
-- Depends  : 001_create_users_and_rbac.sql
-- Rollback : DROP TABLE IF EXISTS availability_exceptions, availability_rules;

CREATE TABLE IF NOT EXISTS `availability_rules` (
  `id` BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  `user_id` BIGINT UNSIGNED NOT NULL,
  `weekday` TINYINT UNSIGNED NOT NULL COMMENT '0 = Sunday through 6 = Saturday',
  `start_time` TIME NOT NULL,
  `end_time` TIME NOT NULL,
  `max_study_minutes` SMALLINT UNSIGNED NULL,
  `is_active` TINYINT(1) NOT NULL DEFAULT 1,
  `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  `updated_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3),
  PRIMARY KEY (`id`),
  CONSTRAINT `fk_availability_rules_user`
    FOREIGN KEY (`user_id`) REFERENCES `users` (`id`)
    ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT `chk_availability_weekday` CHECK (`weekday` BETWEEN 0 AND 6),
  CONSTRAINT `chk_availability_time_order` CHECK (`start_time` < `end_time`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `availability_exceptions` (
  `id` BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  `user_id` BIGINT UNSIGNED NOT NULL,
  `starts_at` DATETIME(3) NOT NULL,
  `ends_at` DATETIME(3) NOT NULL,
  `exception_type` ENUM('UNAVAILABLE', 'MODIFIED') NOT NULL DEFAULT 'UNAVAILABLE',
  `notes` VARCHAR(120) NULL,
  `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  PRIMARY KEY (`id`),
  CONSTRAINT `fk_availability_exceptions_user`
    FOREIGN KEY (`user_id`) REFERENCES `users` (`id`)
    ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT `chk_availability_exception_order` CHECK (`starts_at` < `ends_at`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
