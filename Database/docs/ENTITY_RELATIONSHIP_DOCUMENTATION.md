# Entity-Relationship Documentation

**Visual ERD Reference:** `Database/schema/erd/entity_relationship_diagram.md`  
**Quick FK Matrix:** `Database/docs/relationships.md`

---

## 1. Ownership Hierarchy & Multi-Tenant Isolation (`BR-01`)

Smart AI Study Planner is a strict single-owner academic workspace per learner account. Every learner-owned entity attaches to `users.id`:

- **Direct ownership (`user_id` FK):** `user_profiles`, `user_sessions`, `email_verification_tokens`, `password_reset_tokens`, `subjects`, `tasks`, `exams`, `availability_rules`, `availability_exceptions`, `study_plans`, `study_sessions`, `calendar_events`, `notifications`, `subscriptions`, `ai_requests`, `usage_records`, `ai_conversations`, `ai_recommendations`.
- **Single-hop derived ownership:**
  - `topics.subject_id -> subjects.id -> users.id`
  - `task_subtasks.task_id -> tasks.id -> users.id`
  - `ai_messages.conversation_id -> ai_conversations.id -> users.id`
  - `payments.subscription_id / invoices.subscription_id -> subscriptions.id -> users.id`

---

## 2. Relationship Classifications

### 2.1 One-to-One (1:1)
- **`users` ↔ `user_profiles`**: Enforced structurally because `user_profiles.user_id` is both the `PRIMARY KEY` and `FOREIGN KEY` referencing `users.id` (`ON DELETE CASCADE`).

### 2.2 One-to-Many (1:N)
- **Academic decomposition:** `subjects` → `topics`, `subjects` → `tasks` (nullable), `subjects` → `exams`, `tasks` → `task_subtasks`.
- **Plan execution:** `study_plans` → `study_sessions` (nullable; manual sessions have `plan_id IS NULL`), `subjects` → `study_sessions` (nullable), `tasks` → `study_sessions` (nullable).
- **Commercial billing:** `subscription_plans` → `feature_entitlements`, `subscription_plans` → `subscriptions`, `subscriptions` → `payments`, `subscriptions` → `invoices`.
- **AI Assistant:** `ai_conversations` → `ai_messages`, `study_plans` → `ai_recommendations`, `ai_recommendations` → `ai_messages` (nullable).
- **Governance & Support:** `users` (as admin) → `admin_audit_logs`, `users` → `support_requests` (nullable for guest submissions), `users` (as admin) → `support_requests.assigned_admin_id`, `users` (as admin) → `system_settings.updated_by`.

### 2.3 Many-to-Many (M:N) & Junction Tables
- **`roles` ↔ `permissions`** via **`role_permissions`** (`PRIMARY KEY (role_id, permission_id)`): Allows assigning multiple capability permissions to `STUDENT` and `ADMIN` roles cleanly without comma-delimited strings.

---

## 3. Referential Integrity & Deletion Policies

| Policy | Applied Tables / FKs | Business Rule Justification |
|---|---|---|
| **`ON DELETE RESTRICT`** | `subscriptions(user_id, plan_id)`, `payments(subscription_id)`, `invoices(subscription_id)`, `admin_audit_logs(admin_user_id)`, `exams(subject_id)` | Protects financial/accounting ledgers (`SRS §11.1`, `BR-14`), immutable governance trails (`BR-15`), and scheduled exams (`BR-07`). |
| **`ON DELETE SET NULL`** | `tasks(subject_id)`, `study_sessions(plan_id, subject_id, task_id)`, `ai_recommendations(plan_id)`, `ai_messages(recommendation_id)`, `support_requests(user_id, assigned_admin_id)`, `system_settings(updated_by)` | Prevents accidental data loss when archiving/deleting a subject, regenerating/deleting a study plan (`FR-PLAN-04`, `BR-08`), or anonymizing a deleted user account (`BR-14`). |
| **`ON DELETE CASCADE`** | Ephemeral auth tokens/sessions, 1:1 `user_profiles`, `role_permissions`, `topics`, `task_subtasks`, `availability_*`, `notifications`, `feature_entitlements`, `ai_messages(conversation_id)` | Dependent child rows have no standalone meaning once their owning parent record is permanently removed. |
| **`ON UPDATE CASCADE`** | All foreign keys | Preserves referential consistency if surrogate identifiers are ever migrated. |
