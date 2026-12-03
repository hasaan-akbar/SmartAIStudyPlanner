-- Script : Database/scripts/create_database.sql
-- Purpose: Safely initialize the Smart AI Study Planner MySQL database with
--          UTF-8mb4 encoding and Unicode case-insensitive collation (SRS §5, §11).
-- Usage  : Run manually by a DBA or local developer before applying Database/migrations/.
-- Note   : Contains NO credentials and performs NO destructive operations.

CREATE DATABASE IF NOT EXISTS `smart_ai_study_planner`
  CHARACTER SET utf8mb4
  COLLATE utf8mb4_unicode_ci;

-- Optional isolated test database for Server/tests/setup/testDatabase.js:
-- CREATE DATABASE IF NOT EXISTS `smart_ai_study_planner_test`
--   CHARACTER SET utf8mb4
--   COLLATE utf8mb4_unicode_ci;
