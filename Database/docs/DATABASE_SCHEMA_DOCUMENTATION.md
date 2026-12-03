# Database Schema Documentation

**Canonical Schema File:** `Database/schema/schema.sql`  
**Incremental Migrations:** `Database/migrations/001_create_users_and_rbac.sql` – `016_create_analytics_views.sql`  
**Database Engine:** MySQL 8.0+ (`InnoDB`), `utf8mb4` / `utf8mb4_unicode_ci`, UTC timestamps.

---

## 1. Schema Summary

| Object Category | Count | Details |
|---|---|---|
| **Base Tables** | **34** | 22 core SRS §11 tables + 12 justified domain/infrastructure tables (`schema_migrations`, `roles`, `permissions`, `role_permissions`, `user_sessions`, `calendar_events`, `payment_webhook_events`, `ai_conversations`, `ai_recommendations`, `ai_messages`, `support_requests`, `system_settings`) |
| **Read-Only Views** | **2** | `v_user_subject_study_summary`, `v_user_task_status_summary` |
| **Foreign Key Constraints** | **38** | Explicit `ON DELETE` & `ON UPDATE` policies on every relation |
| **Secondary Indexes** | **29** | Composite indexes targeting user-scoped filtering, scheduling, pagination & admin queries |
| **CHECK Constraints** | **5** | Temporal invariants (`start_time < end_time`, `starts_at < ends_at`, `starts_at <= ends_at`) and domain bounds (`weekday 0..6`, `mastery_level 0..100`) |

---

## 2. Domain-by-Domain Schema Breakdown

### 2.1 Identity, RBAC & Session Security
- **`users`**: Single identity table for both learners (`STUDENT`) and operators (`ADMIN`). Public signup hardcodes `role = 'STUDENT'` (SRS §4.1). Email is `UNIQUE` (`utf8mb4_unicode_ci` enforces case-insensitive uniqueness). `password_hash` stores adaptive bcrypt hashes only (`FR-AUTH-03`).
- **`roles`, `permissions`, `role_permissions`**: Normalized RBAC metadata supporting fine-grained authorization checks (`Server/src/constants/permissions.js`).
- **`user_sessions`**: Tracks rotating refresh tokens as 64-char SHA-256 `token_hash` values with `expires_at`, `revoked_at`, `ip_address`, and `user_agent` (`FR-AUTH-04..05`, `AccountSecurityPage`).
- **`email_verification_tokens` & `password_reset_tokens`**: Single-use expiring SHA-256 `token_hash` tables with `used_at` redemption tracking (`FR-AUTH-06`).

### 2.2 Learner Profile & Onboarding
- **`user_profiles`**: Strict 1:1 extension of `users` (`PRIMARY KEY (user_id)`). Stores academic profile (`education_level`, `institution`, `program`, `semester`, `academic_period`), study targets (`daily_study_goal_minutes`, `preferred_session_minutes`, `default_horizon_days`, `scheduling_priority`), `notification_preferences_json`, and `onboarding_completed_at`.

### 2.3 Academic Planning & Execution
- **`subjects` & `topics`**: Learner courses (`difficulty`, `target_minutes`, `color`, `status`/`archived_at`) and syllabus topics (`mastery_level` 0–100).
- **`tasks` & `task_subtasks`**: Assignments with optional `subject_id`, `due_at` (UTC), `priority`, `estimated_minutes`, `status`, `completed_at`, and ordered checklist items (`sort_order`). Overdue status is computed dynamically against `UTC_TIMESTAMP(3)` without silently altering `status` (`FR-TASK-04`).
- **`exams`**: Upcoming exams (`subject_id`, `starts_at`, `importance`, `location`, `notes`, `syllabus_topics_json`). Uses `ON DELETE RESTRICT` on `subject_id` to prevent accidental exam loss (`BR-07`).
- **`availability_rules` & `availability_exceptions`**: Recurring weekly windows (`weekday` 0–6, `start_time < end_time`, optional `max_study_minutes`) and one-off unavailable/modified ranges (`FR-AVAIL-01`, `BR-05`).
- **`study_plans` & `study_sessions`**: Versioned plans (`version_no`, `generation_source`, `status`, `metadata_json`) and focus sessions (`planned_minutes`, `actual_minutes`, `status`, `notes`). `study_sessions.plan_id` uses `ON DELETE SET NULL` so regenerating or deleting a plan never erases completed session history (`FR-PLAN-04`, `BR-08`).
- **`calendar_events`**: Supplementary calendar blocks complementing aggregated sessions, tasks, and exams.
- **`notifications`**: In-app reminders and account/subscription alerts tracked via `read_at`.

### 2.4 Subscriptions, Entitlements & Payments
- **`subscription_plans` & `feature_entitlements`**: Database-configurable Free/Premium plans (`price DECIMAL(10,2)`) and per-plan feature quotas (`quota_limit NULL` = expanded/unlimited).
- **`subscriptions`**: User subscription lifecycle covering all SRS §8.2 states (`FREE`, `PENDING`, `ACTIVE`, `PAST_DUE`, `CANCELLED`, `EXPIRED`, `SUSPENDED`, `REFUNDED`).
- **`payments`, `invoices`, `payment_webhook_events`**: Verified payment transactions (`UNIQUE (provider, provider_transaction_id)`), issued invoices (`UNIQUE (invoice_number)`), and idempotent webhook event ledger (`UNIQUE (provider, event_id)` per `BR-13`). Zero raw card/CVV columns exist.

### 2.5 AI Interactions, Usage Metering & Governance
- **`ai_requests` & `usage_records`**: Privacy-minimized AI telemetry (status, model, token usage, latency) and period-bounded quota counters (`BR-09`).
- **`ai_conversations`, `ai_messages`, `ai_recommendations`**: Persists AI Study Assistant threads and advisory recommendations requiring explicit user `accepted`/`dismissed` confirmation (`FR-AI-04`).
- **`admin_audit_logs`, `support_requests`, `system_settings`**: Immutable admin audit trail (`ON DELETE RESTRICT`, mandatory `reason` per `BR-15`), guest/student support queue, and audited platform settings JSON.

### 2.6 Analytics Views (`016_create_analytics_views.sql`)
- **`v_user_subject_study_summary`**: Aggregates planned vs. actual completed minutes per user and subject.
- **`v_user_task_status_summary`**: Aggregates pending, in-progress, completed, and dynamically calculated UTC overdue task counts per user.
