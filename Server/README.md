# Server (Node.js + Express.js)

Modular backend REST API for Smart AI Study Planner.

## Directory Responsibilities

- `src/server.js` — Intended HTTP server entry point.
- `src/app.js` — Express application factory (testable independently of network binding).
- `src/config/` — Environment validation, database, CORS, AI, security, and logger configuration.
- `src/modules/` — Domain modules organized around `routes -> controllers -> services -> repositories` and `validation`.
- `src/middleware/` — Authentication, authorization, request validation, entitlement checks, rate limiting, logging, and centralized error handling.
- `src/providers/` — Replaceable external provider adapters (`ai/`, `email/`, `payment/`).
- `src/database/` — Runtime MySQL connection pool and migration integration (SQL schema definitions live in root `Database/`).
- `src/routes/`, `src/validators/`, `src/utils/`, `src/constants/`, `src/jobs/` — Shared routing, utilities, constants, and optional background jobs.
- `tests/` — Unit, integration, and API tests.
- `scripts/` — Database, maintenance, and developer helper scripts.

> **Status:** Clean skeleton initialized. Backend implementation will begin after SRS and database design approval.
