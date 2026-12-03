-- Migration: 005_create_exams.sql
-- Purpose  : Create examination schedules linked to user-owned subjects
-- SRS Refs : FR-EXAM-01, BR-01, BR-07, §11 `exams`
-- Depends  : 001_create_users_and_rbac.sql, 003_create_subjects_and_topics.sql
-- Rollback : DROP TABLE IF EXISTS exams;

CREATE TABLE IF NOT EXISTS `exams` (
  `id` BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  `user_id` BIGINT UNSIGNED NOT NULL,
  `subject_id` BIGINT UNSIGNED NOT NULL,
  `title` VARCHAR(160) NOT NULL,
  `starts_at` DATETIME(3) NOT NULL,
  `importance` VARCHAR(40) NOT NULL DEFAULT 'medium',
  `location` VARCHAR(120) NULL,
  `notes` VARCHAR(500) NULL,
  `syllabus_topics_json` JSON NULL,
  `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  `updated_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3),
  PRIMARY KEY (`id`),
  CONSTRAINT `fk_exams_user`
    FOREIGN KEY (`user_id`) REFERENCES `users` (`id`)
    ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT `fk_exams_subject`
    FOREIGN KEY (`subject_id`) REFERENCES `subjects` (`id`)
    ON DELETE RESTRICT ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
