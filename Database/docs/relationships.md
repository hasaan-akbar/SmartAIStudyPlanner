# Entity Relationships & Referential Integrity

## 1. Relationship Matrix

| Parent Table | Child Table | Cardinality | Foreign Key | `ON DELETE` Policy | Rationale |
|---|---|---|---|---|---|
| `roles` | `role_permissions` | 1 : N | `role_id -> roles.id` | `CASCADE` | Join rows depend on role existence. |
| `permissions` | `role_permissions` | 1 : N | `permission_id -> permissions.id` | `CASCADE` | Join rows depend on permission existence. |
| `users` | `user_profiles` | 1 : 1 | `user_id -> users.id` | `CASCADE` | Profile is owned 1:1 by user. |
| `users` | `user_sessions` | 1 : N | `user_id -> users.id` | `CASCADE` | Active sessions terminate with user account. |
| `users` | `email_verification_tokens` | 1 : N | `user_id -> users.id` | `CASCADE` | Ephemeral auth tokens belong solely to user. |
| `users` | `password_reset_tokens` | 1 : N | `user_id -> users.id` | `CASCADE` | Ephemeral recovery tokens belong solely to user. |
| `users` | `subjects` | 1 : N | `user_id -> users.id` | `CASCADE` | Academic courses owned by learner (`BR-01`). |
| `subjects` | `topics` | 1 : N | `subject_id -> subjects.id` | `CASCADE` | Syllabus topics exist within a subject. |
| `users` | `tasks` | 1 : N | `user_id -> users.id` | `CASCADE` | Tasks owned by learner (`BR-01`). |
| `subjects` | `tasks` | 1 : N | `subject_id -> subjects.id` | `SET NULL` | Preserves tasks when a subject is deleted (`BR-07`). |
| `tasks` | `task_subtasks` | 1 : N | `task_id -> tasks.id` | `CASCADE` | Subtask checklist belongs to parent task. |
| `users` | `exams` | 1 : N | `user_id -> users.id` | `CASCADE` | Exams owned by learner (`BR-01`). |
| `subjects` | `exams` | 1 : N | `subject_id -> subjects.id` | `RESTRICT` | Prevents silent exam loss when deleting a subject (`BR-07`; archive or reassign first). |
| `users` | `availability_rules` | 1 : N | `user_id -> users.id` | `CASCADE` | Weekly study windows owned by learner. |
| `users` | `availability_exceptions` | 1 : N | `user_id -> users.id` | `CASCADE` | One-off unavailable periods owned by learner. |
| `users` | `study_plans` | 1 : N | `user_id -> users.id` | `CASCADE` | Study plan versions owned by learner. |
| `study_plans` | `study_sessions` | 1 : N | `plan_id -> study_plans.id` | `SET NULL` | Deleting/replacing a plan preserves completed study sessions (`FR-PLAN-04`, `BR-08`). |
| `users` | `study_sessions` | 1 : N | `user_id -> users.id` | `CASCADE` | Study sessions owned by learner. |
| `subjects` | `study_sessions` | 1 : N | `subject_id -> subjects.id` | `SET NULL` | Preserves logged session hours if a subject is deleted (`BR-07`). |
| `tasks` | `study_sessions` | 1 : N | `task_id -> tasks.id` | `SET NULL` | Preserves logged focus history if a task is deleted. |
| `users` | `calendar_events` | 1 : N | `user_id -> users.id` | `CASCADE` | Custom calendar events owned by learner. |
| `users` | `notifications` | 1 : N | `user_id -> users.id` | `CASCADE` | Notifications scoped to recipient user. |
| `subscription_plans` | `feature_entitlements` | 1 : N | `plan_id -> subscription_plans.id` | `CASCADE` | Entitlement rules belong to their plan definition. |
| `users` | `subscriptions` | 1 : N | `user_id -> users.id` | `RESTRICT` | Financial/billing history must not be silently wiped (`SRS §11.1`, `BR-14`). |
| `subscription_plans` | `subscriptions` | 1 : N | `plan_id -> subscription_plans.id` | `RESTRICT` | Active/historical plans cannot be hard-deleted while referenced. |
| `subscriptions` | `payments` | 1 : N | `subscription_id -> subscriptions.id` | `RESTRICT` | Preserves immutable payment ledger (`SRS §11.1`). |
| `subscriptions` | `invoices` | 1 : N | `subscription_id -> subscriptions.id` | `RESTRICT` | Preserves billing receipts and invoice numbers. |
| `users` | `ai_requests` | 1 : N | `user_id -> users.id` | `CASCADE` | AI telemetry scoped to requesting learner. |
| `users` | `usage_records` | 1 : N | `user_id -> users.id` | `CASCADE` | Quota counters scoped to learner. |
| `users` | `admin_audit_logs` | 1 : N | `admin_user_id -> users.id` | `RESTRICT` | Admin audit logs are immutable and never cascade-deleted (`BR-15`). |
| `users` | `support_requests` | 1 : N | `user_id -> users.id` | `SET NULL` | Retains support history (also supports guest submissions where `user_id` is `NULL`). |

## 2. Logical Entity-Relationship Overview

```mermaid
erDiagram
    users ||--|| user_profiles : has
    users ||--o{ user_sessions : authenticates
    users ||--o{ subjects : owns
    subjects ||--o{ topics : contains
    users ||--o{ tasks : creates
    subjects ||--o{ tasks : categorizes
    tasks ||--o{ task_subtasks : breaks_into
    users ||--o{ exams : tracks
    subjects ||--o{ exams : tests
    users ||--o{ availability_rules : defines
    users ||--o{ availability_exceptions : overrides
    users ||--o{ study_plans : generates
    study_plans ||--o{ study_sessions : schedules
    users ||--o{ study_sessions : logs
    users ||--o{ calendar_events : schedules
    users ||--o{ notifications : receives
    subscription_plans ||--o{ feature_entitlements : configures
    subscription_plans ||--o{ subscriptions : assigns
    users ||--o{ subscriptions : holds
    subscriptions ||--o{ payments : records
    subscriptions ||--o{ invoices : issues
    users ||--o{ ai_requests : triggers
    users ||--o{ usage_records : consumes
    users ||--o{ admin_audit_logs : audits
```
