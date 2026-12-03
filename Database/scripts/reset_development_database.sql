-- ============================================================================
-- Script : Database/scripts/reset_development_database.sql
-- WARNING: DEVELOPMENT-ONLY DESTRUCTIVE RESET SCRIPT
--          DO NOT EXECUTE IN PRODUCTION, STAGING, OR SHARED ENVIRONMENTS.
--          NEVER WIRE THIS SCRIPT INTO AUTOMATED STARTUP OR CI DEPLOYMENT.
-- ============================================================================
-- Purpose: Drops and recreates the local development database from a clean slate
--          so migrations and development seeds can be re-tested locally.
-- Usage  : Review carefully and run manually ONLY against your local dev MySQL instance:
--            mysql -u <local_dev_user> -p < Database/scripts/reset_development_database.sql
-- ============================================================================

DROP DATABASE IF EXISTS `smart_ai_study_planner`;

CREATE DATABASE `smart_ai_study_planner`
  CHARACTER SET utf8mb4
  COLLATE utf8mb4_unicode_ci;

USE `smart_ai_study_planner`;

-- Next manual steps after reset:
-- 1. Apply Database/migrations/001_create_users_and_rbac.sql .. 016_create_analytics_views.sql
--    (or apply Database/schema/schema.sql directly).
-- 2. Apply Database/seeds/001_seed_roles.sql .. 004_seed_sample_data.sql for local dev data.
-- 3. Verify with Database/scripts/verify_schema.sql.
