# Database Setup Guide (MySQL 8.0+)

This guide explains how to initialize a local, test, or staging MySQL database for **Smart AI Study Planner** using the SQL artifacts in `Database/`.

---

## 1. Prerequisites

- **MySQL Server 8.0+** (InnoDB enabled; `CHECK` constraint enforcement supported natively in MySQL 8.0.16+).
- MySQL CLI (`mysql`) or a MySQL administration client.
- Node.js `v20+` (verified on `v24.21.0`) if inspecting migrations/seeds via `Server/scripts/database/`.

---

## 2. Step-by-Step Local Database Initialization

### Step 1 — Create the Database
Run the non-destructive database creation script:
```bash
mysql -u root -p < Database/scripts/create_database.sql
```

### Step 2 — Create a Least-Privilege Application User (SRS §15)
Never connect the Express backend as MySQL `root`. Create a dedicated user with privileges scoped strictly to `smart_ai_study_planner` (replace `<strong_password_here>` locally; **never commit real credentials**):

```sql
CREATE USER IF NOT EXISTS 'sasp_app'@'localhost'
  IDENTIFIED BY '<strong_password_here>';

GRANT SELECT, INSERT, UPDATE, DELETE, CREATE TEMPORARY TABLES
  ON `smart_ai_study_planner`.*
  TO 'sasp_app'@'localhost';

-- For migration execution use a separate DBA/migrator account with DDL grants:
-- GRANT CREATE, ALTER, INDEX, DROP, REFERENCES, CREATE VIEW ON `smart_ai_study_planner`.* TO 'sasp_migrator'@'localhost';

FLUSH PRIVILEGES;
```

### Step 3 — Apply Schema (Choose One Method)

**Option A — Ordered Incremental Migrations (Recommended):**
Apply `Database/migrations/001_create_users_and_rbac.sql` through `016_create_analytics_views.sql` in ascending numeric order (see `Database/docs/DATABASE_MIGRATION_GUIDE.md`).

**Option B — Single Consolidated Schema Bootstrap (Fresh Empty DB Only):**
```bash
mysql -u <migrator_user> -p < Database/schema/schema.sql
```

### Step 4 — Seed Reference Data (and Optional Local Dev Data)
See `Database/docs/DATABASE_SEEDING_GUIDE.md` for exact commands and the secure bcrypt cost-12 password hash workflow.

### Step 5 — Configure Backend Environment (Local Only)
Copy `Server/.env.example` to `Server/.env` (untracked by `.gitignore`) and populate:
- `DB_HOST=localhost`
- `DB_PORT=3306`
- `DB_NAME=smart_ai_study_planner`
- `DB_USER=sasp_app`
- `DB_PASSWORD=<your_local_password>`
- `DB_TIMEZONE=Z` (enforces UTC alignment per `BR-02`)

### Step 6 — Verify Schema Integrity
Run the read-only verification script:
```bash
mysql -u <migrator_user> -p < Database/scripts/verify_schema.sql
```
Expected results:
- `DEFAULT_CHARACTER_SET_NAME = utf8mb4`, `DEFAULT_COLLATION_NAME = utf8mb4_unicode_ci`
- `34` base tables (`InnoDB`) and `2` views
- `0` non-InnoDB or non-`utf8mb4_unicode_ci` tables
- All `price`/`amount` columns typed as `decimal(10,2)`

---

## 3. Isolated Test Database Setup

`Server/tests/setup/testDatabase.js` enforces a safety guard requiring `test` in the database name (`smart_ai_study_planner_test`). Create it separately using the commented block in `Database/scripts/create_database.sql` and apply `Database/migrations/001..016_*.sql` against that isolated schema.
