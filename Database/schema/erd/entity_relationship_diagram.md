# Entity-Relationship Diagram (ERD) — Smart AI Study Planner

This document defines the canonical entity-relationship model implemented in `Database/schema/schema.sql` and `Database/migrations/001..016_*.sql` (33 relational tables + 1 migration tracking table + 2 read-only analytics views).

---

## 1. Visual Entity-Relationship Diagram (Mermaid)

```mermaid
erDiagram
    roles ||--o{ role_permissions : grants
    permissions ||--o{ role_permissions : assigned_to

    users ||--|| user_profiles : owns_profile
    users ||--o{ user_sessions : authenticates
    users ||--o{ email_verification_tokens : verifies
    users ||--o{ password_reset_tokens : recovers

    users ||--o{ subjects : creates
    subjects ||--o{ topics : contains
    users ||--o{ tasks : manages
    subjects ||--o{ tasks : categorizes
    tasks ||--o{ task_subtasks : decomposes_into
    users ||--o{ exams : schedules
    subjects ||--o{ exams : assesses

    users ||--o{ availability_rules : defines
    users ||--o{ availability_exceptions : overrides
    users ||--o{ study_plans : generates
    study_plans ||--o{ study_sessions : schedules
    users ||--o{ study_sessions : executes
    subjects ||--o{ study_sessions : focuses_on
    tasks ||--o{ study_sessions : progresses
    users ||--o{ calendar_events : blocks
    users ||--o{ notifications : receives

    subscription_plans ||--o{ feature_entitlements : defines
    subscription_plans ||--o{ subscriptions : billed_under
    users ||--o{ subscriptions : holds
    subscriptions ||--o{ payments : settled_by
    subscriptions ||--o{ invoices : billed_via

    users ||--o{ ai_requests : invokes
    users ||--o{ usage_records : meters
    users ||--o{ ai_conversations : chats_in
    ai_conversations ||--o{ ai_messages : stores
    users ||--o{ ai_recommendations : receives
    study_plans ||--o{ ai_recommendations : optimizes
    ai_recommendations ||--o{ ai_messages : referenced_by

    users ||--o{ admin_audit_logs : audited_by
    users ||--o{ support_requests : submits
    users ||--o{ system_settings : updates
```

---

## 2. Entities & Key Attributes Summary

| Domain | Entity | Primary Key | Foreign Keys | Key Constraints |
|---|---|---|---|---|
| **Infrastructure** | `schema_migrations` | `id` | — | `UNIQUE (filename)` |
| **RBAC** | `roles` | `id` | — | `UNIQUE (code)` |
| **RBAC** | `permissions` | `id` | — | `UNIQUE (code)` |
| **RBAC Junction** | `role_permissions` | `(role_id, permission_id)` | `role_id -> roles.id`, `permission_id -> permissions.id` | Composite PK (Many-to-Many) |
| **Identity** | `users` | `id` | — | `UNIQUE (email)`, `role ENUM('STUDENT','ADMIN')` |
| **Identity** | `user_sessions` | `id` | `user_id -> users.id` | `UNIQUE (token_hash)` |
| **Identity** | `email_verification_tokens` | `id` | `user_id -> users.id` | `UNIQUE (token_hash)` |
| **Identity** | `password_reset_tokens` | `id` | `user_id -> users.id` | `UNIQUE (token_hash)` |
| **Profile** | `user_profiles` | `user_id` | `user_id -> users.id` | Strict 1:1 PK=FK |
| **Academic** | `subjects` | `id` | `user_id -> users.id` | `status ENUM('active','archived')` |
| **Academic** | `topics` | `id` | `subject_id -> subjects.id` | `CHECK (mastery_level BETWEEN 0 AND 100)` |
| **Academic** | `tasks` | `id` | `user_id -> users.id`, `subject_id -> subjects.id` (nullable) | `ON DELETE SET NULL` for `subject_id` (`BR-07`) |
| **Academic** | `task_subtasks` | `id` | `task_id -> tasks.id` | Ordered by `sort_order` |
| **Academic** | `exams` | `id` | `user_id -> users.id`, `subject_id -> subjects.id` | `ON DELETE RESTRICT` on `subject_id` (`BR-07`) |
| **Scheduling** | `availability_rules` | `id` | `user_id -> users.id` | `CHECK (weekday BETWEEN 0 AND 6)`, `CHECK (start_time < end_time)` |
| **Scheduling** | `availability_exceptions` | `id` | `user_id -> users.id` | `CHECK (starts_at < ends_at)` |
| **Planner** | `study_plans` | `id` | `user_id -> users.id` | `version_no`, `generation_source`, `status` |
| **Execution** | `study_sessions` | `id` | `plan_id`, `user_id`, `subject_id`, `task_id` | `CHECK (starts_at < ends_at)`, `ON DELETE SET NULL` on `plan_id` (`FR-PLAN-04`) |
| **Calendar** | `calendar_events` | `id` | `user_id -> users.id` | `CHECK (starts_at <= ends_at)` |
| **Alerts** | `notifications` | `id` | `user_id -> users.id` | `read_at` tracks read state |
| **Billing** | `subscription_plans` | `id` | — | `UNIQUE (code)`, `price DECIMAL(10,2)` |
| **Billing** | `feature_entitlements` | `id` | `plan_id -> subscription_plans.id` | `UNIQUE (plan_id, feature_key)` |
| **Billing** | `subscriptions` | `id` | `user_id -> users.id`, `plan_id -> subscription_plans.id` | `ON DELETE RESTRICT` on both FKs (`SRS §11.1`) |
| **Billing** | `payments` | `id` | `subscription_id -> subscriptions.id` | `UNIQUE (provider, provider_transaction_id)`, `DECIMAL(10,2)`, `ON DELETE RESTRICT` |
| **Billing** | `invoices` | `id` | `subscription_id -> subscriptions.id` | `UNIQUE (invoice_number)`, `DECIMAL(10,2)`, `ON DELETE RESTRICT` |
| **Billing** | `payment_webhook_events` | `id` | — | `UNIQUE (provider, event_id)` (`BR-13`) |
| **AI & Quotas** | `ai_requests` | `id` | `user_id -> users.id` | Telemetry only (no PII/secrets) |
| **AI & Quotas** | `usage_records` | `id` | `user_id -> users.id` | Period-bounded quota metering (`BR-09`) |
| **AI Assistant** | `ai_conversations` | `id` | `user_id -> users.id` | Learner assistant threads |
| **AI Assistant** | `ai_recommendations` | `id` | `user_id -> users.id`, `plan_id -> study_plans.id` | Advisory status (`pending`/`accepted`/`dismissed`) |
| **AI Assistant** | `ai_messages` | `id` | `conversation_id -> ai_conversations.id`, `recommendation_id -> ai_recommendations.id` | Ordered conversation messages |
| **Governance** | `admin_audit_logs` | `id` | `admin_user_id -> users.id` | Immutable append-only; `ON DELETE RESTRICT` (`BR-15`) |
| **Support** | `support_requests` | `id` | `user_id -> users.id` (nullable), `assigned_admin_id -> users.id` (nullable) | Supports guest and authenticated submissions |
| **Config** | `system_settings` | `setting_key` | `updated_by -> users.id` (nullable) | Audited platform settings JSON |

---

## 3. Relationship Cardinality Breakdown

### One-to-One (1:1)
- `users (1)` ↔ `user_profiles (1)` — Enforced via `user_profiles.user_id` being both `PRIMARY KEY` and `FOREIGN KEY` referencing `users.id`.

### One-to-Many (1:N)
- `users (1)` → `user_sessions`, `email_verification_tokens`, `password_reset_tokens`, `subjects`, `tasks`, `exams`, `availability_rules`, `availability_exceptions`, `study_plans`, `study_sessions`, `calendar_events`, `notifications`, `subscriptions`, `ai_requests`, `usage_records`, `ai_conversations`, `ai_recommendations`, `admin_audit_logs`, `support_requests` (`0..N`).
- `subjects (1)` → `topics`, `tasks`, `exams`, `study_sessions` (`0..N`).
- `tasks (1)` → `task_subtasks`, `study_sessions` (`0..N`).
- `study_plans (1)` → `study_sessions`, `ai_recommendations` (`0..N`).
- `subscription_plans (1)` → `feature_entitlements`, `subscriptions` (`0..N`).
- `subscriptions (1)` → `payments`, `invoices` (`0..N`).
- `ai_conversations (1)` → `ai_messages` (`0..N`).

### Many-to-Many (M:N) & Junction Tables
- `roles (M)` ↔ `permissions (N)` resolved through junction table **`role_permissions`** with composite primary key `(role_id, permission_id)`.

---

## 4. Critical Integrity Constraints

1. **Financial & Audit Non-Cascade (`SRS §11.1`, `BR-14`, `BR-15`):** `subscriptions`, `payments`, `invoices`, and `admin_audit_logs` enforce `ON DELETE RESTRICT` so historical billing records and administrator audit trails are never silently destroyed.
2. **Completed Session Preservation (`FR-PLAN-04`, `BR-08`):** `study_sessions.plan_id` uses `ON DELETE SET NULL` so regenerating or deleting a plan preserves completed study session logs.
3. **Linked Subject Deletion Guard (`BR-07`):** `exams.subject_id` uses `ON DELETE RESTRICT` (requiring archive or reassignment before subject deletion), while `tasks.subject_id` and `study_sessions.subject_id` use `ON DELETE SET NULL` to avoid accidental work loss.
4. **Temporal Invariants:** `CHECK` constraints enforce `start_time < end_time` on `availability_rules`, `starts_at < ends_at` on `availability_exceptions` and `study_sessions`, and `starts_at <= ends_at` on `calendar_events`.
