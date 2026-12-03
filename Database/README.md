# Database (MySQL 8+ InnoDB)

Central MySQL persistence design, consolidated schema, incremental migrations, seed scripts, utility SQL scripts, and technical documentation for **Smart AI Study Planner** (SRS v2.0).

## Directory Structure

- `schema/`
  - `schema.sql` — Consolidated complete MySQL 8+ DDL (34 tables, 2 analytics views, 29 secondary indexes).
  - `sql/001..019_*.sql` — Modular domain reference DDL synchronized with `schema.sql`.
  - `erd/entity_relationship_diagram.md` — Canonical Mermaid ERD, attribute summary, cardinalities, and integrity constraints.
- `migrations/`
  - `001_create_users_and_rbac.sql` through `016_create_analytics_views.sql` — Ordered, incremental SQL migrations tracked in `schema_migrations`.
- `seeds/`
  - `seed_roles.sql`, `seed_permissions.sql`, `seed_subscription_plans.sql` — Production-safe idempotent reference seeds.
  - `001_seed_roles.sql` through `004_seed_sample_data.sql` + `README.md` — Ordered local development seed suite (zero secrets / zero real PII).
- `scripts/`
  - `create_database.sql` — Safe database creation (`utf8mb4_unicode_ci`).
  - `verify_schema.sql` — Read-only schema, FK, engine, monetary type, and index verification queries.
  - `reset_development_database.sql` — Manual development-only reset utility (never run in production).
- `docs/`
  - `database-design.md` — Core architecture, normalization, and UTC/security decisions.
  - `DATABASE_SCHEMA_DOCUMENTATION.md` — Detailed schema specification aligned with `schema.sql`.
  - `ENTITY_RELATIONSHIP_DOCUMENTATION.md` — Complete ER analysis and referential integrity rules.
  - `DATABASE_SETUP_GUIDE.md` — MySQL 8+ setup, least-privilege user template, and verification steps.
  - `DATABASE_MIGRATION_GUIDE.md` — Exact migration execution order, tracking, and rollback guidance.
  - `DATABASE_SEEDING_GUIDE.md` — Reference vs. development seeding and bcrypt cost-12 hash procedure.
  - `DATABASE_INDEXING_STRATEGY.md` — Composite index rationale mapped to SRS §11.1 query patterns.
  - `table-descriptions.md`, `relationships.md`, `data-dictionary.md` — Quick-reference lookup matrices.
- `backups/` — Local backup directory placeholder (`.gitkeep` only; never commit SQL dumps).

> **Note:** Runtime database pool & transaction code belongs exclusively in `Server/src/database/connection.js`.
> **Status:** Complete MySQL schema, 16 ordered migrations, reference & development seeds, utility scripts, and documentation initialized and statically validated (not executed against a live database).
