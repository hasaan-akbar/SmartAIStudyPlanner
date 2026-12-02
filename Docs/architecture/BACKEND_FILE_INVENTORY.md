# Backend & Database File Inventory

**Date:** 2026-12-03  
**Legend:**
- **Newly Created:** File created during this initialization task.
- **Populated (Existing 0-byte):** Pre-existing empty entry point populated with initial architecture code.
- **Preserved (Existing):** Pre-existing file inspected and kept intact.
- **Updated (Existing):** Pre-existing documentation file updated to reflect aligned structure.
- **Pending (Binary Asset):** External diagram image export not fabricated as code.

---

## 1. Server Core, Config, Middleware, Utils, Constants, Providers & Jobs (`Server/src/`)

| File Path | Module / Layer | Responsibility | Status | Key Dependencies |
|---|---|---|---|---|
| `Server/src/app.js` | Entry | Express v5 application factory & middleware pipeline | Populated (Existing 0-byte) | `express`, `cors`, `config/*`, `middleware/*`, `routes/*` |
| `Server/src/server.js` | Entry | HTTP server bootstrap, job registration, graceful shutdown | Populated (Existing 0-byte) | `app.js`, `config/environment.js`, `database/connection.js`, `jobs/*` |
| `Server/src/config/environment.js` | Config | Typed env loader & secret-safe validation | Newly Created | `dotenv` |
| `Server/src/config/database.js` | Config | MySQL pool config (`utf8mb4`, UTC `Z`) | Newly Created | `config/environment.js` |
| `Server/src/config/ai.js` | Config | Provider-independent AI adapter config | Newly Created | `config/environment.js` |
| `Server/src/config/cors.js` | Config | Strict CORS allowlist (`credentials: true`, idempotency headers) | Newly Created | `config/environment.js` |
| `Server/src/config/logger.js` | Config | Structured logging & redaction policy | Newly Created | `config/environment.js` |
| `Server/src/config/security.js` | Config | Bcrypt rounds, JWT TTLs, refresh cookie & rate-limit settings | Newly Created | `config/environment.js` |
| `Server/src/constants/httpStatus.js` | Constants | Standard HTTP status code constants | Newly Created | None |
| `Server/src/constants/errorCodes.js` | Constants | Canonical machine-readable API error codes | Newly Created | None |
| `Server/src/constants/roles.js` | Constants | `STUDENT` / `ADMIN` roles & account lifecycle statuses | Newly Created | None |
| `Server/src/constants/permissions.js` | Constants | Fine-grained RBAC permissions & role mapping | Newly Created | `constants/roles.js` |
| `Server/src/constants/subscriptionPlans.js` | Constants | Plan codes, SRS lifecycle states & entitlement keys | Newly Created | None |
| `Server/src/utils/ApiError.js` | Utils | Operational error class & HTTP factory methods | Newly Created | `constants/httpStatus.js`, `constants/errorCodes.js` |
| `Server/src/utils/ApiResponse.js` | Utils | Standard success JSON response envelope | Newly Created | `constants/httpStatus.js` |
| `Server/src/utils/asyncHandler.js` | Utils | Express async route wrapper | Newly Created | None |
| `Server/src/utils/logger.js` | Utils | Structured JSON logger with recursive secret redaction | Newly Created | None |
| `Server/src/utils/passwordUtils.js` | Utils | Bcrypt hashing (cost >= 12) & strength validation | Newly Created | `bcryptjs` |
| `Server/src/utils/tokenUtils.js` | Utils | JWT signing/verification & SHA-256 opaque token helpers | Newly Created | `jsonwebtoken`, `node:crypto` |
| `Server/src/utils/dateUtils.js` | Utils | UTC conversion, IANA timezone & interval overlap checks | Newly Created | None |
| `Server/src/validators/common.validation.js` | Validators | Shared ID, email, ISO date & pagination validators | Newly Created | None |
| `Server/src/database/connection.js` | Database | Lazy MySQL pool, parameterized queries, transactions & health check | Newly Created | `mysql2/promise`, `config/database.js`, `utils/logger.js` |
| `Server/src/middleware/authenticate.js` | Middleware | Strict & optional Bearer JWT verification | Newly Created | `utils/tokenUtils.js`, `config/security.js` |
| `Server/src/middleware/authorize.js` | Middleware | Role and permission authorization guards | Newly Created | `constants/roles.js`, `constants/permissions.js` |
| `Server/src/middleware/validateRequest.js` | Middleware | Express v5-safe request validation into `req.validated` | Newly Created | `utils/ApiError.js` |
| `Server/src/middleware/checkEntitlement.js` | Middleware | Server-side subscription & quota gate boundary | Newly Created | `utils/ApiError.js` |
| `Server/src/middleware/rateLimiter.js` | Middleware | Sliding-window rate limiters (global, auth, AI) | Newly Created | `config/security.js`, `utils/ApiError.js` |
| `Server/src/middleware/errorHandler.js` | Middleware | Centralized 4-arg SRS §12.1 error formatter | Newly Created | `config/environment.js`, `utils/ApiError.js`, `utils/logger.js` |
| `Server/src/middleware/notFound.js` | Middleware | Express v5 catch-all 404 handler | Newly Created | `utils/ApiError.js` |
| `Server/src/middleware/requestLogger.js` | Middleware | `X-Request-Id` correlation & redacted request logging | Newly Created | `node:crypto`, `utils/logger.js` |
| `Server/src/middleware/securityHeaders.js` | Middleware | Defense-in-depth HTTP security headers | Newly Created | `config/environment.js` |
| `Server/src/providers/ai/aiProvider.interface.js` | Providers/AI | Abstract AI adapter contract | Newly Created | `utils/ApiError.js` |
| `Server/src/providers/ai/configuredAIProvider.js` | Providers/AI | Env-configured AI provider adapter boundary | Newly Created | `config/ai.js`, `aiProvider.interface.js` |
| `Server/src/providers/ai/aiProvider.factory.js` | Providers/AI | AI adapter resolver & singleton factory | Newly Created | `config/ai.js`, `configuredAIProvider.js` |
| `Server/src/providers/email/emailProvider.js` | Providers/Email | Transactional email transport abstraction | Newly Created | `config/environment.js`, `emailTemplates/*` |
| `Server/src/providers/email/emailTemplates/welcomeEmail.js` | Providers/Email | Welcome & verification email template | Newly Created | None |
| `Server/src/providers/email/emailTemplates/passwordResetEmail.js` | Providers/Email | Password reset email template | Newly Created | None |
| `Server/src/providers/email/emailTemplates/subscriptionEmail.js` | Providers/Email | Subscription lifecycle email template | Newly Created | None |
| `Server/src/providers/payment/paymentProvider.interface.js` | Providers/Payment | Abstract payment gateway contract | Newly Created | `utils/ApiError.js` |
| `Server/src/providers/payment/configuredPaymentProvider.js` | Providers/Payment | Payment adapter & constant-time HMAC webhook verification | Newly Created | `node:crypto`, `utils/tokenUtils.js` |
| `Server/src/jobs/jobScheduler.js` | Jobs | Opt-in periodic background job scheduler | Newly Created | `config/environment.js`, `utils/logger.js` |
| `Server/src/jobs/reminder.job.js` | Jobs | Study/deadline reminder dispatch job shell | Newly Created | `utils/logger.js` |
| `Server/src/jobs/subscriptionExpiry.job.js` | Jobs | Subscription expiry & grace-period sweep job shell | Newly Created | `utils/logger.js` |
| `Server/src/jobs/studyPlanMaintenance.job.js` | Jobs | Stale draft cleanup & maintenance job shell | Newly Created | `utils/logger.js` |
| `Server/src/routes/health.routes.js` | Routes | Liveness & optional MySQL readiness probe | Newly Created | `database/connection.js`, `utils/ApiResponse.js` |
| `Server/src/routes/index.js` | Routes | Master `/api/v1` router mounting all 16 modules | Newly Created | All `modules/*/*.routes.js`, `health.routes.js` |

---

## 2. Server Feature Modules (`Server/src/modules/` — 16 Modules, 91 Files)

| Module | Files Created (All `Newly Created`) | Primary Responsibility |
|---|---|---|
| `auth` (6) | `auth.routes.js`, `auth.controller.js`, `auth.service.js`, `auth.repository.js`, `auth.validation.js`, `auth.constants.js` | Registration, login, refresh, logout, email verification, password reset, active sessions (`FR-AUTH-01..07`) |
| `users` (5) | `user.routes.js`, `user.controller.js`, `user.service.js`, `user.repository.js`, `user.validation.js` | Profile settings, schedule preferences, avatar endpoints, account deletion (`FR-PROF-01..02`, `FR-ACCOUNT-01`) |
| `onboarding` (5) | `onboarding.routes.js`, `onboarding.controller.js`, `onboarding.service.js`, `onboarding.repository.js`, `onboarding.validation.js` | First-time academic profile & onboarding completion workflow |
| `subjects` (6) | `subject.routes.js`, `subject.controller.js`, `subject.service.js`, `subject.repository.js`, `subject.validation.js`, `topic.service.js` | Subject CRUD, overview aggregation, archive/delete protection & syllabus topics (`FR-SUBJ-01..03`) |
| `tasks` (6) | `task.routes.js`, `task.controller.js`, `task.service.js`, `task.repository.js`, `task.validation.js`, `subtask.service.js` | Task CRUD, status updates, filtering/sorting & ordered subtasks (`FR-TASK-01..04`) |
| `exams` (5) | `exam.routes.js`, `exam.controller.js`, `exam.service.js`, `exam.repository.js`, `exam.validation.js` | Exam & syllabus deadline tracking (`FR-EXAM-01`) |
| `availability` (5) | `availability.routes.js`, `availability.controller.js`, `availability.service.js`, `availability.repository.js`, `availability.validation.js` | Recurring weekly windows & unavailable exceptions (`FR-AVAIL-01`, `BR-05`) |
| `planner` (8) | `planner.routes.js`, `planner.controller.js`, `planner.service.js`, `planner.repository.js`, `planner.validation.js`, `planGenerator.service.js`, `planOptimizer.service.js`, `planAdjustment.service.js` | AI/deterministic plan generation, deterministic validation, draft confirmation & regeneration (`FR-PLAN-01..05`) |
| `sessions` (5) | `session.routes.js`, `session.controller.js`, `session.service.js`, `session.repository.js`, `session.validation.js` | Focus timer sessions, rescheduling, completion & actual duration logging (`FR-SESSION-01..02`) |
| `calendar` (4) | `calendar.routes.js`, `calendar.controller.js`, `calendar.service.js`, `calendar.repository.js` | Timetable aggregation & supplementary calendar events |
| `analytics` (4) | `analytics.routes.js`, `analytics.controller.js`, `analytics.service.js`, `analytics.repository.js` | Dashboard summary & persisted-data progress analytics (`FR-DASH-01..02`) |
| `notifications` (5) | `notification.routes.js`, `notification.controller.js`, `notification.service.js`, `notification.repository.js`, `notification.validation.js` | In-app notifications, read states & channel preferences (`FR-NOTIF-01..02`) |
| `subscriptions` (5) | `subscription.routes.js`, `subscription.controller.js`, `subscription.service.js`, `subscription.repository.js`, `subscription.validation.js` | Plan catalog, user subscription state, entitlements & usage quotas (`FR-PLAN-TIER-01`) |
| `payments` (6) | `payment.routes.js`, `payment.controller.js`, `payment.service.js`, `payment.repository.js`, `payment.validation.js`, `webhook.controller.js` | Checkout sessions, billing portal, transaction history, receipts & raw-body signed webhooks (`BR-10`, `BR-13`) |
| `ai` (7) | `ai.routes.js`, `ai.controller.js`, `ai.service.js`, `aiUsage.service.js`, `ai.repository.js`, `promptBuilder.service.js`, `ai.validation.js` | AI usage metering, prompt minimization, assistant conversations & recommendations (`FR-AI-01..04`) |
| `admin` (9) | `admin.routes.js`, `admin.controller.js`, `admin.service.js`, `admin.repository.js`, `userManagement.service.js`, `planManagement.service.js`, `aiUsage.service.js`, `auditLog.service.js`, `admin.validation.js` | Isolated Admin console, user moderation, plan/quota config, AI logs, audit trail, support triage & settings (`FR-ADMIN-01..04`) |

---

## 3. Server Tests, Scripts & Root Files (`Server/`)

| File Path | Category | Responsibility | Status |
|---|---|---|---|
| `Server/tests/setup/testDatabase.js` | Testing | Isolated MySQL test DB pool with `_test` safety guard | Newly Created |
| `Server/tests/unit/utils/coreUtils.test.js` | Testing | Smoke unit test suite (`node:test`) verifying core utils & validators | Newly Created |
| `Server/scripts/database/runMigrations.js` | Scripts | Dry-run-safe migration inspector/runner targeting root `Database/migrations/` | Newly Created |
| `Server/scripts/database/seedDatabase.js` | Scripts | Dry-run-safe seed inspector/runner targeting root `Database/seeds/` | Newly Created |
| `Server/scripts/maintenance/cleanupExpiredData.js` | Scripts | Dry-run-safe expired token/session cleanup utility | Newly Created |
| `Server/scripts/development/checkEnvironment.js` | Scripts | Secret-safe environment readiness diagnostic | Newly Created |
| `Server/package.json` | Manifest | Backend ESM manifest & installed dependencies | Preserved (Existing) |
| `Server/package-lock.json` | Manifest | Dependency lockfile | Preserved (Existing) |
| `Server/.env.example` | Config Template | Secret-safe placeholder env template | Preserved (Existing) |
| `Server/README.md` | Docs | Server overview | Preserved (Existing) |

---

## 4. Database Files (`Database/`)

| File Path | Category | Responsibility | Status |
|---|---|---|---|
| `Database/schema/sql/001_create_database.sql` .. `019_create_indexes_and_constraints.sql` (19 files) | Schema DDL | Complete modular MySQL 8 InnoDB DDL & indexes aligned with SRS §11 | Newly Created |
| `Database/seeds/seed_roles.sql`, `seed_permissions.sql`, `seed_subscription_plans.sql` (3 files) | Seeds | Idempotent reference seeds for roles, RBAC permissions, plans & entitlements | Newly Created |
| `Database/docs/database-design.md`, `table-descriptions.md`, `relationships.md`, `data-dictionary.md` (4 files) | Database Docs | Database architecture, table map, relationships & data dictionary (mapped into existing `Database/docs/`) | Newly Created |
| `Database/backups/.gitkeep`, `Database/schema/erd/.gitkeep`, `Database/migrations/.gitkeep` | Directory Tracking | Preserve empty VCS directories cleanly | Newly Created |
| `Database/README.md` | Docs | Updated overview documenting aligned SQL, migration & `docs/` layout | Updated (Existing) |
| `Database/schema/erd/{conceptual-erd,logical-erd,physical-erd}.png` | ERD Diagrams | Visual ERD image exports | Pending (Binary Asset) |
