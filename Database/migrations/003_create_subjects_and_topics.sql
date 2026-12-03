-- Migration: 003_create_subjects_and_topics.sql
-- Purpose  : Create user-owned academic subjects and syllabus topics
-- SRS Refs : FR-SUBJ-01..03, BR-01, BR-07, §11 `subjects`, `topics`
-- Depends  : 001_create_users_and_rbac.sql
-- Rollback : DROP TABLE IF EXISTS topics, subjects;

CREATE TABLE IF NOT EXISTS `subjects` (
  `id` BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  `user_id` BIGINT UNSIGNED NOT NULL,
  `name` VARCHAR(120) NOT NULL,
  `code` VARCHAR(32) NULL,
  `difficulty` ENUM('standard', 'challenging', 'intensive') NOT NULL DEFAULT 'standard',
  `target_minutes` SMALLINT UNSIGNED NOT NULL DEFAULT 180,
  `color` VARCHAR(32) NOT NULL DEFAULT 'teal',
  `description` VARCHAR(240) NULL,
  `status` ENUM('active', 'archived') NOT NULL DEFAULT 'active',
  `archived_at` DATETIME(3) NULL,
  `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  `updated_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3),
  PRIMARY KEY (`id`),
  CONSTRAINT `fk_subjects_user`
    FOREIGN KEY (`user_id`) REFERENCES `users` (`id`)
    ON DELETE CASCADE ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `topics` (
  `id` BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  `subject_id` BIGINT UNSIGNED NOT NULL,
  `title` VARCHAR(160) NOT NULL,
  `description` VARCHAR(500) NULL,
  `mastery_level` TINYINT UNSIGNED NOT NULL DEFAULT 0,
  `status` ENUM('not_started', 'in_progress', 'mastered') NOT NULL DEFAULT 'not_started',
  `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  `updated_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3),
  PRIMARY KEY (`id`),
  CONSTRAINT `fk_topics_subject`
    FOREIGN KEY (`subject_id`) REFERENCES `subjects` (`id`)
    ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT `chk_topics_mastery_level` CHECK (`mastery_level` BETWEEN 0 AND 100)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
