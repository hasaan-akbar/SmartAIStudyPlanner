# Environment Configuration Guide — Smart AI Study Planner

**Authoritative Backend Template:** `Server/.env.example`  
**Full-Stack Overview Template:** `.env.example`  
**Centralized Config Loader:** `Server/src/config/environment.js`  
**Frontend Config Reference (Read-Only):** `Client/src/app/config/env.js`

---

## 1. Environment Variables Reference

### A. Application & CORS
| Variable | Required | Default | Used By | Purpose |
|---|---|---|---|---|
| `NODE_ENV` | Recommended | `development` | `config/environment.js`, `middleware/errorHandler.js`, `config/security.js` | Controls production secret enforcement, HSTS/Secure cookies, and error stack redaction (`development`, `test`, `staging`, `production`). |
| `PORT` | Recommended | `5000` | `src/server.js`, `config/environment.js` | HTTP port bound by Express (`1–65535`; `0` allowed in `test`). |
| `API_PREFIX` | Optional | `/api/v1` | `src/app.js`, `src/server.js` | Versioned REST API mount path (must start with `/`). |
| `APP_CLIENT_URL` | Optional | `http://localhost:5173` | `config/environment.js` (future email links) | Frontend base URL used to construct email verification and password reset links. |
| `CORS_ORIGIN` | Recommended | `http://localhost:5173` | `config/cors.js`, `src/app.js` | Comma-separated allowlist of browser origins permitted with `credentials: true`. Wildcard `*` is rejected by validation. |
| `TRUST_PROXY` | Optional | `false` | `src/app.js` | Enables Express `trust proxy` when deployed behind a reverse proxy/load balancer. |

### B. MySQL Database
| Variable | Required | Default | Used By | Purpose |
|---|---|---|---|---|
| `DB_HOST` | **Required (Prod/DB)** | `localhost` | `config/database.js`, `database/connection.js` | MySQL server hostname or IP. |
| `DB_PORT` | Optional | `3306` | `config/database.js` | MySQL server TCP port (`1–65535`). |
| `DB_NAME` | **Required (Prod/DB)** | `smart_ai_study_planner` | `config/database.js`, `scripts/database/*` | Target MySQL database name. |
| `DB_USER` | **Required (Prod/DB)** | *(empty)* | `config/database.js` | Least-privilege MySQL application user (never `root` in production). |
| `DB_PASSWORD` | **Required (Live DB)** | *(empty)* | `config/database.js` | MySQL password for `DB_USER`. |
| `DB_POOL_LIMIT` | Optional | `10` | `config/database.js` | Maximum concurrent `mysql2` pool connections (`1–100`). |
| `DB_CONNECT_TIMEOUT_MS` | Optional | `5000` | `config/database.js` | Timeout in milliseconds when opening a MySQL connection. |
| `DB_TIMEZONE` | Optional | `Z` | `config/database.js` | Enforces UTC session timezone alignment (`SRS BR-02`). |
| `DB_VERIFY_ON_START` | Optional | `false` | `src/server.js` | When `true`, probes MySQL via `SELECT 1` during server startup. |

### C. Authentication & JWT
| Variable | Required | Default | Used By | Purpose |
|---|---|---|---|---|
| `JWT_SECRET` | **Required (Prod/Auth)** | *(empty)* | `config/security.js`, `middleware/authenticate.js`, `utils/tokenUtils.js` | Signing/verification secret for short-lived JWT access tokens. |
| `JWT_REFRESH_SECRET` | **Required (Prod/Auth)** | *(empty)* | `config/security.js`, `modules/auth/*` | Separate secret for signing/verifying refresh tokens. |
| `JWT_ACCESS_EXPIRES_IN` | Optional | `15m` | `config/security.js` | Access token lifetime. |
| `JWT_REFRESH_EXPIRES_IN` | Optional | `7d` | `config/security.js` | Refresh token lifetime. |

### D. AI Provider Integration (Optional — Installed SDKs: Gemini, Groq, OpenAI)
| Variable | Required | Default | Used By | Purpose |
|---|---|---|---|---|
| `AI_PROVIDER` | Optional | `unconfigured` | `config/ai.js`, `providers/ai/*` | Active AI adapter (`gemini`, `groq`, `openai`, or `unconfigured`). When unconfigured, manual planning remains operational (`BR-12`). |
| `AI_PROVIDER_API_KEY` | Optional (Required if AI enabled) | *(empty)* | `config/ai.js`, `providers/ai/configuredAIProvider.js` | API key for the selected `AI_PROVIDER` SDK. |
| `AI_MODEL` | Optional | *(empty)* | `config/ai.js`, `providers/ai/*` | Model identifier override for the selected provider. |
| `AI_TIMEOUT_MS` | Optional | `25000` | `config/ai.js`, `providers/ai/*` | Bounded timeout in milliseconds for external AI requests (`NFR-PERF-02`). |
| `AI_MAX_RETRIES` | Optional | `1` | `config/ai.js` | Maximum bounded retry attempts on transient AI failures. |
| `AI_MONTHLY_BUDGET_LIMIT` | Optional | `0` | `config/ai.js` | Soft/hard monthly AI budget threshold (`0` = unset). |

### E. Transactional Email / SMTP (Optional)
| Variable | Required | Default | Used By | Purpose |
|---|---|---|---|---|
| `EMAIL_SMTP_HOST` | Optional | *(empty)* | `providers/email/emailProvider.js` | SMTP server hostname for verification, reset, and subscription emails. |
| `EMAIL_SMTP_PORT` | Optional | `587` | `providers/email/emailProvider.js` | SMTP server port (`587` STARTTLS / `465` TLS). |
| `EMAIL_SMTP_USER` | Optional | *(empty)* | `providers/email/emailProvider.js` | SMTP authentication username. |
| `EMAIL_SMTP_PASSWORD` | Optional | *(empty)* | `providers/email/emailProvider.js` | SMTP authentication password or app key. |
| `EMAIL_FROM_ADDRESS` | Optional | `no-reply@example.com` | `providers/email/emailProvider.js` | Sender email address. |
| `EMAIL_FROM_NAME` | Optional | `Smart AI Study Planner` | `providers/email/emailProvider.js` | Sender display name. |

### F. Payment Gateway (Optional)
| Variable | Required | Default | Used By | Purpose |
|---|---|---|---|---|
| `PAYMENT_PROVIDER` | Optional | `unconfigured` | `providers/payment/configuredPaymentProvider.js` | Selected payment provider identifier (pending SRS Appendix B sign-off). |
| `PAYMENT_PROVIDER_SECRET_KEY` | Optional | *(empty)* | `providers/payment/configuredPaymentProvider.js` | Server-side gateway secret key for checkout & portal creation. |
| `PAYMENT_WEBHOOK_SECRET` | Optional | *(empty)* | `providers/payment/configuredPaymentProvider.js`, `modules/payments/*` | Shared HMAC signing secret for cryptographic webhook verification (`BR-13`). |

### G. Logging, Background Jobs, Test DB & Frontend
| Variable | Required | Default | Used By | Purpose |
|---|---|---|---|---|
| `LOG_LEVEL` | Optional | `info` | `config/logger.js`, `utils/logger.js` | Structured JSON log level (`error`, `warn`, `info`, `debug`). |
| `ENABLE_BACKGROUND_JOBS` | Optional | `false` | `jobs/jobScheduler.js` | Enables periodic reminder, expiry, and maintenance jobs when `true`. |
| `TEST_DB_HOST` / `PORT` / `NAME` / `USER` / `PASSWORD` | Optional | `<DB_NAME>_test` | `tests/setup/testDatabase.js` | Isolated test database connection (`TEST_DB_NAME` MUST contain `test`). |
| `VITE_API_BASE_URL` | Optional (Frontend) | `http://localhost:5000/api/v1` | `Client/src/app/config/env.js` | Backend REST API base URL consumed by the Vite React SPA. |

---

## 2. Creating Your Local `.env` Safely (Owner Procedure)

1. Copy `Server/.env.example` to `Server/.env`:
   ```powershell
   Copy-Item Server\.env.example Server\.env
   ```
2. Generate two independent cryptographically random JWT secrets locally (never reuse the same string for access and refresh tokens):
   ```powershell
   node -e "import('node:crypto').then(c => { console.log('JWT_SECRET=' + c.randomBytes(48).toString('hex')); console.log('JWT_REFRESH_SECRET=' + c.randomBytes(48).toString('hex')); })"
   ```
3. Populate your local MySQL credentials (`DB_HOST`, `DB_PORT`, `DB_NAME`, `DB_USER`, `DB_PASSWORD`) created via `Database/docs/DATABASE_SETUP_GUIDE.md`.
4. Leave optional integrations (`AI_PROVIDER=unconfigured`, `PAYMENT_PROVIDER=unconfigured`, SMTP placeholders) untouched until you obtain credentials from the external providers you choose:
   - **AI Provider:** API key from Google AI Studio (`gemini`), Groq Console (`groq`), or OpenAI Platform (`openai`).
   - **Email / SMTP:** SMTP credentials from your transactional mail provider (e.g., Mailtrap/Mailpit for dev; SES/Postmark/Resend/SMTP for production).
   - **Payment Gateway:** Sandbox/live API secret key and webhook signing secret from the gateway approved per SRS Appendix B.
5. Verify `.gitignore` keeps `Server/.env` and `.env` untracked (already configured via `.env`, `.env.*`, `!.env.example`, `!Server/.env.example`).

---

## 3. Validating Configuration Locally

Run the secret-safe environment check and automated foundation tests from `Server/`:

```powershell
cd Server
npm run check:env
npm test
```

- `npm run check:env` validates structure (`NODE_ENV`, `PORT`, `DB_PORT`, `DB_POOL_LIMIT`, `API_PREFIX`, `CORS_ORIGIN`) and checks required secrets without ever printing secret values.
- In production (`NODE_ENV=production`), missing or placeholder `DB_HOST`, `DB_NAME`, `DB_USER`, `JWT_SECRET`, or `JWT_REFRESH_SECRET` values cause `startServer()` to fail fast with a clear, non-sensitive error listing only the variable names.
- Optional AI, email, and payment providers remain safely unconfigured without crashing unrelated backend modules.
