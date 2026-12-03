-- Seed: 003_seed_subjects.sql
-- Scope : DEVELOPMENT-ONLY SEED — NEVER RUN IN PRODUCTION
-- Purpose: Insert sample academic subjects and syllabus topics for `demo.student@example.test`.
-- Depends: 002_seed_admin.sql

INSERT INTO `subjects` (`user_id`, `name`, `code`, `difficulty`, `target_minutes`, `color`, `description`, `status`)
SELECT u.id, v.name, v.code, v.difficulty, v.target_minutes, v.color, v.description, 'active'
FROM `users` u
JOIN (
  SELECT 'Data Structures & Algorithms' AS name, 'CS-301' AS code, 'intensive' AS difficulty, 360 AS target_minutes, 'teal' AS color, '[DEV SAMPLE] Core graph, tree, and dynamic programming topics.' AS description
  UNION ALL
  SELECT 'Database Management Systems', 'CS-304', 'challenging', 300, 'navy', '[DEV SAMPLE] Relational design, normalization, SQL indexing, and transactions.'
  UNION ALL
  SELECT 'Advanced Web Technologies', 'CS-312', 'standard', 240, 'indigo', '[DEV SAMPLE] Full-stack React, Express REST APIs, and security architecture.'
) v
WHERE u.email = 'demo.student@example.test'
  AND NOT EXISTS (
    SELECT 1 FROM `subjects` s WHERE s.user_id = u.id AND s.code = v.code
  );

-- Seed syllabus topics under each sample subject
INSERT INTO `topics` (`subject_id`, `title`, `description`, `mastery_level`, `status`)
SELECT s.id, t.title, t.description, t.mastery_level, t.status
FROM `subjects` s
INNER JOIN `users` u ON u.id = s.user_id AND u.email = 'demo.student@example.test'
JOIN (
  SELECT 'CS-301' AS subject_code, 'Balanced Search Trees (AVL & Red-Black)' AS title, '[DEV SAMPLE] Rotation invariants and complexity analysis' AS description, 65 AS mastery_level, 'in_progress' AS status
  UNION ALL
  SELECT 'CS-301', 'Shortest Path Algorithms (Dijkstra & Bellman-Ford)', '[DEV SAMPLE] Weighted graph traversal and negative cycles', 30, 'in_progress'
  UNION ALL
  SELECT 'CS-304', 'Normalization (1NF through BCNF)', '[DEV SAMPLE] Functional dependencies and decomposition', 85, 'mastered'
  UNION ALL
  SELECT 'CS-304', 'B+ Tree Indexing & Query Execution Plans', '[DEV SAMPLE] Composite index selectivity and EXPLAIN tuning', 40, 'in_progress'
  UNION ALL
  SELECT 'CS-312', 'REST API Security & JWT Sessions', '[DEV SAMPLE] RBAC, CSRF/CORS, and token rotation patterns', 50, 'in_progress'
) t ON t.subject_code = s.code
WHERE NOT EXISTS (
  SELECT 1 FROM `topics` existing WHERE existing.subject_id = s.id AND existing.title = t.title
);
