# Entity Relationships & Referential Integrity

For the full ERD diagram and attribute breakdown, see `Database/schema/erd/entity_relationship_diagram.md` and `Database/docs/ENTITY_RELATIONSHIP_DOCUMENTATION.md`.

## Complete Foreign Key & Referential Integrity Matrix

| Parent Table | Child Table | Cardinality | Foreign Key | `ON DELETE` | `ON UPDATE` | Rationale |
|---|---|---|---|---|---|---|
| `roles` | `role_permissions` | 1 : N | `role_id -> roles.id` | `CASCADE` | `CASCADE` | Junction rows depend on role. |
| `permissions` | `role_permissions` | 1 : N | `permission_id -> permissions.id` | `CASCADE` | `CASCADE` | Junction rows depend on permission. |
| `users` | `user_profiles` | 1 : 1 | `user_id -> users.id` | `CASCADE` | `CASCADE` | 1:1 learner profile (`PK = FK`). |
| `users` | `user_sessions` | 1 : N | `user_id -> users.id` | `CASCADE` | `CASCADE` | Sessions terminate on account removal. |
| `users` | `email_verification_tokens` | 1 : N | `user_id -> users.id` | `CASCADE` | `CASCADE` | Ephemeral auth tokens. |
| `users` | `password_reset_tokens` | 1 : N | `user_id -> users.id` | `CASCADE` | `CASCADE` | Ephemeral recovery tokens. |
| `users` | `subjects` | 1 : N | `user_id -> users.id` | `CASCADE` | `CASCADE` | Learner-owned subjects (`BR-01`). |
| `subjects` | `topics` | 1 : N | `subject_id -> subjects.id` | `CASCADE` | `CASCADE` | Syllabus topics depend on subject. |
| `users` | `tasks` | 1 : N | `user_id -> users.id` | `CASCADE` | `CASCADE` | Learner-owned tasks (`BR-01`). |
| `subjects` | `tasks` | 1 : N | `subject_id -> subjects.id` | `SET NULL` | `CASCADE` | Preserves tasks on subject delete (`BR-07`). |
| `tasks` | `task_subtasks` | 1 : N | `task_id -> tasks.id` | `CASCADE` | `CASCADE` | Subtasks belong to parent task. |
| `users` | `exams` | 1 : N | `user_id -> users.id` | `CASCADE` | `CASCADE` | Learner-owned exams (`BR-01`). |
| `subjects` | `exams` | 1 : N | `subject_id -> subjects.id` | `RESTRICT` | `CASCADE` | Prevents accidental exam loss (`BR-07`). |
| `users` | `availability_rules` | 1 : N | `user_id -> users.id` | `CASCADE` | `CASCADE` | Learner-owned recurring windows. |
| `users` | `availability_exceptions` | 1 : N | `user_id -> users.id` | `CASCADE` | `CASCADE` | Learner-owned schedule exceptions. |
| `users` | `study_plans` | 1 : N | `user_id -> users.id` | `CASCADE` | `CASCADE` | Learner-owned plan versions. |
| `study_plans` | `study_sessions` | 1 : N | `plan_id -> study_plans.id` | `SET NULL` | `CASCADE` | Preserves completed sessions on regeneration (`FR-PLAN-04`, `BR-08`). |
| `users` | `study_sessions` | 1 : N | `user_id -> users.id` | `CASCADE` | `CASCADE` | Learner-owned study sessions. |
| `subjects` | `study_sessions` | 1 : N | `subject_id -> subjects.id` | `SET NULL` | `CASCADE` | Preserves logged hours on subject delete (`BR-07`). |
| `tasks` | `study_sessions` | 1 : N | `task_id -> tasks.id` | `SET NULL` | `CASCADE` | Preserves logged hours on task delete. |
| `users` | `calendar_events` | 1 : N | `user_id -> users.id` | `CASCADE` | `CASCADE` | Learner-owned calendar blocks. |
| `users` | `notifications` | 1 : N | `user_id -> users.id` | `CASCADE` | `CASCADE` | Recipient-scoped alerts. |
| `subscription_plans` | `feature_entitlements` | 1 : N | `plan_id -> subscription_plans.id` | `CASCADE` | `CASCADE` | Plan-scoped quota configs. |
| `users` | `subscriptions` | 1 : N | `user_id -> users.id` | `RESTRICT` | `CASCADE` | Preserves billing history (`SRS §11.1`, `BR-14`). |
| `subscription_plans` | `subscriptions` | 1 : N | `plan_id -> subscription_plans.id` | `RESTRICT` | `CASCADE` | Prevents deleting referenced plans. |
| `subscriptions` | `payments` | 1 : N | `subscription_id -> subscriptions.id` | `RESTRICT` | `CASCADE` | Immutable payment ledger (`SRS §11.1`). |
| `subscriptions` | `invoices` | 1 : N | `subscription_id -> subscriptions.id` | `RESTRICT` | `CASCADE` | Preserves issued invoices/receipts. |
| `users` | `ai_requests` | 1 : N | `user_id -> users.id` | `CASCADE` | `CASCADE` | Requesting learner telemetry. |
| `users` | `usage_records` | 1 : N | `user_id -> users.id` | `CASCADE` | `CASCADE` | Learner quota metering. |
| `users` | `ai_conversations` | 1 : N | `user_id -> users.id` | `CASCADE` | `CASCADE` | Learner assistant conversations. |
| `users` | `ai_recommendations` | 1 : N | `user_id -> users.id` | `CASCADE` | `CASCADE` | Learner AI recommendations. |
| `study_plans` | `ai_recommendations` | 1 : N | `plan_id -> study_plans.id` | `SET NULL` | `CASCADE` | Retains recommendation record if plan archived/deleted. |
| `ai_conversations` | `ai_messages` | 1 : N | `conversation_id -> ai_conversations.id` | `CASCADE` | `CASCADE` | Messages belong to conversation thread. |
| `ai_recommendations` | `ai_messages` | 1 : N | `recommendation_id -> ai_recommendations.id` | `SET NULL` | `CASCADE` | Preserves message history if recommendation removed. |
| `users` | `admin_audit_logs` | 1 : N | `admin_user_id -> users.id` | `RESTRICT` | `CASCADE` | Immutable governance trail (`BR-15`). |
| `users` | `support_requests` | 1 : N | `user_id -> users.id` | `SET NULL` | `CASCADE` | Supports guest (`NULL`) & retains ticket history. |
| `users` | `support_requests` | 1 : N | `assigned_admin_id -> users.id` | `SET NULL` | `CASCADE` | Clears assignment if admin removed. |
| `users` | `system_settings` | 1 : N | `updated_by -> users.id` | `SET NULL` | `CASCADE` | Tracks last admin editor safely. |
