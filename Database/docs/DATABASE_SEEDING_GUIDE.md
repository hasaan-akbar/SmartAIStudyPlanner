# Database Seeding Guide

All seed scripts live in `Database/seeds/` and are strictly divided between **production-safe reference seeds** and **development-only sample seeds**.

---

## 1. Seed Categories & Safe Execution Order

### A. Production & All Environments (Reference Seeds Only)
Run these after applying migrations `001`–`016`:
1. `Database/seeds/seed_roles.sql`
2. `Database/seeds/seed_permissions.sql`
3. `Database/seeds/seed_subscription_plans.sql`

*(Alternatively, `Database/seeds/001_seed_roles.sql` applies the exact same idempotent reference dataset in a single file.)*

### B. Local Development & Testing ONLY (Sample Dataset)
**NEVER run `002`–`004` in production or staging:**
1. `Database/seeds/001_seed_roles.sql` — Roles, permissions, role mappings, Free/Premium plans, and entitlements.
2. `Database/seeds/002_seed_admin.sql` — Synthetic dev admin (`dev.admin@example.test`) and demo learner (`demo.student@example.test`) with `user_profiles` and `FREE` subscription.
3. `Database/seeds/003_seed_subjects.sql` — Three sample university subjects (`CS-301`, `CS-304`, `CS-312`) and five syllabus topics.
4. `Database/seeds/004_seed_sample_data.sql` — Sample tasks, subtasks, upcoming exams, weekly availability rules, active study plan, completed & scheduled study sessions, in-app notification, and default `system_settings`.

All seed files use `ON DUPLICATE KEY UPDATE`, `INSERT IGNORE`, or `NOT EXISTS` guards so re-running them in local development will not produce duplicate rows or FK errors.

---

## 2. Secure Admin & Demo Password Procedure (FR-AUTH-03, NFR-SEC-02)

Per security requirements, **no plaintext passwords or real hashes are stored in `Database/seeds/`**. Accounts inserted by `002_seed_admin.sql` receive a non-functional placeholder (`REPLACE_WITH_BCRYPT_COST12_HASH_BEFORE_DEV_LOGIN`) that `bcryptjs.compare()` will always reject.

To activate local development sign-in for a seeded user:

1. Generate a bcrypt hash (cost factor **12**) locally from `Server/` without echoing the secret into git-tracked files:
   ```powershell
   # PowerShell (local terminal only)
   $env:DEV_TEMP_PASSWORD = "<choose_a_strong_local_dev_password>"
   node -e "import('bcryptjs').then(async ({ default: b }) => console.log(await b.hash(process.env.DEV_TEMP_PASSWORD, 12)))"
   Remove-Item Env:DEV_TEMP_PASSWORD
   ```
2. Update the seeded user's `password_hash` directly in your local MySQL instance:
   ```sql
   UPDATE `users`
   SET `password_hash` = '<generated_bcrypt_cost12_hash>'
   WHERE `email` = 'dev.admin@example.test';
   ```
3. In production, provision the initial administrator account via a controlled, audited bootstrap CLI or secure DBA procedure—never via sample SQL seeds.

---

## 3. Previewing Seeds Safely

Inspect discovered seed files without executing SQL:
```bash
node Server/scripts/database/seedDatabase.js
```
