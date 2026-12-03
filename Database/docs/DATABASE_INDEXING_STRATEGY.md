# Database Indexing Strategy

**Implemented In:** `Database/migrations/015_create_indexes.sql`, `Database/schema/schema.sql`, and `Database/schema/sql/019_create_indexes_and_constraints.sql`  
**SRS References:** §11.1 (Required Indexes), `NFR-PERF-01` (p95 latency budgets), `NFR-SCALE-01` (pagination & bounded queries).

---

## 1. Indexing Design Principles

1. **Leading `user_id` on Multi-Tenant Indexes (`BR-01`):** Nearly every learner query scopes by `WHERE user_id = ?`. Placing `user_id` as the leftmost column of composite indexes enables MySQL InnoDB to satisfy both tenant isolation and range/status filtering via a single B+ Tree range scan.
2. **Avoid Redundant Single-Column Indexes:** MySQL InnoDB automatically creates indexes for `PRIMARY KEY`, `UNIQUE KEY`, and `FOREIGN KEY` constraints where needed. Secondary indexes in `015_create_indexes.sql` specifically target composite predicates (`(user_id, due_at)`, `(user_id, starts_at)`, `(user_id, read_at, created_at)`) that single-column FK indexes cannot cover efficiently.
3. **Pagination & Sort Alignment:** Composite indexes align with allowlisted sort columns (`due_at`, `starts_at`, `created_at`, `updated_at`) to minimize `filesort` operations on paginated endpoints.

---

## 2. Complete Index Catalog & Query Pattern Mapping

### Unique Constraints (Data Integrity + O(log N) Lookups)
| Table | Unique Index | Columns | Purpose |
|---|---|---|---|
| `users` | `uq_users_email` | `(email)` | Login lookup & duplicate registration prevention (`FR-AUTH-02`) |
| `user_sessions` | `uq_user_sessions_token_hash` | `(token_hash)` | Refresh token lookup & rotation (`FR-AUTH-04..05`) |
| `email_verification_tokens` | `uq_email_verification_token_hash` | `(token_hash)` | Single-use email verification token lookup (`FR-AUTH-06`) |
| `password_reset_tokens` | `uq_password_reset_token_hash` | `(token_hash)` | Single-use password reset token lookup (`FR-AUTH-06`) |
| `subscription_plans` | `uq_subscription_plans_code` | `(code)` | Plan code resolution (`free`, `premium_monthly`, `premium_annual`) |
| `feature_entitlements` | `uq_feature_entitlements_plan_feature` | `(plan_id, feature_key)` | Server-side entitlement evaluation (`FR-PLAN-TIER-01`) |
| `payments` | `uq_payments_provider_tx` | `(provider, provider_transaction_id)` | Prevent duplicate payment rows (`SRS §11.1`, `BR-13`) |
| `invoices` | `uq_invoices_number` | `(invoice_number)` | Invoice & receipt lookup (`SRS §11.1`) |
| `payment_webhook_events` | `uq_webhook_provider_event` | `(provider, event_id)` | Atomic webhook idempotency deduplication (`BR-13`) |
| `roles` / `permissions` / `schema_migrations` | `uq_*` | `(code)` / `(filename)` | Idempotent reference lookups |

### Secondary Composite & Lookup Indexes (29 Indexes)
| Table | Index Name | Columns | Primary API / Query Pattern Supported |
|---|---|---|---|
| `users` | `idx_users_role_status` | `(role, account_status)` | `GET /admin/users` status filtering & admin dashboard counts |
| `user_sessions` | `idx_user_sessions_user_expires` | `(user_id, expires_at)` | `GET /auth/sessions` active sessions & cleanup job |
| `subjects` | `idx_subjects_user_status` | `(user_id, status)` | `GET /subjects`, active subject quota count (`FR-SUBJ-01`) |
| `topics` | `idx_topics_subject_status` | `(subject_id, status)` | Subject Overview syllabus progress calculation |
| `tasks` | `idx_tasks_user_due_at` | `(user_id, due_at)` | **SRS §11.1 mandatory** — overdue detection (`FR-TASK-04`) & due-date sort |
| `tasks` | `idx_tasks_user_status` | `(user_id, status)` | **SRS §11.1 mandatory** — `GET /tasks?status=...` & active task quota |
| `tasks` | `idx_tasks_subject_id` | `(subject_id)` | Subject Overview task listing & `BR-07` linked-record checks |
| `task_subtasks` | `idx_task_subtasks_task_order` | `(task_id, sort_order)` | Ordered checklist fetch on `GET /tasks/:id` |
| `exams` | `idx_exams_user_starts_at` | `(user_id, starts_at)` | **SRS §11.1 mandatory** — upcoming exams on Dashboard, Exams & Calendar |
| `availability_rules` | `idx_availability_rules_user_weekday` | `(user_id, weekday, is_active)` | Planner availability slot lookup (`FR-AVAIL-01`) |
| `availability_exceptions` | `idx_availability_exceptions_user_range` | `(user_id, starts_at, ends_at)` | Conflict/blackout window checks during plan generation |
| `study_plans` | `idx_study_plans_user_status` | `(user_id, status)` | Active/draft plan lookup (`GET /plans`) & stale draft maintenance |
| `study_sessions` | `idx_study_sessions_user_starts_at` | `(user_id, starts_at)` | **SRS §11.1 mandatory** — Calendar range queries, today's plan, overlap checks (`BR-04`) |
| `study_sessions` | `idx_study_sessions_user_status` | `(user_id, status)` | Progress analytics completion rates & completed-session preservation (`FR-PLAN-04`) |
| `study_sessions` | `idx_study_sessions_plan_id` | `(plan_id)` | Loading all sessions belonging to a plan version (`GET /plans/:id`) |
| `calendar_events` | `idx_calendar_events_user_starts_at` | `(user_id, starts_at)` | Calendar date-window queries (`GET /calendar`) |
| `notifications` | `idx_notifications_user_read_created` | `(user_id, read_at, created_at)` | Unread badge count (`read_at IS NULL`) & newest-first Notifications Centre |
| `subscriptions` | `idx_subscriptions_user_status` | `(user_id, status)` | `GET /subscriptions/me` & entitlement guard resolution |
| `subscriptions` | `idx_subscriptions_status_ends_at` | `(status, ends_at)` | Subscription expiry sweep job (`subscriptionExpiry.job.js`) |
| `payments` | `idx_payments_subscription_status` | `(subscription_id, status)` | **SRS §11.1 mandatory** — `GET /billing/transactions` & admin payment events |
| `usage_records` | `idx_usage_records_user_feature_period` | `(user_id, feature_key, period_start, period_end)` | Real-time quota evaluation (`GET /ai/usage`, `GET /billing/usage`, `BR-09`) |
| `ai_requests` | `idx_ai_requests_user_created` | `(user_id, created_at)` | User AI activity history |
| `ai_requests` | `idx_ai_requests_status_created` | `(status, created_at)` | `GET /admin/ai-logs` failure monitoring & latency percentiles |
| `ai_conversations` | `idx_ai_conversations_user_updated` | `(user_id, updated_at)` | Recent AI Study Assistant conversation sidebar |
| `ai_messages` | `idx_ai_messages_conversation_created` | `(conversation_id, created_at)` | Chronological thread loading (`GET /ai/assistant/conversations/:id`) |
| `ai_recommendations` | `idx_ai_recommendations_user_status` | `(user_id, status, created_at)` | Pending recommendation lookup on Dashboard |
| `admin_audit_logs` | `idx_admin_audit_logs_admin_created` | `(admin_user_id, created_at)` | Admin Audit Log filtering by actor & timestamp |
| `admin_audit_logs` | `idx_admin_audit_logs_target` | `(target_type, target_id)` | Admin User Detail & entity-specific audit history |
| `support_requests` | `idx_support_requests_status_created` | `(status, created_at)` | Admin Support Requests triage queue |

---

## 3. Query Performance Verification Guidance

Once sample/test data is populated in a non-production database, validate hot queries with `EXPLAIN ANALYZE` (MySQL 8.0.18+) to confirm `type = ref` or `range` and zero full-table scans (`type = ALL`) on `tasks`, `study_sessions`, `notifications`, and `usage_records`.
