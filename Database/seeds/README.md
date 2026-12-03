# Database Seed Scripts (`Database/seeds/`)

This directory contains controlled, idempotent MySQL seed scripts separated into **Production-Safe Reference Seeds** and **Development-Only Sample Seeds**.

## 1. Seed Inventory

### Production-Safe Reference Seeds
Run these in **any** environment (local, test, staging, production) after schema migrations:
1. `seed_roles.sql` — Canonical RBAC roles (`STUDENT`, `ADMIN`).
2. `seed_permissions.sql` — Fine-grained permissions and `role_permissions` mappings.
3. `seed_subscription_plans.sql` — Configurable `free`, `premium_monthly`, and `premium_annual` plan definitions and default `feature_entitlements`.

### Ordered Development Sample Seeds (DEVELOPMENT / LOCAL TESTING ONLY)
**NEVER execute `002`–`004` against a production database:**
1. `001_seed_roles.sql` — Idempotent consolidated reference seed (roles, permissions, subscription plans, and entitlements).
2. `002_seed_admin.sql` — Synthetic local admin (`dev.admin@example.test`) and demo student (`demo.student@example.test`), profile, and initial `FREE` subscription.
3. `003_seed_subjects.sql` — Sample university subjects (`CS-301`, `CS-304`, `CS-312`) and syllabus topics.
4. `004_seed_sample_data.sql` — Sample tasks, subtasks, exams, weekly availability rules, active study plan, completed/scheduled sessions, notification, and default `system_settings`.

## 2. Security Policy & Admin Password Hashing

- **Zero Secrets in SQL:** No real passwords, real bcrypt hashes, API keys, or personal email addresses are stored in this directory.
- `002_seed_admin.sql` inserts a non-verifiable placeholder string (`REPLACE_WITH_BCRYPT_COST12_HASH_BEFORE_DEV_LOGIN`) for `password_hash`.
- To enable local login for a development account, generate a bcrypt hash (cost factor `>= 12`, per `FR-AUTH-03` / `NFR-SEC-02`) locally and update the row:

```bash
# Run from Server/ using the already-installed bcryptjs dependency (do not commit the output):
node -e "import('bcryptjs').then(async ({ default: b }) => console.log(await b.hash(process.env.DEV_TEMP_PASSWORD, 12)))"
```

See `Database/docs/DATABASE_SEEDING_GUIDE.md` for complete execution instructions and verification queries.
