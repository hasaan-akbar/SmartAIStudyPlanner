# Database (MySQL)

Central location for Smart AI Study Planner MySQL design, modular DDL, migrations, seeds, and database documentation.

## Directory Responsibilities

- `docs/` — Canonical database documentation (`database-design.md`, `table-descriptions.md`, `relationships.md`, `data-dictionary.md`). *Note: Maps the proposed `Database/documentation/` files into this existing directory to avoid duplicate documentation folders.*
- `schema/sql/` — Ordered modular reference DDL scripts (`001_create_database.sql` through `019_create_indexes_and_constraints.sql`) aligned with SRS v2.0 §11.
- `schema/erd/` — Reserved for exported conceptual, logical, and physical ERD image diagrams.
- `migrations/` — Sequential, version-controlled runtime SQL migrations executed by `Server/scripts/database/runMigrations.js` and tracked in `schema_migrations`.
- `seeds/` — Controlled, idempotent reference seed scripts (`seed_roles.sql`, `seed_permissions.sql`, `seed_subscription_plans.sql`).
- `backups/` — Local backup directory placeholder (`.gitkeep` only; never commit real SQL dumps).

> **Note:** Runtime MySQL pool & transaction management belongs exclusively in `Server/src/database/connection.js`. Do not duplicate SQL schema or migration scripts across `Server/` and `Database/`.
> **Status:** Structural DDL baseline, reference seeds, and database documentation initialized (non-destructive; not yet executed against a live MySQL instance).
