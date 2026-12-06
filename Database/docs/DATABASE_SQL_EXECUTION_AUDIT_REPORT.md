# Smart AI Study Planner V2 — Database SQL Execution Audit Report

**Audit Date:** 2026-12-04  
**Audit Scope:** Complete READ-ONLY inspection of `SmartAIStudyPlanner/Database/` (75 total files: 59 `.sql` files, 13 `.md` documentation files, 3 `.gitkeep` placeholders)  
**Target MySQL Database:** `smart_ai_study_planner_v2` (pre-created with `utf8mb4` / `utf8mb4_unicode_ci`)  
**Target Engine:** MySQL 8.0+ (`InnoDB`) executed via MySQL Workbench  
**Audit Mode:** Strictly READ-ONLY (zero SQL executed, zero database connections, zero existing files modified)

---

## 1. Executive Summary

A full line-by-line inspection of all **59 `.sql` files** and **13 documentation files** inside `Database/` revealed three overlapping schema sources, two overlapping seed suites, hardcoded legacy database names (`smart_ai_study_planner` instead of `smart_ai_study_planner_v2`), and widespread documentation drift.

### Key Audit Verdict

1. **Selected Single Authoritative Strategy: Sequential Migration-Based Initialization (`Database/migrations/001` through `029`).**
   - `Database/migrations/001`–`029` is the **only complete, up-to-date schema source** matching all 16 implemented backend modules (**37 base tables**, **2 views**, **348 columns**, **42 foreign keys**, **23 unique keys**, **42 secondary indexes**, **5 `CHECK` constraints**).
   - **None** of the 29 migration files contain `CREATE DATABASE` or `USE` statements, so selecting `USE smart_ai_study_planner_v2;` once in MySQL Workbench guarantees every object is created inside `smart_ai_study_planner_v2`.
2. **Do NOT Execute `Database/schema/schema.sql` or `Database/schema/sql/001`–`019`:**
   - **Wrong Database Target:** Both `schema/schema.sql` (lines 12–16) and `schema/sql/001_create_database.sql` (lines 5–9) hardcode `CREATE DATABASE IF NOT EXISTS smart_ai_study_planner;` and `USE smart_ai_study_planner;`. Running either file in MySQL Workbench will silently switch your session away from `smart_ai_study_planner_v2` and populate a separate database named `smart_ai_study_planner`.
   - **Outdated Schema:** `schema/schema.sql` is missing **6 migrations** (`020`, `021`, `026`, `027`, `028`, `029`: 15 columns, 5 unique keys, 7 secondary indexes, and 1 foreign key). `schema/sql/001`–`019` is even older (missing 3 tables from `018`, both views from `016`, `chk_topics_mastery_level`, most `ON UPDATE CASCADE` clauses, and migrations `019`–`029`).
   - **Direct Conflict if Mixed:** Executing `schema.sql` and then applying `migrations/001`–`029` will **fail** with MySQL errors `1060` (Duplicate column name) and `1061` (Duplicate key name) on migrations `015`, `017`, `018`, `019`, `022`, `023`, `024`, and `025`.
3. **Seed Deduplication & Security Requirement:**
   - `Database/seeds/001_seed_roles.sql` is an **exact consolidated duplicate** of `seed_roles.sql` + `seed_permissions.sql` + `seed_subscription_plans.sql`. Execute **one** reference set (recommended: `001_seed_roles.sql` for single-step execution, or the 3 standalone files for production-explicit clarity) and skip the redundant counterpart.
   - `002_seed_admin.sql`, `003_seed_subjects.sql`, and `004_seed_sample_data.sql` are **DEVELOPMENT-ONLY** (`NEEDS REVIEW` before running). `002_seed_admin.sql` inserts a non-login placeholder `password_hash` (`REPLACE_WITH_BCRYPT_COST12_HASH_BEFORE_DEV_LOGIN`) that must be replaced locally with a real bcrypt cost-12 hash before dev login works.
4. **Scripts Must NOT Be Run Verbatim Against `smart_ai_study_planner_v2`:**
   - `scripts/create_database.sql` (targets `smart_ai_study_planner`; target DB already exists) — **SKIP**.
   - `scripts/reset_development_database.sql` (**DESTRUCTIVE** `DROP DATABASE IF EXISTS smart_ai_study_planner;`) — **DO NOT EXECUTE**.
   - `scripts/verify_schema.sql` (hardcodes `USE smart_ai_study_planner;` and checks outdated count `34 base tables`) — **SKIP AS-IS**; use the tailored `smart_ai_study_planner_v2` verification queries in Section 14 instead.

---

## 2. Complete SQL File Inventory

`Database/` contains **75 files total**: **59 `.sql` files**, **13 `.md` files**, and **3 `.gitkeep` files** (`backups/.gitkeep`, `migrations/.gitkeep`, `schema/erd/.gitkeep`).

### 2.1 Consolidated Schema (`Database/schema/`) — 1 SQL File

| File | Lines | Category | DDL / DML Actions | Hardcoded DB? | Audit Verdict |
|---|---:|---|---|---|---|
| `schema/schema.sql` | 749 | Consolidated initial schema | `CREATE DATABASE`, `USE`, 37 `CREATE TABLE`, 32 `CREATE INDEX`, 2 `CREATE OR REPLACE VIEW` | **YES** (`smart_ai_study_planner`) | **SKIP** — Outdated (missing migrations `020`, `021`, `026`–`029`) & wrong DB name |

### 2.2 Modular Schema (`Database/schema/sql/`) — 19 SQL Files

| File | Lines | Category | Objects Created | Hardcoded DB? | Audit Verdict |
|---|---:|---|---|---|---|
| `schema/sql/001_create_database.sql` | 18 | DB init + tracking | `CREATE DATABASE`, `USE`, `schema_migrations` (`checksum VARCHAR(64)`) | **YES** (`smart_ai_study_planner`) | **SKIP** — Wrong DB name & outdated set |
| `schema/sql/002_create_users.sql` | 84 | Initial schema | `roles`, `permissions`, `role_permissions`, `users`, `user_sessions`, `email_verification_tokens`, `password_reset_tokens` | No | **SKIP** — Alternative schema; omits `ON UPDATE CASCADE` |
| `schema/sql/003_create_academic_profiles.sql` | 33 | Initial schema | `user_profiles` (partially patched with `017`/`018`/`022` cols) | No | **SKIP** — Alternative schema; omits `ON UPDATE CASCADE` |
| `schema/sql/004_create_subjects.sql` | 19 | Initial schema | `subjects` (missing `uq_subjects_user_name/code`) | No | **SKIP** — Alternative outdated schema |
| `schema/sql/005_create_topics.sql` | 15 | Initial schema | `topics` (missing `chk_topics_mastery_level`) | No | **SKIP** — Alternative outdated schema |
| `schema/sql/006_create_tasks.sql` | 20 | Initial schema | `tasks` | No | **SKIP** — Alternative outdated schema |
| `schema/sql/007_create_subtasks.sql` | 14 | Initial schema | `task_subtasks` | No | **SKIP** — Alternative outdated schema |
| `schema/sql/008_create_exams.sql` | 19 | Initial schema | `exams` | No | **SKIP** — Alternative outdated schema |
| `schema/sql/009_create_availability.sql` | 31 | Initial schema | `availability_rules`, `availability_exceptions` (3 `CHECK`s) | No | **SKIP** — Alternative outdated schema |
| `schema/sql/010_create_study_plans.sql` | 19 | Initial schema | `study_plans` (missing `idempotency_key`) | No | **SKIP** — Alternative outdated schema |
| `schema/sql/011_create_study_sessions.sql` | 25 | Initial schema | `study_sessions` (missing focus tracking & `idempotency_key`) | No | **SKIP** — Alternative outdated schema |
| `schema/sql/012_create_calendar_events.sql` | 21 | Initial schema | `calendar_events` (`CHECK starts_at <= ends_at`) | No | **SKIP** — Alternative outdated schema |
| `schema/sql/013_create_notifications.sql` | 17 | Initial schema | `notifications` (missing `dedupe_key`, `action_label`, `archived_at`) | No | **SKIP** — Alternative outdated schema |
| `schema/sql/014_create_subscription_plans.sql` | 30 | Initial schema | `subscription_plans`, `feature_entitlements` | No | **SKIP** — Alternative outdated schema |
| `schema/sql/015_create_user_subscriptions.sql` | 20 | Initial schema | `subscriptions` (missing `027` columns) | No | **SKIP** — Alternative outdated schema |
| `schema/sql/016_create_payments.sql` | 47 | Initial schema | `payments`, `invoices`, `payment_webhook_events` (missing `027` columns & FK) | No | **SKIP** — Alternative outdated schema |
| `schema/sql/017_create_ai_usage.sql` | 70 | Initial schema | `ai_requests`, `usage_records`, `ai_conversations`, `ai_recommendations`, `ai_messages` | No | **SKIP** — Alternative outdated schema |
| `schema/sql/018_create_audit_logs.sql` | 42 | Initial schema | `admin_audit_logs`, `support_requests`, `system_settings` (missing `028`/`029` cols) | No | **SKIP** — Alternative outdated schema |
| `schema/sql/019_create_indexes_and_constraints.sql` | 46 | Initial indexes | 29 secondary `CREATE INDEX` statements (missing 13 later indexes & both views) | No | **SKIP** — Alternative outdated schema |

### 2.3 Incremental Migrations (`Database/migrations/`) — 29 SQL Files

All 29 files (`001`–`029`) are **database-name agnostic** (zero `CREATE DATABASE`, zero `USE`, zero triggers) and together build the complete, authoritative 37-table + 2-view production schema. See **Section 5** for the complete migration-by-migration table.

### 2.4 Utility Scripts (`Database/scripts/`) — 3 SQL Files

| File | Lines | Category | Actions | Hardcoded DB? | Audit Verdict |
|---|---:|---|---|---|---|
| `scripts/create_database.sql` | 14 | DB creation | `CREATE DATABASE IF NOT EXISTS smart_ai_study_planner` | **YES** (`smart_ai_study_planner`) | **SKIP** — DB already exists with name `smart_ai_study_planner_v2` |
| `scripts/reset_development_database.sql` | 25 | Destructive reset | `DROP DATABASE IF EXISTS smart_ai_study_planner; CREATE DATABASE ...` | **YES** (`smart_ai_study_planner`) | **DO NOT EXECUTE** — Destructive |
| `scripts/verify_schema.sql` | 62 | Verification | 7 read-only `SELECT` queries against `INFORMATION_SCHEMA` & `schema_migrations` | **YES** (`USE smart_ai_study_planner;`) | **SKIP AS-IS / NEEDS REVIEW** — Hardcodes wrong DB & expects `34` tables |

### 2.5 Seed Files (`Database/seeds/`) — 7 SQL Files

| File | Lines | Category | Target Tables | Idempotent? | Hardcoded DB? | Audit Verdict |
|---|---:|---|---|---|---|---|
| `seeds/001_seed_roles.sql` | 106 | Reference seed (consolidated) | `roles`, `permissions`, `role_permissions`, `subscription_plans`, `feature_entitlements` | Yes (`ON DUPLICATE KEY UPDATE` / `INSERT IGNORE`) | No | **EXECUTE** (Recommended single reference seed) |
| `seeds/seed_roles.sql` | 11 | Reference seed (modular) | `roles` | Yes | No | **SKIP** (Exact subset duplicate of `001_seed_roles.sql`) |
| `seeds/seed_permissions.sql` | 46 | Reference seed (modular) | `permissions`, `role_permissions` | Yes | No | **SKIP** (Exact subset duplicate of `001_seed_roles.sql`) |
| `seeds/seed_subscription_plans.sql` | 55 | Reference seed (modular) | `subscription_plans`, `feature_entitlements` | Yes | No | **SKIP** (Exact subset duplicate of `001_seed_roles.sql`) |
| `seeds/002_seed_admin.sql` | 74 | Dev-only seed | `users`, `user_profiles`, `subscriptions` | Yes (`ON DUPLICATE KEY UPDATE` / `NOT EXISTS`) | No | **NEEDS REVIEW** (Dev/local only — placeholder bcrypt hash; NEVER prod) |
| `seeds/003_seed_subjects.sql` | 39 | Dev-only seed | `subjects`, `topics` | Yes (`NOT EXISTS`) | No | **NEEDS REVIEW** (Dev/local only — depends on `002`; NEVER prod) |
| `seeds/004_seed_sample_data.sql` | 165 | Dev-only seed | `tasks`, `task_subtasks`, `exams`, `availability_rules`, `study_plans`, `study_sessions`, `notifications`, `system_settings` | Yes (`NOT EXISTS` / `ON DUPLICATE KEY UPDATE`) | No | **NEEDS REVIEW** (Dev/local only — depends on `001`–`003`; NEVER prod) |

### 2.6 Documentation & Placeholder Files (16 Files — Non-Executable)

- `Database/README.md`, `Database/seeds/README.md`, `Database/schema/erd/entity_relationship_diagram.md`
- `Database/docs/`: `DATABASE_SETUP_GUIDE.md`, `DATABASE_MIGRATION_GUIDE.md`, `DATABASE_SCHEMA_DOCUMENTATION.md`, `DATABASE_SEEDING_GUIDE.md`, `DATABASE_INDEXING_STRATEGY.md`, `ENTITY_RELATIONSHIP_DOCUMENTATION.md`, `database-design.md`, `table-descriptions.md`, `relationships.md`, `data-dictionary.md`
- Placeholders: `Database/backups/.gitkeep`, `Database/migrations/.gitkeep`, `Database/schema/erd/.gitkeep`

---

## 3. Initial Schema Analysis

Three separate DDL artifacts coexist inside `Database/`:

1. **`Database/schema/schema.sql` (Consolidated Snapshot — Partially Stale):**
   - Intended as a single-file bootstrap mirror of the migrations.
   - Its header comment (line 9) claims parity with `migrations/001..016`, but its actual body was manually updated through **`025`** — **except** migrations `020` and `021` were accidentally omitted, and migrations `026`, `027`, `028`, `029` were never merged into it.
   - Contains hardcoded `CREATE DATABASE IF NOT EXISTS smart_ai_study_planner;` and `USE smart_ai_study_planner;`.
   - Creates `schema_migrations`, 36 domain tables, 2 views, 35 secondary indexes, 18 unique keys, and 41 foreign keys.

2. **`Database/schema/sql/001`–`019` (Modular Initial Reference — Outdated):**
   - Intended as a domain-split alternative to `schema.sql` at the original v1 baseline (`001`–`015`).
   - Only `003_create_academic_profiles.sql` was later patched with `user_profiles` columns from `017`/`018`/`022`; the remaining 18 files were never updated.
   - Missing **3 entire tables** (`user_integrations`, `data_export_requests`, `account_deletion_requests`), **both views** (`v_user_subject_study_summary`, `v_user_task_status_summary`), **1 `CHECK` constraint** (`chk_topics_mastery_level`), **`ON UPDATE CASCADE`** on 15 of 19 files, and all columns/constraints/indexes from migrations `019`–`029`.
   - `001_create_database.sql` hardcodes `CREATE DATABASE IF NOT EXISTS smart_ai_study_planner;` and `USE smart_ai_study_planner;` and defines `schema_migrations.checksum` as `VARCHAR(64)` rather than `CHAR(64)`.

3. **`Database/migrations/001`–`029` (Incremental Migration Chain — Complete & Authoritative):**
   - Represents the **newest, complete, production-aligned schema** required by all 16 backend modules (`Server/src/modules/*`).
   - Contains **zero** hardcoded database names (`CREATE DATABASE` / `USE`).
   - Defines all **37 base tables**, **2 views**, **348 columns**, **42 foreign keys** (every FK has explicit `ON DELETE` and `ON UPDATE CASCADE`), **23 unique keys**, **42 secondary indexes**, and **5 `CHECK` constraints**.
   - **Zero triggers, stored procedures, or events** exist in any SQL file.

---

## 4. Consolidated Schema vs Individual Schema Comparison

| Metric / Object | `schema/sql/001`–`019` | `schema/schema.sql` | `migrations/001`–`029` | Winner |
|---|---:|---:|---:|---|
| **Base Tables** | 34 | 37 | **37** | `migrations` (tied w/ `schema.sql`) |
| **Read-Only Views** | 0 | 2 | **2** | `migrations` (tied w/ `schema.sql`) |
| **Total Columns** | 299 | 333 | **348** | **`migrations`** (+15 over `schema.sql`) |
| **Unique Constraints** | 12 | 18 | **23** | **`migrations`** (+5 over `schema.sql`) |
| **Secondary Indexes** | 29 | 35 | **42** | **`migrations`** (+7 over `schema.sql`) |
| **Foreign Keys** | 38 (mixed `ON UPDATE`) | 41 (`ON UPDATE CASCADE`) | **42** (`ON UPDATE CASCADE`) | **`migrations`** (+1 FK `fk_invoices_payment`) |
| **CHECK Constraints** | 4 (missing `topics`) | 5 | **5** | `migrations` (tied w/ `schema.sql`) |
| **Hardcoded `USE smart_ai_study_planner`** | **YES** (`001`) | **YES** (line 16) | **NO (Safe for `_v2`)** | **`migrations`** |
| **Matches Backend Modules 01–16** | No (breaks Modules 03–16) | No (breaks Modules 13–16) | **YES (100%)** | **`migrations`** |

### Exact Objects Present in `migrations/001`–`029` That Are Missing from `schema/schema.sql`

| Source Migration | Table | Missing Objects in `schema/schema.sql` | Backend Impact if Missing |
|---|---|---|---|
| `020` | `tasks` | Indexes `idx_tasks_user_subject_status`, `idx_tasks_user_priority_due` | Slower task list filtering & sorting |
| `021` | `exams` | Indexes `idx_exams_user_subject_starts`, `idx_exams_user_importance_starts` | Slower exam date-range queries |
| `026` | `notifications` | Columns `dedupe_key`, `action_label`, `archived_at`; Unique `uq_notifications_user_dedupe`; Indexes `idx_notifications_user_active_created`, `idx_notifications_user_type_created` | **Runtime SQL errors** in Module 13 (`notifications`) and Dashboard unread counts (`archived_at IS NULL`) |
| `027` | `subscriptions`, `payments`, `invoices` | `subscriptions.(provider_customer_id, cancellation_reason, cancellation_feedback)`; `payments.(checkout_session_id, idempotency_key, failure_reason, card_brand, card_last4)` + Uniques `uq_payments_checkout_session`, `uq_payments_idempotency`; `invoices.payment_id` + Unique `uq_invoices_payment_id` + FK `fk_invoices_payment` | **Runtime SQL errors** in Module 14 (`subscriptions` & `payments`) |
| `028` | `support_requests` | Columns `internal_note`, `triage_notes_json` | **Runtime SQL errors** in Module 15 (`admin` support triage) |
| `029` | `support_requests` | Column `idempotency_key`; Unique `uq_support_requests_idempotency`; Index `idx_support_requests_user_created` | **Runtime SQL errors** in Module 16 (`support` submission & user ticket listing) |

### Additional Objects Missing from `schema/sql/001`–`019` (Beyond the Above)

- **Missing Tables (3):** `user_integrations`, `data_export_requests`, `account_deletion_requests` (from `018`).
- **Missing Views (2):** `v_user_subject_study_summary`, `v_user_task_status_summary` (from `016`).
- **Missing Columns (6):** `study_plans.idempotency_key` (`023`), `study_sessions.(actual_started_at, actual_ended_at, segment_started_at, accumulated_seconds, idempotency_key)` (`024`).
- **Missing Unique Keys (4):** `subjects.(uq_subjects_user_name, uq_subjects_user_code)` (`019`), `study_plans.uq_study_plans_user_idempotency` (`023`), `study_sessions.uq_study_sessions_user_idempotency` (`024`).
- **Missing Secondary Indexes (4):** `study_sessions.(idx_study_sessions_user_active, idx_study_sessions_user_range)` (`024`/`025`), `calendar_events.(idx_calendar_events_user_range, idx_calendar_events_user_type_starts)` (`025`).
- **Missing Constraints & Minor Type Drift:** `chk_topics_mastery_level` omitted in `005_create_topics.sql`; `schema_migrations.checksum` is `VARCHAR(64)` instead of `CHAR(64)`; `ON UPDATE CASCADE` omitted on FKs outside `017_create_ai_usage.sql`.

---

## 5. Migration-by-Migration Analysis (001–029)

Every migration below was inspected in full. **None** contain `CREATE DATABASE` or `USE`. All are **safe to execute once in strict numeric order (`001` → `029`)** on a fresh `smart_ai_study_planner_v2` database.

> **Re-runnability Legend:**
> - **Idempotent:** Uses `CREATE TABLE IF NOT EXISTS` or `CREATE OR REPLACE VIEW` (safe if accidentally re-run).
> - **Run Once Only:** Uses `CREATE INDEX` or `ALTER TABLE ... ADD COLUMN / ADD KEY / ADD CONSTRAINT` (MySQL 8.0 has no `IF NOT EXISTS` clause here — re-running will fail with Error `1060` or `1061`).

| # | Exact Filename | Tables Created / Altered | Columns Added / Modified | Indexes, Uniques & CHECKs | FK Dependencies | Required Prior Migrations | Fresh DB Safety & Re-run Behavior |
|---|---|---|---|---|---|---|---|
| `001` | `001_create_users_and_rbac.sql` | **Creates (8):** `schema_migrations`, `roles`, `permissions`, `role_permissions`, `users`, `user_sessions`, `email_verification_tokens`, `password_reset_tokens` | Initial table columns | 7 `UNIQUE` keys (`filename`, `roles.code`, `permissions.code`, `users.email`, 3x `token_hash`) | Internal to `001`: `role_permissions`→`roles`,`permissions`; tokens/sessions→`users` | None | Safe on fresh DB; **Idempotent** |
| `002` | `002_create_user_profiles.sql` | **Creates (1):** `user_profiles` | Initial 16 columns (PK = `user_id`) | PK(`user_id`) | `user_profiles.user_id` → `users.id` (`CASCADE`) | `001` | Safe on fresh DB; **Idempotent** |
| `003` | `003_create_subjects_and_topics.sql` | **Creates (2):** `subjects`, `topics` | Initial columns | `CHECK chk_topics_mastery_level` (`0..100`) | `subjects.user_id`→`users.id`; `topics.subject_id`→`subjects.id` | `001` | Safe on fresh DB; **Idempotent** |
| `004` | `004_create_tasks_and_subtasks.sql` | **Creates (2):** `tasks`, `task_subtasks` | Initial columns | PKs only | `tasks.user_id`→`users.id`; `tasks.subject_id`→`subjects.id` (`SET NULL`); `task_subtasks.task_id`→`tasks.id` | `001`, `003` | Safe on fresh DB; **Idempotent** |
| `005` | `005_create_exams.sql` | **Creates (1):** `exams` | Initial columns | PK only | `exams.user_id`→`users.id`; `exams.subject_id`→`subjects.id` (`RESTRICT`) | `001`, `003` | Safe on fresh DB; **Idempotent** |
| `006` | `006_create_availability.sql` | **Creates (2):** `availability_rules`, `availability_exceptions` | Initial columns | 3 `CHECK`s (`weekday 0..6`, `start_time < end_time`, `starts_at < ends_at`) | Both `user_id`→`users.id` (`CASCADE`) | `001` | Safe on fresh DB; **Idempotent** |
| `007` | `007_create_study_plans.sql` | **Creates (1):** `study_plans` | Initial columns | PK only | `study_plans.user_id`→`users.id` (`CASCADE`) | `001` | Safe on fresh DB; **Idempotent** |
| `008` | `008_create_study_sessions.sql` | **Creates (1):** `study_sessions` | Initial columns | `CHECK chk_study_sessions_time_order` (`starts_at < ends_at`) | `plan_id`→`study_plans.id` (`SET NULL`), `user_id`→`users.id`, `subject_id`→`subjects.id` (`SET NULL`), `task_id`→`tasks.id` (`SET NULL`) | `001`, `003`, `004`, `007` | Safe on fresh DB; **Idempotent** |
| `009` | `009_create_calendar_events.sql` | **Creates (1):** `calendar_events` | Initial columns | `CHECK chk_calendar_events_time_order` (`starts_at <= ends_at`) | `calendar_events.user_id`→`users.id` (`CASCADE`) | `001` | Safe on fresh DB; **Idempotent** |
| `010` | `010_create_notifications.sql` | **Creates (1):** `notifications` | Initial columns | PK only | `notifications.user_id`→`users.id` (`CASCADE`) | `001` | Safe on fresh DB; **Idempotent** |
| `011` | `011_create_subscriptions_and_entitlements.sql` | **Creates (3):** `subscription_plans`, `feature_entitlements`, `subscriptions` | Initial columns (`DECIMAL(10,2)` price) | `uq_subscription_plans_code`, `uq_feature_entitlements_plan_feature` | `feature_entitlements.plan_id`→`subscription_plans.id`; `subscriptions.(user_id, plan_id)`→`users.id`, `subscription_plans.id` (`RESTRICT`) | `001` | Safe on fresh DB; **Idempotent** |
| `012` | `012_create_payments_and_invoices.sql` | **Creates (3):** `payments`, `invoices`, `payment_webhook_events` | Initial columns (`DECIMAL(10,2)` amount) | `uq_payments_provider_tx`, `uq_invoices_number`, `uq_webhook_provider_event` | `payments.subscription_id`→`subscriptions.id` (`RESTRICT`); `invoices.subscription_id`→`subscriptions.id` (`RESTRICT`) | `011` | Safe on fresh DB; **Idempotent** |
| `013` | `013_create_ai_interactions_and_usage.sql` | **Creates (5):** `ai_requests`, `usage_records`, `ai_conversations`, `ai_recommendations`, `ai_messages` | Initial columns | PKs only | All `user_id`→`users.id`; `ai_recommendations.plan_id`→`study_plans.id`; `ai_messages.(conversation_id, recommendation_id)`→`ai_conversations.id`, `ai_recommendations.id` | `001`, `007` | Safe on fresh DB; **Idempotent** |
| `014` | `014_create_admin_audit_and_governance.sql` | **Creates (3):** `admin_audit_logs`, `support_requests`, `system_settings` | Initial columns | PKs only (`setting_key` PK on `system_settings`) | `admin_audit_logs.admin_user_id`→`users.id` (`RESTRICT`); `support_requests.(user_id, assigned_admin_id)`→`users.id` (`SET NULL`); `system_settings.updated_by`→`users.id` (`SET NULL`) | `001` | Safe on fresh DB; **Idempotent** |
| `015` | `015_create_indexes.sql` | **Alters via index (22 tables)** | None | **29** secondary composite/lookup indexes across `001`–`014` tables | None | `001`–`014` | Safe on fresh DB; **Run Once Only** (Error `1061` on re-run) |
| `016` | `016_create_analytics_views.sql` | **Creates (2 views):** `v_user_subject_study_summary`, `v_user_task_status_summary` | N/A (read-only views) | None | Queries `subjects`, `study_sessions`, `tasks` | `003`, `004`, `008` | Safe on fresh DB; **Idempotent** (`CREATE OR REPLACE VIEW`) |
| `017` | `017_add_onboarding_progress_and_goals_to_user_profiles.sql` | **Alters:** `user_profiles` | Adds 7 cols: `weekly_study_goal_hours`, `break_duration_minutes`, `break_reminders_enabled`, `onboarding_started_at`, `onboarding_skipped_at`, `onboarding_current_step`, `onboarding_completed_steps_json` | None | None (`AFTER` clauses reference `002` & intra-statement cols) | `002` | Safe on fresh DB; **Run Once Only** (Error `1060` on re-run) |
| `018` | `018_add_profile_preferences_integrations_and_privacy.sql` | **Alters:** `user_profiles`; **Creates (3):** `user_integrations`, `data_export_requests`, `account_deletion_requests` | Adds 2 cols to `user_profiles`: `subject_study_preferences_json`, `privacy_consents_json` | 2 `UNIQUE` on `user_integrations`; 2 secondary indexes on export/deletion tables | All 3 new tables `user_id`→`users.id` (`CASCADE`, `CASCADE`, `RESTRICT`) | `001`, `002`, `017` | Safe on fresh DB; **Run Once Only** (`ALTER` fails with Error `1060` on re-run) |
| `019` | `019_add_subject_uniqueness_constraints.sql` | **Alters:** `subjects` | None | `UNIQUE uq_subjects_user_name(user_id, name)`, `UNIQUE uq_subjects_user_code(user_id, code)` | None | `003` | Safe on fresh DB; **Run Once Only** (Error `1061` on re-run) |
| `020` | `020_add_task_filter_indexes.sql` | **Alters via index:** `tasks` | None | `idx_tasks_user_subject_status`, `idx_tasks_user_priority_due` | None | `004` | Safe on fresh DB; **Run Once Only** (Error `1061` on re-run) |
| `021` | `021_add_exam_filter_indexes.sql` | **Alters via index:** `exams` | None | `idx_exams_user_subject_starts`, `idx_exams_user_importance_starts` | None | `005` | Safe on fresh DB; **Run Once Only** (Error `1061` on re-run) |
| `022` | `022_add_time_format_to_user_profiles.sql` | **Alters:** `user_profiles` | Adds `time_format ENUM('24h','12h')` `AFTER scheduling_priority` | None | None | `002` | Safe on fresh DB; **Run Once Only** (Error `1060` on re-run) |
| `023` | `023_add_idempotency_key_to_study_plans.sql` | **Alters:** `study_plans` | Adds `idempotency_key VARCHAR(128)` `AFTER version_no` | `UNIQUE uq_study_plans_user_idempotency(user_id, idempotency_key)` | None | `007` | Safe on fresh DB; **Run Once Only** (Error `1060` on re-run) |
| `024` | `024_add_focus_tracking_and_idempotency_to_study_sessions.sql` | **Alters:** `study_sessions` | Adds 5 cols: `actual_started_at`, `actual_ended_at`, `segment_started_at`, `accumulated_seconds`, `idempotency_key` | `UNIQUE uq_study_sessions_user_idempotency`, `idx_study_sessions_user_active` | None | `008` | Safe on fresh DB; **Run Once Only** (Error `1060` on re-run) |
| `025` | `025_add_calendar_range_indexes.sql` | **Alters via index:** `study_sessions`, `calendar_events` | None | `idx_study_sessions_user_range`, `idx_calendar_events_user_range`, `idx_calendar_events_user_type_starts` | None | `008`, `009` | Safe on fresh DB; **Run Once Only** (Error `1061` on re-run) |
| `026` | `026_add_dedupe_key_and_archive_to_notifications.sql` | **Alters:** `notifications` | Adds 3 cols: `dedupe_key`, `action_label`, `archived_at` | `UNIQUE uq_notifications_user_dedupe`, `idx_notifications_user_active_created`, `idx_notifications_user_type_created` | None | `010`, `015` | Safe on fresh DB; **Run Once Only** (Error `1060` on re-run) |
| `027` | `027_add_checkout_tracking_and_invoice_payment_link.sql` | **Alters:** `subscriptions`, `payments`, `invoices` | Adds 9 cols: `subscriptions.(provider_customer_id, cancellation_reason, cancellation_feedback)`; `payments.(checkout_session_id, idempotency_key, failure_reason, card_brand, card_last4)`; `invoices.payment_id` | 3 `UNIQUE`s: `uq_payments_checkout_session`, `uq_payments_idempotency`, `uq_invoices_payment_id` | `fk_invoices_payment`: `invoices.payment_id` → `payments.id` (`ON DELETE SET NULL ON UPDATE CASCADE`) | `011`, `012` | Safe on fresh DB; **Run Once Only** (Error `1060` on re-run) |
| `028` | `028_add_triage_notes_to_support_requests.sql` | **Alters:** `support_requests` | Adds 2 cols: `internal_note VARCHAR(1000)`, `triage_notes_json JSON` | None | None | `014` | Safe on fresh DB; **Run Once Only** (Error `1060` on re-run) |
| `029` | `029_add_idempotency_key_to_support_requests.sql` | **Alters:** `support_requests` | Adds `idempotency_key VARCHAR(128)` `AFTER user_id` | `UNIQUE uq_support_requests_idempotency`, `idx_support_requests_user_created` | None | `014`, `028` | Safe on fresh DB; **Run Once Only** (Error `1060` on re-run) |

**Exact Verified Order:** `001` → `002` → `003` → `004` → `005` → `006` → `007` → `008` → `009` → `010` → `011` → `012` → `013` → `014` → `015` → `016` → `017` → `018` → `019` → `020` → `021` → `022` → `023` → `024` → `025` → `026` → `027` → `028` → `029`. Zero circular dependencies exist.

---

## 6. Foreign-Key and Dependency Analysis

Across `migrations/001`–`029`, there are **42 foreign keys** (every single one enforces `ON UPDATE CASCADE`):

### 6.1 Topological Dependency Layers

1. **Layer 0 (Root Independent Tables — no parent FKs):** `schema_migrations`, `roles`, `permissions`, `users` (`001`); `subscription_plans` (`011`); `payment_webhook_events` (`012`).
2. **Layer 1 (Depend on Layer 0):**
   - `role_permissions` → `roles`, `permissions` (`001`)
   - `user_sessions`, `email_verification_tokens`, `password_reset_tokens` → `users` (`001`)
   - `user_profiles` (`002`), `subjects` (`003`), `availability_rules`/`availability_exceptions` (`006`), `study_plans` (`007`), `calendar_events` (`009`), `notifications` (`010`), `ai_requests`/`usage_records`/`ai_conversations` (`013`), `admin_audit_logs`/`support_requests`/`system_settings` (`014`), `user_integrations`/`data_export_requests`/`account_deletion_requests` (`018`) → `users`
   - `feature_entitlements` → `subscription_plans` (`011`)
   - `subscriptions` → `users`, `subscription_plans` (`011`)
3. **Layer 2 (Depend on Layer 1):**
   - `topics` → `subjects` (`003`)
   - `tasks` → `users`, `subjects` (`004`)
   - `exams` → `users`, `subjects` (`005`)
   - `payments`, `invoices` → `subscriptions` (`012`)
   - `ai_recommendations` → `users`, `study_plans` (`013`)
4. **Layer 3 (Depend on Layer 2):**
   - `task_subtasks` → `tasks` (`004`)
   - `study_sessions` → `study_plans`, `users`, `subjects`, `tasks` (`008`)
   - `ai_messages` → `ai_conversations`, `ai_recommendations` (`013`)
   - `invoices.payment_id` → `payments.id` (`027`)

### 6.2 Deletion Policy Summary (42 Foreign Keys)

- **`ON DELETE RESTRICT` (7 FKs):** `exams.subject_id`, `subscriptions.user_id`, `subscriptions.plan_id`, `payments.subscription_id`, `invoices.subscription_id`, `admin_audit_logs.admin_user_id`, `account_deletion_requests.user_id` — protects billing/audit/exam/deletion-request records from silent cascade loss.
- **`ON DELETE SET NULL` (10 FKs):** `tasks.subject_id`, `study_sessions.(plan_id, subject_id, task_id)`, `ai_recommendations.plan_id`, `ai_messages.recommendation_id`, `support_requests.(user_id, assigned_admin_id)`, `system_settings.updated_by`, `invoices.payment_id` (`027`).
- **`ON DELETE CASCADE` (25 FKs):** All auth tokens/sessions, 1:1 `user_profiles`, `role_permissions`, `subjects`/`topics`, `task_subtasks`, availability, plans, calendar, notifications, `feature_entitlements`, AI telemetry/usage/conversations/messages, `user_integrations`, `data_export_requests`.

---

## 7. Seed Files Analysis

All 7 SQL files in `Database/seeds/` contain **zero `USE` statements** and are **idempotent** (safe to re-run):

### 7.1 Mandatory Reference Seeds (Two Equivalent, Overlapping Options)

| Option | Files | Exact Rows Seeded |
|---|---|---|
| **Option A (Consolidated — Recommended for Workbench)** | `001_seed_roles.sql` | 2 `roles` (`STUDENT`, `ADMIN`), 25 `permissions` (14 learner + 11 admin), 25 `role_permissions` mappings, 3 `subscription_plans` (`free` \$0, `premium_monthly` \$9.00, `premium_annual` \$79.00), 24 `feature_entitlements` (8 features × 3 plans) |
| **Option B (Modular — 3 Standalone Files)** | `seed_roles.sql` → `seed_permissions.sql` → `seed_subscription_plans.sql` | **Byte-for-byte identical dataset** to `001_seed_roles.sql` |

- **Dependency Note:** If choosing Option B, `seed_roles.sql` **must** run before `seed_permissions.sql` because `seed_permissions.sql` joins `roles` to populate `role_permissions`.
- **Overlap Rule:** Execute **Option A OR Option B — not both** (running both won't crash because of `ON DUPLICATE KEY UPDATE`/`INSERT IGNORE`, but it is redundant).

### 7.2 Optional Development-Only Seeds (`002`–`004` — Marked `NEEDS REVIEW`)

| File | Dependencies | What It Inserts | Critical Security & Operational Notes |
|---|---|---|---|
| `002_seed_admin.sql` | `001_seed_roles.sql` (or `seed_subscription_plans.sql`) for `subscriptions` join on `plan.code = 'free'`. *(Note: `users.role` is an `ENUM`, not an FK to `roles`, but RBAC checks expect `roles`/`permissions` seeded first.)* | `dev.admin@example.test` (`ADMIN`), `demo.student@example.test` (`STUDENT`), demo `user_profiles`, demo `FREE` subscription | **DEV-ONLY.** Uses non-login placeholder `password_hash = 'REPLACE_WITH_BCRYPT_COST12_HASH_BEFORE_DEV_LOGIN'`. Rerunning does NOT overwrite `password_hash`. **NEVER run in production.** |
| `003_seed_subjects.sql` | `002_seed_admin.sql` (`demo.student@example.test` must exist) | 3 subjects (`CS-301`, `CS-304`, `CS-312`) + 5 syllabus topics | **DEV-ONLY.** Uses `WHERE NOT EXISTS` guards. If `demo.student@example.test` is absent, inserts 0 rows silently. |
| `004_seed_sample_data.sql` | `001`–`003` (`demo.student@example.test` + 3 subjects must exist) | 3 tasks, 3 subtasks, 2 exams, 5 availability rules, 1 active study plan, 2 study sessions, 1 notification, + **`platform_defaults` in `system_settings`** | **DEV-ONLY.** **Important gap:** There is no standalone `seed_system_settings.sql` for production; `platform_defaults` only exists at lines 152–165 of `004_seed_sample_data.sql`. |

---

## 8. Script Safety Analysis

| Script | Classification | Hardcoded DB | Risk Level | Execution Decision |
|---|---|---|---|---|
| `Database/scripts/create_database.sql` | Database creation utility | `smart_ai_study_planner` | Low (non-destructive, wrong DB name) | **SKIP** — `smart_ai_study_planner_v2` is already created; running this creates a stray `smart_ai_study_planner` schema. |
| `Database/scripts/reset_development_database.sql` | **Destructive reset script** | `smart_ai_study_planner` | **CRITICAL (`DROP DATABASE IF EXISTS`)** | **DO NOT EXECUTE** — Destructive; wipes `smart_ai_study_planner` if present. |
| `Database/scripts/verify_schema.sql` | Read-only verification utility | `USE smart_ai_study_planner;` | Medium (misleading output on wrong DB + stale `34` table count) | **SKIP AS-IS (`NEEDS REVIEW`)** — Hardcodes wrong DB name and outdated table count; use Section 14 queries instead. |

---

## 9. Duplicate and Conflicting SQL Detection

| # | Conflict / Duplication | Exact Locations | Failure / Risk if Executed Improperly |
|---|---|---|---|
| 1 | **Hardcoded legacy DB name (`smart_ai_study_planner`)** | `schema/schema.sql:12-16`, `schema/sql/001_create_database.sql:5-9`, `scripts/create_database.sql:7`, `scripts/reset_development_database.sql:13-19`, `scripts/verify_schema.sql:6` | Silently creates/switches to `smart_ai_study_planner`, leaving `smart_ai_study_planner_v2` empty or verifying the wrong DB. |
| 2 | **Three overlapping schema definitions** | `schema/schema.sql`, `schema/sql/001`–`019`, `migrations/001`–`029` | Running `schema.sql` + `migrations/001`–`029` fails with **Error `1061` (Duplicate key)** on `015`/`019`/`023`/`024`/`025` and **Error `1060` (Duplicate column)** on `017`/`018`/`022`/`023`/`024`. |
| 3 | **Stale `schema/schema.sql` missing 6 migrations** | Missing `020`, `021`, `026`, `027`, `028`, `029` despite claiming parity with `001..016` | Backend Modules 13 (`notifications`), 14 (`billing`), 15 (`admin`), and 16 (`support`) will throw `ER_BAD_FIELD_ERROR` (`1054`) on missing columns. |
| 4 | **Stale `schema/sql/001`–`019` missing 3 tables, 2 views, 1 CHECK, and 11 migrations** | `schema/sql/*` vs `migrations/001`–`029` | Backend Modules 03–16 fail on missing tables/columns/views. |
| 5 | **Duplicate reference seed sets** | `seeds/001_seed_roles.sql` vs `seeds/seed_roles.sql` + `seeds/seed_permissions.sql` + `seeds/seed_subscription_plans.sql` | Redundant execution (idempotent, so non-fatal, but pick one set cleanly). |
| 6 | **Non-idempotent `ALTER TABLE` / `CREATE INDEX` migrations** | `migrations/015`, `migrations/017`–`029` | Re-running any of these files on an already-migrated DB fails with Error `1060` or `1061`. |
| 7 | **`system_settings` seed buried in dev sample script** | `seeds/004_seed_sample_data.sql:152-165` | Production deployments that properly skip `002`–`004` will have an empty `system_settings` table unless defaults are seeded or initialized via admin settings. |
| 8 | **MySQL 8.0.20+ `VALUES()` deprecation warning in seeds** | `001_seed_roles.sql`, `002_seed_admin.sql`, `004_seed_sample_data.sql`, `seed_*.sql` | Emits non-fatal Warning `1287` (`'VALUES function' is deprecated`) on MySQL 8.0.20+; execution still succeeds. |

---

## 10. Documentation Consistency Analysis

| Documentation File | Documented State | Actual SQL State | Discrepancies Found |
|---|---|---|---|
| `Database/README.md` | 34 tables, 2 views, 29 indexes, `001`–`016`, DB `smart_ai_study_planner` | **37 tables, 2 views, 42 secondary indexes, `001`–`029`** | Outdated by 13 migrations (`017`–`029`), 3 tables, 13 indexes, and DB name. |
| `Database/docs/DATABASE_SETUP_GUIDE.md` | `001`–`016`, 34 tables, `smart_ai_study_planner`, recommends `schema.sql` as equivalent Option B | `001`–`029`, 37 tables; `schema.sql` is NOT equivalent to `001`–`029` | Outdated counts; Option B (`schema.sql`) is now stale and targets wrong DB. |
| `Database/docs/DATABASE_MIGRATION_GUIDE.md` | Lists `001`–`025` | Actual directory has **`001`–`029`** | Missing `026`, `027`, `028`, `029` in sequence table and rollback section; line 66 example still says `017_`; line 84 has list numbering typo (`0. 017:`). |
| `Database/docs/DATABASE_SCHEMA_DOCUMENTATION.md` | 34 tables, 38 FKs, 29 secondary indexes, `001`–`016` | **37 tables, 42 FKs, 42 secondary indexes, `001`–`029`** | Missing `017`–`029` tables, columns, FKs (`fk_invoices_payment`, 3 privacy/integration FKs), and indexes. |
| `Database/docs/DATABASE_SEEDING_GUIDE.md` | References applying after `001`–`016` | Must apply after **`001`–`029`** | Outdated migration range (`016` → `029`). |
| `Database/docs/DATABASE_INDEXING_STRATEGY.md` | 29 secondary indexes, 12 unique keys | **42 secondary indexes, 23 unique keys** | Missing all indexes/uniques from `018`–`029`. |
| `Database/docs/ENTITY_RELATIONSHIP_DOCUMENTATION.md`, `relationships.md`, `table-descriptions.md`, `schema/erd/entity_relationship_diagram.md`, `database-design.md` | 34 tables, 38 FKs, `001`–`016` | **37 tables, 42 FKs, `001`–`029`** | Missing `user_integrations`, `data_export_requests`, `account_deletion_requests`, and `invoices.payment_id` FK. |
| `Database/docs/data-dictionary.md` | Includes `017`, `018`, `019`, `022` | Missing **`023`–`029`** columns | Missing `study_plans.idempotency_key`, `study_sessions` focus tracking cols, `notifications` `026` cols, billing `027` cols, `support_requests` `028`–`029` cols. |

---

## 11. Recommended Database Initialization Strategy

### Chosen Strategy: **Pure Migration-Based Initialization (`Database/migrations/001`–`029`)**

**Why This Is the Only Safe and Complete Strategy for `smart_ai_study_planner_v2`:**

1. **100% Backend Compatibility:** Includes every table, column, unique key, index, view, and foreign key expected by Modules 01–16 of `Server/`.
2. **Safe Target-Database Isolation:** Contains zero `CREATE DATABASE` or `USE smart_ai_study_planner;` statements, ensuring `smart_ai_study_planner_v2` is populated cleanly without creating stray schemas.
3. **Strict Referential Integrity:** Every foreign key explicitly defines both `ON DELETE` and `ON UPDATE CASCADE`, and all 5 `CHECK` constraints are enforced.
4. **Zero Conflict Risk:** Completely avoids duplicate-column (`1060`) and duplicate-index (`1061`) collisions caused by mixing `schema.sql` or `schema/sql/*` with migrations.

> **Do NOT mix strategies.** Skip `Database/schema/schema.sql` and all 19 files in `Database/schema/sql/` entirely.

---

## 12. Exact SQL Execution Sequence (MySQL Workbench Checklist)

### Important MySQL Workbench Execution Rules

- **Step 0 (Mandatory First Command):** In MySQL Workbench, double-click **`smart_ai_study_planner_v2`** in the Schemas panel (so it appears **bold**) AND execute `USE smart_ai_study_planner_v2;` in your active query tab before running any SQL file.
- **Workbench Mode:** Prefer executing each `.sql` file individually (**File → Open SQL Script → Execute ⚡**) or in small, safe phase groups listed below, checking the Action Output panel for `0 errors` after each file before moving to the next.
- **Backend `.env` Alignment:** Ensure your local `Server/.env` sets `DB_NAME=smart_ai_study_planner_v2` so Node.js connects to this exact database.

### Phase 1: Database Preparation

| Step | Folder | Exact Filename | Execute / Skip | Reason | Prerequisites |
|---|---|---|---|---|---|
| 1.1 | *(MySQL Workbench Query Tab)* | `USE smart_ai_study_planner_v2;` (manual SQL statement) | **EXECUTE (Individual)** | Selects the already-created `smart_ai_study_planner_v2` schema as the active default database for all subsequent scripts. | `smart_ai_study_planner_v2` created with `utf8mb4` / `utf8mb4_unicode_ci` |
| 1.2 | `Database/scripts/` | `create_database.sql` | **SKIP** | Target DB `smart_ai_study_planner_v2` already exists; this file hardcodes `smart_ai_study_planner`. | N/A |
| 1.3 | `Database/scripts/` | `reset_development_database.sql` | **SKIP (DO NOT EXECUTE)** | Destructive `DROP DATABASE IF EXISTS smart_ai_study_planner;`. | N/A |

### Phase 2: Initial Schema Creation (Alternative Strategies — Skipped in Favor of Phase 3)

| Step | Folder | Exact Filename | Execute / Skip | Reason | Prerequisites |
|---|---|---|---|---|---|
| 2.1 | `Database/schema/` | `schema.sql` | **SKIP** | Outdated (missing `020`, `021`, `026`–`029`), hardcodes `USE smart_ai_study_planner;`, and conflicts with Phase 3 migrations. | N/A |
| 2.2 | `Database/schema/sql/` | `001_create_database.sql` through `019_create_indexes_and_constraints.sql` (all 19 files) | **SKIP** | Outdated alternative schema (missing 3 tables, 2 views, 1 `CHECK`, `ON UPDATE CASCADE`, and `019`–`029`), and `001` hardcodes `USE smart_ai_study_planner;`. | N/A |

### Phase 3: Sequential Migrations (Authoritative Schema Build — `001` → `029`)

> **Grouping Guidance in MySQL Workbench:**
> - **Safest Approach:** Open and execute each file individually in exact ascending order (`3.1` → `3.29`) so any error pinpoints the exact file immediately.
> - **Permitted Safe Grouping (Optional):** If combining scripts in a single Workbench tab, you may group into 3 logical batches: **Batch A (`001`–`014`: base tables)**, **Batch B (`015`–`016`: base indexes + views)**, and **Batch C (`017`–`029`: incremental evolutions)** — always preserving exact ascending order and starting with `USE smart_ai_study_planner_v2;`.

| Step | Folder | Exact Filename | Execute / Skip | Reason | Prerequisites |
|---|---|---|---|---|---|
| 3.1 | `Database/migrations/` | `001_create_users_and_rbac.sql` | **EXECUTE** (Individual or Batch A) | Creates `schema_migrations`, `roles`, `permissions`, `role_permissions`, `users`, `user_sessions`, `email_verification_tokens`, `password_reset_tokens`. | Step 1.1 (`USE smart_ai_study_planner_v2;`) |
| 3.2 | `Database/migrations/` | `002_create_user_profiles.sql` | **EXECUTE** (Individual or Batch A) | Creates 1:1 `user_profiles`. | `001` |
| 3.3 | `Database/migrations/` | `003_create_subjects_and_topics.sql` | **EXECUTE** (Individual or Batch A) | Creates `subjects` and `topics` (with `CHECK` 0..100). | `001` |
| 3.4 | `Database/migrations/` | `004_create_tasks_and_subtasks.sql` | **EXECUTE** (Individual or Batch A) | Creates `tasks` and `task_subtasks`. | `001`, `003` |
| 3.5 | `Database/migrations/` | `005_create_exams.sql` | **EXECUTE** (Individual or Batch A) | Creates `exams` (`ON DELETE RESTRICT` on `subject_id`). | `001`, `003` |
| 3.6 | `Database/migrations/` | `006_create_availability.sql` | **EXECUTE** (Individual or Batch A) | Creates `availability_rules` and `availability_exceptions` (3 `CHECK`s). | `001` |
| 3.7 | `Database/migrations/` | `007_create_study_plans.sql` | **EXECUTE** (Individual or Batch A) | Creates `study_plans`. | `001` |
| 3.8 | `Database/migrations/` | `008_create_study_sessions.sql` | **EXECUTE** (Individual or Batch A) | Creates `study_sessions` (links plans, users, subjects, tasks). | `001`, `003`, `004`, `007` |
| 3.9 | `Database/migrations/` | `009_create_calendar_events.sql` | **EXECUTE** (Individual or Batch A) | Creates `calendar_events`. | `001` |
| 3.10 | `Database/migrations/` | `010_create_notifications.sql` | **EXECUTE** (Individual or Batch A) | Creates `notifications`. | `001` |
| 3.11 | `Database/migrations/` | `011_create_subscriptions_and_entitlements.sql` | **EXECUTE** (Individual or Batch A) | Creates `subscription_plans`, `feature_entitlements`, `subscriptions`. | `001` |
| 3.12 | `Database/migrations/` | `012_create_payments_and_invoices.sql` | **EXECUTE** (Individual or Batch A) | Creates `payments`, `invoices`, `payment_webhook_events`. | `011` |
| 3.13 | `Database/migrations/` | `013_create_ai_interactions_and_usage.sql` | **EXECUTE** (Individual or Batch A) | Creates `ai_requests`, `usage_records`, `ai_conversations`, `ai_recommendations`, `ai_messages`. | `001`, `007` |
| 3.14 | `Database/migrations/` | `014_create_admin_audit_and_governance.sql` | **EXECUTE** (Individual or Batch A) | Creates `admin_audit_logs`, `support_requests`, `system_settings`. | `001` |
| 3.15 | `Database/migrations/` | `015_create_indexes.sql` | **EXECUTE** (Individual or Batch B — Run Once) | Creates 29 core composite & lookup secondary indexes. | `001`–`014` |
| 3.16 | `Database/migrations/` | `016_create_analytics_views.sql` | **EXECUTE** (Individual or Batch B) | Creates `v_user_subject_study_summary` and `v_user_task_status_summary`. | `003`, `004`, `008` |
| 3.17 | `Database/migrations/` | `017_add_onboarding_progress_and_goals_to_user_profiles.sql` | **EXECUTE** (Individual or Batch C — Run Once) | Adds 7 onboarding & study-goal columns to `user_profiles`. | `002` |
| 3.18 | `Database/migrations/` | `018_add_profile_preferences_integrations_and_privacy.sql` | **EXECUTE** (Individual or Batch C — Run Once) | Adds 2 JSON cols to `user_profiles`; creates `user_integrations`, `data_export_requests`, `account_deletion_requests`. | `001`, `002`, `017` |
| 3.19 | `Database/migrations/` | `019_add_subject_uniqueness_constraints.sql` | **EXECUTE** (Individual or Batch C — Run Once) | Adds per-user unique constraints on `subjects(name)` and `subjects(code)`. | `003` |
| 3.20 | `Database/migrations/` | `020_add_task_filter_indexes.sql` | **EXECUTE** (Individual or Batch C — Run Once) | Adds 2 composite filter indexes on `tasks`. | `004` |
| 3.21 | `Database/migrations/` | `021_add_exam_filter_indexes.sql` | **EXECUTE** (Individual or Batch C — Run Once) | Adds 2 composite date-range indexes on `exams`. | `005` |
| 3.22 | `Database/migrations/` | `022_add_time_format_to_user_profiles.sql` | **EXECUTE** (Individual or Batch C — Run Once) | Adds `time_format` (`24h`/`12h`) to `user_profiles`. | `002` |
| 3.23 | `Database/migrations/` | `023_add_idempotency_key_to_study_plans.sql` | **EXECUTE** (Individual or Batch C — Run Once) | Adds `idempotency_key` + unique index on `study_plans`. | `007` |
| 3.24 | `Database/migrations/` | `024_add_focus_tracking_and_idempotency_to_study_sessions.sql` | **EXECUTE** (Individual or Batch C — Run Once) | Adds focus timer tracking columns, `idempotency_key`, unique key, and active index on `study_sessions`. | `008` |
| 3.25 | `Database/migrations/` | `025_add_calendar_range_indexes.sql` | **EXECUTE** (Individual or Batch C — Run Once) | Adds 3 composite timetable range/type indexes on `study_sessions` and `calendar_events`. | `008`, `009` |
| 3.26 | `Database/migrations/` | `026_add_dedupe_key_and_archive_to_notifications.sql` | **EXECUTE** (Individual or Batch C — Run Once) | Adds `dedupe_key`, `action_label`, `archived_at`, unique key, and 2 indexes on `notifications`. | `010`, `015` |
| 3.27 | `Database/migrations/` | `027_add_checkout_tracking_and_invoice_payment_link.sql` | **EXECUTE** (Individual or Batch C — Run Once) | Adds checkout/customer/cancellation columns on `subscriptions` & `payments`, plus `invoices.payment_id` FK→`payments.id`. | `011`, `012` |
| 3.28 | `Database/migrations/` | `028_add_triage_notes_to_support_requests.sql` | **EXECUTE** (Individual or Batch C — Run Once) | Adds `internal_note` and `triage_notes_json` on `support_requests`. | `014` |
| 3.29 | `Database/migrations/` | `029_add_idempotency_key_to_support_requests.sql` | **EXECUTE** (Individual or Batch C — Run Once) | Adds `idempotency_key`, unique key, and user-listing index on `support_requests`. | `014`, `028` |

### Phase 4: Seed Data

| Step | Folder | Exact Filename | Execute / Skip | Reason | Prerequisites |
|---|---|---|---|---|---|
| 4.1 | `Database/seeds/` | `001_seed_roles.sql` | **EXECUTE (Individual — Mandatory)** | Populates all 2 roles, 25 permissions, 25 role-permission mappings, 3 subscription plans, and 24 feature entitlements in one idempotent script. | Phase 3 complete (`001`, `011`) |
| 4.2 | `Database/seeds/` | `seed_roles.sql` | **SKIP** | Exact duplicate of lines 8–14 of `001_seed_roles.sql`. *(Use `seed_roles` → `seed_permissions` → `seed_subscription_plans` ONLY if you chose to skip `001_seed_roles.sql`.)* | N/A |
| 4.3 | `Database/seeds/` | `seed_permissions.sql` | **SKIP** | Exact duplicate of lines 16–56 of `001_seed_roles.sql`. | N/A |
| 4.4 | `Database/seeds/` | `seed_subscription_plans.sql` | **SKIP** | Exact duplicate of lines 58–106 of `001_seed_roles.sql`. | N/A |
| 4.5 | `Database/seeds/` | `002_seed_admin.sql` | **EXECUTE (DEV ONLY — NEEDS REVIEW / SKIP IN PROD)** | Seeds `dev.admin@example.test`, `demo.student@example.test`, demo profile, and `FREE` subscription with placeholder `password_hash`. Must update hash locally with bcrypt cost-12 before logging in. | Step 4.1 (`001_seed_roles.sql`) & `001`, `002`, `011` |
| 4.6 | `Database/seeds/` | `003_seed_subjects.sql` | **EXECUTE (DEV ONLY — NEEDS REVIEW / SKIP IN PROD)** | Seeds 3 sample subjects (`CS-301`, `CS-304`, `CS-312`) and 5 syllabus topics for `demo.student@example.test`. | Step 4.5 (`002_seed_admin.sql`) & `003`, `019` |
| 4.7 | `Database/seeds/` | `004_seed_sample_data.sql` | **EXECUTE (DEV ONLY — NEEDS REVIEW / SKIP IN PROD)** | Seeds sample tasks, subtasks, exams, availability, study plan, study sessions, notification, and `system_settings.platform_defaults`. | Steps 4.1, 4.5, 4.6 & Phase 3 complete |

### Phase 5: Verification

| Step | Folder | Exact Filename | Execute / Skip | Reason | Prerequisites |
|---|---|---|---|---|---|
| 5.1 | `Database/scripts/` | `verify_schema.sql` | **SKIP AS-IS (NEEDS REVIEW)** | Hardcodes `USE smart_ai_study_planner;` (wrong DB) and expects outdated count `34` tables. | N/A |
| 5.2 | *(MySQL Workbench Query Tab)* | Section 14 Verification Queries (from this report) | **EXECUTE (Single Verification Tab)** | Read-only `SELECT` checks tailored specifically to `smart_ai_study_planner_v2` verifying all 37 tables, 2 views, 42 FKs, 65 unique+secondary indexes, roles, permissions, admin account, plans, and entitlements. | Phases 3 & 4 complete |

---

## 13. Files That Must Be Skipped

| Folder | Exact File(s) | Classification | Why It Must Be Skipped |
|---|---|---|---|
| `Database/scripts/` | `reset_development_database.sql` | **DESTRUCTIVE** | Runs `DROP DATABASE IF EXISTS smart_ai_study_planner;`. |
| `Database/scripts/` | `create_database.sql` | Redundant / Wrong DB | `smart_ai_study_planner_v2` already exists; script creates `smart_ai_study_planner`. |
| `Database/scripts/` | `verify_schema.sql` | Wrong DB / Stale Checks | Hardcodes `USE smart_ai_study_planner;` and checks outdated `34`-table count. |
| `Database/schema/` | `schema.sql` | Outdated & Conflicting | Missing `020`, `021`, `026`–`029`; hardcodes `USE smart_ai_study_planner;`; collides with migrations. |
| `Database/schema/sql/` | `001_create_database.sql` .. `019_create_indexes_and_constraints.sql` (all 19) | Outdated & Conflicting | Missing 3 tables, 2 views, 1 `CHECK`, `ON UPDATE CASCADE`, and `019`–`029`; `001` hardcodes `USE smart_ai_study_planner;`. |
| `Database/seeds/` | `seed_roles.sql`, `seed_permissions.sql`, `seed_subscription_plans.sql` | Exact Duplicates | 100% duplicated by `001_seed_roles.sql` (skip these 3 when using `001_seed_roles.sql`). |
| `Database/seeds/` | `002_seed_admin.sql`, `003_seed_subjects.sql`, `004_seed_sample_data.sql` | **Skip in Production** | Synthetic `@example.test` dev records and placeholder password hash. *(Only run in local development after review.)* |

---

## 14. Post-Execution Verification Queries

Run the following read-only verification block in a single MySQL Workbench tab after completing Phases 3 and 4:

```sql
-- ============================================================================
-- Smart AI Study Planner V2 — Post-Execution Read-Only Verification Suite
-- ============================================================================
USE `smart_ai_study_planner_v2`;

-- 1. Verify active database, charset, and collation
-- Expected: smart_ai_study_planner_v2 | utf8mb4 | utf8mb4_unicode_ci
SELECT
  DATABASE() AS active_database,
  DEFAULT_CHARACTER_SET_NAME AS charset_name,
  DEFAULT_COLLATION_NAME AS collation_name
FROM INFORMATION_SCHEMA.SCHEMATA
WHERE SCHEMA_NAME = DATABASE();

-- 2. Verify total base tables and views
-- Expected: BASE TABLE = 37, VIEW = 2
SELECT TABLE_TYPE, COUNT(*) AS object_count
FROM INFORMATION_SCHEMA.TABLES
WHERE TABLE_SCHEMA = DATABASE()
GROUP BY TABLE_TYPE
ORDER BY TABLE_TYPE;

-- 3. Verify ZERO expected tables are missing (Expected: 0 rows returned)
SELECT expected.table_name AS missing_table
FROM (
  SELECT 'schema_migrations' AS table_name UNION ALL SELECT 'roles' UNION ALL SELECT 'permissions'
  UNION ALL SELECT 'role_permissions' UNION ALL SELECT 'users' UNION ALL SELECT 'user_sessions'
  UNION ALL SELECT 'email_verification_tokens' UNION ALL SELECT 'password_reset_tokens'
  UNION ALL SELECT 'user_profiles' UNION ALL SELECT 'user_integrations'
  UNION ALL SELECT 'data_export_requests' UNION ALL SELECT 'account_deletion_requests'
  UNION ALL SELECT 'subjects' UNION ALL SELECT 'topics' UNION ALL SELECT 'tasks'
  UNION ALL SELECT 'task_subtasks' UNION ALL SELECT 'exams' UNION ALL SELECT 'availability_rules'
  UNION ALL SELECT 'availability_exceptions' UNION ALL SELECT 'study_plans'
  UNION ALL SELECT 'study_sessions' UNION ALL SELECT 'calendar_events' UNION ALL SELECT 'notifications'
  UNION ALL SELECT 'subscription_plans' UNION ALL SELECT 'feature_entitlements'
  UNION ALL SELECT 'subscriptions' UNION ALL SELECT 'payments' UNION ALL SELECT 'invoices'
  UNION ALL SELECT 'payment_webhook_events' UNION ALL SELECT 'ai_requests'
  UNION ALL SELECT 'usage_records' UNION ALL SELECT 'ai_conversations'
  UNION ALL SELECT 'ai_recommendations' UNION ALL SELECT 'ai_messages'
  UNION ALL SELECT 'admin_audit_logs' UNION ALL SELECT 'support_requests'
  UNION ALL SELECT 'system_settings'
) expected
LEFT JOIN INFORMATION_SCHEMA.TABLES actual
  ON actual.TABLE_SCHEMA = DATABASE()
  AND actual.TABLE_NAME = expected.table_name
  AND actual.TABLE_TYPE = 'BASE TABLE'
WHERE actual.TABLE_NAME IS NULL;

-- 4. Verify all base tables use InnoDB and utf8mb4_unicode_ci (Expected: 0 rows)
SELECT TABLE_NAME, ENGINE, TABLE_COLLATION
FROM INFORMATION_SCHEMA.TABLES
WHERE TABLE_SCHEMA = DATABASE()
  AND TABLE_TYPE = 'BASE TABLE'
  AND (ENGINE <> 'InnoDB' OR TABLE_COLLATION <> 'utf8mb4_unicode_ci');

-- 5. Verify both analytics views exist (Expected: 2 rows)
SELECT TABLE_NAME AS view_name, IS_UPDATABLE
FROM INFORMATION_SCHEMA.VIEWS
WHERE TABLE_SCHEMA = DATABASE()
ORDER BY TABLE_NAME;

-- 6. Verify foreign key count and referential actions (Expected: 42 foreign keys, all UPDATE_RULE = CASCADE)
SELECT COUNT(*) AS total_foreign_keys
FROM INFORMATION_SCHEMA.REFERENTIAL_CONSTRAINTS
WHERE CONSTRAINT_SCHEMA = DATABASE();

SELECT
  kcu.TABLE_NAME,
  kcu.CONSTRAINT_NAME,
  kcu.COLUMN_NAME,
  kcu.REFERENCED_TABLE_NAME,
  kcu.REFERENCED_COLUMN_NAME,
  rc.DELETE_RULE,
  rc.UPDATE_RULE
FROM INFORMATION_SCHEMA.KEY_COLUMN_USAGE kcu
INNER JOIN INFORMATION_SCHEMA.REFERENTIAL_CONSTRAINTS rc
  ON rc.CONSTRAINT_SCHEMA = kcu.TABLE_SCHEMA
  AND rc.CONSTRAINT_NAME = kcu.CONSTRAINT_NAME
WHERE kcu.TABLE_SCHEMA = DATABASE()
  AND kcu.REFERENCED_TABLE_NAME IS NOT NULL
ORDER BY kcu.TABLE_NAME, kcu.CONSTRAINT_NAME;

-- 7. Verify late-migration columns (026..029) exist (Expected: 15 rows)
SELECT TABLE_NAME, COLUMN_NAME, COLUMN_TYPE
FROM INFORMATION_SCHEMA.COLUMNS
WHERE TABLE_SCHEMA = DATABASE()
  AND (
    (TABLE_NAME = 'notifications' AND COLUMN_NAME IN ('dedupe_key', 'action_label', 'archived_at')) OR
    (TABLE_NAME = 'subscriptions' AND COLUMN_NAME IN ('provider_customer_id', 'cancellation_reason', 'cancellation_feedback')) OR
    (TABLE_NAME = 'payments' AND COLUMN_NAME IN ('checkout_session_id', 'idempotency_key', 'failure_reason', 'card_brand', 'card_last4')) OR
    (TABLE_NAME = 'invoices' AND COLUMN_NAME = 'payment_id') OR
    (TABLE_NAME = 'support_requests' AND COLUMN_NAME IN ('internal_note', 'triage_notes_json', 'idempotency_key'))
  )
ORDER BY TABLE_NAME, ORDINAL_POSITION;

-- 8. Verify secondary & unique indexes (Expected: 23 unique keys + 42 secondary indexes + FK supporting indexes)
SELECT
  TABLE_NAME,
  INDEX_NAME,
  CASE WHEN NON_UNIQUE = 0 THEN 'UNIQUE' ELSE 'INDEX' END AS index_type,
  GROUP_CONCAT(COLUMN_NAME ORDER BY SEQ_IN_INDEX) AS indexed_columns
FROM INFORMATION_SCHEMA.STATISTICS
WHERE TABLE_SCHEMA = DATABASE()
  AND INDEX_NAME <> 'PRIMARY'
GROUP BY TABLE_NAME, INDEX_NAME, NON_UNIQUE
ORDER BY TABLE_NAME, INDEX_NAME;

-- 9. Verify seeded roles, permissions, and role_permissions mappings
-- Expected: 2 roles (STUDENT=14 permissions, ADMIN=11 permissions; total 25 permissions)
SELECT
  r.code AS role_code,
  r.name AS role_name,
  COUNT(rp.permission_id) AS mapped_permissions
FROM `roles` r
LEFT JOIN `role_permissions` rp ON rp.role_id = r.id
GROUP BY r.id, r.code, r.name
ORDER BY r.code;

-- 10. Verify subscription plans and feature entitlements
-- Expected: 3 plans (free, premium_monthly, premium_annual), 8 entitlements each (24 total)
SELECT
  sp.code,
  sp.name,
  sp.price,
  sp.currency,
  sp.billing_interval,
  COUNT(fe.id) AS entitlement_count
FROM `subscription_plans` sp
LEFT JOIN `feature_entitlements` fe ON fe.plan_id = sp.id
GROUP BY sp.id, sp.code, sp.name, sp.price, sp.currency, sp.billing_interval
ORDER BY sp.id;

-- 11. Verify admin / dev accounts (if 002_seed_admin.sql was executed)
-- Note: password_status will show PLACEHOLDER_MUST_UPDATE until bcrypt cost-12 hash is set
SELECT
  id,
  name,
  email,
  role,
  account_status,
  CASE
    WHEN password_hash = 'REPLACE_WITH_BCRYPT_COST12_HASH_BEFORE_DEV_LOGIN' THEN 'PLACEHOLDER_MUST_UPDATE'
    WHEN password_hash LIKE '$2a$%' OR password_hash LIKE '$2b$%' THEN 'BCRYPT_CONFIGURED'
    ELSE 'CHECK_HASH_FORMAT'
  END AS password_status
FROM `users`
ORDER BY id;
```

### Optional: Register Applied Migrations in `schema_migrations`

Because executing `.sql` files manually in MySQL Workbench does not automatically populate `schema_migrations`, you may optionally run this idempotent tracking snippet after Phase 3 succeeds so `schema_migrations` reflects all 29 applied files:

```sql
USE `smart_ai_study_planner_v2`;

INSERT IGNORE INTO `schema_migrations` (`filename`) VALUES
  ('001_create_users_and_rbac.sql'),
  ('002_create_user_profiles.sql'),
  ('003_create_subjects_and_topics.sql'),
  ('004_create_tasks_and_subtasks.sql'),
  ('005_create_exams.sql'),
  ('006_create_availability.sql'),
  ('007_create_study_plans.sql'),
  ('008_create_study_sessions.sql'),
  ('009_create_calendar_events.sql'),
  ('010_create_notifications.sql'),
  ('011_create_subscriptions_and_entitlements.sql'),
  ('012_create_payments_and_invoices.sql'),
  ('013_create_ai_interactions_and_usage.sql'),
  ('014_create_admin_audit_and_governance.sql'),
  ('015_create_indexes.sql'),
  ('016_create_analytics_views.sql'),
  ('017_add_onboarding_progress_and_goals_to_user_profiles.sql'),
  ('018_add_profile_preferences_integrations_and_privacy.sql'),
  ('019_add_subject_uniqueness_constraints.sql'),
  ('020_add_task_filter_indexes.sql'),
  ('021_add_exam_filter_indexes.sql'),
  ('022_add_time_format_to_user_profiles.sql'),
  ('023_add_idempotency_key_to_study_plans.sql'),
  ('024_add_focus_tracking_and_idempotency_to_study_sessions.sql'),
  ('025_add_calendar_range_indexes.sql'),
  ('026_add_dedupe_key_and_archive_to_notifications.sql'),
  ('027_add_checkout_tracking_and_invoice_payment_link.sql'),
  ('028_add_triage_notes_to_support_requests.sql'),
  ('029_add_idempotency_key_to_support_requests.sql');
```

---

## 15. Potential Errors and Prevention

| Error / Warning | Root Cause | Prevention |
|---|---|---|
| **Error `1046`: No database selected** | Opening a migration or seed file in a new Workbench tab without setting the default schema. | Double-click `smart_ai_study_planner_v2` in Workbench Schemas (bold) or prepend `USE smart_ai_study_planner_v2;` before running. |
| **Stray `smart_ai_study_planner` DB created** | Running `schema.sql`, `schema/sql/001_create_database.sql`, `scripts/create_database.sql`, or `scripts/verify_schema.sql`. | Strictly skip all 4 files; execute only `migrations/001`–`029` and approved `seeds/`. |
| **Error `1060` (Duplicate column) or `1061` (Duplicate key)** | Re-running `015` or `017`–`029`, OR running `schema.sql` before `migrations/001`–`029`. | Run `migrations/001`–`029` **once** on the fresh empty `smart_ai_study_planner_v2` database without running `schema.sql`. |
| **Error `1215` / `1824` (Cannot add foreign key)** | Executing migrations out of numeric order (e.g., `008` before `007`, or `027` before `012`). | Execute strictly in ascending order `001` → `029`. |
| **Error `1146` (Table doesn't exist) during seeding** | Running `001_seed_roles.sql` before Phase 3 completes. | Complete all 29 migrations before running Phase 4 seeds. |
| **Warning `1287`: `'VALUES function' is deprecated`** | MySQL 8.0.20+ deprecation notice on `ON DUPLICATE KEY UPDATE col = VALUES(col)` inside seed files. | Informational warning only — rows insert/update normally in MySQL 8.0.x/8.4. Safe to ignore during seeding. |
| **Dev admin/student login fails (`401`) after `002_seed_admin.sql`** | `password_hash` is intentionally seeded as `'REPLACE_WITH_BCRYPT_COST12_HASH_BEFORE_DEV_LOGIN'`. | Generate a bcrypt cost-12 hash locally via `Server/` (`bcryptjs`) and run `UPDATE users SET password_hash = '...' WHERE email = 'dev.admin@example.test';` (disable Workbench Safe Updates if updating by non-PK or filter by `id`). |
| **Error `1175`: Safe Update Mode in Workbench** | Updating `users.password_hash` by `email` with Workbench Safe Updates enabled (`SET SQL_SAFE_UPDATES = 1`). | Update by primary key `WHERE id = 1` (using `id` from Verification Query #11) instead of `email`. |
| **Backend connects to wrong database** | `Server/.env` still has `DB_NAME=smart_ai_study_planner`. | Update your local `Server/.env` to `DB_NAME=smart_ai_study_planner_v2` before starting `npm run dev`. |

---

## 16. Final Database Readiness Assessment

| Dimension | Rating | Assessment |
|---|---|---|
| **Migration Schema Completeness (`001`–`029`)** | **READY (100%)** | All 37 tables, 2 views, 42 FKs, 23 unique constraints, 42 secondary indexes, and 5 `CHECK` constraints align cleanly with Backend Modules 01–16 with zero circular dependencies and zero hardcoded database names. |
| **Reference Seed Readiness (`001_seed_roles.sql`)** | **READY (100%)** | Idempotent, secret-free, and covers all RBAC roles, permissions, subscription plans, and feature entitlements. |
| **Development Sample Seeds (`002`–`004`)** | **READY WITH REVIEW** | Safe and idempotent for local dev only; require local bcrypt cost-12 password hash update before signing into seeded accounts; must never be run in production. |
| **Consolidated & Modular Schema Snapshots (`schema.sql`, `schema/sql/*`)** | **NOT READY (DO NOT USE)** | Out of date relative to `020`–`029` and hardcoded to `smart_ai_study_planner`. |
| **Documentation Accuracy (`Database/docs/*`)** | **OUTDATED (NON-BLOCKING)** | Docs lag behind migrations `017`–`029` (still citing `34` tables / `001`–`016` or `001`–`025`), though this does not affect SQL execution when following this audit report. |

**Overall Verdict:** **`smart_ai_study_planner_v2` is READY for clean, deterministic initialization in MySQL Workbench** by executing `USE smart_ai_study_planner_v2;`, followed by **`Database/migrations/001`–`029`** in strict ascending order, **`Database/seeds/001_seed_roles.sql`** (plus optional dev-only `002`–`004` if initializing a local dev environment), and the **Section 14 Verification Queries**.
