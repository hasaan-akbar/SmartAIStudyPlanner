# Smart AI Study Planner — MySQL Database Design

**Database Engine:** MySQL 8.0+ (`InnoDB`)  
**Character Set / Collation:** `utf8mb4` / `utf8mb4_unicode_ci`  
**Timezone Standard:** UTC (`Z`) enforced on the runtime pool (`Server/src/config/database.js`) and stored across all `DATETIME(3)` / `TIMESTAMP` columns (`BR-02`).  
**Primary Requirements Source:** `Docs/SRS/Smart_AI_Study_Planner_SRS_v2_6th_Semester.docx` (SRS v2.0, §5, §7, §8, §11, §13, §15).

---

## 1. Directory Organization & Single-Source-of-Truth Alignment

All MySQL artifacts live exclusively under root `Database/` (no SQL files are duplicated inside `Server/` or `Client/`):

| Directory / File | Responsibility |
|---|---|
| `Database/schema/schema.sql` | Consolidated full-database MySQL 8+ DDL (34 tables + 2 analytics views + 29 secondary indexes). |
| `Database/schema/sql/001..019_*.sql` | Modular reference DDL split by logical domain (kept in 1:1 parity with `schema.sql`). |
| `Database/schema/erd/entity_relationship_diagram.md` | Canonical ERD documentation (Mermaid diagram, PK/FK/cardinality matrix, constraints). |
| `Database/migrations/001..016_*.sql` | Ordered, incremental SQL migrations executed sequentially and tracked in `schema_migrations`. |
| `Database/seeds/seed_*.sql` | Production-safe idempotent reference seeds (`roles`, `permissions`, `subscription_plans` + entitlements). |
| `Database/seeds/001..004_*.sql` + `README.md` | Ordered development sample seeds (synthetic `@example.test` records, zero secrets). |
| `Database/scripts/` | Manual SQL utilities (`create_database.sql`, `verify_schema.sql`, development-only `reset_development_database.sql`). |
| `Database/docs/` | Complete database documentation suite (design, schema, ERD, setup, migration, seeding, indexing, data dictionary). |
| `Database/backups/.gitkeep` | Tracks backup folder without committing raw SQL dumps. |

---

## 2. Core Architectural & Normalization Decisions

1. **Relational Normalization (3NF) Without Redundant Tables:**
   - All 22 SRS §11 core entities are normalized cleanly with surrogate `BIGINT UNSIGNED` / `SMALLINT UNSIGNED` keys (and strict 1:1 PK=FK on `user_profiles`).
   - **Analytics (`FR-DASH-01`, `FR-DASH-02`):** No denormalized `analytics` fact table was created because SRS `FR-DASH-02` mandates calculating analytics from persisted `study_sessions`, `tasks`, `exams`, and `subjects` with disclosed date ranges. Two read-only SQL views (`v_user_subject_study_summary`, `v_user_task_status_summary`) and composite indexes support dashboard/progress queries cleanly.
   - **RBAC (`roles`, `permissions`, `role_permissions`):** Normalized M:N junction table while keeping `users.role ENUM('STUDENT','ADMIN')` for zero-join JWT authentication checks (`SRS §4.1`).
2. **Strict Multi-Tenant Ownership Isolation (`BR-01`, SRS §11.2):**
   - Every learner-owned entity includes `user_id` directly (or derives ownership through a single parent FK such as `topics.subject_id`, `task_subtasks.task_id`, `ai_messages.conversation_id`).
   - Backend queries MUST bind `user_id = ?` from the authenticated JWT rather than client-supplied IDs.
3. **Financial, Webhook & Audit Integrity (`SRS §11.1`, `BR-10`, `BR-13`, `BR-14`, `BR-15`):**
   - Monetary values (`subscription_plans.price`, `payments.amount`, `invoices.amount`) use `DECIMAL(10, 2)` exclusively.
   - `subscriptions`, `payments`, `invoices`, and `admin_audit_logs` enforce `ON DELETE RESTRICT` so financial and compliance history is never silently cascade-deleted.
   - `payment_webhook_events` enforces `UNIQUE (provider, event_id)` for idempotent webhook processing.
   - Raw credit card numbers, CVV, and gateway secrets are strictly prohibited from storage.
4. **Authentication & AI Privacy (`FR-AUTH-03`, `FR-AUTH-06`, `SRS §13.3`):**
   - Passwords are stored exclusively as adaptive bcrypt hashes (`password_hash`).
   - Session refresh tokens and single-use verification/reset tokens are stored exclusively as 64-character SHA-256 digests (`token_hash`).
   - `ai_requests` records telemetry only (`provider`, `model`, `status`, `token_usage`, `latency_ms`, `error_category`) without persisting sensitive PII or secrets.
