# Smart AI Study Planner — Phase 1: Project Audit & Development Readiness Report

**Audit Date:** 28 November 2026  
**Audit Mode:** Strictly Read-Only Architectural & Readiness Audit  
**Functional Source of Truth:** `Docs/SRS/Smart_AI_Study_Planner_SRS_v2_6th_Semester.docx` (SRS v2.0, 26 November 2026)  
**Design Reference Baseline:** `screens/stitch_smart_ai_study_planner/` (`smart_ai_study_planner_design_system.md` + 67 screen `code.html` files)  
**Project Root Audited:** `SmartAIStudyPlanner/`  

---

## Executive Summary

The **Smart AI Study Planner** repository is in a **clean-slate architectural baseline** state (`README.md`, `Docs/architecture/STRUCTURE_DECISIONS.md`). Legacy code was archived externally (`../SmartAIStudyPlanner_Legacy_Backup/`), and a well-structured modular folder skeleton has been created across `Client/`, `Server/`, `Database/`, `Docs/`, and `Scripts/`.

**Key Finding:** **Zero lines of executable application code exist yet.** All six entry-point files (`Client/src/main.jsx`, `Client/src/App.jsx`, `Client/src/index.css`, `Client/src/App.css`, `Server/src/server.js`, `Server/src/app.js`) are `0`-byte placeholders, and all feature modules, backend modules, database migrations/schemas, API contracts, and test suites are empty directories. Conversely, **product specification and UI reference readiness is very high**: SRS v2.0 is comprehensive, all **67 Stitch screen references** are readable and share 100% consistent Tailwind design tokens, and core frontend/backend npm packages are installed in `node_modules/`.

Before writing Phase 2 application code, several **configuration mismatches, missing dependencies, brand-palette inconsistencies, and SRS Appendix B stakeholder decisions** must be resolved.

### Status Classification Legend

Every audited component in this report is classified into one of five statuses:

| Status | Definition |
| --- | --- |
| **Implemented and verified** | Artifact exists, is complete, and was directly inspected and validated during this audit. |
| **Implemented but unverified** | Artifact/package exists on disk, but cannot be functionally verified without runtime/code or further execution. |
| **Partially implemented** | Skeleton, template, partial configuration, or subset of required artifacts exists; core implementation is incomplete. |
| **Missing** | Required file, code, schema, dependency, or documentation does not exist (or is a 0-byte empty placeholder). |
| **Not applicable** | Intentionally excluded from current scope or replaced by another mechanism. |

---

## 1. Existing Implementation Status

### 1.1 High-Level Project Component Matrix

| Area / Component | Path(s) | Status | Audit Evidence & Notes |
| --- | --- | --- | --- |
| Project documentation hub & structural decisions | `README.md`, `Docs/README.md`, `Docs/architecture/STRUCTURE_DECISIONS.md` | **Implemented and verified** | Clean-slate reset documented; module classification mapped against SRS v2.0. |
| Functional Source of Truth (SRS v2.0) | `Docs/SRS/Smart_AI_Study_Planner_SRS_v2_6th_Semester.docx` | **Implemented and verified** | Full 20-section SRS + Appendices A & B read and parsed (579 logical blocks/tables). |
| Stitch UI reference screens (67 screens) | `screens/stitch_smart_ai_study_planner/*/code.html` | **Implemented and verified** | All 67 directories contain valid, non-empty HTML files sharing 1 canonical Tailwind config. |
| Stitch design system specification | `screens/stitch_smart_ai_study_planner/smart_ai_study_planner_design_system.md` | **Partially implemented** | Palette, typography, spacing, motion, and voice defined; references `@components/*.html` sticker sheets that do **not** exist on disk. |
| Environment templates (`.env.example`) | `.env.example`, `Server/.env.example` | **Partially implemented** | Safe placeholder keys present; no live `.env` files exist; `Client/.env.example` is missing despite being whitelisted in `.gitignore`. |
| Editor & Git ignore rules | `.editorconfig`, `.gitignore`, `Client/.gitignore` | **Implemented and verified** | Proper UTF-8/LF/2-space rules and `.env` exclusions. Note: No `.git` repository is initialized in `SmartAIStudyPlanner/`. |
| License file | `LICENSE` | **Missing** | File exists but is `0` bytes. |
| Frontend build & lint tooling | `Client/package.json`, `Client/vite.config.js`, `Client/eslint.config.js`, `Client/index.html` | **Partially implemented** | Vite 7 + React 19 + Tailwind CSS v4 plugin configured and installed; `index.html` still points to `/vite.svg` and lacks Google Fonts (`Manrope`, `Inter`). |
| Frontend installed packages (`node_modules`) | `Client/node_modules/`, `Client/package-lock.json` | **Implemented but unverified** | All 23 declared deps/devDeps exist in `Client/node_modules/`; never built/executed yet because `src/main.jsx` is 0 bytes. |
| Frontend application code & routing | `Client/src/*` | **Missing** | Directory skeleton exists (16 feature modules + `app/`, `components/`, `services/`, `styles/`, `tests/`), but `main.jsx`, `App.jsx`, `index.css`, `App.css` are 0 bytes and all subfolders are empty. |
| Static public brand icons & logos | `Client/public/icons/*.svg`, `Client/public/images/logo/*.svg` | **Partially implemented** | 11 SVG brand files exist, but use legacy dark-navy/cyan colors (`#0C1433`, `#36D2FF`) conflicting with Stitch Primary Navy (`#14243A`) & Academic Teal (`#0F766E`). |
| Backend package manifest & installed deps | `Server/package.json`, `Server/package-lock.json`, `Server/node_modules/` | **Partially implemented** | All 10 declared packages installed; `"main"` and `"dev"` point to wrong path (`server.js` instead of `src/server.js`); missing security, validation, email, logging, and testing packages. |
| Backend application code | `Server/src/*` | **Missing** | Directory skeleton exists (15 domain modules + `config/`, `database/`, `middleware/`, `providers/`, `routes/`, `validators/`, `utils/`, `jobs/`), but `app.js` and `server.js` are 0 bytes and all subfolders are empty. |
| MySQL schema, migrations & seeds | `Database/{schema,migrations,seeds,docs}/` | **Missing** | Only `Database/README.md` exists; zero `.sql` files, zero migrations, zero seeds, zero ERD/data-dictionary files. |
| API contract docs (OpenAPI / Markdown / Postman) | `Docs/api/` | **Missing** | Directory is completely empty. |
| Database documentation | `Docs/database/` | **Missing** | Directory is completely empty. |
| Testing plans & automated test suites | `Docs/testing/`, `Client/src/tests/`, `Server/tests/` | **Missing** | All test directories are empty; no test runner installed in either `Client` or `Server`. |
| Deployment documentation & scripts | `Docs/deployment/`, `Scripts/*`, `Server/scripts/*` | **Missing** | Only `Scripts/README.md` exists; all script directories are empty. |
| Architecture / DFD diagrams | `Docs/diagrams/` | **Partially implemented** | `activity/main_program_flowchart.svg` and 10 PNGs under `data-flow/` exist; `class-diagram/`, `component-diagram/`, `deployment/`, `sequence/`, `system-context/`, `use-case/` are empty. |
| UI/UX reference assets | `Docs/ui-ux/reference-assets/` | **Implemented and verified** | Contains `logo-showcase.html` and 5 stock/reference JPG images. |
| MongoDB / Mongoose / NoSQL persistence | *(Prohibited by SRS §5)* | **Not applicable** | Correctly absent; MySQL (`mysql2`) is the sole transactional database. |
| Root monorepo `package.json` / npm workspaces | *(Omitted per `STRUCTURE_DECISIONS.md` §1C)* | **Not applicable** | Intentionally omitted; `Client/` and `Server/` manage independent `package.json` manifests. |
| Backend standalone `modules/calendar/` | *(Deferred per `STRUCTURE_DECISIONS.md` §1C)* | **Not applicable** | Intentionally omitted on backend; calendar views aggregate `study_sessions`, `tasks`, and `exams`. |

---

## 2. Existing Architecture & Dependency Analysis

### 2.1 Runtime Environment Verified

| Tool | Installed Version | Compatibility Notes |
| --- | --- | --- |
| Node.js | `v24.21.0` | Current LTS/modern ESM runtime; fully compatible with Vite 7, Express 5, and `mysql2`. |
| npm | `12.2.2` | Compatible with both `package-lock.json` lockfiles. |
| OS / Shell | Windows (PowerShell) | Case-insensitive NTFS filesystem; clean lowercase paths are already established in `Client/src/` and `Server/src/`. |
| Git VCS | Not initialized in `SmartAIStudyPlanner/` | No `.git` folder detected at project or parent root. |

### 2.2 Frontend Dependency Audit (`Client/package.json`)

- **Module format:** `"type": "module"`
- **Scripts:** `dev` (`vite`), `build` (`vite build`), `lint` (`eslint .`), `preview` (`vite preview`). **Missing:** `test`, `test:watch`, `test:e2e`, `format`.

| Package | Version | Role | Audit Assessment |
| --- | --- | --- | --- |
| `react` / `react-dom` | `^19.2.0` | UI runtime | Modern React 19; verify compatibility of third-party libraries (`react-calendar`, `recharts`, `react-chartjs-2`). |
| `react-router-dom` | `^7.13.1` | Client routing | React Router v7; supports data routers, nested layout routes, and route guards. |
| `tailwindcss` + `@tailwindcss/vite` | `^4.2.2` / `^4.2.1` | Styling | **Tailwind CSS v4** CSS-first engine via Vite plugin (no `tailwind.config.js` by default; requires `@import "tailwindcss";` and `@theme {}`). |
| `postcss` + `autoprefixer` | `^8.5.8` / `^10.4.27` | Legacy CSS pipeline | **Redundant** when using `@tailwindcss/vite` in Tailwind v4 unless extra PostCSS plugins are explicitly needed. |
| `axios` | `^1.16.1` | HTTP client | Suitable for centralized API client with auth interceptors and token refresh queue. |
| `lucide-react` | `^1.28.0` | Icons | Installed, **but Stitch mocks use 140 `Material Symbols Outlined` icons** — requires a deliberate icon strategy decision. |
| `chart.js` + `react-chartjs-2` | `^4.5.1` / `^5.3.1` | Charts | **Duplicate charting stack** alongside `recharts`. Standardize on one library (recommended: `recharts` or lightweight custom SVG matching Stitch editorial aesthetic). |
| `recharts` | `^3.8.1` | Charts | Duplicate charting library alongside `chart.js`. |
| `react-calendar` | `^6.0.0` | Calendar widget | Useful for mini date pickers; full day/week timetable grid (`calendar_timetable`) will require custom CSS Grid layout matching Stitch design. |
| `react-markdown` | `^10.1.0` | Markdown rendering | Suitable for safe rendering of AI Study Assistant responses (must never enable raw HTML `rehype-raw` per SRS §13.3 / `BR-11`). |
| `vite` + `@vitejs/plugin-react` | `^7.3.1` / `^5.1.1` | Build tool | Configured in `Client/vite.config.js`; missing Vite dev proxy to `/api/v1` and path alias `@/` -> `src/`. |
| `eslint` + plugins | `^9.39.1` | Linting | Flat config in `Client/eslint.config.js` with `react-hooks` and `react-refresh`. |

**Missing Frontend Packages (Recommended for Phase 2+):**
- Form & schema validation: `react-hook-form`, `zod`, `@hookform/resolvers` (or lightweight custom validation + `zod`).
- Server-state caching (optional but strongly recommended for 67 screens): `@tanstack/react-query`.
- Testing: `vitest`, `@testing-library/react`, `@testing-library/jest-dom`, `@testing-library/user-event`, `jsdom`, and `@playwright/test` for E2E.

### 2.3 Backend Dependency Audit (`Server/package.json`)

- **Module format:** `"type": "module"`
- **Scripts:** Only `"dev": "nodemon server.js"` (**broken path** — actual file is `src/server.js`; `"main": "server.js"` is also wrong). **Missing:** `start`, `test`, `test:integration`, `lint`, `migrate`, `seed`.

| Package | Version | Role | Audit Assessment |
| --- | --- | --- | --- |
| `express` | `^5.2.1` | REST API framework | **Express v5**: native rejected-promise error forwarding, breaking `path-to-regexp` v8 wildcard changes, read-only `req.query` getter. |
| `mysql2` | `^3.22.3` | MySQL driver | Supports `mysql2/promise`, connection pools, prepared/parameterized statements, and transactions. |
| `bcryptjs` | `^3.0.3` | Password hashing | Pure-JS bcrypt; satisfies `FR-AUTH-03` / `NFR-SEC-02` when configured with cost factor ≥ 12. |
| `jsonwebtoken` | `^9.0.3` | JWT signing/verification | Supports short-lived access tokens + refresh token architecture. |
| `cors` | `^2.8.6` | CORS middleware | Must be locked to `CORS_ORIGIN` allowlist (with credentials if using HttpOnly refresh cookies). |
| `dotenv` | `^17.4.2` | Env loading | Must be paired with startup schema validation (`src/config/env.js`). |
| `@google/generative-ai` | `^0.24.1` | Gemini AI SDK | Note: `@google/generative-ai` is legacy compared to `@google/genai`, though functional; abstract behind `providers/ai/`. |
| `groq-sdk` | `^1.2.0` | Groq AI SDK | Ready for adapter integration behind `providers/ai/`. |
| `openai` | `^6.37.0` | OpenAI SDK | Ready for adapter integration behind `providers/ai/`. |
| `nodemon` | `^3.1.14` | Dev file watcher | Installed in `devDependencies`. |

**Missing Backend Packages (Required by SRS Security, Validation, Observability & Testing):**
- Security headers: `helmet` (SRS §18).
- Rate limiting: `express-rate-limit` (`FR-AUTH-07`, `NFR-SEC-03`).
- Request/AI output schema validation: `zod` (SRS §12.1, `FR-AI-02`, `BR-11`).
- Cookie parsing (if HttpOnly refresh cookies are adopted): `cookie-parser`.
- Email delivery adapter: `nodemailer` (SRS §5, `FR-AUTH-06`).
- Structured logging & redaction: `pino` + `pino-http` (or `winston`) (`NFR-OBS-01`, SRS §18).
- OpenAPI docs: `swagger-ui-express` + YAML/JSON OpenAPI 3.1 spec (SRS §12.1).
- Testing: `vitest` (or `jest`) + `supertest` (SRS §17).
- Export generation (Release 1 / Premium): `pdfkit` or CSV serializer (SRS §8.1).

### 2.4 Environment Configuration Audit (Secret-Safe)

- **Root `.env.example`:** Contains 18 keys (`NODE_ENV`, `PORT`, `VITE_API_BASE_URL`, `DB_HOST`, `DB_PORT`, `DB_NAME`, `DB_USER`, `DB_PASSWORD`, `JWT_SECRET`, `JWT_REFRESH_SECRET`, `AI_PROVIDER`, `AI_PROVIDER_API_KEY`, `EMAIL_SMTP_HOST`, `EMAIL_SMTP_PORT`, `EMAIL_SMTP_USER`, `EMAIL_SMTP_PASSWORD`, `PAYMENT_PROVIDER`, `PAYMENT_PROVIDER_SECRET_KEY`, `PAYMENT_WEBHOOK_SECRET`). All placeholders only.
- **`Server/.env.example`:** Contains the same server keys plus `CORS_ORIGIN`. All placeholders only.
- **Missing environment variables needed for SRS compliance:**
  - `JWT_ACCESS_EXPIRES_IN`, `JWT_REFRESH_EXPIRES_IN`, `APP_CLIENT_URL` (for email verification & password reset links)
  - `AI_MODEL`, `AI_TIMEOUT_MS`, `AI_MAX_RETRIES`, `AI_MONTHLY_BUDGET_LIMIT`
  - `EMAIL_FROM_ADDRESS`, `EMAIL_FROM_NAME`
  - `DB_POOL_LIMIT`, `DB_TIMEZONE=Z` (UTC enforcement per SRS §5 & `BR-02`)
  - `LOG_LEVEL`, `TRUST_PROXY`
- **Live `.env` files:** None currently exist (`Client/.env`, `Server/.env`, root `.env` are absent). No secrets were exposed or committed.

---

## 3. SRS Requirements Mapping

All requirements from SRS v2.0 (`Docs/SRS/Smart_AI_Study_Planner_SRS_v2_6th_Semester.docx`) are mapped below to target architecture modules and current status.

### 3.1 Functional Requirements Traceability (34 Requirements)

| SRS ID | Requirement Summary | Priority | Client Feature | Server Module | MySQL Tables | Status |
| --- | --- | --- | --- | --- | --- | --- |
| `FR-AUTH-01` | Visitor registration (name, email, password) | P1 | `features/auth` | `modules/auth` | `users`, `user_profiles`, `subscriptions` | **Missing** |
| `FR-AUTH-02` | Email format, password policy & duplicate email validation | P1 | `features/auth` | `modules/auth` | `users` | **Missing** |
| `FR-AUTH-03` | Adaptive password hashing (bcrypt/Argon2id); no plaintext logs | P1 | — | `modules/auth` | `users` | **Missing** |
| `FR-AUTH-04` | Authentication & secure session/token issuance with expiry/revocation | P1 | `features/auth`, `services/api` | `modules/auth`, `middleware` | `users`, *(refresh token table needed)* | **Missing** |
| `FR-AUTH-05` | Logout & active refresh/session invalidation | P1 | `features/auth` | `modules/auth` | *(refresh token / session table)* | **Missing** |
| `FR-AUTH-06` | Email verification & password reset via expiring single-use tokens | P1 | `features/auth` | `modules/auth`, `providers/email` | `email_verification_tokens`, `password_reset_tokens` | **Missing** |
| `FR-AUTH-07` | Rate limiting on auth and recovery endpoints | P1 | — | `middleware` | *(in-memory or MySQL/Redis store)* | **Missing** |
| `FR-PROF-01` | View/update profile details, timezone, notification preferences | P1 | `features/profile`, `features/notifications` | `modules/users`, `modules/notifications` | `users`, `user_profiles` | **Missing** |
| `FR-PROF-02` | Configure semester/academic period, daily target, weekly availability | P1 | `features/profile`, `features/onboarding`, `features/availability` | `modules/users`, `modules/onboarding`, `modules/availability` | `user_profiles`, `availability_rules` | **Missing** |
| `FR-SUBJ-01` | Create, view, update, archive, delete user subjects | P1 | `features/subjects` | `modules/subjects` | `subjects`, `topics` | **Missing** |
| `FR-SUBJ-02` | Subject fields: name, code, color, difficulty, target hours, notes, status | P1 | `features/subjects` | `modules/subjects` | `subjects` | **Missing** |
| `FR-SUBJ-03` | Cross-user subject isolation & safe handling of linked records (`BR-07`) | P1 | `features/subjects` | `modules/subjects` | `subjects`, `tasks`, `exams`, `study_sessions` | **Missing** |
| `FR-TASK-01` | Create, edit, view, complete, reopen, delete tasks | P1 | `features/tasks` | `modules/tasks` | `tasks`, `task_subtasks` | **Missing** |
| `FR-TASK-02` | Task fields: title, description, subject, due date, priority, duration, status, subtasks | P1 | `features/tasks` | `modules/tasks` | `tasks`, `task_subtasks` | **Missing** |
| `FR-TASK-03` | Filter & sort tasks by status, subject, priority, due date | P1 | `features/tasks` | `modules/tasks` | `tasks` | **Missing** |
| `FR-TASK-04` | Identify and visually flag overdue tasks without silently changing status | P1 | `features/tasks`, `features/dashboard` | `modules/tasks` | `tasks` | **Missing** |
| `FR-EXAM-01` | Manage exams (subject, date/time, location, syllabus/topics, importance) | P1 | `features/exams` | `modules/exams` | `exams` | **Missing** |
| `FR-AVAIL-01` | Recurring weekly availability & one-off unavailable exceptions | P1 | `features/availability` | `modules/availability` | `availability_rules`, `availability_exceptions` | **Missing** |
| `FR-PLAN-01` | Generate study-plan draft from availability, subjects, tasks, exams, goals | P1 | `features/planner` | `modules/planner`, `modules/ai` | `study_plans`, `study_sessions` | **Missing** |
| `FR-PLAN-02` | Conflict, past-date, duration & capacity validation prior to saving | P1 | `features/planner` | `modules/planner` | `study_plans`, `study_sessions`, `availability_*` | **Missing** |
| `FR-PLAN-03` | Review, edit, accept, regenerate & delete plan versions | P1 | `features/planner`, `features/calendar` | `modules/planner` | `study_plans`, `study_sessions` | **Missing** |
| `FR-PLAN-04` | Preserve completed sessions on regeneration unless explicitly overridden | P1 | `features/planner` | `modules/planner` | `study_plans`, `study_sessions` | **Missing** |
| `FR-PLAN-05` | Explain scheduling priorities & surface unscheduled/infeasible deadlines | P2 | `features/planner`, `features/ai-assistant` | `modules/planner`, `modules/ai` | `study_plans` *(rationale/warnings metadata)* | **Missing** |
| `FR-SESSION-01` | Start, pause, complete, skip & reschedule study sessions | P1 | `features/sessions`, `features/calendar` | `modules/sessions` | `study_sessions` | **Missing** |
| `FR-SESSION-02` | Record actual duration & optional reflection/notes on completion | P1 | `features/sessions` | `modules/sessions` | `study_sessions` | **Missing** |
| `FR-DASH-01` | Dashboard: today's plan, pending tasks, upcoming exams, progress summaries | P1 | `features/dashboard` | `modules/analytics` / aggregator | `study_sessions`, `tasks`, `exams`, `subjects` | **Missing** |
| `FR-DASH-02` | Persisted-data analytics with disclosed date range | P2 | `features/analytics` | `modules/analytics` | `study_sessions`, `tasks`, `subjects` | **Missing** |
| `FR-NOTIF-01` | In-app notifications for reminders & account/subscription events | P1 | `features/notifications` | `modules/notifications` | `notifications` | **Missing** |
| `FR-NOTIF-02` | Mark notifications read & manage notification preferences | P2 | `features/notifications`, `features/profile` | `modules/notifications`, `modules/users` | `notifications`, `user_profiles` | **Missing** |
| `FR-AI-01` | Send minimized planning context to configured AI provider via backend | P1 | — | `modules/ai`, `providers/ai` | `ai_requests` | **Missing** |
| `FR-AI-02` | Schema-validate AI output & check deterministic scheduling rules | P1 | — | `modules/ai`, `modules/planner` | `ai_requests` | **Missing** |
| `FR-AI-03` | Fallback message & preserved manual planning on AI provider outage | P1 | `features/planner`, `features/ai-assistant` | `modules/ai`, `modules/planner` | `ai_requests` | **Missing** |
| `FR-AI-04` | Label AI recommendations as suggestions; require user confirmation before save | P1 | `features/planner`, `features/ai-assistant` | `modules/planner`, `modules/ai` | `study_plans` | **Missing** |
| `FR-PLAN-TIER-01` | Server-side entitlement & quota enforcement for Free/Premium tiers | P1 | `features/billing`, `components/shared` | `modules/subscriptions`, `middleware` | `subscription_plans`, `subscriptions`, `feature_entitlements`, `usage_records` | **Missing** |
| `FR-ADMIN-01` | Admin view/search users, inspect account & subscription status | P2 | `features/admin` | `modules/admin` | `users`, `subscriptions`, `usage_records` | **Missing** |
| `FR-ADMIN-02` | Admin manage plans, feature flags & quota configs with audit logging | P2 | `features/admin` | `modules/admin` | `subscription_plans`, `feature_entitlements`, `admin_audit_logs` | **Missing** |
| `FR-ADMIN-03` | Admin suspend/reactivate accounts with mandatory reason capture | P2 | `features/admin` | `modules/admin` | `users`, `admin_audit_logs` | **Missing** |
| `FR-ADMIN-04` | Admin view usage, payment callback & AI error summaries (no secrets) | P2 | `features/admin` | `modules/admin` | `ai_requests`, `payments`, `usage_records` | **Missing** |
| `FR-ACCOUNT-01` | Account deletion request with clear data retention/deletion explanation | P2 | `features/profile` | `modules/users` | `users`, related tables | **Missing** |

### 3.2 Business Rules (`BR-01`–`BR-15`) & Non-Functional Requirements (`NFR-*`)

All 15 Business Rules (`BR-01` ownership scoping through `BR-15` admin auditability) and all 15 Non-Functional Requirements (`NFR-PERF-01`–`02`, `NFR-SEC-01`–`03`, `NFR-AVAIL-01`, `NFR-REL-01`, `NFR-USAB-01`, `NFR-RESP-01`, `NFR-ACC-01`, `NFR-MAINT-01`, `NFR-SCALE-01`, `NFR-OBS-01`, `NFR-COMPAT-01`, `NFR-PORT-01`) are currently **Missing** in executable code and must be encoded directly into middleware, repository queries, service transactions, UI components, and automated tests.

### 3.3 SRS Appendix B — Open Stakeholder Decisions Blocking Final Lock-In

Per SRS Appendix B, the following 9 items must **not** be silently guessed and require confirmation before locking final production policy (sensible configurable defaults can be seeded for MVP development):

1. Final product name and whether any legacy data needs migration (legacy reset already completed into `../SmartAIStudyPlanner_Legacy_Backup/`).
2. Primary AI provider/model (Gemini vs. Groq vs. OpenAI — all 3 SDKs are installed), monthly budget cap, rate limits, and whether deterministic non-AI scheduling is mandatory as an explicit fallback mode.
3. Payment gateway selection (e.g., Stripe, LemonSqueezy, Safepay/PayFast for PK, or simulated sandbox for semester demo), supported methods, currency, and webhook capability.
4. Commercial parameters: Premium price, billing interval, numeric Free quota limits, trial duration, `PAST_DUE` grace period, cancellation and refund policy.
5. Whether email verification hard-blocks initial dashboard entry or shows a soft verification banner.
6. Exact semester scope boundary for the full Admin panel (11 screens designed) and team ownership.
7. Exact MVP vs. Release 1 cutoff and target deployment host (e.g., Render/Railway/Vercel/VPS + managed MySQL).
8. Whether PDF/CSV export, AI chat assistant, calendar sync, and advanced analytics are MVP or Release 1.
9. Legal wording for data retention, account deletion, Privacy Policy, and Terms of Service.

---

## 4. Screen-to-Feature Mapping (All 67 Stitch References Verified)

Every directory under `screens/stitch_smart_ai_study_planner/` was programmatically and structurally inspected. **All 67 directories contain valid, non-empty `code.html` files** (total range: `11.4 KB`–`71.0 KB`, `221`–`1,048` lines).

### 4.1 Complete 67-Screen Mapping Table

| # | Stitch Screen Directory | SRS §9 Group | Target Layout Shell | Client Feature Module | Proposed Route | Backend Module(s) | Release Priority | Code Status |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| 1 | `public_landing_page` | Public Website | `PublicLayout` | `features/public` *(missing folder!)* | `/` | *(Public / static)* | P1 | **Missing** |
| 2 | `features_page` | Public Website | `PublicLayout` | `features/public` | `/features` | *(Public / static)* | P1 | **Missing** |
| 3 | `how_it_works_page` | Public Website | `PublicLayout` | `features/public` | `/how-it-works` | *(Public / static)* | P1 | **Missing** |
| 4 | `pricing_page` | Public Website | `PublicLayout` | `features/public` / `billing` | `/pricing` | `modules/subscriptions` | P1 | **Missing** |
| 5 | `faq_help_center_page` | Public Website | `PublicLayout` | `features/public` | `/faq` | *(Public / static)* | P1 | **Missing** |
| 6 | `contact_support_page` | Public Website | `PublicLayout` | `features/public` | `/contact` | *(Support module needed)* | P1 | **Missing** |
| 7 | `legal_information_page` | Public Website (Privacy + Terms) | `PublicLayout` | `features/public` | `/legal` (`/privacy`, `/terms`) | *(Public / static)* | P1 | **Missing** |
| 8 | `create_account_registration` | Authentication | `AuthSplitLayout` | `features/auth` | `/register` | `modules/auth` | P1 | **Missing** |
| 9 | `sign_in_login` | Authentication | `AuthSplitLayout` | `features/auth` | `/login` | `modules/auth` | P1 | **Missing** |
| 10 | `forgot_password` | Authentication | `AuthCenteredLayout` | `features/auth` | `/forgot-password` | `modules/auth` | P1 | **Missing** |
| 11 | `reset_password` | Authentication | `AuthCenteredLayout` | `features/auth` | `/reset-password` | `modules/auth` | P1 | **Missing** |
| 12 | `email_verification` | Authentication | `AuthCenteredLayout` | `features/auth` | `/verify-email` | `modules/auth` | P1 | **Missing** |
| 13 | `session_expired_unauthorized` | Authentication | `AuthCenteredLayout` | `features/auth` | `/session-expired`, `/unauthorized` | `modules/auth` | P1 | **Missing** |
| 14 | `onboarding_welcome` | Onboarding | `OnboardingLayout` | `features/onboarding` | `/onboarding` | `modules/onboarding` | P1 | **Missing** |
| 15 | `onboarding_academic_profile` | Onboarding | `OnboardingLayout` | `features/onboarding` | `/onboarding/profile` | `modules/onboarding`, `users` | P1 | **Missing** |
| 16 | `onboarding_subjects_setup` | Onboarding | `OnboardingLayout` | `features/onboarding` | `/onboarding/subjects` | `modules/onboarding`, `subjects` | P1 | **Missing** |
| 17 | `onboarding_weekly_availability` | Onboarding | `OnboardingLayout` | `features/onboarding` | `/onboarding/availability` | `modules/onboarding`, `availability` | P1 | **Missing** |
| 18 | `onboarding_study_goals` | Onboarding | `OnboardingLayout` | `features/onboarding` | `/onboarding/goals` | `modules/onboarding`, `users` | P1 | **Missing** |
| 19 | `onboarding_notifications_complete` | Onboarding (Notif + Complete) | `OnboardingLayout` | `features/onboarding` | `/onboarding/complete` | `modules/onboarding`, `notifications` | P1 | **Missing** |
| 20 | `student_workspace_dashboard` | Core Workspace | `WorkspaceLayout` | `features/dashboard` | `/dashboard` | `analytics`, `planner`, `tasks`, `exams` | P1 | **Missing** |
| 21 | `my_subjects` | Core Workspace | `WorkspaceLayout` | `features/subjects` | `/subjects` | `modules/subjects` | P1 | **Missing** |
| 22 | `add_edit_subject` | Core Workspace | `WorkspaceLayout` | `features/subjects` | `/subjects/new`, `/subjects/:id/edit` | `modules/subjects` | P1 | **Missing** |
| 23 | `subject_overview` | Core Workspace | `WorkspaceLayout` | `features/subjects` | `/subjects/:id` | `modules/subjects`, `tasks`, `exams` | P1 | **Missing** |
| 24 | `tasks_management` | Core Workspace | `WorkspaceLayout` | `features/tasks` | `/tasks` | `modules/tasks` | P1 | **Missing** |
| 25 | `add_edit_task` | Core Workspace | `WorkspaceLayout` | `features/tasks` | `/tasks/new`, `/tasks/:id/edit` | `modules/tasks` | P1 | **Missing** |
| 26 | `task_detail` | Core Workspace | `WorkspaceLayout` | `features/tasks` | `/tasks/:id` | `modules/tasks`, `sessions` | P1 | **Missing** |
| 27 | `exams_deadlines` | Core Workspace | `WorkspaceLayout` | `features/exams` | `/exams` | `modules/exams` | P1 | **Missing** |
| 28 | `add_edit_exam` | Core Workspace | `WorkspaceLayout` | `features/exams` | `/exams/new`, `/exams/:id/edit` | `modules/exams` | P1 | **Missing** |
| 29 | `weekly_availability` | Core Workspace | `WorkspaceLayout` | `features/availability` | `/availability` | `modules/availability` | P1 | **Missing** |
| 30 | `study_planner_configuration` | Core Workspace | `WorkspaceLayout` | `features/planner` | `/planner` | `modules/planner` | P1 | **Missing** |
| 31 | `generated_study_plan_review` | Core Workspace | `WorkspaceLayout` | `features/planner` | `/planner/review/:planId` | `modules/planner` | P1 | **Missing** |
| 32 | `calendar_timetable` | Core Workspace | `WorkspaceLayout` | `features/calendar` | `/calendar` | `sessions`, `tasks`, `exams` | P1 | **Missing** |
| 33 | `focus_study_session` | Core Workspace | `WorkspaceLayout` | `features/sessions` | `/sessions/:id/focus`, `/focus` | `modules/sessions` | P1 | **Missing** |
| 34 | `progress_analytics` | Core Workspace | `WorkspaceLayout` | `features/analytics` | `/analytics` | `modules/analytics` | P2 | **Missing** |
| 35 | `notifications_centre` | Core Workspace | `WorkspaceLayout` | `features/notifications` | `/notifications` | `modules/notifications` | P1 | **Missing** |
| 36 | `global_search` | Core Workspace | `WorkspaceLayout` | `features/search` *(or `components/shared`)* | `/search` | Cross-module search endpoint | P2 | **Missing** |
| 37 | `profile_settings` | Account & Settings | `WorkspaceLayout` + Settings sub-nav | `features/profile` | `/settings/profile` | `modules/users` | P1 | **Missing** |
| 38 | `academic_preferences` | Account & Settings | `WorkspaceLayout` + Settings sub-nav | `features/profile` | `/settings/academic` | `modules/users` | P1 | **Missing** |
| 39 | `schedule_preferences` | Account & Settings | `WorkspaceLayout` + Settings sub-nav | `features/profile` | `/settings/schedule` | `modules/users`, `availability` | P1 | **Missing** |
| 40 | `notification_settings` | Account & Settings | `WorkspaceLayout` + Settings sub-nav | `features/notifications` / `profile` | `/settings/notifications` | `modules/users`, `notifications` | P2 | **Missing** |
| 41 | `account_security` | Account & Settings | `WorkspaceLayout` + Settings sub-nav | `features/profile` / `auth` | `/settings/security` | `modules/auth`, `users` | P1 | **Missing** |
| 42 | `connected_services` | Account & Settings | `WorkspaceLayout` + Settings sub-nav | `features/profile` | `/settings/connections` | `modules/users` *(future/placeholder)* | P3 | **Missing** |
| 43 | `data_privacy` | Account & Settings | `WorkspaceLayout` + Settings sub-nav | `features/profile` | `/settings/privacy` | `modules/users` | P2 | **Missing** |
| 44 | `upgrade_to_premium` | Premium & Billing | `WorkspaceLayout` | `features/billing` | `/billing/upgrade` | `modules/subscriptions` | P2 | **Missing** |
| 45 | `free_vs._premium_comparison` | Premium & Billing | `WorkspaceLayout` | `features/billing` | `/billing/compare` | `modules/subscriptions` | P2 | **Missing** |
| 46 | `premium_checkout_payment_pending` | Premium & Billing | `WorkspaceLayout` | `features/billing` | `/billing/checkout` | `modules/payments`, `subscriptions` | P2 | **Missing** |
| 47 | `payment_result_states` | Premium & Billing (Success/Fail/Cancel) | `WorkspaceLayout` | `features/billing` | `/billing/result` | `modules/payments`, `subscriptions` | P2 | **Missing** |
| 48 | `subscription_overview` | Premium & Billing | `WorkspaceLayout` | `features/billing` | `/billing` | `modules/subscriptions` | P1/P2 | **Missing** |
| 49 | `billing_history` | Premium & Billing | `WorkspaceLayout` | `features/billing` | `/billing/history` | `modules/payments` | P2 | **Missing** |
| 50 | `manage_renewal_cancel_subscription` | Premium & Billing | `WorkspaceLayout` | `features/billing` | `/billing/manage` | `modules/subscriptions`, `payments` | P2 | **Missing** |
| 51 | `usage_quota_details` | Premium & Billing | `WorkspaceLayout` | `features/billing` | `/billing/usage` | `modules/subscriptions` | P1 | **Missing** |
| 52 | `premium_feature_locked_quota_exceeded` | Premium & Billing | `WorkspaceLayout` (or reusable guard state) | `features/billing` / `components/shared` | `/billing/locked` *(+ inline guard)* | `modules/subscriptions` | P1 | **Missing** |
| 53 | `ai_study_assistant` | AI Experiences | `WorkspaceLayout` | `features/ai-assistant` | `/ai-assistant` | `modules/ai` | P2 | **Missing** |
| 54 | `ai_recommendation_detail` | AI Experiences | `WorkspaceLayout` | `features/ai-assistant` | `/ai-assistant/recommendations/:id` | `modules/ai`, `planner` | P2 | **Missing** |
| 55 | `ai_study_plan_generation_states` | AI Experiences (Loading/Error/Result) | `WorkspaceLayout` | `features/planner` | `/planner/generating` *(+ state view)* | `modules/planner`, `ai` | P1 | **Missing** |
| 56 | `ai_usage_limit_reached` | AI Experiences | `WorkspaceLayout` | `features/ai-assistant` / `billing` | `/ai-assistant/limit-reached` *(+ inline)* | `modules/ai`, `subscriptions` | P1 | **Missing** |
| 57 | `administrator_sign_in` | Administration | `AdminAuthLayout` | `features/admin` | `/admin/login` | `modules/auth`, `admin` | P2 | **Missing** |
| 58 | `administration_dashboard` | Administration | `AdminLayout` | `features/admin` | `/admin` | `modules/admin` | P2 | **Missing** |
| 59 | `admin_user_management` | Administration | `AdminLayout` | `features/admin` | `/admin/users` | `modules/admin` | P2 | **Missing** |
| 60 | `admin_user_detail` | Administration | `AdminLayout` | `features/admin` | `/admin/users/:id` | `modules/admin` | P2 | **Missing** |
| 61 | `admin_subscriptions_payment_events` | Administration | `AdminLayout` | `features/admin` | `/admin/subscriptions` | `modules/admin`, `payments` | P2 | **Missing** |
| 62 | `admin_plan_pricing_configuration` | Administration | `AdminLayout` | `features/admin` | `/admin/plans` | `modules/admin`, `subscriptions` | P2 | **Missing** |
| 63 | `admin_feature_quota_configuration` | Administration | `AdminLayout` | `features/admin` | `/admin/quotas` | `modules/admin`, `subscriptions` | P2 | **Missing** |
| 64 | `admin_ai_usage_error_logs` | Administration | `AdminLayout` | `features/admin` | `/admin/ai-logs` | `modules/admin`, `ai` | P2 | **Missing** |
| 65 | `admin_support_requests` | Administration | `AdminLayout` | `features/admin` | `/admin/support` | `modules/admin` *(support table needed)* | P2 | **Missing** |
| 66 | `admin_audit_log` | Administration | `AdminLayout` | `features/admin` | `/admin/audit-logs` | `modules/admin` | P2 | **Missing** |
| 67 | `admin_system_settings` | Administration | `AdminLayout` | `features/admin` | `/admin/settings` | `modules/admin` *(settings table needed)* | P2 | **Missing** |

### 4.2 Stitch Coverage Verification & Structural Gaps Discovered

1. **100% SRS §9 Coverage:** Every single item listed in SRS §9 is represented across the 67 screens (Privacy Policy & Terms of Service are cleanly tabbed inside `legal_information_page`; Payment Success/Failure/Cancelled are state-switched inside `payment_result_states`; Onboarding Notification Preferences & Completion are paired in `onboarding_notifications_complete`).
2. **Missing Client Feature Directory for Public Pages:** `Client/src/features/` currently has 16 folders (`admin`, `ai-assistant`, `analytics`, `auth`, `availability`, `billing`, `calendar`, `dashboard`, `exams`, `notifications`, `onboarding`, `planner`, `profile`, `sessions`, `subjects`, `tasks`), **but does NOT have a `features/public/` (or `features/marketing/`) folder** for the 7 public pages (`public_landing_page`, `features_page`, `how_it_works_page`, `pricing_page`, `faq_help_center_page`, `contact_support_page`, `legal_information_page`) nor a `features/search/` folder for `global_search`.
3. **Interactive Patterns & State Switchers in Stitch Mocks:** Across the 67 files:
   - `43` screens include mobile sidebar drawer toggles (`#workspace-sidebar`, `#sidebar-backdrop`).
   - `20` screens include ARIA tablists (`role="tablist"`).
   - `15` screens include confirmation/form modals (`role="dialog"`, `aria-modal`).
   - `13` screens explicitly demonstrate empty states, `4` demonstrate loading skeletons, `5` demonstrate toast feedback, `5` demonstrate pagination, and `11` include prototype state-preview tabs (e.g., `admin_system_settings`, `administrator_sign_in`, `payment_result_states`, `ai_study_plan_generation_states`). In React, those prototype preview switchers must be converted into real data-driven states (`loading`, `empty`, `error`, `success`, `locked`).
4. **Navigation Label Drift Across Static Mocks:**
   - Student sidebar varies slightly across files (`Tasks & Exams` in 30 files vs. `Exams & Tasks` in 2 exam files; `AI Assistant` appears only in 3 AI files; `Availability`/`Settings` omitted in 2 locked-state files).
   - Admin sidebar has **8 distinct variations** across 10 admin console screens (`API & Errors` vs. `AI Usage & Logs` vs. `AI Usage & Quotas`; some omit `Plans & Pricing`, `Support Requests`, or `System Settings`).
   - **Action Required:** Unify into a single canonical navigation config in `Client/src/app/constants/navigation.js` consumed by `WorkspaceLayout` and `AdminLayout`.

---

## 5. Missing or Incomplete Files

### 5.1 Critical Empty / Zero-Byte Entry Points
- `Client/src/main.jsx` (0 bytes)
- `Client/src/App.jsx` (0 bytes)
- `Client/src/index.css` (0 bytes)
- `Client/src/App.css` (0 bytes)
- `Server/src/server.js` (0 bytes)
- `Server/src/app.js` (0 bytes)
- `LICENSE` (0 bytes)

### 5.2 Missing Core Infrastructure Files

| Layer | Missing Files |
| --- | --- |
| **Environment & Root** | `Client/.env.example`, local `.env` files (untracked), `.git` initialization. |
| **Database (`Database/`)** | `schema/schema.sql`, `migrations/001_initial_schema.sql` (and subsequent incremental migrations), `seeds/001_plans_and_entitlements.sql`, `seeds/002_dev_demo_data.sql`, `docs/ERD.md`, `docs/DATA_DICTIONARY.md`. |
| **Backend Core (`Server/src/`)** | `config/{env,database,cors,logger,security}.js`, `database/{pool,transaction,migrator}.js`, `middleware/{auth,authorize,entitlement,validate,rateLimit,requestId,errorHandler,notFound}.js`, `utils/{AppError,asyncHandler,response,crypto,dateTime,pagination}.js`, `constants/{roles,subscriptionStates,featureKeys,errorCodes}.js`, `routes/index.js` + `/health`. |
| **Backend Domain Modules (`Server/src/modules/*`)** | Route, controller, service, repository, and validation files for all 15 modules (`auth`, `users`, `onboarding`, `subjects`, `tasks`, `exams`, `availability`, `planner`, `sessions`, `analytics`, `notifications`, `subscriptions`, `payments`, `ai`, `admin`) plus optional `support` & `search`. |
| **Backend External Adapters (`Server/src/providers/`)** | `ai/{aiProviderInterface,geminiAdapter,groqAdapter,openaiAdapter,aiFactory}.js`, `email/{emailProviderInterface,smtpAdapter,consoleAdapter}.js`, `payment/{paymentProviderInterface,sandboxAdapter}.js`. |
| **Frontend Core (`Client/src/`)** | `styles/{tokens.css,globals.css}`, `app/{config/env.js,constants/routes.js,constants/navigation.js,providers/AppProviders.jsx,providers/AuthProvider.jsx,providers/ToastProvider.jsx,router/AppRouter.jsx,router/ProtectedRoute.jsx,router/AdminRoute.jsx,router/EntitlementGuard.jsx}`, `services/api/{httpClient.js,interceptors.js,errorNormalizer.js}`, `services/storage/tokenStorage.js`. |
| **Frontend Layouts & Design System UI (`Client/src/components/`)** | `layout/{PublicLayout,AuthLayout,OnboardingLayout,WorkspaceLayout,SettingsLayout,AdminLayout}.jsx`, `ui/{Button,Input,Select,Textarea,Checkbox,Switch,Badge,Card,Modal,ConfirmDialog,Table,Pagination,Tabs,Toast,Skeleton,EmptyState,ErrorState,Alert,Dropdown,Tooltip,Icon}.jsx`, `shared/{BrandLogo,PageHeader,EntitlementGate,QuotaProgressBar,StatusBadge,DateRangeBadge,OverdueBadge}.jsx`. |
| **Frontend Features (`Client/src/features/`)** | Pages, components, hooks, services, and validations for all 16 existing feature folders + new `public/` (and `search/` or shared search). |
| **Documentation (`Docs/`)** | `Docs/api/openapi.yaml` (and per-module API docs), `Docs/database/ERD.md` & `DATA_DICTIONARY.md`, `Docs/testing/TEST_PLAN.md`, `Docs/deployment/DEPLOYMENT_GUIDE.md`. |
| **Tests** | All unit, integration, API contract, component, security, and E2E test files in `Server/tests/` and `Client/src/tests/`. |

---

## 6. Database Readiness

**Overall Database Readiness:** **Not Ready (0% Implemented — Skeleton Only)**

### 6.1 Required Logical Tables (SRS §11 Baseline: 22 Tables)

1. `users`
2. `user_profiles`
3. `subjects`
4. `topics`
5. `tasks`
6. `task_subtasks`
7. `exams`
8. `availability_rules`
9. `availability_exceptions`
10. `study_plans`
11. `study_sessions`
12. `notifications`
13. `subscription_plans`
14. `subscriptions`
15. `payments`
16. `invoices`
17. `feature_entitlements`
18. `usage_records`
19. `ai_requests`
20. `admin_audit_logs`
21. `password_reset_tokens`
22. `email_verification_tokens`

### 6.2 Schema Gaps Identified Between SRS §11 and SRS §7/§8/§9/Stitch Screens

During cross-verification of SRS §11 against SRS §7, §8, §9, and the 67 Stitch screens, **8 additional tables or columns** are required to prevent rework:

| Gap | Why Needed | Recommendation |
| --- | --- | --- |
| **`users.role` (`STUDENT` / `ADMIN`)** | SRS §4.1 & `FR-ADMIN-*` require explicit role separation; SRS §11 `users` table does not explicitly list a `role` column. | Add `role ENUM('STUDENT', 'ADMIN') NOT NULL DEFAULT 'STUDENT'` on `users` (never assignable via public `/auth/register`). |
| **`refresh_tokens` (or `user_sessions`) table** | `FR-AUTH-04`, `FR-AUTH-05`, SRS §15, and `account_security` screen require token rotation, revocation on logout, and active session inspection. | Add `user_sessions` / `refresh_tokens` (`id`, `user_id`, `token_hash`, `user_agent`, `ip_address`, `expires_at`, `revoked_at`, `created_at`). |
| **`payment_webhook_events` table** | `BR-13` and SRS §8.3 mandate cryptographic signature verification and idempotent deduplication of provider webhook event IDs. | Add `payment_webhook_events` (`id`, `provider`, `event_id` UNIQUE, `event_type`, `status`, `payload_summary_json`, `processed_at`). |
| **`support_requests` table** | Required by `contact_support_page`, `admin_support_requests`, and SRS §9. | Add `support_requests` (`id`, `user_id` nullable, `email`, `category`, `subject`, `message`, `status`, `assigned_admin_id`, `timestamps`). |
| **`system_settings` table** | Required by `admin_system_settings` and SRS §9 (`System Settings`). | Add `system_settings` (`key` PK, `value_json`, `updated_by`, `updated_at`). |
| **User notification & schedule preferences** | `academic_preferences`, `schedule_preferences`, `notification_settings`, and `onboarding_*` capture preferences beyond `user_profiles` base columns (e.g., Pomodoro length, break duration, weekend study rules, email/in-app reminder toggles, onboarding step/completed timestamp). | Extend `user_profiles` or add `user_preferences` (`user_id` PK/FK, `onboarding_completed_at`, `focus_duration_min`, `break_duration_min`, `max_daily_sessions`, `reminder_settings_json`). |
| **AI plan metadata & recommendations** | `FR-PLAN-05`, `study_plans`, `generated_study_plan_review`, and `ai_recommendation_detail` need structured storage for rationale, warnings, unscheduled items, and assumptions. | Add `metadata_json` / `summary` / `planning_start_date` / `planning_end_date` columns on `study_plans`, and an `ai_conversations` / `ai_messages` table if Release 1 AI Assistant history is persisted. |
| **Soft-delete / archive & deletion policy** | `BR-07` (subject delete with linked records), `BR-14` (`FR-ACCOUNT-01`), SRS §11.1 (`ON DELETE` discipline). | Use `archived_at` / `status` for subjects, `RESTRICT` or `SET NULL` on financial/audit FKs, and `DECIMAL(10,2)` for all monetary columns. |

### 6.3 MySQL Engineering Requirements
- Engine: `InnoDB`, charset `utf8mb4`, collation `utf8mb4_unicode_ci`.
- All timestamps stored in UTC (`DATETIME(3)` or `TIMESTAMP` with `DB_TIMEZONE=Z` on `mysql2` pool).
- Mandatory composite indexes per SRS §11.1: `(user_id, due_at)`, `(user_id, status)`, `(user_id, starts_at)`, `(subscription_id, status)`, unique `(provider, provider_transaction_id)`, unique normalized email.
- Version-controlled SQL migrations in `Database/migrations/` executed by a lightweight migration runner in `Server/src/database/` (tracking applied migrations in a `schema_migrations` table).

---

## 7. Backend Readiness

**Overall Backend Readiness:** **Not Ready (0% Implemented — Skeleton + Partial Deps)**

### 7.1 Structural Assessment
- **Folder layout:** Follows clean layered modularity (`routes -> controllers -> services -> repositories -> MySQL`, plus `providers/{ai,email,payment}` and `middleware/`). Aligned with SRS §16.2.
- **Entry points:** `Server/src/app.js` and `Server/src/server.js` are `0` bytes.
- **Immediate defect in `Server/package.json`:**
  - `"main": "server.js"` -> must be updated to `"src/server.js"` during implementation.
  - `"dev": "nodemon server.js"` -> must be updated to `"nodemon src/server.js"`.
  - Missing `"start": "node src/server.js"` and `"test"` scripts.

### 7.2 API Architecture Requirements (SRS §12)
- Versioned prefix: `/api/v1` + unversioned or `/api/v1/health` (app + MySQL ping check per SRS §18).
- Standard response & error envelope: `{ success, data, meta }` and `{ code, message, details, requestId }`.
- Express v5 specifics:
  - Async route errors automatically reach the centralized 4-argument error handler `(err, req, res, next)`.
  - Avoid Express 4 `*` catch-all syntax; use `app.use(notFoundHandler)` instead of `app.all('*', ...)`.
  - Do not mutate `req.query` directly in sanitization middleware (getter-only in Express v5); store validated payloads on `req.validated`.
- Strict ownership enforcement (`BR-01`, SRS §11.2): every repository query MUST bind `WHERE id = ? AND user_id = ?` using `req.user.id` from the verified JWT — never trusting `user_id` from `req.body` or `req.params`.
- AI adapter pipeline (`Server/src/providers/ai/` + `modules/planner/`):
  - Must implement the 9-step SRS §13.2 pipeline: Auth + Entitlement check -> Load minimal user MySQL data -> Pre-validation -> Deterministic prioritization & capacity check -> AI adapter call with timeout/retry -> Strict Zod schema validation -> Post-AI deterministic conflict/availability/ownership validation -> Draft return with warnings/unscheduled items -> Explicit user confirmation transaction to save new plan version.
  - Must gracefully fall back to deterministic scheduling or manual mode on AI timeout/failure (`FR-AI-03`, `BR-12`).
- Payment webhook security (`Server/src/modules/payments/`):
  - Raw body parsing on `POST /api/v1/webhooks/payment/:provider` for HMAC signature verification before JSON parsing.
  - Idempotent event deduplication inside a MySQL transaction (`BR-13`).

---

## 8. Frontend Readiness

**Overall Frontend Readiness:** **Not Ready (0% Application Code — Tooling & Assets Partially Ready)**

### 8.1 Current State
- `Client/vite.config.js` configures `@vitejs/plugin-react` and `@tailwindcss/vite`, but lacks:
  - `resolve.alias` (`@` -> `/src`) for clean imports across 16+ feature modules.
  - `server.proxy` (`/api` -> `http://localhost:5000`) to simplify local dev & cookie/CORS handling.
- `Client/index.html` needs:
  - Favicon updated from `/vite.svg` to `/icons/favicon.svg` (recolored to match `#14243A` / `#0F766E`).
  - Google Fonts `<link>` for `Manrope` (600, 700) and `Inter` (400, 500, 600) — plus `Material Symbols Outlined` if retaining Stitch's icon font.
- `Client/src/main.jsx`, `App.jsx`, `index.css`, `App.css` are `0` bytes.
- All 16 `Client/src/features/*` folders have clean sub-directories (`components/`, `hooks/`, `pages/`, `services/`, plus `validations/` where relevant), all currently empty.
- Missing `Client/src/features/public/` for the 7 public pages.
- No API client (`Client/src/services/api/`) or error normalizer exists yet.

### 8.2 API Client & Error Handling Requirements
- Single Axios instance in `Client/src/services/api/httpClient.js` configured with `import.meta.env.VITE_API_BASE_URL`.
- Request interceptor attaches `Authorization: Bearer <accessToken>` (stored in memory, not `localStorage`, if using HttpOnly refresh cookies) and optional client correlation header.
- Response interceptor handles:
  - `401 Unauthorized` with single-flight silent token refresh queue -> retry original request, or redirect to `/session-expired` on refresh failure.
  - `403 FORBIDDEN` (entitlement/quota exceeded) -> surface structured error code (`QUOTA_EXCEEDED`, `PLAN_UPGRADE_REQUIRED`) for UI upgrade prompts rather than generic errors.
  - `429 Too Many Requests` -> surface rate-limit retry hint.
  - Network/offline errors -> preserve form draft state and show retry control (SRS §10.1).

---

## 9. Routing & Authentication Readiness

**Overall Routing & Auth Readiness:** **Missing (0% Implemented)**

### 9.1 Required Route Architecture (`react-router-dom` v7)

| Route Group | Layout Shell | Guard / Policy | Routes |
| --- | --- | --- | --- |
| Public Marketing | `PublicLayout` | Public (unauthenticated & authenticated) | `/`, `/features`, `/how-it-works`, `/pricing`, `/faq`, `/contact`, `/legal` |
| Learner Auth | `AuthSplitLayout` / `AuthCenteredLayout` | Guest-only (redirect logged-in users to `/dashboard` except `/verify-email`, `/session-expired`, `/unauthorized`) | `/login`, `/register`, `/forgot-password`, `/reset-password`, `/verify-email`, `/session-expired`, `/unauthorized` |
| First-Time Onboarding | `OnboardingLayout` | `ProtectedRoute` (`STUDENT`, `onboardingCompleted === false` or revisit) | `/onboarding`, `/onboarding/profile`, `/onboarding/subjects`, `/onboarding/availability`, `/onboarding/goals`, `/onboarding/complete` |
| Core Student Workspace | `WorkspaceLayout` | `ProtectedRoute` (`STUDENT`) | `/dashboard`, `/subjects`, `/subjects/new`, `/subjects/:id`, `/subjects/:id/edit`, `/tasks`, `/tasks/new`, `/tasks/:id`, `/tasks/:id/edit`, `/exams`, `/exams/new`, `/exams/:id/edit`, `/availability`, `/planner`, `/planner/generating`, `/planner/review/:planId`, `/calendar`, `/focus`, `/sessions/:id/focus`, `/analytics`, `/notifications`, `/search` |
| Account & Settings | `WorkspaceLayout` + `SettingsLayout` | `ProtectedRoute` (`STUDENT`) | `/settings/profile`, `/settings/academic`, `/settings/schedule`, `/settings/notifications`, `/settings/security`, `/settings/connections`, `/settings/privacy` |
| Billing & Premium | `WorkspaceLayout` | `ProtectedRoute` (`STUDENT`) | `/billing`, `/billing/upgrade`, `/billing/compare`, `/billing/checkout`, `/billing/result`, `/billing/history`, `/billing/manage`, `/billing/usage`, `/billing/locked` |
| AI Experiences | `WorkspaceLayout` | `ProtectedRoute` + `EntitlementGuard` (UX only; server enforces!) | `/ai-assistant`, `/ai-assistant/recommendations/:id`, `/ai-assistant/limit-reached` |
| Admin Auth | `AdminAuthLayout` | Isolated from learner login | `/admin/login` |
| Admin Console | `AdminLayout` | `AdminRoute` (`role === 'ADMIN'`, server-verified) | `/admin`, `/admin/users`, `/admin/users/:id`, `/admin/subscriptions`, `/admin/plans`, `/admin/quotas`, `/admin/ai-logs`, `/admin/support`, `/admin/audit-logs`, `/admin/settings` |

### 9.2 Authentication & Authorization Design Target (SRS §4.1, §7, §15)
- **Recommended Token Strategy:** Short-lived JWT Access Token (15 min, held in React memory) + rotating opaque/JWT Refresh Token stored in an `HttpOnly`, `Secure` (prod), `SameSite=Lax` cookie, hashed (`SHA-256`) in MySQL `user_sessions`. This prevents XSS token exfiltration while supporting logout revocation (`FR-AUTH-05`) and active session management (`account_security`).
- **Role Isolation:** Admin privileges come exclusively from `users.role === 'ADMIN'`. Public registration hardcodes `role = 'STUDENT'`. Admin routes use separate `requireRole('ADMIN')` middleware and never appear in learner navigation.
- **Entitlement Enforcement:** Frontend `EntitlementGuard` provides visual lock/upgrade cues, while backend `requireEntitlement(featureKey)` + `consumeQuota(featureKey)` middleware is the sole authority (`FR-PLAN-TIER-01`, `BR-09`).

---

## 10. Design-System Implementation Requirements

Verified from `screens/stitch_smart_ai_study_planner/smart_ai_study_planner_design_system.md` and all **67 `code.html` files**:

### 10.1 Exact Visual Identity & Anti-Patterns
- **Aesthetic:** Editorial, calm, structured academic SaaS. Light-mode only (`0/67` screens use `dark:` classes).
- **Strict Prohibitions:** No purple-to-blue gradients, no glassmorphism/`backdrop-blur`, no neon accents, no decorative floating blobs, no fake AI avatars, no heavy drop shadows or pill-shaped cards.

### 10.2 Tailwind CSS v4 Token Migration (`@theme`)
All 67 Stitch screens use a **single identical Tailwind v3 CDN config**. Because `Client/` uses **Tailwind CSS v4.2.2 (`@tailwindcss/vite`)**, these tokens must be translated into CSS-first `@theme` definitions in `Client/src/styles/tokens.css` imported by `Client/src/index.css`:

- **Colors (15 core semantic tokens + 3 supporting tokens found across screens):**
  - Brand: `--color-primary: #0F766E`, `--color-on-primary: #FFFFFF`, `--color-primary-navy: #14243A`, `--color-on-primary-navy: #FFFFFF`, `--color-academic-teal: #0F766E`, `--color-on-academic-teal: #FFFFFF`
  - Surfaces & Borders: `--color-background: #F7F8F5`, `--color-on-background: #14243A`, `--color-surface: #FFFFFF`, `--color-on-surface: #14243A`, `--color-surface-subtle: #F1F5F9`, `--color-on-surface-subtle: #334155`, `--color-border: #E2E8F0`
  - Typography: `--color-text-secondary: #334155`, `--color-text-muted: #64748B`
  - Semantic & Soft Containers: `--color-success: #15803D`, `--color-soft-green: #DCFCE7`, `--color-warning: #D97706`, `--color-soft-amber: #FEF3C7`, `--color-error: #DC2626`, `--color-soft-red: #FEE2E2`, `--color-soft-teal: #E0F2F1`
  - Subject accent swatches observed in `add_edit_subject`: `#4338CA` (Indigo), `#BE123C` (Rose), plus `#CBD5E1` muted divider.
- **Typography:** `Manrope` (600, 700) for headings (`display-lg` 40px, `display-lg-mobile` 30px, `headline-lg` 28px, `headline-md` 22px, `headline-sm` 18px, `title-md` 16px); `Inter` (400, 500, 600) with `font-variant-numeric: tabular-nums` for body, tables, dates, durations, and KPI metrics.
- **Spacing & Radii:** `4px` (`sm`), `6px` (`DEFAULT` controls), `8px` (`md` cards), `12px` (`lg` modals), `9999px` (`full` pills/avatars); spacing tokens `gutter-xs` (4px) through `section` (48px).
- **Motion:** `100ms ease-out` (`state-change`), `200ms cubic-bezier(0.2, 0, 0, 1)` (`surface-enter`), `150ms cubic-bezier(0.3, 0, 1, 1)` (`surface-exit`), respecting `prefers-reduced-motion`.
- **Layout Geometry:** Persistent `240px` left sidebar + `56px` top bar on desktop (`lg:` / `1440px`), collapsing into slide-over drawer + backdrop on `<1024px` (`360px`–`1023px` mobile/tablet).

### 10.3 Icon & Brand Asset Reconciliation Needed
1. **Icon Library Decision:** Stitch uses **140 `Material Symbols Outlined`** icons; `Client/package.json` installs `lucide-react`. **Recommendation:** Wrap icons in a single `components/ui/Icon.jsx` component. Either load `Material Symbols Outlined` for 1:1 visual parity with Stitch, or map the 140 glyphs cleanly to `lucide-react` (zero external font latency, bundled SVG tree-shaking). Decide once before building UI primitives.
2. **Brand SVG Recoloring:** Update `Client/public/images/logo/*.svg` and `Client/public/icons/*.svg` from legacy `#0C1433`/`#36D2FF` to `#14243A`/`#0F766E` so logos harmonize with the editorial design system.
3. **Missing Stitch Component Sticker Sheets:** Because `@components/{badge,button,card,table}.html` referenced by `smart_ai_study_planner_design_system.md` do not exist, extract exact component styles directly from canonical Stitch screens (e.g., `student_workspace_dashboard`, `tasks_management`, `admin_user_management`).

---

## 11. Technical Risks & Dependencies

| Risk ID | Risk Description | Severity | Impact | Mitigation |
| --- | --- | --- | --- | --- |
| **R-01** | **Tailwind v3 -> v4 Token Translation Drift** | High | Utility classes from Stitch (`bg-background`, `text-headline-lg`, `rounded`, `gap-gutter-md`) will silently fail in Tailwind v4 if not mapped via `@theme` and `@utility`. | Build & visually verify a dedicated Design System Token & Primitive foundation first before building any feature screen. |
| **R-02** | **Scope Creep Across 67 Screens** | High | Attempting all 67 screens (including full Billing, Payments, AI Assistant, and 11 Admin screens) simultaneously risks incomplete MVP delivery. | Enforce phased release milestones aligned with SRS §3.3 (MVP P1 core -> Release 1 P2 billing/analytics/AI/admin). |
| **R-03** | **Unresolved SRS Appendix B Decisions** | High | Payment gateway, AI provider/budget, Free quota numbers, and email-verification enforcement directly affect DB schema, billing flows, and auth guards. | Parameterize quotas, plan prices, and AI/payment providers via DB config + provider adapters; confirm Appendix B with supervisor before Phase 3/4. |
| **R-04** | **Express v5 & React 19 Compatibility Edge Cases** | Medium | Express v5 breaking changes (`req.query` read-only, wildcard routes) and React 19 peer deps (`react-calendar`, `react-chartjs-2`, `recharts`) can cause runtime warnings/failures. | Smoke-test server bootstrap and chosen charting library early; remove redundant charting library (`chart.js`/`react-chartjs-2` or `recharts`). |
| **R-05** | **`Server/package.json` Broken Entry Scripts & Missing Security Middleware** | High | Running `npm run dev` fails immediately (`server.js` not found); missing `helmet`, `express-rate-limit`, `zod`, and logger violates `FR-AUTH-07` & `NFR-SEC-03`. | Fix `Server/package.json` entry points and install required backend security/validation/test dependencies in Phase 2 setup. |
| **R-06** | **No Git Repository Initialized** | Medium | High risk of accidental work loss, no atomic commit history, no rollback safety across 67 screens and migrations. | Initialize Git repository with `.gitignore` verification before starting Phase 2 implementation. |
| **R-07** | **AI Output Hallucination, Latency & Outages** | High | Malformed JSON, invalid subject/task IDs, overlapping sessions, or slow provider responses can corrupt study plans. | Implement strict Zod schema validation, ownership ID verification, deterministic conflict/availability checks, bounded timeouts, and deterministic fallback scheduler (`FR-AI-02`, `FR-AI-03`, `BR-11`). |
| **R-08** | **Timezone & DST Scheduling Bugs** | Medium | Misaligned study sessions, missed reminders, or wrong overdue flags between client browser timezone and MySQL server timezone. | Store all DB timestamps in UTC (`Z`), configure `mysql2` UTC timezone, and format/interpret dates strictly via user's configured IANA timezone (`BR-02`). |
| **R-09** | **No Automated Testing Infrastructure** | Medium | Neither `Client` nor `Server` has a test runner installed, risking regressions on ownership isolation (`BR-01`) and scheduling conflict checks (`BR-04`). | Configure `vitest` + `supertest` (Server) and `vitest` + `@testing-library/react` (Client) in Phase 2 before writing domain features. |

---

## 12. Recommended Development Sequence

To de-risk integration and satisfy SRS §3.3 (MVP vs. Release 1), execute implementation in **7 gated phases**:

### Phase 2A — Engineering Foundation & DevOps Setup
1. Initialize Git repository; resolve SRS Appendix B defaults with stakeholder.
2. Fix `Server/package.json` (`src/server.js`, `start`, `dev`, `test`) and install required backend packages (`helmet`, `express-rate-limit`, `zod`, `cookie-parser`, `nodemailer`, `pino`, `vitest`, `supertest`).
3. Configure `Client/vite.config.js` (`@/` alias, `/api` proxy), update `Client/index.html` (fonts + favicon), clean up duplicate charting/PostCSS packages, and install frontend validation & testing packages (`zod`, `react-hook-form`, `vitest`, `@testing-library/react`, `jsdom`).
4. Author `Client/.env.example` and configure local `.env` files (untracked) for MySQL and dev runtime.

### Phase 2B — Database Schema, Migrations & Core Backend Platform
1. Author versioned MySQL migrations in `Database/migrations/` covering all 22 SRS §11 tables + the 5–6 gap tables/columns identified in Section 6.2 (`users.role`, `user_sessions`, `payment_webhook_events`, `support_requests`, `system_settings`, `user_preferences`).
2. Author reference seed scripts in `Database/seeds/` (`FREE` and `PREMIUM` `subscription_plans` + `feature_entitlements` + dev admin account).
3. Implement `Server/src/config/`, `database/{pool,transaction,migrator}.js`, `middleware/` (requestId, errorHandler, auth, authorize, entitlement, validate, rateLimit), `app.js`, `server.js`, and `/api/v1/health`.
4. Document core API contract in `Docs/api/` and ERD/Data Dictionary in `Docs/database/`.

### Phase 2C — Design System, Shared Layouts & Frontend Core
1. Implement Tailwind v4 `@theme` design tokens (`Client/src/styles/tokens.css`, `index.css`) matching all 67 Stitch references 1:1.
2. Build canonical UI primitives (`components/ui/*`) and shared widgets (`components/shared/*`).
3. Build the 6 unified layout shells (`PublicLayout`, `AuthLayout`, `OnboardingLayout`, `WorkspaceLayout`, `SettingsLayout`, `AdminLayout`) reconciling sidebar navigation drift.
4. Implement Axios `httpClient`, token refresh interceptor, `AuthProvider`, `ToastProvider`, and `AppRouter` with route/role/entitlement guards.

### Phase 3 — MVP Authentication, Public Pages & Onboarding (19 Screens)
1. Backend `modules/auth/`, `modules/users/`, `modules/onboarding/`, `providers/email/` (SMTP + dev console adapter).
2. Frontend 7 Public screens (`features/public/`), 6 Auth screens (`features/auth/`), and 6 Onboarding wizard screens (`features/onboarding/`).
3. Verify end-to-end flow: Register -> Verify Email -> Onboarding -> Dashboard redirect + Security/Rate-limit tests.

### Phase 4 — MVP Academic Core Workspace (17 Screens)
1. Backend & Frontend vertical slices in dependency order:
   - `subjects` (`my_subjects`, `add_edit_subject`, `subject_overview`) + linked-record safe deletion (`BR-07`).
   - `tasks` (`tasks_management`, `add_edit_task`, `task_detail`) + subtasks, filtering, overdue flagging (`FR-TASK-04`).
   - `exams` (`exams_deadlines`, `add_edit_exam`).
   - `availability` (`weekly_availability` recurring rules + exceptions).
   - `sessions` & `calendar` (`calendar_timetable`, `focus_study_session`) with overlap conflict detection (`BR-04`).
   - `dashboard` (`student_workspace_dashboard`) + `notifications` (`notifications_centre`) + core Account Settings (`profile_settings`, `academic_preferences`, `schedule_preferences`, `account_security`).

### Phase 5 — AI Planning Pipeline & Entitlement Enforcement (6 Screens)
1. Implement `providers/ai/` multi-provider adapter + deterministic fallback scheduler + strict Zod schema & ownership validator (`SRS §13`).
2. Implement `modules/planner/` (`study_planner_configuration`, `ai_study_plan_generation_states`, `generated_study_plan_review`) with plan versioning and completed-session preservation (`FR-PLAN-04`, `BR-08`).
3. Implement server-side `modules/subscriptions/` quota enforcement (`usage_quota_details`, `premium_feature_locked_quota_exceeded`, `ai_usage_limit_reached`) and `subscription_overview`.

### Phase 6 — Release 1 Capabilities: Analytics, AI Assistant, Billing & Settings (14 Screens)
1. Progress & Analytics (`progress_analytics`) + Global Search (`global_search`).
2. AI Study Assistant & Recommendation Detail (`ai_study_assistant`, `ai_recommendation_detail`).
3. Remaining Settings (`notification_settings`, `data_privacy` export/delete `FR-ACCOUNT-01`, `connected_services`).
4. Full Billing & Payment Gateway integration (`upgrade_to_premium`, `free_vs._premium_comparison`, `premium_checkout_payment_pending`, `payment_result_states`, `billing_history`, `manage_renewal_cancel_subscription`) with signed idempotent webhooks (`BR-10`, `BR-13`).

### Phase 7 — Administration Console, Hardening & Verification (11 Screens)
1. Backend `modules/admin/` + immutable `admin_audit_logs` (`BR-15`) + Support Requests & System Settings endpoints.
2. Frontend 11 Admin screens (`administrator_sign_in` through `admin_system_settings`) completely isolated under `/admin/*`.
3. Full security audit, responsive QA (`360px` / `768px` / `1440px`), performance benchmarking, and E2E acceptance suite.

---

## 13. Testing & Acceptance Criteria

Aligned with SRS §2.2, §9.1, and §17:

### 13.1 Automated Test Layers Required
| Layer | Tooling | Mandatory Coverage |
| --- | --- | --- |
| **Backend Unit** | `vitest` | Password hashing, JWT helpers, Zod validators, prioritization/capacity planner rules, conflict detector, quota math, UTC/timezone helpers. |
| **Backend Integration & API** | `vitest` + `supertest` + Test MySQL DB | Every `/api/v1/*` route: status codes, standard error shape, pagination, ownership isolation (`BR-01`), transaction rollbacks, webhook idempotency (`BR-13`). |
| **Security & Auth** | `supertest` security suite | Cross-user IDOR attempts (403/404), SQL injection probes, auth rate-limit enforcement (`429`), expired/revoked refresh token rejection, `STUDENT` -> `/admin/*` escalation blocked (`403`). |
| **Resilience** | Mocked provider adapters | AI provider timeout/500 -> manual fallback without data loss; SMTP failure; duplicate webhook delivery; DB transaction rollback on partial failure. |
| **Frontend Component** | `vitest` + `@testing-library/react` | Forms & inline validation, loading/empty/error/locked states (SRS §9.1), confirmation dialogs, keyboard navigation & ARIA labels (`NFR-ACC-01`). |
| **End-to-End (E2E)** | `@playwright/test` | Full learner journey at `360px` mobile and `1440px` desktop viewports with zero horizontal overflow (`NFR-RESP-01`). |

### 13.2 Mandatory Release Acceptance Gates (SRS §17.1)
- [ ] **Onboarding Gate:** New user registers, verifies email (per approved policy), completes onboarding, and lands on a populated dashboard.
- [ ] **Ownership Isolation Gate:** User A cannot read, update, or delete User B's subjects, tasks, exams, availability, plans, sessions, notifications, or invoices via direct ID manipulation.
- [ ] **Planner Integrity Gate:** Generated study sessions never overlap existing confirmed sessions, never exceed declared availability or daily caps without confirmation, preserve completed sessions on regeneration, and explicitly report unscheduled work on infeasible workloads.
- [ ] **AI Resilience Gate:** Simulated AI provider outage/timeout preserves all user inputs, shows a clear fallback notice, and keeps manual planning 100% operational.
- [ ] **Subscription & Webhook Gate:** Free quota exhaustion returns a server-enforced `403` with clear UI upgrade guidance; Premium access activates **only** after verified server-to-server webhook confirmation (never browser redirect); duplicate webhooks are idempotent; expired Premium gracefully reverts to Free without deleting user data.
- [ ] **Admin Governance Gate:** Admin routes are inaccessible to standard students; every privileged action (suspension, plan/quota edit, manual entitlement override) requires a reason and writes an `admin_audit_logs` record without exposing passwords or secrets.
- [ ] **Responsive & Visual Gate:** All implemented screens conform to the Stitch editorial design system (`#14243A`, `#0F766E`, `#F7F8F5`, Manrope + Inter `tabular-nums`) and pass layout/overflow checks at `360px`, `768px`, and `1440px`.

---

*End of Phase 1 Audit Report. No existing application files were modified, created, renamed, deleted, or installed during this audit.*
