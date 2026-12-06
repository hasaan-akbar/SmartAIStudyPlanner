# Smart AI Study Planner — Backend REST API (`Server/`)

Production-oriented Node.js (ESM) + Express v5 + MySQL (`mysql2`) backend for **Smart AI Study Planner**.

## 1. Architecture Overview

Every domain module follows a strict four-layer architecture:

```
HTTP Request
  → Security Headers → Request Logger (UUID correlation) → Strict CORS
  → Raw-Body Payment Webhooks (/api/v1/webhooks/payment/:provider)
  → Bounded JSON/URL Parser (1 MB) → Global Rate Limiter
  → Route (Auth, RBAC, Rate Limiter, Server-Side Entitlement, Schema Validation)
  → Controller (HTTP translation & ApiResponse envelopes)
  → Service (Business rules, transactions, provider orchestration)
  → Repository (Parameterized SQL via mysql2 pool, strictly user_id-scoped)
  → Centralized 4-Argument Error Handler
```

### Directory Responsibilities

- `src/server.js` — HTTP server entry point, runtime secret validation, graceful shutdown.
- `src/app.js` — Express v5 application factory (testable independently of network port binding).
- `src/config/` — Environment validation, MySQL pool config (`utf8mb4`, UTC `'Z'`, `multipleStatements: false`), CORS allowlist, security policy, AI/provider settings.
- `src/modules/` — 16 implemented domain modules (`auth`, `onboarding`, `users`, `subjects`, `tasks`, `exams`, `availability`, `planner`, `ai`, `sessions`, `calendar`, `analytics`, `notifications`, `subscriptions`, `payments`, `support`, `search`, `admin`).
- `src/middleware/` — `authenticate`, `optionalAuthenticate`, `authorize`, `requirePermissions`, `checkEntitlement`, `validateRequest`, `rateLimiter`, `securityHeaders`, `requestLogger`, `notFound`, `errorHandler`.
- `src/providers/` — Replaceable external provider adapters (`ai/` supporting Gemini, Groq, OpenAI with timeout & fallback; `email/` SMTP/log fallback; `payment/` Stripe REST + HMAC-SHA256 webhook verification).
- `src/database/` — Lazy singleton `mysql2/promise` pool (`executeQuery`, `withTransaction`, `checkDatabaseHealth`, `closePool`).
- `src/jobs/` — Optional background job hooks (`ENABLE_BACKGROUND_JOBS=false` by default).
- `tests/` — Automated unit, integration, and API tests (`node --test`).
- `scripts/` — Migration runner (`scripts/database/runMigrations.js`) and environment validator (`scripts/development/checkEnvironment.js`).

---

## 2. Complete API Endpoint Inventory (`/api/v1`)

| Module | Method & Path | Auth / RBAC | Purpose |
|---|---|---|---|
| **Health** | `GET /health`, `GET /api/v1/health`, `GET /api/v1/health/ready` | Public | Liveness & MySQL readiness probe |
| **Auth** | `POST /auth/register`, `POST /auth/login`, `POST /auth/refresh`, `POST /auth/forgot-password`, `POST /auth/reset-password/verify`, `POST /auth/reset-password`, `POST /auth/verify-email`, `POST /auth/resend-verification` | Public + Auth Rate Limit | Registration, JWT login/refresh rotation, email verification, password reset |
| **Auth (Sessions)** | `POST /auth/logout`, `POST /auth/change-password`, `GET /auth/sessions`, `DELETE /auth/sessions/:id`, `POST /auth/sessions/revoke-others` | Bearer JWT | Session lifecycle & account security |
| **Onboarding** | `GET /onboarding/status`, `POST /onboarding/start`, `POST /onboarding/skip`, `GET/PUT /onboarding/academic-profile`, `GET/PUT /onboarding/subjects`, `GET/PUT /onboarding/goals`, `GET/PUT /onboarding/availability`, `POST /onboarding/complete` | Bearer JWT | Guided multi-step onboarding persistence |
| **Profile & Privacy** | `GET/PATCH /users/me`, `GET/PUT /users/me/profile`, `GET/PATCH /users/me/preferences`, `POST/DELETE /users/me/avatar`, `POST /users/me/deletion-request` | Bearer JWT | Profile, preferences, avatar & account deletion request |
| **Integrations & Privacy** | `GET /integrations`, `POST /integrations/:provider/connect`, `DELETE /integrations/:provider`, `GET /privacy/status`, `POST /privacy/exports`, `PUT /privacy/consents`, `POST /privacy/deletion-requests` | Bearer JWT | Connected services, data exports & GDPR consents |
| **Subjects & Topics** | `GET/POST /subjects`, `GET/PATCH/DELETE /subjects/:id`, `GET/POST /subjects/:id/topics`, `PATCH/DELETE /subjects/:id/topics/:topicId` | Bearer JWT | User-owned subjects & syllabus topic mastery |
| **Tasks & Subtasks** | `GET/POST /tasks`, `GET/PATCH/DELETE /tasks/:id`, `PATCH /tasks/:id/status`, `GET /tasks/:id/subtasks`, `PATCH /tasks/:id/subtasks/:subtaskId` | Bearer JWT | Tasks, filtering/pagination & ordered subtasks |
| **Exams** | `GET/POST /exams`, `GET/PATCH/DELETE /exams/:id` | Bearer JWT | Examination scheduling & countdowns |
| **Availability** | `GET/PUT /availability/rules`, `GET/POST /availability/exceptions`, `DELETE /availability/exceptions/:id` | Bearer JWT | Weekly study windows & date exceptions |
| **Study Planner** | `GET /plans/config`, `GET /plans`, `GET /plans/active`, `POST /plans/generate`, `GET /plans/jobs/:jobId`, `GET/PATCH/DELETE /plans/:id`, `POST /plans/:id/regenerate` | Bearer JWT + Entitlement + AI Rate Limit | Deterministic + AI study plan generation, activation & revision |
| **Focus Sessions** | `GET/POST /sessions`, `GET/PATCH/DELETE /sessions/:id`, `POST /sessions/:id/{start,pause,interrupt,resume,complete,cancel}` | Bearer JWT | State-machine focus timer & authoritative duration logging |
| **Calendar** | `GET/POST /calendar/events`, `PATCH/DELETE /calendar/events/:id` | Bearer JWT | Unified timetable feed & custom calendar events |
| **Dashboard & Analytics** | `GET /dashboard/summary`, `GET /analytics/dashboard-summary`, `GET /analytics/progress` | Bearer JWT | Real DB-backed dashboard overview & progress analytics |
| **Notifications** | `GET /notifications`, `GET/PUT /notifications/preferences`, `POST/PATCH /notifications/read-all`, `PATCH /notifications/:id/{read,unread,archive}` | Bearer JWT | Deduplicated in-app notifications & preferences |
| **Subscriptions & Billing** | `GET /billing/plans` (Public/Optional Auth), `GET /subscriptions/me`, `GET /subscriptions/usage`, `GET /billing/usage`, `POST /subscriptions/cancel`, `POST /subscriptions/resume`, `POST /billing/checkout-sessions`, `GET /billing/checkout-sessions/:sessionId`, `POST /billing/portal-session`, `GET /billing/transactions`, `GET /billing/transactions/:transactionId/receipt` | Bearer JWT (except public plan catalog) | Plan catalog, hosted checkout, billing portal, receipts & quotas |
| **Payment Webhooks** | `POST /api/v1/webhooks/payment/:provider` | HMAC-SHA256 Raw-Body Signature | Idempotent payment & subscription webhook reconciliation |
| **AI Assistant & Recommendations** | `GET /ai/usage`, `GET/POST /ai/assistant/conversations`, `GET/DELETE /ai/assistant/conversations/:id`, `POST /ai/assistant/messages`, `GET /ai/recommendations`, `GET /ai/recommendations/:id`, `POST /ai/recommendations/:id/{decision,apply,dismiss}` | Bearer JWT + Entitlement + AI Rate Limit | Grounded study assistant, usage metering & recommendation actions |
| **Support & Search** | `POST /support/requests` (Optional Auth + Rate Limit), `GET /support/requests`, `GET /support/requests/:ticketId`, `GET /search` | Optional / Bearer JWT | Idempotent support intake, ticket tracking & scoped workspace search |
| **Admin Panel** | `POST /admin/auth/login`, `POST /admin/auth/mfa/verify`, `GET /admin/auth/me`, `GET /admin/dashboard/overview`, `GET /admin/users`, `GET /admin/users/:userId`, `POST /admin/users/:userId/{suspend,reactivate}`, `GET/POST /admin/plans`, `PUT /admin/plans/:planId`, `GET/PUT /admin/features-quotas`, `GET /admin/subscriptions/events`, `GET /admin/payments/:transactionId`, `POST /admin/payments/:transactionId/reconcile`, `GET /admin/ai-logs`, `GET /admin/ai-logs/:requestId`, `GET /admin/audit-logs`, `GET /admin/audit-logs/:auditId`, `GET /admin/support/requests`, `GET/PATCH /admin/support/requests/:ticketId`, `GET/PUT /admin/system-settings` | `ADMIN` Role (`authenticate` + `authorize('ADMIN')`) | Isolated admin auth, user governance, plans/quotas, reconciliation, AI telemetry, triage, settings & immutable audit log |

---

## 3. Canonical Response & Error Contracts

### Success Envelope

```json
{
  "success": true,
  "message": "Dashboard summary retrieved.",
  "data": { "...": "..." },
  "requestId": "9f8c2f3a-..."
}
```

### Error Envelope

```json
{
  "success": false,
  "code": "VALIDATION_ERROR",
  "message": "Request validation failed. Please review the highlighted fields.",
  "details": { "email": "Please provide a valid email address." },
  "requestId": "9f8c2f3a-..."
}
```

Rate-limited (`429 RATE_LIMITED`) responses also include `retryAfterSeconds` and the `Retry-After` HTTP header.

---

## 4. Database Schema & Migrations (`Database/`)

All 29 sequential SQL migrations (`Database/migrations/001`–`029`) define **37 normalized InnoDB tables** (`utf8mb4_unicode_ci`), **2 analytics views** (`v_user_subject_study_summary`, `v_user_task_status_summary`), **44 foreign key constraints**, **24 unique constraints**, and **91 index definitions**. Every migration includes an explicit rollback header.

Key entity relationships:
- `users` 1:1 `user_profiles`, 1:N `user_sessions`, `email_verification_tokens`, `password_reset_tokens`, `user_integrations`, `data_export_requests`, `account_deletion_requests`
- `users` 1:N `subjects` 1:N `topics`; `subjects` referenced by `tasks`, `exams`, and `study_sessions`
- `tasks` 1:N `task_subtasks`
- `users` 1:N `study_plans` 1:N `study_sessions` (and `ai_recommendations`)
- `users` 1:N `availability_rules`, `availability_exceptions`, `calendar_events`, `notifications` (with unique `(user_id, dedupe_key)`)
- `subscription_plans` 1:N `feature_entitlements`, `subscriptions` 1:N `payments` 1:1 `invoices`; `payment_webhook_events` enforces provider event idempotency
- `ai_requests`, `usage_records`, `ai_conversations` 1:N `ai_messages`, `ai_recommendations`
- `admin_audit_logs`, `support_requests` (with unique `(submitter_key, idempotency_key)`), `system_settings`

---

## 5. Environment Configuration & Setup

1. Copy `Server/.env.example` to `Server/.env` and fill in your local values (never commit `.env`).
2. Validate configuration without leaking secrets:
   ```bash
   cd Server
   npm install
   npm run check:env
   ```
3. **Required variables for live runtime:**
   - Core: `NODE_ENV`, `PORT`, `API_PREFIX`, `APP_CLIENT_URL`, `CORS_ORIGIN`
   - MySQL: `DB_HOST`, `DB_PORT`, `DB_NAME`, `DB_USER`, `DB_PASSWORD`, `DB_TIMEZONE=Z`
   - Auth: `JWT_SECRET`, `JWT_REFRESH_SECRET` (distinct 32+ byte random secrets)
4. **Optional external provider variables (gracefully degrade when unconfigured):**
   - AI: `AI_PROVIDER` (`gemini` | `groq` | `openai`), `AI_PROVIDER_API_KEY`, `AI_MODEL`, `AI_TIMEOUT_MS`, `AI_MAX_RETRIES`, `AI_MONTHLY_BUDGET_LIMIT`
   - Email: `EMAIL_SMTP_HOST`, `EMAIL_SMTP_PORT`, `EMAIL_SMTP_USER`, `EMAIL_SMTP_PASSWORD`, `EMAIL_FROM_ADDRESS`
   - Billing: `PAYMENT_PROVIDER` (`stripe`), `PAYMENT_PROVIDER_SECRET_KEY`, `PAYMENT_WEBHOOK_SECRET`

---

## 6. Migrations, Seeds & Server Startup

- **Dry-run migrations (safe default — inspects all 29 SQL files without executing):**
  ```bash
  node Server/scripts/database/runMigrations.js
  ```
- **Apply migrations to a configured MySQL database:**
  Apply the ordered SQL files in `Database/migrations/001_*.sql` through `029_*.sql` against `DB_NAME`, followed by optional reference seeds in `Database/seeds/` (`001_seed_roles_and_permissions.sql`, `002_seed_subscription_plans_and_entitlements.sql`, `003_seed_system_settings.sql`).
- **Start the API server:**
  ```bash
  cd Server
  npm run dev   # development (nodemon)
  npm start     # production
  ```

---

## 7. Automated Testing

Run the full automated unit, integration, and HTTP API test suite (hermetic — does not touch or mutate a live database):

```bash
cd Server
npm test
```

All 133 tests across 38 suites validate authentication, onboarding, profile/privacy, subjects/topics, tasks/subtasks, exams, availability, planner generation, focus sessions, calendar, dashboard & progress analytics, notifications, billing/webhooks/entitlements, AI assistant/quotas, support/search, and admin governance.

---

## 8. Known Limitations & Operational Notes

- **Rate Limiter Store:** `src/middleware/rateLimiter.js` uses an in-memory fixed-window bucket store suitable for single-instance deployments; horizontally scaled production deployments should back rate limits with Redis or a shared store.
- **Background Jobs:** `src/jobs/*.js` (`reminder.job.js`, `studyPlanMaintenance.job.js`, `subscriptionExpiry.job.js`) are disabled by default (`ENABLE_BACKGROUND_JOBS=false`) and reserved for future scheduler/cron worker activation.
- **External Providers:** Live AI completions, transactional emails, and hosted Stripe checkout require real credentials in `Server/.env`; when unconfigured, endpoints fail safely with sanitized `503` responses (and AI planner falls back cleanly to deterministic scheduling where permitted).
- **Live MySQL Execution:** Automated tests run hermetically against in-memory fakes so CI and local audits never risk mutating live user data; before production rollout, run migrations and smoke tests against an isolated MySQL instance (`TEST_DB_NAME` containing `test`).
