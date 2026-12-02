# Smart AI Study Planner — MySQL Database Design

**Database Engine:** MySQL 8+ (`InnoDB`)  
**Character Set / Collation:** `utf8mb4` / `utf8mb4_unicode_ci`  
**Timezone Standard:** UTC (`Z`) enforced at pool level (`Server/src/config/database.js`) and stored in `DATETIME(3)` / `TIMESTAMP` columns (`BR-02`).  
**Primary Requirements Source:** `Docs/SRS/Smart_AI_Study_Planner_SRS_v2_6th_Semester.docx` (§5, §11).

---

## 1. Directory Organization & Alignment Mapping

To honor the existing project layout (`Database/README.md` and `Docs/architecture/STRUCTURE_DECISIONS.md`) without duplicating schema or migration systems, the database artifacts are organized as follows:

| Proposed Path | Final Aligned Location | Rationale |
|---|---|---|
| `Database/schema/sql/001..019_*.sql` | `Database/schema/sql/001..019_*.sql` | Modular, ordered reference DDL files inside the existing `Database/schema/` directory. |
| `Database/schema/erd/*.png` | `Database/schema/erd/` | Reserved for exported conceptual, logical, and physical ERD image diagrams (pending visual diagram generation). |
| `Database/migrations/` | `Database/migrations/` | Reserved for incremental, version-controlled runtime SQL migrations executed by `Server/scripts/database/runMigrations.js` and tracked in `schema_migrations`. |
| `Database/seeds/seed_*.sql` | `Database/seeds/seed_*.sql` | Controlled, idempotent reference seed scripts (`roles`, `permissions`, `subscription_plans` + `feature_entitlements`). |
| `Database/documentation/*.md` | `Database/docs/*.md` | Placed inside the **existing** `Database/docs/` folder rather than creating a duplicate `Database/documentation/` directory. |
| `Database/backups/.gitkeep` | `Database/backups/.gitkeep` | Tracks the local backup directory without committing SQL dumps. |
| `Server/src/database/` | `Server/src/database/connection.js` | Single runtime MySQL connection pool & transaction manager; SQL scripts are **never** duplicated inside `Server/src/database/`. |

---

## 2. Core Design Principles

1. **Single Transactional Store (SRS §5):** MySQL is the sole transactional database. NoSQL/MongoDB persistence is excluded.
2. **Strict Ownership Isolation (`BR-01`, SRS §11.2):** Every learner-owned domain entity links explicitly to `users.id` (directly via `user_id` or through an owned parent such as `subjects` / `tasks`). Repository queries always bind `user_id = ?` from the authenticated JWT—never from client request bodies.
3. **Financial & Audit Integrity (`SRS §11.1`, `BR-13`, `BR-14`, `BR-15`):**
   - All monetary fields use `DECIMAL(10, 2)` (never `FLOAT`/`DOUBLE`).
   - Financial (`subscriptions`, `payments`, `invoices`) and governance (`admin_audit_logs`) tables use `ON DELETE RESTRICT` to prevent accidental cascade deletion of accounting or compliance history.
   - `payment_webhook_events` enforces `UNIQUE (provider, event_id)` for idempotent webhook processing.
   - Raw card numbers, CVV, and gateway secrets are never stored.
4. **Credential & Token Security (`FR-AUTH-03`, `FR-AUTH-06`, `NFR-SEC-02`):**
   - Passwords are stored exclusively as adaptive bcrypt hashes (`password_hash`).
   - Refresh sessions (`user_sessions`), email verification tokens, and password reset tokens are stored exclusively as 64-char SHA-256 hex digests (`token_hash`).
5. **Migration & Seed Strategy:**
   - `Database/schema/sql/001..019_*.sql` represent the canonical modular DDL baseline.
   - When Phase 2 database deployment begins, sequential runtime migrations will be authored in `Database/migrations/` and applied via `Server/scripts/database/runMigrations.js` inside transactions recorded in `schema_migrations`.
   - Reference seeds in `Database/seeds/` use `INSERT ... ON DUPLICATE KEY UPDATE` / `INSERT IGNORE` so they remain safely idempotent.
