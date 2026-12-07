CREATE DATABASE smart_ai_study_planner_v2
CHARACTER SET utf8mb4
COLLATE utf8mb4_unicode_ci;

USE smart_ai_study_planner_v2;

SELECT DATABASE();



SELECT
    COUNT(*) AS created_tables,
    37 AS required_tables,
    CASE
        WHEN COUNT(*) = 37 THEN 'SUCCESS - All 37 tables created'
        ELSE 'INCOMPLETE - Some tables are missing'
    END AS status
FROM information_schema.tables
WHERE table_schema = 'smart_ai_study_planner_v2'
AND table_type = 'BASE TABLE';


SHOW TABLES FROM smart_ai_study_planner_v2;

SELECT *FROM users;


SHOW DATABASES;
SHOW TABLE STATUS;