# Frontend–Backend Integration Analysis

**Date:** 2026-12-03  
**Frontend Inspected (Read-Only):** `SmartAIStudyPlanner/Client/src/`  
**Purpose:** Document every API contract, transport expectation, authentication convention, error shape, and integration gap discovered by inspecting the completed React frontend—**without modifying any frontend code**.

---

## 1. Transport, Base URL & CORS Expectations

- **Configured Base URL (`Client/src/app/config/env.js`):** `VITE_API_BASE_URL` defaulting to `http://localhost:5000/api/v1`.
- **Default Timeout:** `15,000 ms` (`45,000 ms` for `POST /plans/generate`, `POST /plans/:id/regenerate`, and `POST /ai/assistant/messages`).
- **Credentials & CORS (`Client/src/services/api/httpClient.js`):**
  - Sends `withCredentials: true` directly from `http://localhost:5173` (no Vite dev proxy configured).
  - Backend CORS (`Server/src/config/cors.js`) MUST specify an explicit origin allowlist (`http://localhost:5173`), `credentials: true`, and allow headers: `Content-Type`, `Accept`, `Authorization`, `X-Request-Id`, `Idempotency-Key`, and `X-Idempotency-Key`.
- **Multipart Upload:** `POST /users/me/avatar` overrides `Content-Type: multipart/form-data` with field `avatar` (PNG/JPEG/WebP, <= 2 MB).

---

## 2. Authentication & Session Conventions

- **Token Storage (`Client/src/services/storage/authStorage.js`):**
  - Access JWT is stored **only in memory** (`inMemoryAccessToken`), attached as `Authorization: Bearer <token>`.
  - Non-sensitive user metadata (`id`, `name`, `email`, `role`, `emailVerified`, `onboardingCompleted`) is stored in `sessionStorage` or `localStorage` (`sasp_session_meta`) based on `rememberMe`.
- **Session Expiry Interceptor (`httpClient.js` + `sessionGuard.js`):**
  - Any `401` on an authenticated non-auth endpoint clears `authStorage` and emits `sasp:auth-session-expired`, redirecting to `/session-expired`.
  - `403` entitlement codes (`PREMIUM_REQUIRED`, `PLAN_UPGRADE_REQUIRED`, `FEATURE_LOCKED`, `QUOTA_EXCEEDED`, `AI_QUOTA_EXCEEDED`) are explicitly kept separate from role-denial/unauthorized redirects.
- **Admin Route Verification (`AdminRoute.jsx`):** Re-verifies `GET /api/v1/admin/auth/me` on mount before allowing `/admin/*` rendering.

---

## 3. Expected Success & Error Response Envelopes

### 3.1 Success Envelope
All frontend services unwrap `response.data?.data ?? response.data`, matching `Server/src/utils/ApiResponse.js`:
```json
{
  "success": true,
  "message": "Resource retrieved.",
  "data": { ... },
  "requestId": "uuid"
}
```
> **Pagination Placement Requirement:** Place `pagination: { page, pageSize, totalItems, totalPages }` **inside `data`** alongside the collection key (`users`, `events`, `logs`, `records`, `requests`, `transactions`), because several admin normalizers inspect `root.pagination ?? root.meta` where `root = rawPayload.data ?? rawPayload`.

### 3.2 Error Envelope (`Client/src/services/api/errorNormalizer.js`)
Expects **top-level** properties (matching `Server/src/middleware/errorHandler.js`):
```json
{
  "success": false,
  "code": "STRING_ERROR_CODE",
  "message": "Human-readable message",
  "details": { "field_name": "Field-level error message" },
  "requestId": "uuid",
  "retryAfterSeconds": 60
}
```
- `details` MUST be a **plain key-value object** (not an array) so inline form errors bind cleanly.
- **Mandatory 404 Entity Code Rule:** For `subjects`, `tasks`, `exams`, `sessions`, `recommendations`, and `notifications`, a `404` MUST include `code: 'NOT_FOUND'`, `'RESOURCE_NOT_FOUND'`, or `'<ENTITY>_NOT_FOUND'` (e.g., `SUBJECT_NOT_FOUND`). Otherwise `errorNormalizer.js` classifies the response as `ENDPOINT_NOT_AVAILABLE`.

---

## 4. Complete Frontend-to-Backend Endpoint Mapping

| Domain | Frontend Service File | Expected Endpoints | Mounted Backend Module |
|---|---|---|---|
| **Auth** | `features/auth/services/authService.js`, `features/profile/services/accountSecurityService.js` | `POST /auth/register`, `/auth/login`, `/auth/logout`, `/auth/forgot-password`, `/auth/reset-password/verify`, `/auth/reset-password`, `/auth/verify-email`, `/auth/resend-verification`, `/auth/change-password`, `GET /auth/sessions`, `DELETE /auth/sessions/:id`, `POST /auth/sessions/revoke-others` | `modules/auth` (`/api/v1/auth`) |
| **Users & Profile** | `features/profile/services/profileService.js`, `features/availability/services/schedulePreferencesService.js` | `GET /users/me`, `GET/PUT /users/me/profile`, `GET/PATCH /users/me/preferences`, `POST/DELETE /users/me/avatar` | `modules/users` (`/api/v1/users`) |
| **Onboarding** | `features/onboarding/services/onboardingService.js` | `GET /onboarding/status`, `POST /onboarding/start`, `POST /onboarding/skip`, `GET/PUT /onboarding/academic-profile`, `POST /onboarding/complete` | `modules/onboarding` (`/api/v1/onboarding`) |
| **Subjects** | `features/subjects/services/subjectsService.js` | `GET/POST /subjects`, `GET/PATCH/DELETE /subjects/:id` | `modules/subjects` (`/api/v1/subjects`) |
| **Tasks** | `features/tasks/services/tasksService.js` | `GET/POST /tasks`, `GET/PATCH/DELETE /tasks/:id`, `PATCH /tasks/:id/status` | `modules/tasks` (`/api/v1/tasks`) |
| **Exams** | `features/exams/services/examsService.js` | `GET/POST /exams`, `GET/PATCH/DELETE /exams/:id` | `modules/exams` (`/api/v1/exams`) |
| **Availability** | `features/availability/services/availabilityService.js` | `GET/PUT /availability/rules`, `GET /availability/exceptions` | `modules/availability` (`/api/v1/availability`) |
| **Planner** | `features/planner/services/plannerService.js` | `POST /plans/generate`, `GET /plans/jobs/:jobId`, `GET /plans`, `GET/PATCH/DELETE /plans/:id`, `POST /plans/:id/regenerate` | `modules/planner` (`/api/v1/plans`) |
| **Sessions** | `features/sessions/services/sessionsService.js` | `GET/POST /sessions`, `GET/PATCH /sessions/:id`, `POST /sessions/:id/complete` | `modules/sessions` (`/api/v1/sessions`) |
| **Calendar** | `features/calendar/hooks/useCalendarData.js` | Aggregates `GET /sessions?from&to`, `GET /tasks`, `GET /exams`, `GET /subjects` | `modules/calendar` + core modules |
| **Dashboard & Analytics** | `features/dashboard/services/dashboardService.js`, `features/analytics/services/analyticsService.js` | `GET /dashboard/summary`, `GET /analytics/progress?range&from&to` | `modules/analytics` (`/api/v1/analytics`, `/api/v1/dashboard/summary`) |
| **Notifications** | `features/notifications/services/notificationsService.js` | `GET /notifications`, `PATCH /notifications/:id/read`, `POST /notifications/read-all`, `GET/PUT /notifications/preferences` | `modules/notifications` (`/api/v1/notifications`) |
| **Subscriptions & Billing** | `features/billing/services/billingService.js` | `GET /billing/plans` (public), `GET /subscriptions/me`, `POST /subscriptions/cancel`, `POST /subscriptions/resume`, `POST /billing/portal-session`, `POST /billing/checkout-sessions`, `GET /billing/checkout-sessions/:sessionId`, `GET /billing/transactions`, `GET /billing/transactions/:transactionId/receipt`, `GET /billing/usage` | `modules/subscriptions` + `modules/payments` (`/api/v1/subscriptions`, `/api/v1/billing`, `/api/v1/webhooks/payment`) |
| **AI Assistant & Recommendations** | `features/ai-assistant/services/aiAssistantService.js`, `features/planner/services/recommendationsService.js`, `features/dashboard/services/dashboardService.js` | `GET /ai/usage`, `GET /ai/assistant/conversations`, `GET /ai/assistant/conversations/:id`, `POST /ai/assistant/messages`, `GET /ai/recommendations/:id`, `POST /ai/recommendations/:id/decision`, `POST /ai/recommendations/:id/apply`, `POST /ai/recommendations/:id/dismiss` | `modules/ai` (`/api/v1/ai`) |
| **Admin Console** | `features/admin/services/*.js` | `POST /admin/auth/login`, `POST /admin/auth/mfa/verify`, `GET /admin/auth/me`, `GET /admin/dashboard/overview`, `GET/POST /admin/users/*`, `GET/POST/PUT /admin/plans/*`, `GET/PUT /admin/features-quotas`, `GET /admin/subscriptions/events`, `GET/POST /admin/payments/:transactionId/*`, `GET /admin/ai-logs/*`, `GET /admin/audit-logs/*`, `GET/PATCH /admin/support/requests/*`, `GET/PUT /admin/system-settings` | `modules/admin` (`/api/v1/admin`) |
| **Global Search (Gap)** | `features/dashboard/services/searchService.js` | `GET /search?q&scope&type` | **Pending — not in base 16 modules** |
| **Public Support (Gap)** | `features/dashboard/services/supportService.js` | `POST /support/requests` | **Pending — DB table created (`support_requests`); public route pending** |
| **Data Privacy (Gap)** | `features/profile/services/dataPrivacyService.js` | `GET /privacy/status`, `POST /privacy/exports`, `PUT /privacy/consents`, `POST /privacy/deletion-requests` | **Pending — `user.routes.js` has `/users/me/deletion-request`; `/privacy/*` routes needed in Phase 2** |
| **Connected Services (Gap)** | `features/profile/services/integrationsService.js` | `GET /integrations`, `POST /integrations/:provider/connect`, `DELETE /integrations/:provider` | **Pending — Release 1/Future scope (SRS §20)** |

---

## 5. Discovered Integration Gaps & Compatibility Notes (Documented Only — Frontend Unmodified)

1. **`onboardingCompleted` Truthiness Trap (`authStorage.js:56`):**
   - Frontend computes `Boolean(user.onboardingCompleted ?? user.onboarding_completed_at ?? true)`.
   - If the backend omits `onboardingCompleted` and returns `onboarding_completed_at: null`, the frontend evaluates it as `true` and skips onboarding.
   - **Backend Mitigation:** Always return an explicit boolean `onboardingCompleted: true | false` in `/auth/login` and `/users/me` payloads.
2. **In-Memory Access Token Without Refresh Bootstrap (`httpClient.js` / `AuthProvider.jsx`):**
   - `accessToken` is kept strictly in memory, and the frontend does not currently call `POST /api/v1/auth/refresh` on initial page load or on `401`.
   - **Backend Mitigation:** Backend still exposes `POST /api/v1/auth/refresh` (SRS §12.2) with `HttpOnly` refresh cookies so frontend can wire silent refresh in a future approved frontend pass.
3. **Dual Idempotency Header Names:**
   - `supportService` and `billingService` send `Idempotency-Key`; `sessionsService` and `plannerService` send `X-Idempotency-Key`.
   - **Resolved on Backend:** `Server/src/config/cors.js` and `payment.controller.js` already allow and read **both** header names.
4. **Three Pagination Query Parameter Names:**
   - `tasks` sends `limit`; `billing/transactions` and `admin/users` send `page_size`; other admin services send `pageSize`.
   - **Resolved on Backend:** `Server/src/validators/common.validation.js` (`validatePaginationQuery`) accepts `pageSize ?? page_size ?? limit`.
5. **Notification `read-all` HTTP Verb Variance:**
   - Frontend calls `POST /api/v1/notifications/read-all`, whereas SRS §12.2 specifies `PATCH /api/v1/notifications/read-all`.
   - **Resolved on Backend:** `notification.routes.js` registers both `POST` and `PATCH` handlers on `/read-all`.
6. **Dual AI Recommendation Decision Routes:**
   - `dashboardService` calls `/ai/recommendations/:id/apply` & `/dismiss`, while `recommendationsService` calls `/ai/recommendations/:id/decision`.
   - **Resolved on Backend:** `ai.routes.js` registers all three routes pointing to the same service method.
7. **Four Cross-Cutting Frontend Route Groups Outside the 16 Core Modules:**
   - `/api/v1/search`, `/api/v1/support/requests`, `/api/v1/privacy/*`, and `/api/v1/integrations/*` are actively called by existing frontend screens (`GlobalSearchPage`, `ContactSupportPage`, `DataPrivacyPage`, `ConnectedServicesPage`). They should be added to `Server/src/routes/index.js` during Phase 2 feature implementation.
8. **Password Minimum Length Difference:**
   - Frontend registration/reset enforces `>= 8` chars, while Account Security password change enforces `>= 12` chars. `auth.validation.js` mirrors both rules cleanly.
9. **Dual-Duty Endpoints (`GET /subjects/:id` & `PATCH /plans/:id`):**
   - `GET /subjects/:id` powers both Subject Edit and Subject Overview (should return nested `tasks`, `exams`, `topics`, `sessions`, and `studyHistory`).
   - `PATCH /plans/:id` handles both draft session edits (`{ sessions }`) and plan confirmation (`{ status: 'active', confirmed: true, preserve_completed_sessions }`).
