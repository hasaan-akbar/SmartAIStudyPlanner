# Data Dictionary (Core Columns & Constraints)

All timestamps are stored in **UTC** using `DATETIME(3)` or `TIMESTAMP`. All tables use `InnoDB` and `utf8mb4_unicode_ci`.

## 1. Identity & Security

### `users`
| Column | Type | Nullable | Default | Constraints / Notes |
|---|---|---|---|---|
| `id` | `BIGINT UNSIGNED` | No | `AUTO_INCREMENT` | Primary Key |
| `name` | `VARCHAR(100)` | No | — | Display name (2-100 chars) |
| `email` | `VARCHAR(255)` | No | — | `UNIQUE`, normalized lowercase |
| `password_hash` | `VARCHAR(255)` | No | — | Adaptive bcrypt hash (cost >= 12); never returned in API |
| `role` | `ENUM('STUDENT','ADMIN')` | No | `'STUDENT'` | Hardcoded `'STUDENT'` on public registration |
| `email_verified_at` | `DATETIME(3)` | Yes | `NULL` | Populated upon single-use verification token redemption |
| `account_status` | `ENUM(...)` | No | `'PENDING_VERIFICATION'` | `ACTIVE`, `PENDING_VERIFICATION`, `SUSPENDED`, `DELETION_PENDING`, `DELETED` |
| `timezone` | `VARCHAR(64)` | No | `'UTC'` | Valid IANA timezone identifier (`BR-02`) |

### `user_profiles`
| Column | Type | Nullable | Default | Notes |
|---|---|---|---|---|
| `user_id` | `BIGINT UNSIGNED` | No | — | PK & FK -> `users.id` |
| `education_level` | `VARCHAR(40)` | Yes | `NULL` | `undergraduate`, `graduate`, `doctoral`, `other` |
| `institution` | `VARCHAR(120)` | Yes | `NULL` | School/university name |
| `program` | `VARCHAR(120)` | Yes | `NULL` | Major/degree program |
| `semester` | `VARCHAR(60)` | Yes | `NULL` | Current academic term |
| `daily_study_goal_minutes` | `SMALLINT UNSIGNED` | No | `180` | Daily study capacity target |
| `preferred_session_minutes` | `SMALLINT UNSIGNED` | No | `60` | 25 / 45 / 60 / 90 / 120 |
| `default_horizon_days` | `SMALLINT UNSIGNED` | No | `14` | 7 / 14 / 30 |
| `scheduling_priority` | `ENUM(...)` | No | `'balanced'` | `exam-first`, `deadline-first`, `difficulty-first`, `balanced` |
| `onboarding_completed_at` | `DATETIME(3)` | Yes | `NULL` | Drives explicit boolean `onboardingCompleted` in API responses |

## 2. Academic Planning Entities

### `subjects`
- `id` (`BIGINT UNSIGNED` PK), `user_id` (FK), `name` (`VARCHAR(120)`), `code` (`VARCHAR(32)`), `difficulty` (`ENUM('standard','challenging','intensive')`), `target_minutes` (`SMALLINT UNSIGNED`), `color` (`VARCHAR(32)`), `description` (`VARCHAR(240)`), `status` (`ENUM('active','archived')`), `archived_at` (`DATETIME(3)`).

### `tasks` & `task_subtasks`
- `tasks`: `id` PK, `user_id` FK, `subject_id` FK nullable, `title` (`VARCHAR(160)`), `description` (`VARCHAR(500)`), `due_at` (`DATETIME(3)`), `priority` (`ENUM('low','medium','high')`), `estimated_minutes` (`SMALLINT UNSIGNED`), `status` (`ENUM('pending','in_progress','completed')`), `completed_at` (`DATETIME(3)`). Overdue status is computed dynamically against UTC clock without mutating `status` (`FR-TASK-04`).
- `task_subtasks`: `id` PK, `task_id` FK, `title` (`VARCHAR(140)`), `is_completed` (`TINYINT(1)`), `sort_order` (`SMALLINT UNSIGNED`).

### `exams`
- `id` PK, `user_id` FK, `subject_id` FK (`ON DELETE RESTRICT`), `title` (`VARCHAR(160)`), `starts_at` (`DATETIME(3)`), `importance` (`VARCHAR(40)`), `location` (`VARCHAR(120)`), `notes` (`VARCHAR(500)`), `syllabus_topics_json` (`JSON`).

### `availability_rules` & `availability_exceptions`
- `availability_rules`: `weekday` (`TINYINT UNSIGNED` 0-6), `start_time` (`TIME`), `end_time` (`TIME`, CHECK `start_time < end_time`), `max_study_minutes`, `is_active`.
- `availability_exceptions`: `starts_at`, `ends_at` (CHECK `starts_at < ends_at`), `exception_type` (`UNAVAILABLE`/`MODIFIED`), `notes`.

### `study_plans` & `study_sessions`
- `study_plans`: `id` PK, `user_id` FK, `title`, `status` (`draft`/`active`/`archived`), `generation_source` (`ai`/`deterministic`/`manual`), `version_no` (`INT UNSIGNED`), `planning_start_date`, `planning_end_date`, `metadata_json` (`JSON`).
- `study_sessions`: `id` PK, `plan_id` FK nullable (`ON DELETE SET NULL`), `user_id` FK, `subject_id` FK nullable, `task_id` FK nullable, `starts_at`, `ends_at` (CHECK `starts_at < ends_at`), `planned_minutes`, `actual_minutes`, `status` (`scheduled`/`in_progress`/`paused`/`completed`/`skipped`), `notes`.

## 3. Billing, AI Telemetry & Governance

### `subscription_plans`, `feature_entitlements`, `subscriptions`
- `subscription_plans.price`: `DECIMAL(10, 2)` (SRS §11.1 monetary rule).
- `feature_entitlements`: `UNIQUE (plan_id, feature_key)`, nullable `quota_limit` (`NULL` = unlimited/expanded).
- `subscriptions.status`: 8-state enum matching SRS §8.2 (`FREE`, `PENDING`, `ACTIVE`, `PAST_DUE`, `CANCELLED`, `EXPIRED`, `SUSPENDED`, `REFUNDED`).

### `payments`, `invoices`, `payment_webhook_events`
- `payments`: `UNIQUE (provider, provider_transaction_id)`, `amount DECIMAL(10, 2)`. Zero card/CVV columns.
- `invoices`: `UNIQUE (invoice_number)`, `amount DECIMAL(10, 2)`.
- `payment_webhook_events`: `UNIQUE (provider, event_id)` for idempotent webhook ingestion (`BR-13`).

### `ai_requests`, `usage_records`, `admin_audit_logs`
- `ai_requests`: `provider`, `model`, `status`, `token_usage`, `latency_ms`, `error_category` (no sensitive prompt PII).
- `usage_records`: `user_id`, `feature_key`, `quantity`, `period_start`, `period_end`.
- `admin_audit_logs`: `admin_user_id` (`ON DELETE RESTRICT`), `action`, `target_type`, `target_id`, `reason` (`VARCHAR(300)` NOT NULL), `metadata_json`, `created_at`.
