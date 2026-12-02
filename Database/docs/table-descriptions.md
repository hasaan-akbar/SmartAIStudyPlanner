# Table Descriptions

This document catalogs every MySQL table defined across `Database/schema/sql/001..019_*.sql` and maps each table to its SRS §11 specification and backend module.

| SQL File | Table Name | SRS §11 Entity | Owning Server Module | Purpose |
|---|---|---|---|---|
| `001_create_database.sql` | `schema_migrations` | Runtime migration log | `Server/scripts/database` | Tracks applied SQL migration filenames and checksums. |
| `002_create_users.sql` | `roles` | Role reference (SRS §4.1) | `modules/auth`, `modules/admin` | Stores canonical roles (`STUDENT`, `ADMIN`). |
| `002_create_users.sql` | `permissions` | Permission reference | `modules/auth`, `modules/admin` | Stores fine-grained authorization permission codes. |
| `002_create_users.sql` | `role_permissions` | Role-Permission join | `modules/auth`, `modules/admin` | Maps system roles to permitted capability codes. |
| `002_create_users.sql` | `users` | `users` | `modules/auth`, `modules/users` | Core user identity, role, hashed password, account status, and timezone. |
| `002_create_users.sql` | `user_sessions` | Refresh/session tracking (`FR-AUTH-04..05`) | `modules/auth` | Stores hashed refresh tokens, device metadata, expiry, and revocation timestamp. |
| `002_create_users.sql` | `email_verification_tokens` | `email_verification_tokens` | `modules/auth` | Single-use expiring SHA-256 hashed tokens for email verification. |
| `002_create_users.sql` | `password_reset_tokens` | `password_reset_tokens` | `modules/auth` | Single-use expiring SHA-256 hashed tokens for password recovery. |
| `003_create_academic_profiles.sql` | `user_profiles` | `user_profiles` | `modules/users`, `modules/onboarding` | Academic profile, onboarding completion timestamp, study targets, and schedule/notification preferences. |
| `004_create_subjects.sql` | `subjects` | `subjects` | `modules/subjects` | User-owned courses with difficulty, weekly target minutes, color token, and archive state. |
| `005_create_topics.sql` | `topics` | `topics` | `modules/subjects` | Syllabus topics nested under a subject with mastery level and progress status. |
| `006_create_tasks.sql` | `tasks` | `tasks` | `modules/tasks` | Assignments/tasks with optional subject link, UTC due timestamp, priority, estimated minutes, and status. |
| `007_create_subtasks.sql` | `task_subtasks` | `task_subtasks` | `modules/tasks` | Ordered checklist subtasks belonging to a parent task. |
| `008_create_exams.sql` | `exams` | `exams` | `modules/exams` | Upcoming exams with subject link, start timestamp, importance, location, notes, and syllabus topics JSON. |
| `009_create_availability.sql` | `availability_rules` | `availability_rules` | `modules/availability` | Recurring weekly study availability windows (`weekday` 0-6) and daily capacity caps. |
| `009_create_availability.sql` | `availability_exceptions` | `availability_exceptions` | `modules/availability` | One-off unavailable or modified time intervals overriding recurring availability. |
| `010_create_study_plans.sql` | `study_plans` | `study_plans` | `modules/planner` | Versioned AI, deterministic, or manual study plans with status (`draft`/`active`/`archived`) and rationale metadata. |
| `011_create_study_sessions.sql` | `study_sessions` | `study_sessions` | `modules/sessions`, `modules/planner` | Scheduled or manually logged focus sessions recording planned vs. actual duration and notes. |
| `012_create_calendar_events.sql` | `calendar_events` | Supplementary calendar events | `modules/calendar` | Optional user calendar blocks complementing aggregated sessions, tasks, and exams. |
| `013_create_notifications.sql` | `notifications` | `notifications` | `modules/notifications` | In-app notifications for study reminders, deadlines, account alerts, and subscription events. |
| `014_create_subscription_plans.sql` | `subscription_plans` | `subscription_plans` | `modules/subscriptions`, `modules/admin` | Configurable Free/Premium catalog definitions with `DECIMAL(10,2)` pricing. |
| `014_create_subscription_plans.sql` | `feature_entitlements` | `feature_entitlements` | `modules/subscriptions`, `modules/admin` | Server-enforced per-plan feature toggles and numeric quota limits. |
| `015_create_user_subscriptions.sql` | `subscriptions` | `subscriptions` | `modules/subscriptions`, `modules/payments` | User subscription lifecycle records (`FREE`, `PENDING`, `ACTIVE`, `PAST_DUE`, `CANCELLED`, `EXPIRED`, `SUSPENDED`, `REFUNDED`). Note: Uses canonical SRS table name `subscriptions` (no duplicate `user_subscriptions`). |
| `016_create_payments.sql` | `payments` | `payments` | `modules/payments` | Verified payment transaction records without storing sensitive card data. |
| `016_create_payments.sql` | `invoices` | `invoices` | `modules/payments` | Billing invoices and receipt URLs tied to user subscriptions. |
| `016_create_payments.sql` | `payment_webhook_events` | Webhook deduplication (`BR-13`) | `modules/payments` | Idempotent event ledger preventing duplicate webhook processing. |
| `017_create_ai_usage.sql` | `ai_requests` | `ai_requests` | `modules/ai`, `modules/admin` | AI invocation telemetry (provider, model, status, token usage, latency) without storing sensitive PII. |
| `017_create_ai_usage.sql` | `usage_records` | `usage_records` | `modules/ai`, `modules/subscriptions` | Period-bounded quota consumption counters per user and feature key. |
| `018_create_audit_logs.sql` | `admin_audit_logs` | `admin_audit_logs` | `modules/admin` | Immutable append-only audit trail for privileged admin actions (`BR-15`). |
| `018_create_audit_logs.sql` | `support_requests` | Support tickets (SRS §9) | `modules/admin` | Visitor/student support inquiries triaged through Admin Support Requests. |
| `018_create_audit_logs.sql` | `system_settings` | Platform settings (SRS §9) | `modules/admin` | Key-value JSON platform configuration governed by Admin System Settings. |
