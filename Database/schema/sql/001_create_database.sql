-- 001_create_database.sql
-- Smart AI Study Planner — Database Initialization & Migration Tracking Table
-- Engine: MySQL 8+ (InnoDB, utf8mb4_unicode_ci, UTC timestamps per SRS §5 & §11)

CREATE DATABASE IF NOT EXISTS `smart_ai_study_planner_v2`
  CHARACTER SET utf8mb4
  COLLATE utf8mb4_unicode_ci;

USE `smart_ai_study_planner_v2`;

CREATE TABLE IF NOT EXISTS `schema_migrations` (
  `id` BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  `filename` VARCHAR(255) NOT NULL,
  `checksum` VARCHAR(64) NULL,
  `applied_at` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  UNIQUE KEY `uq_schema_migrations_filename` (`filename`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
