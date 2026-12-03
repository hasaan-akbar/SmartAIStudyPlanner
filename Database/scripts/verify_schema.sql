-- Script : Database/scripts/verify_schema.sql
-- Purpose: Read-only schema verification queries for Smart AI Study Planner.
-- Safety : Performs SELECT queries ONLY against INFORMATION_SCHEMA and `schema_migrations`.
-- Usage  : Execute manually after applying Database/schema/schema.sql or Database/migrations/001..016_*.sql.

USE `smart_ai_study_planner`;

-- 1. Verify database default charset and collation (expected: utf8mb4 / utf8mb4_unicode_ci)
SELECT DEFAULT_CHARACTER_SET_NAME, DEFAULT_COLLATION_NAME
FROM INFORMATION_SCHEMA.SCHEMATA
WHERE SCHEMA_NAME = DATABASE();

-- 2. Count base tables and views (expected: 34 base tables, 2 views)
SELECT TABLE_TYPE, COUNT(*) AS object_count
FROM INFORMATION_SCHEMA.TABLES
WHERE TABLE_SCHEMA = DATABASE()
GROUP BY TABLE_TYPE;

-- 3. Verify all base tables use InnoDB and utf8mb4_unicode_ci
SELECT TABLE_NAME, ENGINE, TABLE_COLLATION
FROM INFORMATION_SCHEMA.TABLES
WHERE TABLE_SCHEMA = DATABASE()
  AND TABLE_TYPE = 'BASE TABLE'
  AND (ENGINE <> 'InnoDB' OR TABLE_COLLATION <> 'utf8mb4_unicode_ci')
ORDER BY TABLE_NAME;

-- 4. Inspect foreign key constraints and ON DELETE / ON UPDATE actions
SELECT
  kcu.TABLE_NAME,
  kcu.CONSTRAINT_NAME,
  kcu.COLUMN_NAME,
  kcu.REFERENCED_TABLE_NAME,
  kcu.REFERENCED_COLUMN_NAME,
  rc.DELETE_RULE,
  rc.UPDATE_RULE
FROM INFORMATION_SCHEMA.KEY_COLUMN_USAGE kcu
INNER JOIN INFORMATION_SCHEMA.REFERENTIAL_CONSTRAINTS rc
  ON rc.CONSTRAINT_SCHEMA = kcu.TABLE_SCHEMA
  AND rc.CONSTRAINT_NAME = kcu.CONSTRAINT_NAME
WHERE kcu.TABLE_SCHEMA = DATABASE()
  AND kcu.REFERENCED_TABLE_NAME IS NOT NULL
ORDER BY kcu.TABLE_NAME, kcu.CONSTRAINT_NAME;

-- 5. Verify monetary columns strictly use DECIMAL (expected: 0 rows using float/double)
SELECT TABLE_NAME, COLUMN_NAME, DATA_TYPE, COLUMN_TYPE
FROM INFORMATION_SCHEMA.COLUMNS
WHERE TABLE_SCHEMA = DATABASE()
  AND COLUMN_NAME IN ('price', 'amount')
ORDER BY TABLE_NAME, COLUMN_NAME;

-- 6. List secondary indexes
SELECT TABLE_NAME, INDEX_NAME, NON_UNIQUE, GROUP_CONCAT(COLUMN_NAME ORDER BY SEQ_IN_INDEX) AS indexed_columns
FROM INFORMATION_SCHEMA.STATISTICS
WHERE TABLE_SCHEMA = DATABASE()
  AND INDEX_NAME <> 'PRIMARY'
GROUP BY TABLE_NAME, INDEX_NAME, NON_UNIQUE
ORDER BY TABLE_NAME, INDEX_NAME;

-- 7. Inspect applied migrations
SELECT filename, checksum, applied_at
FROM `schema_migrations`
ORDER BY id ASC;
