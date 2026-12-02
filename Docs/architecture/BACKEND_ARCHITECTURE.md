# Backend Architecture Documentation

**Application:** Smart AI Study Planner API  
**Runtime & Stack:** Node.js (ESM, v24+), Express.js v5 (`^5.2.1`), MySQL 8+ (`mysql2/promise`)  
**API Base Prefix:** `/api/v1` (plus `/health` and `/api/v1/health`)

---

## 1. High-Level Architectural Style

The backend implements a **modular, feature-based layered architecture** designed for clean separation of concerns, strict multi-tenant data isolation (`BR-01`), testability without network binding (`createApp()`), and vendor-independent external integrations.

```mermaid
flowchart TD
    Client["React SPA (Client/)"] -->|HTTPS JSON + Bearer JWT| App["Express v5 App (src/app.js)"]
    App --> MW["Cross-Cutting Middleware\n(securityHeaders -> requestLogger -> cors -> rateLimiter)"]
    MW --> Routes["Versioned Route Registry (src/routes/index.js)"]
    Routes --> AuthMW["Route Guards\n(authenticate -> authorize -> checkEntitlement -> validateRequest)"]
    AuthMW --> Ctrl["Module Controller (*.controller.js)"]
    Ctrl --> Svc["Module Service (*.service.js)"]
    Svc --> Repo["Module Repository (*.repository.js)"]
    Svc --> Providers["External Provider Adapters\n(providers/ai, email, payment)"]
    Repo --> Pool["MySQL Pool & Transactions\n(src/database/connection.js)"]
    Pool --> MySQL[("MySQL 8 InnoDB")]
```

---

## 2. Layer Responsibilities

| Layer | Location | Strict Responsibility | Prohibited Concerns |
|---|---|---|---|
| **Entry & Bootstrap** | `src/server.js`, `src/app.js` | Environment validation, Express app factory, middleware ordering, graceful shutdown (`SIGINT`/`SIGTERM`). | Business logic, SQL queries. |
| **Routes** | `src/routes/`, `src/modules/*/*.routes.js` | HTTP method/path registration and composing route-level middleware (`authenticate`, `authorize`, `checkEntitlement`, `validateRequest`, `rateLimiter`). | Business rules, direct DB calls. |
| **Controllers** | `src/modules/*/*.controller.js` | Extract validated inputs (`req.validated`, `req.params`, `req.user.id`), delegate to service, send standardized `ApiResponse`. | SQL queries, domain algorithms, secret handling. |
| **Services** | `src/modules/*/*.service.js` | Business rules, workflow orchestration, transaction boundaries (`withTransaction`), entitlement/quota enforcement, provider coordination. | Direct Express `req`/`res` manipulation, raw SQL strings. |
| **Repositories** | `src/modules/*/*.repository.js` | Parameterized SQL queries (`?` placeholders) via `src/database/connection.js`, strict `user_id = ?` ownership filtering. | HTTP status codes, third-party API calls. |
| **Validators** | `src/validators/`, `src/modules/*/*.validation.js` | Structural validation of `params`, `query`, and `body` returning plain field-error maps for `validateRequest`. | Database writes, side effects. |
| **Providers** | `src/providers/{ai,email,payment}/` | Isolate external AI SDKs, SMTP/email delivery, and payment gateways behind clean interfaces. | Direct MySQL access, Express routing. |
| **Background Jobs** | `src/jobs/` | Opt-in scheduled maintenance (`reminder`, `subscriptionExpiry`, `studyPlanMaintenance`) gated by `ENABLE_BACKGROUND_JOBS`. | Mandatory boot-time side effects in tests. |

---

## 3. Request Lifecycle & Middleware Execution Flow

Every HTTP request traverses `Server/src/app.js` in deterministic order:

1. **`securityHeaders`**: Strips `X-Powered-By` and sets `X-Content-Type-Options`, `X-Frame-Options`, `Referrer-Policy`, `Permissions-Policy`, `Cross-Origin-Resource-Policy`, and `Strict-Transport-Security` (in production).
2. **`requestLogger`**: Assigns or forwards `X-Request-Id`, binds `req.requestId` & `res.locals.requestId`, and logs redacted structured JSON telemetry on response finish.
3. **`cors(corsOptions)`**: Enforces strict `CORS_ORIGIN` allowlist with `credentials: true` and allows `Authorization`, `Idempotency-Key`, and `X-Idempotency-Key`.
4. **Raw-Body Webhook Bypass (`/api/v1/webhooks/payment/:provider`)**: Mounted *before* `express.json()` using `express.raw({ type: 'application/json' })` so HMAC webhook signatures are verified against exact wire bytes (`BR-13`).
5. **Body Parsers & `globalRateLimiter`**: Parses bounded JSON (`1mb`) / URL-encoded payloads and applies sliding-window rate limits.
6. **Route-Level Guards**:
   - `authenticate`: Verifies `Authorization: Bearer <jwt>` and freezes `req.user` (`{ id, email, role, accountStatus, sessionId }`).
   - `authorize(...roles)`: Verifies `STUDENT` / `ADMIN` isolation (`403 ADMIN_ACCESS_DENIED` / `FORBIDDEN`).
   - `checkEntitlement(featureKey)`: Evaluates server-side Free vs. Premium entitlements and quotas (`FR-PLAN-TIER-01`, `BR-09`).
   - `validateRequest(schema)`: Validates `params`, `query`, and `body` into `req.validated` (Express v5 safe—never mutating `req.query`).
7. **Controller -> Service -> Repository**: Executes domain logic and returns `ApiResponse` (`{ success: true, message, data, meta?, requestId }`).
8. **`notFound`**: Express v5 catch-all 404 emitting `ApiError` with `code: 'ENDPOINT_NOT_AVAILABLE'`.
9. **`errorHandler`**: Centralized 4-argument handler returning `{ success: false, code, message, details, requestId, retryAfterSeconds? }`.

---

## 4. Module Communication Rules

- Modules remain decoupled along domain boundaries (`auth`, `users`, `onboarding`, `subjects`, `tasks`, `exams`, `availability`, `planner`, `sessions`, `calendar`, `analytics`, `notifications`, `subscriptions`, `payments`, `ai`, `admin`).
- Cross-module collaboration happens only through exported **Service** facades or shared infrastructure (`providers/`, `database/`, `constants/`, `utils/`)—never by reaching into another module's internal repository directly, preventing circular dependencies.
- Example controlled orchestrations:
  - `planner` uses `providers/ai/aiProvider.factory.js`, `planGenerator.service.js`, `planOptimizer.service.js`, and `planAdjustment.service.js`.
  - `payments/payment.routes.js` composes `subscriptionController` for `/billing/plans` and `/billing/usage` while keeping billing persistence inside `subscriptions` and `payments`.

---

## 5. Database Access Strategy

- **Single Connection Manager:** `Server/src/database/connection.js` exposes lazy singleton `getPool()`, parameterized `executeQuery(sql, params)`, atomic `withTransaction(callback)`, `checkDatabaseHealth()`, and `closePool()`.
- **Parameterized Queries Only:** All SQL uses `?` placeholders with `multipleStatements: false` to prevent SQL injection (`NFR-SEC-03`).
- **UTC Timezone Discipline:** `databaseConfig.timezone = 'Z'` ensures consistent UTC storage/retrieval across environments (`BR-02`).
- **Ownership Scoping (`BR-01`):** Every learner query filters strictly by `user_id = req.user.id`.

---

## 6. Provider Abstractions

### 6.1 AI Provider Abstraction (`src/providers/ai/`)
- `AIProviderInterface` defines `generateStudyPlan()`, `generateAssistantReply()`, and `healthCheck()`.
- `ConfiguredAIProvider` isolates `@google/generative-ai`, `groq-sdk`, and `openai` behind env-driven configuration (`AI_PROVIDER`, `AI_MODEL`, `AI_TIMEOUT_MS`, `AI_MAX_RETRIES`).
- `aiProvider.factory.js` resolves the active adapter cleanly.
- `promptBuilder.service.js` minimizes context (stripping PII/credentials), while `planOptimizer.service.js` validates AI output deterministically as untrusted input (`FR-AI-01..04`, `BR-11`, `BR-12`).

### 6.2 Payment Provider Abstraction (`src/providers/payment/`)
- `PaymentProviderInterface` defines `createCheckoutSession()`, `retrieveCheckoutSession()`, `createBillingPortalSession()`, `cancelSubscription()`, `verifyWebhookSignature()`, and `parseWebhookEvent()`.
- `ConfiguredPaymentProvider` implements constant-time HMAC-SHA256 verification (`timingSafeCompare`) and prohibits storing raw card numbers or CVV (`SRS §8.3`, `BR-10`, `BR-13`).

### 6.3 Email Provider Abstraction (`src/providers/email/`)
- `emailProvider.js` wraps delivery with modular templates (`welcomeEmail.js`, `passwordResetEmail.js`, `subscriptionEmail.js`) without ever logging raw verification/reset tokens.

---

## 7. Error Handling & Security Architecture

- **Canonical Error Envelope (SRS §12.1):**
  ```json
  {
    "success": false,
    "code": "VALIDATION_ERROR",
    "message": "Request validation failed. Please review the highlighted fields.",
    "details": { "email": "Please provide a valid email address." },
    "requestId": "uuid-v4"
  }
  ```
- **Security Controls Built In:**
  - Adaptive bcrypt hashing (`rounds >= 12`) via `passwordUtils.js`.
  - SHA-256 token hashing (`tokenUtils.js`) for single-use verification/reset tokens and refresh sessions.
  - Recursive log secret redaction (`utils/logger.js`) masking passwords, JWTs, API keys, cookies, and payment fields.
  - Strict role isolation (`STUDENT` vs. `ADMIN`, hardcoded `STUDENT` on public signup) and mandatory `reason` capture on admin moderation/config actions (`BR-15`).
  - Rate limiting on global, auth (`FR-AUTH-07`), and AI routes.
