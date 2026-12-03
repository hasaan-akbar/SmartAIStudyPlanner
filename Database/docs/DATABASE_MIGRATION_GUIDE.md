# Database Migration Guide

All version-controlled incremental migrations live in `Database/migrations/` and are tracked in the `schema_migrations` table.

---

## 1. Canonical Migration Sequence

Execute migrations strictly in ascending numeric order (`001` → `025`):

| # | Migration File | Objects Created | Dependencies |
|---|---|---|---|
| `001` | `001_create_users_and_rbac.sql` | `schema_migrations`, `roles`, `permissions`, `role_permissions`, `users`, `user_sessions`, `email_verification_tokens`, `password_reset_tokens` | None |
| `002` | `002_create_user_profiles.sql` | `user_profiles` | `001` |
| `003` | `003_create_subjects_and_topics.sql` | `subjects`, `topics` | `001` |
| `004` | `004_create_tasks_and_subtasks.sql` | `tasks`, `task_subtasks` | `001`, `003` |
| `005` | `005_create_exams.sql` | `exams` | `001`, `003` |
| `006` | `006_create_availability.sql` | `availability_rules`, `availability_exceptions` | `001` |
| `007` | `007_create_study_plans.sql` | `study_plans` | `001` |
| `008` | `008_create_study_sessions.sql` | `study_sessions` | `001`, `003`, `004`, `007` |
| `009` | `009_create_calendar_events.sql` | `calendar_events` | `001` |
| `010` | `010_create_notifications.sql` | `notifications` | `001` |
| `011` | `011_create_subscriptions_and_entitlements.sql` | `subscription_plans`, `feature_entitlements`, `subscriptions` | `001` |
| `012` | `012_create_payments_and_invoices.sql` | `payments`, `invoices`, `payment_webhook_events` | `011` |
| `013` | `013_create_ai_interactions_and_usage.sql` | `ai_requests`, `usage_records`, `ai_conversations`, `ai_recommendations`, `ai_messages` | `001`, `007` |
| `014` | `014_create_admin_audit_and_governance.sql` | `admin_audit_logs`, `support_requests`, `system_settings` | `001` |
| `015` | `015_create_indexes.sql` | 29 secondary composite & lookup indexes | `001`–`014` |
| `016` | `016_create_analytics_views.sql` | `v_user_subject_study_summary`, `v_user_task_status_summary` | `003`, `004`, `008` |
| `017` | `017_add_onboarding_progress_and_goals_to_user_profiles.sql` | `user_profiles` onboarding progress & study-goals columns | `002` |
| `018` | `018_add_profile_preferences_integrations_and_privacy.sql` | `user_profiles` subject/privacy JSON columns + `user_integrations`, `data_export_requests`, `account_deletion_requests` | `001`, `002`, `017` |
| `019` | `019_add_subject_uniqueness_constraints.sql` | `uq_subjects_user_name`, `uq_subjects_user_code` unique indexes on `subjects` | `003` |
| `020` | `020_add_task_filter_indexes.sql` | `idx_tasks_user_subject_status`, `idx_tasks_user_priority_due` composite indexes on `tasks` | `004` |
| `021` | `021_add_exam_filter_indexes.sql` | `idx_exams_user_subject_starts`, `idx_exams_user_importance_starts` date-based indexes on `exams` | `005` |
| `022` | `022_add_time_format_to_user_profiles.sql` | `time_format` (`24h`/`12h`) display preference column on `user_profiles` | `002` |
| `023` | `023_add_idempotency_key_to_study_plans.sql` | `idempotency_key` column & `uq_study_plans_user_idempotency` unique index on `study_plans` | `007` |
| `024` | `024_add_focus_tracking_and_idempotency_to_study_sessions.sql` | Focus timer tracking columns (`actual_started_at`, `actual_ended_at`, `segment_started_at`, `accumulated_seconds`), `idempotency_key` unique index, and active-session index on `study_sessions` | `008` |
| `025` | `025_add_calendar_range_indexes.sql` | Composite range & event-type indexes on `study_sessions` and `calendar_events` (`idx_study_sessions_user_range`, `idx_calendar_events_user_range`, `idx_calendar_events_user_type_starts`) | `008`, `009` |

---

## 2. Applying Migrations Safely

### Preview Mode (Dry Run)
```bash
node Server/scripts/database/runMigrations.js
```
By default, `runMigrations.js` runs in `--dry-run` mode and lists ordered `.sql` files in `Database/migrations/` without modifying any database.

### Manual MySQL CLI Execution (Fresh Setup)
```bash
for f in Database/migrations/*.sql; do
  echo "Applying $f ..."
  mysql -u <migrator_user> -p smart_ai_study_planner < "$f"
done
```
After applying each migration manually, record its filename and SHA-256 checksum in `schema_migrations`:
```sql
INSERT INTO `schema_migrations` (`filename`, `checksum`)
VALUES ('001_create_users_and_rbac.sql', '<sha256_hex>');
```

---

## 3. Authoring Future Migrations

1. **Never edit an already-applied migration** in shared/production environments. Create a new numbered file (`017_<descriptive_name>.sql`).
2. **Keep `Database/schema/schema.sql` synchronized** with any new migration so fresh installs and migrated databases match identically.
3. **Avoid implicit DDL pitfalls in MySQL:** Remember MySQL implicitly commits before/after DDL statements (`CREATE TABLE`, `ALTER TABLE`). Keep each migration focused and idempotent where possible, and take a backup (`mysqldump`) before running schema changes on staging or production.

---

## 4. Rollback Guidance

Every migration header (`001`–`025`) documents its exact reverse SQL statement. To roll back cleanly, always reverse in **descending order** (`025` → `001`) so foreign key dependencies (`RESTRICT` / parent tables) are dropped after their child tables:

- `025`: `DROP INDEX idx_calendar_events_user_type_starts ON calendar_events; DROP INDEX idx_calendar_events_user_range ON calendar_events; DROP INDEX idx_study_sessions_user_range ON study_sessions;`
- `024`: `ALTER TABLE study_sessions DROP INDEX idx_study_sessions_user_active, DROP INDEX uq_study_sessions_user_idempotency, DROP COLUMN idempotency_key, DROP COLUMN accumulated_seconds, DROP COLUMN segment_started_at, DROP COLUMN actual_ended_at, DROP COLUMN actual_started_at;`
- `023`: `ALTER TABLE study_plans DROP INDEX uq_study_plans_user_idempotency, DROP COLUMN idempotency_key;`
- `022`: `ALTER TABLE user_profiles DROP COLUMN time_format;`
- `021`: `DROP INDEX idx_exams_user_importance_starts ON exams; DROP INDEX idx_exams_user_subject_starts ON exams;`
- `020`: `DROP INDEX idx_tasks_user_priority_due ON tasks; DROP INDEX idx_tasks_user_subject_status ON tasks;`
- `019`: `ALTER TABLE subjects DROP INDEX uq_subjects_user_code, DROP INDEX uq_subjects_user_name;`
- `018`: `DROP TABLE IF EXISTS account_deletion_requests, data_export_requests, user_integrations; ALTER TABLE user_profiles DROP COLUMN privacy_consents_json, DROP COLUMN subject_study_preferences_json;`
0. `017`: `ALTER TABLE user_profiles DROP COLUMN onboarding_completed_steps_json, DROP COLUMN onboarding_current_step, DROP COLUMN onboarding_skipped_at, DROP COLUMN onboarding_started_at, DROP COLUMN break_reminders_enabled, DROP COLUMN break_duration_minutes, DROP COLUMN weekly_study_goal_hours;`
1. `016`: `DROP VIEW IF EXISTS v_user_task_status_summary, v_user_subject_study_summary;`
2. `015`: `DROP INDEX <index_name> ON <table_name>;`
3. `014`: `DROP TABLE IF EXISTS system_settings, support_requests, admin_audit_logs;`
4. `013`: `DROP TABLE IF EXISTS ai_messages, ai_recommendations, ai_conversations, usage_records, ai_requests;`
5. `012`: `DROP TABLE IF EXISTS payment_webhook_events, invoices, payments;`
6. `011`: `DROP TABLE IF EXISTS subscriptions, feature_entitlements, subscription_plans;`
7. `010`–`008`: Drop `notifications`, `calendar_events`, `study_sessions`
8. `007`–`004`: Drop `study_plans`, `availability_exceptions`, `availability_rules`, `exams`, `task_subtasks`, `tasks`
9. `003`–`001`: Drop `topics`, `subjects`, `user_profiles`, `password_reset_tokens`, `email_verification_tokens`, `user_sessions`, `users`, `role_permissions`, `permissions`, `roles`

> **Production Caution:** Never drop `subscriptions`, `payments`, `invoices`, or `admin_audit_logs` in production without an approved backup and compliance sign-off (`BR-14`, `BR-15`).
