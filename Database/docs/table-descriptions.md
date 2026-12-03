# Table & View Descriptions

Complete catalog of all **34 base tables** and **2 read-only views** implemented across `Database/schema/schema.sql`, `Database/migrations/001..016_*.sql`, and `Database/schema/sql/001..019_*.sql`.

| Migration File | Object Name | Type | SRS §11 / Feature Source | Purpose |
|---|---|---|---|---|
| `001_create_users_and_rbac.sql` | `schema_migrations` | Table | Migration engine | Tracks applied migration filenames, checksums, and timestamps. |
| `001_create_users_and_rbac.sql` | `roles` | Table | SRS §4.1 | Canonical system roles (`STUDENT`, `ADMIN`). |
| `001_create_users_and_rbac.sql` | `permissions` | Table | SRS §4.1 | Fine-grained authorization capability codes. |
| `001_create_users_and_rbac.sql` | `role_permissions` | Table (Junction) | SRS §4.1 | M:N mapping between `roles` and `permissions`. |
| `001_create_users_and_rbac.sql` | `users` | Table | SRS §11 `users` | Core user identity, normalized unique email, bcrypt `password_hash`, role, status, and IANA timezone. |
| `001_create_users_and_rbac.sql` | `user_sessions` | Table | `FR-AUTH-04..05`, `AccountSecurityPage` | Hashed refresh sessions with device metadata, expiry, and revocation tracking. |
| `001_create_users_and_rbac.sql` | `email_verification_tokens` | Table | SRS §11 `email_verification_tokens` | Expiring single-use SHA-256 hashed email verification tokens. |
| `001_create_users_and_rbac.sql` | `password_reset_tokens` | Table | SRS §11 `password_reset_tokens` | Expiring single-use SHA-256 hashed password reset tokens. |
| `002_create_user_profiles.sql` | `user_profiles` | Table | SRS §11 `user_profiles`, `FR-PROF-01..02` | 1:1 academic profile, onboarding timestamp, study goals, scheduling & notification preferences. |
| `003_create_subjects_and_topics.sql` | `subjects` | Table | SRS §11 `subjects`, `FR-SUBJ-01..03` | User-owned courses with difficulty, weekly target minutes, color, and archive state. |
| `003_create_subjects_and_topics.sql` | `topics` | Table | SRS §11 `topics` | Syllabus topics nested under subjects with mastery percentage (0-100) and status. |
| `004_create_tasks_and_subtasks.sql` | `tasks` | Table | SRS §11 `tasks`, `FR-TASK-01..04` | Assignments/tasks with nullable subject link, due timestamp, priority, estimate, and status. |
| `004_create_tasks_and_subtasks.sql` | `task_subtasks` | Table | SRS §11 `task_subtasks` | Ordered checklist subtasks belonging to a parent task. |
| `005_create_exams.sql` | `exams` | Table | SRS §11 `exams`, `FR-EXAM-01` | Upcoming exams with subject link (`ON DELETE RESTRICT`), date/time, location, notes, and syllabus JSON. |
| `006_create_availability.sql` | `availability_rules` | Table | SRS §11 `availability_rules`, `FR-AVAIL-01` | Recurring weekly availability intervals (`weekday` 0-6) and daily capacity caps. |
| `006_create_availability.sql` | `availability_exceptions` | Table | SRS §11 `availability_exceptions`, `FR-AVAIL-01` | One-off unavailable or modified schedule periods. |
| `007_create_study_plans.sql` | `study_plans` | Table | SRS §11 `study_plans`, `FR-PLAN-01..05` | Versioned AI, deterministic, or manual plans with draft/active/archived status and rationale metadata. |
| `008_create_study_sessions.sql` | `study_sessions` | Table | SRS §11 `study_sessions`, `FR-SESSION-01..02` | Scheduled or manually logged focus sessions recording planned vs. actual duration and notes. |
| `009_create_calendar_events.sql` | `calendar_events` | Table | SRS §9, `modules/calendar` | Supplementary user calendar blocks complementing aggregated sessions, tasks, and exams. |
| `010_create_notifications.sql` | `notifications` | Table | SRS §11 `notifications`, `FR-NOTIF-01..02` | In-app notifications for study/exam reminders, deadlines, account, and subscription events. |
| `011_create_subscriptions_and_entitlements.sql` | `subscription_plans` | Table | SRS §11 `subscription_plans` | Configurable Free/Premium catalog plans with `DECIMAL(10,2)` pricing. |
| `011_create_subscriptions_and_entitlements.sql` | `feature_entitlements` | Table | SRS §11 `feature_entitlements`, `FR-PLAN-TIER-01` | Server-enforced per-plan feature flags and numeric quota caps. |
| `011_create_subscriptions_and_entitlements.sql` | `subscriptions` | Table | SRS §11 `subscriptions`, §8.2 | User subscription lifecycle records (8 SRS states) with `ON DELETE RESTRICT`. |
| `012_create_payments_and_invoices.sql` | `payments` | Table | SRS §11 `payments`, §8.3 | Verified payment transactions (`DECIMAL(10,2)`, unique provider transaction ID, no card data). |
| `012_create_payments_and_invoices.sql` | `invoices` | Table | SRS §11 `invoices` | Billing invoices and receipt URLs tied to subscriptions. |
| `012_create_payments_and_invoices.sql` | `payment_webhook_events` | Table | `BR-13` Webhook idempotency | Deduplication ledger preventing duplicate webhook event processing. |
| `013_create_ai_interactions_and_usage.sql` | `ai_requests` | Table | SRS §11 `ai_requests`, `FR-AI-01..04` | AI invocation telemetry (provider, model, status, tokens, latency) without storing sensitive PII. |
| `013_create_ai_interactions_and_usage.sql` | `usage_records` | Table | SRS §11 `usage_records`, `BR-09` | Period-bounded quota consumption counters per user and feature key. |
| `013_create_ai_interactions_and_usage.sql` | `ai_conversations` | Table | SRS §9 & `AIStudyAssistantPage` | Learner AI Study Assistant conversation threads. |
| `013_create_ai_interactions_and_usage.sql` | `ai_recommendations` | Table | SRS §9 & `AIRecommendationDetailPage` | Advisory AI schedule recommendations with explicit user `accepted`/`dismissed` tracking (`FR-AI-04`). |
| `013_create_ai_interactions_and_usage.sql` | `ai_messages` | Table | SRS §9 & `AIStudyAssistantPage` | Ordered user/assistant messages inside an AI conversation. |
| `014_create_admin_audit_and_governance.sql` | `admin_audit_logs` | Table | SRS §11 `admin_audit_logs`, `BR-15` | Immutable append-only audit trail for privileged admin actions (`ON DELETE RESTRICT`). |
| `014_create_admin_audit_and_governance.sql` | `support_requests` | Table | SRS §9 & `ContactSupportPage` / Admin Support | Guest and student support inquiries triaged by admins. |
| `014_create_admin_audit_and_governance.sql` | `system_settings` | Table | SRS §9 & `AdminSystemSettingsPage` | Audited key-value JSON platform configuration. |
| `016_create_analytics_views.sql` | `v_user_subject_study_summary` | View | `FR-DASH-01..02` | Read-only subject study hours and session completion summary. |
| `016_create_analytics_views.sql` | `v_user_task_status_summary` | View | `FR-DASH-01..02`, `FR-TASK-04` | Read-only task status counts including dynamically computed UTC overdue count. |
