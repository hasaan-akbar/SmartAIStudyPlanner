-- 010_create_study_plans.sql
-- Versioned AI & manual study plans (FR-PLAN-01..05, BR-08, SRS §11, §13)

CREATE TABLE IF NOT EXISTS `study_plans` (
  `id` BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  `user_id` BIGINT UNSIGNED NOT NULL,
  `title` VARCHAR(160) NOT NULL,
  `status` ENUM('draft', 'active', 'archived') NOT NULL DEFAULT 'draft',
  `generation_source` ENUM('ai', 'deterministic', 'manual') NOT NULL DEFAULT 'ai',
  `version_no` INT UNSIGNED NOT NULL DEFAULT 1,
  `planning_start_date` DATE NULL,
  `planning_end_date` DATE NULL,
  `metadata_json` JSON NULL COMMENT 'Rationale highlights, warnings, assumptions, and unscheduled items',
  `generated_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  `updated_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3),
  PRIMARY KEY (`id`),
  CONSTRAINT `fk_study_plans_user` FOREIGN KEY (`user_id`) REFERENCES `users` (`id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
