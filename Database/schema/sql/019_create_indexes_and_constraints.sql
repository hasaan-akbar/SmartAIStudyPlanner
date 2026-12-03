-- 019_create_indexes_and_constraints.sql
-- Composite performance indexes mandated by SRS §11.1 & NFR-SCALE-01
-- Kept in strict parity with Database/schema/schema.sql and Database/migrations/015_create_indexes.sql

-- Users & sessions
CREATE INDEX `idx_users_role_status` ON `users` (`role`, `account_status`);
CREATE INDEX `idx_user_sessions_user_expires` ON `user_sessions` (`user_id`, `expires_at`);

-- Subjects & topics
CREATE INDEX `idx_subjects_user_status` ON `subjects` (`user_id`, `status`);
CREATE INDEX `idx_topics_subject_status` ON `topics` (`subject_id`, `status`);

-- Tasks & subtasks (SRS §11.1 mandatory indexes)
CREATE INDEX `idx_tasks_user_due_at` ON `tasks` (`user_id`, `due_at`);
CREATE INDEX `idx_tasks_user_status` ON `tasks` (`user_id`, `status`);
CREATE INDEX `idx_tasks_subject_id` ON `tasks` (`subject_id`);
CREATE INDEX `idx_task_subtasks_task_order` ON `task_subtasks` (`task_id`, `sort_order`);

-- Exams & availability
CREATE INDEX `idx_exams_user_starts_at` ON `exams` (`user_id`, `starts_at`);
CREATE INDEX `idx_availability_rules_user_weekday` ON `availability_rules` (`user_id`, `weekday`, `is_active`);
CREATE INDEX `idx_availability_exceptions_user_range` ON `availability_exceptions` (`user_id`, `starts_at`, `ends_at`);

-- Study plans, sessions & calendar
CREATE INDEX `idx_study_plans_user_status` ON `study_plans` (`user_id`, `status`);
CREATE INDEX `idx_study_sessions_user_starts_at` ON `study_sessions` (`user_id`, `starts_at`);
CREATE INDEX `idx_study_sessions_user_status` ON `study_sessions` (`user_id`, `status`);
CREATE INDEX `idx_study_sessions_plan_id` ON `study_sessions` (`plan_id`);
CREATE INDEX `idx_calendar_events_user_starts_at` ON `calendar_events` (`user_id`, `starts_at`);

-- Notifications
CREATE INDEX `idx_notifications_user_read_created` ON `notifications` (`user_id`, `read_at`, `created_at`);

-- Subscriptions, payments, AI interactions & audit logs
CREATE INDEX `idx_subscriptions_user_status` ON `subscriptions` (`user_id`, `status`);
CREATE INDEX `idx_subscriptions_status_ends_at` ON `subscriptions` (`status`, `ends_at`);
CREATE INDEX `idx_payments_subscription_status` ON `payments` (`subscription_id`, `status`);
CREATE INDEX `idx_usage_records_user_feature_period` ON `usage_records` (`user_id`, `feature_key`, `period_start`, `period_end`);
CREATE INDEX `idx_ai_requests_user_created` ON `ai_requests` (`user_id`, `created_at`);
CREATE INDEX `idx_ai_requests_status_created` ON `ai_requests` (`status`, `created_at`);
CREATE INDEX `idx_ai_conversations_user_updated` ON `ai_conversations` (`user_id`, `updated_at`);
CREATE INDEX `idx_ai_messages_conversation_created` ON `ai_messages` (`conversation_id`, `created_at`);
CREATE INDEX `idx_ai_recommendations_user_status` ON `ai_recommendations` (`user_id`, `status`, `created_at`);
CREATE INDEX `idx_admin_audit_logs_admin_created` ON `admin_audit_logs` (`admin_user_id`, `created_at`);
CREATE INDEX `idx_admin_audit_logs_target` ON `admin_audit_logs` (`target_type`, `target_id`);
CREATE INDEX `idx_support_requests_status_created` ON `support_requests` (`status`, `created_at`);
