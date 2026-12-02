-- 004_create_subjects.sql
-- User-owned academic subjects (FR-SUBJ-01..03, BR-01, BR-07)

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
  CONSTRAINT `fk_subjects_user` FOREIGN KEY (`user_id`) REFERENCES `users` (`id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
