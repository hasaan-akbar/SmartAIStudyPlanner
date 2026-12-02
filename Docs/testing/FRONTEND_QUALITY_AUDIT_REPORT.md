# Smart AI Study Planner — Frontend Quality Assurance & Integration Audit Report (Stage 1: Read-Only Audit)

- **Audit Date:** 2026-12-03
- **Audit Scope:** `SmartAIStudyPlanner/Client` (367 source files, 64 implemented page components, 60 unit test files, 67 Stitch design references)
- **Execution Stage:** **STAGE 1 — READ-ONLY AUDIT** (Zero application source files modified)

---

## 1. Executive Summary

The Smart AI Study Planner frontend is structurally sound, cleanly architected by feature domain, and passes **ESLint (`0` errors / `0` warnings)** and **Vite production build (`1,040` modules transformed, exit `0`)** with **zero broken relative imports**, **zero `console.log` calls**, **zero missing static public assets**, and **47/47 custom hooks properly cleaning up `useEffect` side effects**.

However, this read-only audit identified **1 Critical**, **4 High**, **4 Medium**, and **3 Low** issues that should be addressed in Stage 2 before deployment and backend integration:

| Metric | Actual Verified Result |
|---|---|
| Source files in `Client/src` | 367 |
| Implemented page components (`*Page.jsx`) | 64 (covering 64 of 67 Stitch folders; 3 Stitch folders + `/exams/:id` still route to `PendingScreenNotice`) |
| Shared layout shells | 6 (`PublicLayout`, `AuthSplitLayout`, `AuthCenteredLayout`, `OnboardingLayout`, `WorkspaceLayout`, `AdminLayout`) |
| ESLint (`npm run lint`) | **PASS** (`0` errors, `0` warnings) |
| Production Build (`npm run build`) | **PASS** (`1,040` modules, `18.27s`, non-blocking `>500 kB` single-chunk advisory) |
| Unit Tests (`node --test` across all 60 `.test.mjs` files) | **233 / 234 PASS**, **1 FAIL** (`tasksManagement.test.mjs:183` — date-drift defect) |
| Vite Preview Runtime Probe (`127.0.0.1:4174`) | **PASS** (`HTTP 200` for `/`, `/login`, `/pricing`, `/session-expired`, `/unauthorized`, `/admin/login`, favicon & brand SVGs) |
| Backend Implementation (`Server/src`) | **Not yet implemented** (`Server/src/app.js` is `0` bytes; 94 unique frontend API endpoints documented as backend dependencies) |
| Issues Found | **1 Critical**, **4 High**, **4 Medium**, **3 Low** (12 total) |

---

## 2. Frontend Architecture Inspection

### Directory & Modularization Assessment
- **Entry & Providers:** `Client/src/main.jsx` -> `App.jsx` -> `AuthProvider` -> `AppRouter` (`BrowserRouter`, `ScrollManager`, `AuthSessionListener`).
- **Design System:** Tailwind CSS v4 tokens centralized in `Client/src/styles/tokens.css` (imported by `Client/src/index.css`), matching the Stitch design palette (`#0F766E` primary teal, `#14243A` primary navy, `#F7F8F5` warm academic background, `Manrope` display/headline + `Inter` body/UI fonts, Material Symbols Outlined icons).
- **Feature Domains (14):** `admin`, `ai-assistant`, `analytics`, `auth`, `availability`, `billing`, `calendar`, `dashboard`, `exams`, `notifications`, `onboarding`, `planner`, `profile`, `sessions`, `subjects`, `tasks` (16 domain folders total, each consistently separating `pages/`, `components/`, `hooks/`, `services/`, and `validations/`).
- **HTTP & Error Layer:** Centralized `Client/src/services/api/httpClient.js` (Axios instance with `ENV.API_BASE_URL`, `withCredentials: true`, bearer token attachment, and `401` session-expiry response interceptor) + `Client/src/services/api/errorNormalizer.js`.
- **Code Hygiene Findings:**
  - `0` broken relative imports across all 367 files.
  - `0` `console.log`/`console.warn`/`console.error` statements in application source.
  - `0` `TODO`/`FIXME` comments, `0` `href="#"` links, `0` `window.alert`/`confirm` calls, `0` empty `onClick={() => {}}` handlers.
  - `0` missing `/images/*` or `/icons/*` public assets.
  - `5` unused dependencies in `Client/package.json` (`chart.js`, `react-chartjs-2`, `lucide-react`, `react-calendar`, `react-markdown`) — `recharts` is used for charts and Material Symbols Outlined is used for icons.
  - `Client/package.json` has no `"test"` script despite containing 60 automated unit test suites.

---

## 3. All-Screen Verification Results (Complete 67-Reference Checklist)

> Status legend: **Implemented** = full React page wired in `AppRouter.jsx`; **Pending** = Stitch reference exists, route currently renders `<PendingScreenNotice>`.

### Public & Marketing Screens (7 / 7 Implemented)
| # | Stitch Reference Folder | Implemented Component | Route(s) | Layout Shell | Status |
|---|---|---|---|---|---|
| 01 | `public_landing_page` | `features/dashboard/pages/PublicLandingPage.jsx` | `/` | `PublicLayout` | Implemented |
| 02 | `features_page` | `features/dashboard/pages/FeaturesPage.jsx` | `/features` | `PublicLayout` | Implemented |
| 03 | `how_it_works_page` | `features/dashboard/pages/HowItWorksPage.jsx` | `/how-it-works` | `PublicLayout` | Implemented |
| 04 | `pricing_page` | `features/dashboard/pages/PricingPage.jsx` | `/pricing` | `PublicLayout` | Implemented |
| 05 | `faq_help_center_page` | `features/dashboard/pages/HelpCentrePage.jsx` | `/faq`, `/help` | `PublicLayout` | Implemented |
| 06 | `contact_support_page` | `features/dashboard/pages/ContactSupportPage.jsx` | `/contact`, `/support` | `PublicLayout` | Implemented |
| 07 | `legal_information_page` | `features/dashboard/pages/LegalInformationPage.jsx` | `/legal`, `/privacy`, `/terms` | `PublicLayout` | Implemented |

### Authentication & Recovery Screens (7 / 7 Implemented)
| # | Stitch Reference Folder | Implemented Component | Route(s) | Layout Shell | Status |
|---|---|---|---|---|---|
| 08 | `sign_in_login` | `features/auth/pages/LoginPage.jsx` | `/login` | `AuthSplitLayout` | Implemented |
| 09 | `create_account_registration` | `features/auth/pages/RegisterPage.jsx` | `/register` | `AuthSplitLayout` | Implemented |
| 10 | `forgot_password` | `features/auth/pages/ForgotPasswordPage.jsx` | `/forgot-password` | `AuthCenteredLayout` | Implemented |
| 11 | `reset_password` | `features/auth/pages/ResetPasswordPage.jsx` | `/reset-password`, `/reset-password/:token` | `AuthCenteredLayout` | Implemented |
| 12 | `email_verification` | `features/auth/pages/EmailVerificationPage.jsx` | `/verify-email`, `/verify-email/:token` | `AuthCenteredLayout` | Implemented |
| 13 | `administrator_sign_in` | `features/admin/pages/AdminLoginPage.jsx` | `/admin/login` | Standalone Split | Implemented |
| 14 | `session_expired_unauthorized` | `features/auth/pages/SessionExpiredPage.jsx` | `/session-expired`, `/unauthorized` | Standalone Centered | Implemented |

### Onboarding Screens (4 / 6 Implemented — 2 Pending)
| # | Stitch Reference Folder | Implemented Component | Route(s) | Layout Shell | Status |
|---|---|---|---|---|---|
| 15 | `onboarding_welcome` | `features/onboarding/pages/OnboardingWelcomePage.jsx` | `/onboarding` | `OnboardingLayout` | Implemented |
| 16 | `onboarding_academic_profile` | `features/onboarding/pages/AcademicProfilePage.jsx` | `/onboarding/profile` | `OnboardingLayout` | Implemented |
| 17 | `onboarding_subjects_setup` | *Pending (`PendingScreenNotice`)* | `/onboarding/subjects` | `PendingScreenNotice` | **Pending (HIGH)** |
| 18 | `onboarding_weekly_availability` | `features/onboarding/pages/WeeklyAvailabilityOnboardingPage.jsx` | `/onboarding/availability` | `OnboardingLayout` | Implemented |
| 19 | `onboarding_study_goals` | *Pending (`PendingScreenNotice`)* | `/onboarding/goals` | `PendingScreenNotice` | **Pending (HIGH)** |
| 20 | `onboarding_notifications_complete` | `features/onboarding/pages/OnboardingCompletePage.jsx` | `/onboarding/complete` | `OnboardingLayout` | Implemented |

### Core Student Workspace Screens (20 / 20 Implemented)
| # | Stitch Reference Folder | Implemented Component | Route(s) | Layout Shell | Status |
|---|---|---|---|---|---|
| 21 | `student_workspace_dashboard` | `features/dashboard/pages/StudentDashboardPage.jsx` | `/dashboard` | `WorkspaceLayout` | Implemented (Unprotected — CRIT-01) |
| 22 | `global_search` | `features/dashboard/pages/GlobalSearchPage.jsx` | `/search` | `WorkspaceLayout` | Implemented (Unprotected — CRIT-01) |
| 23 | `my_subjects` | `features/subjects/pages/MySubjectsPage.jsx` | `/subjects` | `WorkspaceLayout` | Implemented (Unprotected — CRIT-01) |
| 24 | `add_edit_subject` | `features/subjects/pages/SubjectFormPage.jsx` | `/subjects/new`, `/subjects/:id/edit` | `WorkspaceLayout` | Implemented (Unprotected — CRIT-01) |
| 25 | `subject_overview` | `features/subjects/pages/SubjectOverviewPage.jsx` | `/subjects/:id` | `WorkspaceLayout` | Implemented (Unprotected — CRIT-01) |
| 26 | `tasks_management` | `features/tasks/pages/TasksManagementPage.jsx` | `/tasks` | `WorkspaceLayout` | Implemented (Test fail — MED-01) |
| 27 | `add_edit_task` | `features/tasks/pages/TaskFormPage.jsx` | `/tasks/new`, `/tasks/:id/edit` | `WorkspaceLayout` | Implemented (Unprotected — CRIT-01) |
| 28 | `task_detail` | `features/tasks/pages/TaskDetailPage.jsx` | `/tasks/:id` | `WorkspaceLayout` | Implemented (Unprotected — CRIT-01) |
| 29 | `exams_deadlines` | `features/exams/pages/ExamsDeadlinesPage.jsx` | `/exams` | `WorkspaceLayout` | Implemented (Unprotected — CRIT-01) |
| 30 | `add_edit_exam` | `features/exams/pages/ExamFormPage.jsx` | `/exams/new`, `/exams/:id/edit` | `WorkspaceLayout` | Implemented (Unprotected — CRIT-01) |
| 31 | `calendar_timetable` | `features/calendar/pages/CalendarTimetablePage.jsx` | `/calendar` | `WorkspaceLayout` | Implemented (Unprotected — CRIT-01) |
| 32 | `weekly_availability` | `features/availability/pages/WeeklyAvailabilityPage.jsx` | `/availability` | `WorkspaceLayout` | Implemented (Unprotected — CRIT-01) |
| 33 | `schedule_preferences` | `features/availability/pages/SchedulePreferencesPage.jsx` | `/settings/schedule` | `WorkspaceLayout` | Implemented (Unprotected — CRIT-01) |
| 34 | `study_planner_configuration` | `features/planner/pages/StudyPlannerConfigurationPage.jsx` | `/planner` | `WorkspaceLayout` | Implemented (API collision — HIGH-03) |
| 35 | `ai_study_plan_generation_states` | `features/planner/pages/StudyPlanGenerationPage.jsx` | `/planner/generate`, `/planner/generate/:jobId` | `WorkspaceLayout` | Implemented (Unprotected — CRIT-01) |
| 36 | `generated_study_plan_review` | `features/planner/pages/GeneratedStudyPlanReviewPage.jsx` | `/planner/plans/:id` | `WorkspaceLayout` | Implemented (Unprotected — CRIT-01) |
| 37 | `ai_recommendation_detail` | `features/planner/pages/AIRecommendationDetailPage.jsx` | `/ai-assistant/recommendations/:id`, `/planner/recommendations/:id` | `WorkspaceLayout` | Implemented (Unprotected — CRIT-01) |
| 38 | `focus_study_session` | `features/sessions/pages/FocusStudySessionPage.jsx` | `/focus`, `/sessions/:id/focus` | `WorkspaceLayout` | Implemented (Unprotected — CRIT-01) |
| 39 | `ai_study_assistant` | `features/ai-assistant/pages/AIStudyAssistantPage.jsx` | `/ai-assistant` | `WorkspaceLayout` | Implemented (Unprotected — CRIT-01) |
| 40 | `ai_usage_limit_reached` | `features/ai-assistant/pages/AIUsageLimitPage.jsx` | `/ai-assistant/usage-limit`, `/planner/usage-limit` | `WorkspaceLayout` | Implemented (Unprotected — CRIT-01) |

### Analytics, Notifications & Profile Settings Screens (7 / 8 Implemented — 1 Pending)
| # | Stitch Reference Folder | Implemented Component | Route(s) | Layout Shell | Status |
|---|---|---|---|---|---|
| 41 | `progress_analytics` | `features/analytics/pages/ProgressAnalyticsPage.jsx` | `/analytics` | `WorkspaceLayout` | Implemented (Unprotected — CRIT-01) |
| 42 | `notifications_centre` | `features/notifications/pages/NotificationsCentrePage.jsx` | `/notifications` | `WorkspaceLayout` | Implemented (Unprotected — CRIT-01) |
| 43 | `notification_settings` | `features/notifications/pages/NotificationSettingsPage.jsx` | `/settings/notifications` | `WorkspaceLayout` | Implemented (Unprotected — CRIT-01) |
| 44 | `profile_settings` | `features/profile/pages/ProfileSettingsPage.jsx` | `/settings/profile` | `WorkspaceLayout` | Implemented (Unprotected — CRIT-01) |
| 45 | `academic_preferences` | *Pending (`PendingScreenNotice`)* | `/settings/academic` | `PendingScreenNotice` | **Pending (HIGH)** |
| 46 | `account_security` | `features/profile/pages/AccountSecurityPage.jsx` | `/settings/security` | `WorkspaceLayout` | Implemented (Unprotected — CRIT-01) |
| 47 | `connected_services` | `features/profile/pages/ConnectedServicesPage.jsx` | `/settings/connected` | `WorkspaceLayout` | Implemented (Unprotected — CRIT-01) |
| 48 | `data_privacy` | `features/profile/pages/DataPrivacyPage.jsx` | `/settings/data-privacy` | `WorkspaceLayout` | Implemented (Unprotected — CRIT-01) |

### Billing & Subscription Screens (9 / 9 Implemented)
| # | Stitch Reference Folder | Implemented Component | Route(s) | Layout Shell | Status |
|---|---|---|---|---|---|
| 49 | `subscription_overview` | `features/billing/pages/SubscriptionOverviewPage.jsx` | `/billing` | `WorkspaceLayout` | Implemented (Unprotected — CRIT-01) |
| 50 | `upgrade_to_premium` | `features/billing/pages/UpgradeToPremiumPage.jsx` | `/billing/upgrade` | `WorkspaceLayout` | Implemented (API collision — HIGH-03) |
| 51 | `free_vs._premium_comparison` | `features/billing/pages/PlanComparisonPage.jsx` | `/billing/compare` | `WorkspaceLayout` | Implemented (API collision — HIGH-03) |
| 52 | `premium_checkout_payment_pending` | `features/billing/pages/CheckoutPendingPage.jsx` | `/billing/checkout`, `/billing/checkout/:sessionId` | `WorkspaceLayout` | Implemented (Unprotected — CRIT-01) |
| 53 | `payment_result_states` | `features/billing/pages/PaymentResultPage.jsx` | `/billing/result`, `/billing/result/:transactionId` | `WorkspaceLayout` | Implemented (Unprotected — CRIT-01) |
| 54 | `billing_history` | `features/billing/pages/BillingHistoryPage.jsx` | `/billing/history` | `WorkspaceLayout` | Implemented (Unprotected — CRIT-01) |
| 55 | `manage_renewal_cancel_subscription` | `features/billing/pages/ManageSubscriptionPage.jsx` | `/billing/manage` | `WorkspaceLayout` | Implemented (Unprotected — CRIT-01) |
| 56 | `usage_quota_details` | `features/billing/pages/UsageQuotaDetailsPage.jsx` | `/billing/usage` | `WorkspaceLayout` | Implemented (Unprotected — CRIT-01) |
| 57 | `premium_feature_locked_quota_exceeded` | `features/billing/pages/PremiumFeatureLockedPage.jsx` | `/billing/feature-locked`, `/billing/quota-exceeded` | `WorkspaceLayout` | Implemented (Unprotected — CRIT-01) |

### Administration Console Screens (10 / 10 Implemented + Admin Sign In above = 11 / 11 Total)
| # | Stitch Reference Folder | Implemented Component | Route(s) | Layout Shell | Status |
|---|---|---|---|---|---|
| 58 | `administration_dashboard` | `features/admin/pages/AdminDashboardPage.jsx` | `/admin` | `AdminLayout` (`AdminRoute`) | Implemented & Protected |
| 59 | `admin_user_management` | `features/admin/pages/AdminUserManagementPage.jsx` | `/admin/users` | `AdminLayout` (`AdminRoute`) | Implemented & Protected |
| 60 | `admin_user_detail` | `features/admin/pages/AdminUserDetailPage.jsx` | `/admin/users/:userId` | `AdminLayout` (`AdminRoute`) | Implemented & Protected |
| 61 | `admin_plan_pricing_configuration` | `features/admin/pages/AdminPlanPricingPage.jsx` | `/admin/plans` | `AdminLayout` (`AdminRoute`) | Implemented & Protected |
| 62 | `admin_feature_quota_configuration` | `features/admin/pages/AdminFeatureQuotaPage.jsx` | `/admin/features-quotas` | `AdminLayout` (`AdminRoute`) | Implemented & Protected |
| 63 | `admin_subscriptions_payment_events` | `features/admin/pages/AdminSubscriptionsPaymentsPage.jsx` | `/admin/subscriptions` | `AdminLayout` (`AdminRoute`) | Implemented & Protected |
| 64 | `admin_ai_usage_error_logs` | `features/admin/pages/AdminAIUsageLogsPage.jsx` | `/admin/ai-usage`, `/admin/api-health` | `AdminLayout` (`AdminRoute`) | Implemented & Protected |
| 65 | `admin_audit_log` | `features/admin/pages/AdminAuditLogPage.jsx` | `/admin/audit-log` | `AdminLayout` (`AdminRoute`) | Implemented & Protected |
| 66 | `admin_support_requests` | `features/admin/pages/AdminSupportRequestsPage.jsx` | `/admin/support` | `AdminLayout` (`AdminRoute`) | Implemented & Protected |
| 67 | `admin_system_settings` | `features/admin/pages/AdminSystemSettingsPage.jsx` | `/admin/settings` | `AdminLayout` (`AdminRoute`) | Implemented & Protected |

---

## 4. Routing and Navigation Results

- **Total Registered Routes in `AppRouter.jsx`:** 86 `<Route>` entries + `*` catch-all fallback.
- **Duplicate Routes:** None.
- **Admin Route Protection:** All 11 admin console routes (`/admin`, `/admin/users`, `/admin/users/:userId`, `/admin/subscriptions`, `/admin/plans`, `/admin/features-quotas`, `/admin/ai-usage`, `/admin/api-health`, `/admin/support`, `/admin/audit-log`, `/admin/settings`) are wrapped in `<AdminRoute>` which re-verifies server admin status via `GET /api/v1/admin/auth/me`.
- **Defects Identified:**
  1. **CRIT-01 — Student Workspace & Onboarding Routes Lack `<ProtectedRoute>`:** `Client/src/app/router/ProtectedRoute.jsx` exists but is never imported in `AppRouter.jsx`. All 46 student workspace and onboarding routes render directly for unauthenticated visitors instead of redirecting to `/login`.
  2. **HIGH-01 — Active Links Pointing to `PendingScreenNotice` (`/settings/academic`):** 14 implemented settings/billing screens plus `WorkspaceLayout.jsx`'s Profile dropdown link directly to `WORKSPACE_ROUTES.SETTINGS_ACADEMIC`, which renders `<PendingScreenNotice title="Academic Preferences" />`.
  3. **HIGH-02 — Onboarding Wizard Interrupted by 2 Pending Steps:** `AcademicProfilePage` navigates to `ONBOARDING_ROUTES.SUBJECTS` (`/onboarding/subjects`) and `WeeklyAvailabilityOnboardingPage` navigates to `ONBOARDING_ROUTES.GOALS` (`/onboarding/goals`), both of which still render `<PendingScreenNotice>`.
  4. **LOW-01 — Catch-All 404 & `/exams/:id`:** `/exams/:id` renders `<PendingScreenNotice title="Exam Details" />` (while edit flows go to `/exams/:id/edit`), and `*` renders `PendingScreenNotice` with title `"Page Not Found"`.

---

## 5. UI/UX Reference Comparison Results

- **Visual Design Fidelity:** Strong consistency across all 64 implemented pages:
  - Canonical Tailwind v4 token sheet (`src/styles/tokens.css`) matches every Stitch color (`#0F766E`, `#14243A`, `#F7F8F5`, `#E0F2F1`, `#FEF3C7`, `#FEE2E2`, `#DCFCE7`), radius (`6px` bare `.rounded` utility override), spacing, font (`Manrope` / `Inter`), and motion duration token.
  - Persistent `w-64` navy sidebars (`WorkspaceLayout` and `AdminLayout`) with responsive mobile slide-over drawers, `h-16` sticky top headers, and consistent card borders (`border-border`) and table styling.
  - No raw emoji replacements; Material Symbols Outlined icons and brand SVG assets are used consistently.
- **Minor Consistency Note (LOW-02):** `SessionExpiredPage.jsx` duplicates the centered auth card wrapper instead of reusing `AuthCenteredLayout.jsx` (which already supports a `topSlot` prop for the tab switcher). Visual output matches Stitch closely, so refactoring is optional and low-risk.

---

## 6. Functionality Verification Results

- **Interactive Controls:** All forms use controlled state, explicit validation modules (`validations/*.js`), synchronous double-submit locks on auth/support/payment actions, accessible modals/dialogs with Escape-key dismissal, debounced search inputs (`300ms`), status/category filters, and windowed pagination.
- **Destructive / High-Impact Guardrails:** Account deletion, subscription cancellation, admin user suspension, plan pricing publication, feature quota policy updates, and high-impact system settings all enforce explicit confirmation panels/dialogs and mandatory audit notes.
- **Zero Fake Successes:** No screen fabricates success feedback on API failure; all error banners preserve user drafts/inputs where appropriate.
- **Non-Functional / Legacy Artifacts:** `ExamFormModal.jsx`, `SubjectFormModal.jsx`, and `TaskFormModal.jsx` are complete modal wrappers that are currently unreferenced because CRUD screens route to dedicated `ExamFormPage`, `SubjectFormPage`, and `TaskFormPage`.

---

## 7. API Integration Results

- **Base Configuration:** `ENV.API_BASE_URL` defaults to `http://localhost:5000/api/v1` (configurable via `VITE_API_BASE_URL`) with `15,000 ms` timeout (`45,000 ms` for AI plan generation).
- **Unique Frontend Endpoints Integrated:** **94** distinct `httpClient` endpoint patterns across 25 service files.
- **Critical API Contract Defect (HIGH-03 — `GET /api/v1/plans` Collision):**
  - `Client/src/features/billing/services/billingService.js:108` calls `GET /plans` expecting **public subscription catalog plans** (`Free`, `Premium Monthly`, `Premium Annual`).
  - `Client/src/features/planner/services/plannerService.js:148` calls `GET /plans` expecting **authenticated student AI study plans** (alongside `POST /plans/generate`, `GET /plans/:id`, `PATCH /plans/:id`, `DELETE /plans/:id`).
  - A single Express router cannot serve both public subscription tiers and private study plans on `GET /api/v1/plans`. One side must be disambiguated (e.g., `GET /api/v1/billing/plans` for subscription catalog or `GET /api/v1/study-plans` for student study plans) in alignment with SRS §12.2 before backend implementation.
- **Backend Dependency Status (HIGH-04):** `Server/src` contains only `Server/src/app.js` (`0` bytes) and `Server/src/server.js`. All 94 frontend API endpoints currently depend on backend implementation in `Server/src` (this is an unavailable backend dependency, NOT a frontend code failure, and every screen handles `404`/`503`/network failures honestly).

---

## 8. Authentication and Authorization Results

- **Strengths:**
  - Access tokens are held in memory (`inMemoryAccessToken` in `authStorage.js`), never logged to console, and cleared centrally on `401` via `httpClient` response interceptor + `AuthProvider` `AUTH_SESSION_EXPIRED_EVENT` listener.
  - `AdminRoute.jsx` strictly prevents student access to `/admin/*`, re-verifies against `GET /api/v1/admin/auth/me`, separates `401` expiration (`/session-expired`) from `403` insufficient permissions (`/unauthorized`), and avoids redirect loops.
  - `sessionGuard.js` blocks open redirects (`https://`, `//`) and auth-page redirect loops (`/login`, `/session-expired`, `/unauthorized`, `/admin/login`), and separates `403` entitlement locks (`PREMIUM_REQUIRED`, `QUOTA_EXCEEDED`) from role denials.
- **Gap (CRIT-01):** As noted in Section 4, student workspace and onboarding routes in `AppRouter.jsx` are not yet wrapped in `<ProtectedRoute>`.

---

## 9. Responsive Testing Results

Static breakpoint and layout inspection across `1440px` (Desktop), `1366px` (Laptop), `768px` (Tablet), and `390px` (Mobile):
- **Sidebars:** Both `WorkspaceLayout` and `AdminLayout` collapse `w-64` sidebars below `lg` (`1024px`) into accessible slide-over drawers with Escape/backdrop dismissal.
- **Tables:** All data tables across Tasks, Subjects, Exams, Billing History, and all 10 Admin Console tables are wrapped in `overflow-x-auto` containers to prevent page-level horizontal overflow on `390px`/`768px` viewports.
- **Grids & Cards:** Multi-column grids gracefully collapse via `grid-cols-1 sm:grid-cols-2 lg:grid-cols-12` patterns; `AdminSystemSettingsPage` switches Configuration History from table (`md:block`) to stacked list (`md:hidden`) and includes a mobile section jump bar.
- **Note on Live Browser Matrix:** `vite preview` served the production build cleanly with `HTTP 200` on `127.0.0.1:4174`, though interactive headless viewport screenshots across all 64 routes were not executed inside the sandboxed CLI session. Manual or Playwright viewport spot-checks at `1440px`/`1366px`/`768px`/`390px` are recommended during Stage 2 verification.

---

## 10. Accessibility Results

- **Landmarks & Skip Links:** `WorkspaceLayout`, `AdminLayout`, `PublicLayout`, `AuthSplitLayout`, `AuthCenteredLayout`, and `SessionExpiredPage` all expose semantic `<main>`, `<header>`, and `<nav aria-label="...">` landmarks. `WorkspaceLayout` and `AdminLayout` include keyboard skip links.
- **Reduced Motion:** `index.css` includes `@media (prefers-reduced-motion: reduce)` globally.
- **Form Labels & Errors:** Inputs use explicit `<label htmlFor>`, `aria-invalid`, `aria-describedby`, and `role="alert"` / `role="status"` live regions.
- **Button Semantics:** `0` `<button>` elements are missing explicit `type=` attributes; `0` `<img>` tags lack `alt` attributes; `0` `target="_blank"` links lack `rel="noopener noreferrer"`.
- **Minor Note (LOW-03):** 10 pages contain multiple conditional `<h1>` tags across mutually exclusive state branches (safe at runtime because only one branch renders at a time), and `WorkspaceLayout` renders the header title as `<span>` rather than `<h1>` (each child page supplies its own `<h1>`).

---

## 11. Console and Build Results

- **ESLint (`npm run lint`):** `EXIT 0` — `0` errors, `0` warnings.
- **Vite Production Build (`npm run build`):** `EXIT 0` — `1,040` modules transformed in `18.27s`:
  - `dist/index.html`: `0.98 kB` (`gzip: 0.52 kB`)
  - `dist/assets/index-CQQgImer.css`: `70.31 kB` (`gzip: 11.34 kB`)
  - `dist/assets/index-B9LSvTFb.js`: `2,392.93 kB` (`gzip: 555.84 kB`)
  - **Advisory (MED-03):** Single main JS bundle exceeds Vite's `500 kB` chunk warning because all 64 page components are eagerly imported in `AppRouter.jsx` without `React.lazy()` / `Suspense` route-level code splitting.
- **Runtime Preview Probe (`vite preview`):** `HTTP 200` across `/`, `/login`, `/pricing`, `/session-expired`, `/unauthorized`, `/admin/login`, `/icons/favicon.svg`, and `/images/logo/smart-ai-icon-white.svg`.

---

## 12. Empty, Incomplete, or Unreferenced File Inventory

| Type | Path | Size / Details | Assessment |
|---|---|---|---|
| **Empty Source File** | `Client/src/App.css` | `0` bytes | Unused leftover from Vite scaffold; safe to remove in Stage 2 |
| **Empty Backend File** | `Server/src/app.js` | `0` bytes | Backend not yet implemented (out of frontend scope; documented dependency) |
| **Unreferenced Guard** | `Client/src/app/router/ProtectedRoute.jsx` | `1,481` bytes | **Must be wired** in `AppRouter.jsx` for student/onboarding routes (CRIT-01) |
| **Unreferenced Modals (3)** | `Client/src/features/exams/components/ExamFormModal.jsx`, `features/subjects/components/SubjectFormModal.jsx`, `features/tasks/components/TaskFormModal.jsx` | `2,163–2,186` bytes each | Complete modal wrappers superseded by dedicated `*FormPage.jsx` routes; confirm whether to keep for quick-add modals or remove |
| **Empty Directories (12)** | `assets/{animations,fonts,icons,images}`, `components/ui`, `constants`, `features/planner/utils`, `hooks`, `tests/{components,e2e,integration}`, `utils` | Empty scaffold folders | Benign architectural placeholders; no runtime impact |

---

## 13. Prioritized Issue Register

### CRITICAL Issues

#### **CRIT-01 — Student Workspace & Onboarding Routes Are Not Wrapped in `<ProtectedRoute>`**
- **Severity:** CRITICAL
- **Affected Screens:** All 46 authenticated student workspace, billing, profile, and onboarding pages
- **Affected Files:** `Client/src/app/router/AppRouter.jsx`, `Client/src/app/router/ProtectedRoute.jsx`
- **Root Cause:** `ProtectedRoute.jsx` was implemented in Screen 66, but `AppRouter.jsx` only wraps `/admin/*` routes in `<AdminRoute>` and leaves student/onboarding routes unwrapped.
- **Recommended Correction:** Wrap all `/onboarding/*`, `/dashboard`, `/search`, `/subjects/*`, `/tasks/*`, `/exams/*`, `/calendar`, `/availability`, `/planner/*`, `/focus`, `/sessions/*`, `/ai-assistant/*`, `/analytics`, `/notifications`, `/settings/*`, and `/billing/*` routes in `<ProtectedRoute>` (preserving role separation so `ADMIN` or unauthenticated visits redirect cleanly without loops).
- **Dependencies:** `AuthProvider`, `sessionGuard.js`, `LoginPage.jsx`
- **Verification Method:** Visit `/dashboard`, `/billing`, `/settings/profile` while signed out -> verify redirect to `/login` with preserved `from` state; sign in -> verify return to original route.

---

### HIGH Issues

#### **HIGH-01 — `/settings/academic` Renders `<PendingScreenNotice>` Despite 14 Active Navigation Links**
- **Severity:** HIGH
- **Affected Screens:** Academic Preferences + Profile Dropdown (`WorkspaceLayout`) + 13 settings/billing pages
- **Affected Files:** `Client/src/app/router/AppRouter.jsx:224`, `screens/stitch_smart_ai_study_planner/academic_preferences/code.html`
- **Root Cause:** The Stitch screen `academic_preferences` has not been implemented as a dedicated page yet, leaving a dead-end notice linked from the global profile menu.
- **Recommended Correction:** Implement `AcademicPreferencesPage.jsx` from `screens/stitch_smart_ai_study_planner/academic_preferences/code.html` and register it on `WORKSPACE_ROUTES.SETTINGS_ACADEMIC`.
- **Dependencies:** `WorkspaceLayout`, `profileService` / `onboardingService`
- **Verification Method:** Navigate to `/settings/academic` via profile menu; run lint, unit tests, and build.

#### **HIGH-02 — Onboarding Flow Interrupted by Two Unimplemented Steps (`/onboarding/subjects` & `/onboarding/goals`)**
- **Severity:** HIGH
- **Affected Screens:** Onboarding Wizard Steps 2 & 4
- **Affected Files:** `Client/src/app/router/AppRouter.jsx:210-216`, `AcademicProfilePage.jsx`, `WeeklyAvailabilityOnboardingPage.jsx`, `onboardingService.js`
- **Root Cause:** `onboarding_subjects_setup` and `onboarding_study_goals` Stitch screens still map to `<PendingScreenNotice>`, breaking linear progression through the 6-step onboarding flow.
- **Recommended Correction:** Implement `SubjectsSetupOnboardingPage.jsx` and `StudyGoalsOnboardingPage.jsx` from their corresponding Stitch folders and wire them into `AppRouter.jsx`.
- **Dependencies:** `OnboardingLayout`, `onboardingService`, `subjectsService`
- **Verification Method:** Step sequentially from `/onboarding` -> `/onboarding/profile` -> `/onboarding/subjects` -> `/onboarding/availability` -> `/onboarding/goals` -> `/onboarding/complete`.

#### **HIGH-03 — API Route Collision on `GET /api/v1/plans` Between Billing Catalog and Study Planner**
- **Severity:** HIGH
- **Affected Screens:** Pricing Page, Upgrade to Premium, Plan Comparison, Study Planner Configuration / Plan History
- **Affected Files:** `Client/src/features/billing/services/billingService.js:108`, `Client/src/features/planner/services/plannerService.js:148`
- **Root Cause:** Both `billingService.fetchPlanCatalog()` (expecting subscription tiers) and `plannerService.listPlans()` (expecting AI-generated student study plans) send `GET /plans`.
- **Recommended Correction:** Disambiguate the endpoint paths to match SRS §12.2 (e.g., `GET /billing/plans` for subscription catalog plans and `/study-plans` or `/plans` for AI study plans) and update matching unit tests.
- **Dependencies:** Backend API contract (`Server/src`), `billingService.js`, `plannerService.js`
- **Verification Method:** Audit all `httpClient` calls to verify zero overlapping method+path signatures across unrelated domains; run billing & planner unit tests.

#### **HIGH-04 — Backend API Endpoints Not Yet Implemented (External Dependency)**
- **Severity:** HIGH (Backend Dependency — Not a Frontend Defect)
- **Affected Screens:** All authenticated workspace, billing, support, and admin screens
- **Affected Files:** `Server/src/app.js` (`0` bytes)
- **Root Cause:** Backend Express routes and MySQL repositories have not been built yet in `Server/src`.
- **Recommended Correction:** Track the 94 documented frontend API contracts as the Stage-next backend implementation checklist; keep frontend error/empty boundaries intact without introducing mock data.
- **Dependencies:** Node.js + Express + MySQL backend (`Server/`)
- **Verification Method:** Verify API requests return real HTTP responses once `Server/src` is implemented.

---

### MEDIUM Issues

#### **MED-01 — Failing Unit Test Due to Hardcoded Date Drift (`tasksManagement.test.mjs:183`)**
- **Severity:** MEDIUM
- **Affected Screen:** Tasks Management (`TasksManagementPage.jsx`)
- **Affected Files:** `Client/src/tests/unit/tasksManagement.test.mjs:135-183`, `Client/src/features/tasks/validations/taskValidation.js`
- **Root Cause:** `normalizeTask(...)` calculates `task.isOverdue` using live `new Date()` rather than an injectable `now` parameter. Because fixture `t2` has `due_at: '2026-11-30T23:59:00.000Z'` and the current clock is `2026-12-03`, `t2` became overdue, failing `assert.equal(summary.overdueCount, 1)` (got `2`).
- **Recommended Correction:** Add an optional `now = new Date()` parameter to `normalizeTask` (defaulting to current time in production) and pass the deterministic `now` fixture in `tasksManagement.test.mjs`.
- **Dependencies:** `taskValidation.js`, `tasksManagement.test.mjs`
- **Verification Method:** Re-run full 60-file `node --test` suite and confirm `234 / 234` pass.

#### **MED-02 — Missing `"test"` Script in `Client/package.json` & 5 Unused Runtime Dependencies**
- **Severity:** MEDIUM
- **Affected Files:** `Client/package.json`
- **Root Cause:** 60 unit tests exist under `src/tests/unit/*.test.mjs` without a `npm test` script; `chart.js`, `react-chartjs-2`, `lucide-react`, `react-calendar`, and `react-markdown` are installed in `dependencies` but never imported anywhere in `Client/src`.
- **Recommended Correction:** Add `"test": "node --test src/tests/unit/*.test.mjs"` to `Client/package.json`, and remove unused runtime packages (after confirming no planned screen needs them).
- **Dependencies:** `Client/package.json`
- **Verification Method:** Execute `npm test`, `npm run lint`, and `npm run build`.

#### **MED-03 — Large Single JS Bundle (`2,392.93 kB` / `555.84 kB` gzip) Without Route Code Splitting**
- **Severity:** MEDIUM
- **Affected Files:** `Client/src/app/router/AppRouter.jsx`
- **Root Cause:** All 64 page components are statically imported at top level in `AppRouter.jsx`, causing all student + admin + public bundles to download upfront and triggering Vite's `>500 kB` chunk warning.
- **Recommended Correction:** Convert secondary feature/admin page imports in `AppRouter.jsx` to `React.lazy()` wrapped in a lightweight `<Suspense>` fallback preserving existing layouts.
- **Dependencies:** `AppRouter.jsx`, Vite bundler
- **Verification Method:** Run `npm run build` and verify chunk sizes drop below `500 kB` with clean runtime navigation.

#### **MED-04 — Unreferenced Legacy Form Modals (`ExamFormModal`, `SubjectFormModal`, `TaskFormModal`)**
- **Severity:** MEDIUM
- **Affected Files:** `features/exams/components/ExamFormModal.jsx`, `features/subjects/components/SubjectFormModal.jsx`, `features/tasks/components/TaskFormModal.jsx`
- **Root Cause:** Superseded by dedicated page routes (`ExamFormPage`, `SubjectFormPage`, `TaskFormPage`) and never imported anywhere.
- **Recommended Correction:** Either wire them as optional quick-add dialogs or remove them after user confirmation to avoid dead code drift.
- **Dependencies:** None (unreferenced)
- **Verification Method:** Confirm `npm run lint` and `npm run build` remain green.

---

### LOW Issues

#### **LOW-01 — Empty Unused `Client/src/App.css` File (`0` bytes)**
- **Severity:** LOW
- **Affected File:** `Client/src/App.css`
- **Root Cause:** Unused Vite starter template artifact (`main.jsx` imports `index.css` + `tokens.css`).
- **Recommended Correction:** Remove `Client/src/App.css` during Stage 2 cleanup.

#### **LOW-02 — Minor Layout Reuse Opportunity in `SessionExpiredPage.jsx`**
- **Severity:** LOW
- **Affected File:** `Client/src/features/auth/pages/SessionExpiredPage.jsx`
- **Root Cause:** Implements its own centered container instead of reusing `AuthCenteredLayout` with `topSlot`.
- **Recommended Correction:** Optionally refactor to wrap with `AuthCenteredLayout` while keeping exact Stitch styling intact.

#### **LOW-03 — `/exams/:id` Route Still Points to `PendingScreenNotice`**
- **Severity:** LOW
- **Affected File:** `Client/src/app/router/AppRouter.jsx:220`
- **Root Cause:** No separate Stitch reference exists for an Exam Detail view (exams are viewed on `/exams` and edited at `/exams/:id/edit`).
- **Recommended Correction:** Redirect `/exams/:id` cleanly to `/exams/:id/edit` or render an inline Exam Summary panel so no route falls through to `PendingScreenNotice`.

---

## 14. Recommended Stage 2 Fix Plan (Awaiting Approval)

Once approved for **Stage 2**, execute corrections in strict priority order:
1. **CRIT-01:** Wrap authenticated student workspace & onboarding routes in `<ProtectedRoute>` inside `AppRouter.jsx` (and verify unauthenticated/student/admin redirect flows).
2. **HIGH-03:** Resolve the `GET /plans` API route collision between `billingService.js` and `plannerService.js`.
3. **HIGH-01 & HIGH-02:** Implement the 3 remaining Stitch pages (`AcademicPreferencesPage.jsx`, `SubjectsSetupOnboardingPage.jsx`, `StudyGoalsOnboardingPage.jsx`) and resolve `/exams/:id` (LOW-03) so **zero** active links hit `PendingScreenNotice`.
4. **MED-01:** Fix deterministic `now` injection in `taskValidation.js` / `tasksManagement.test.mjs` so **234/234** unit tests pass regardless of date.
5. **MED-02 & MED-03 & LOW-01:** Add `"test"` script to `package.json`, apply `React.lazy()` route splitting in `AppRouter.jsx`, and clean up `App.css` (and unused modals/dependencies if approved).
6. **Final Verification:** Re-run `npm run lint`, full `npm test` (`100%` pass), `npm run build`, and update this report with Stage 2 results.

---

## 15. Actual Test & Verification Execution Log

| Check | Command Executed | Actual Result |
|---|---|---|
| ESLint | `npm run lint` | **PASS** (`exit 0`, `0` errors, `0` warnings) |
| Unit Tests (All 60 files) | `node --test src/tests/unit/*.test.mjs` | **233 passed, 1 failed** (`tasksManagement.test.mjs:183`, `actual: 2, expected: 1` due to date drift on `2026-11-30`) |
| Production Build | `npm run build` | **PASS** (`exit 0`, `1,040` modules transformed in `18.27s`, non-blocking `>500 kB` chunk advisory) |
| Static Import & Asset Scan | `audit.mjs` + `deep-audit.mjs` across all 367 files | **0** broken imports, **0** missing public assets, **0** `console.*`, **0** `href="#"`, **47/47** hooks with `useEffect` cleanup |
| Preview Runtime Probe | `vite preview --port 4174` + `fetch(...)` | **PASS** (`HTTP 200` on `/`, `/login`, `/pricing`, `/session-expired`, `/unauthorized`, `/admin/login`, favicon & logo SVGs) |

---

## 16. Stage 2 — Controlled Corrections & Verification Summary

**Date Executed:** 2026-12-03  
**Scope:** Strictly limited to the 7 approved Stage 2 corrections (`CRIT-01`, `HIGH-01`, `HIGH-02`, `HIGH-03`, `MED-01`, `MED-02`, `LOW-03`). Zero backend files modified; existing Stitch design system, layouts, dependencies, legacy modals, `App.css`, and `SessionExpiredPage.jsx` preserved untouched.

### 16.1 Resolution Matrix

| Audit ID | Status | Summary of Correction | Files Created / Modified |
|---|---|---|---|
| **CRIT-01** | **RESOLVED** | Integrated `ProtectedRoute` via layout route `<Route element={<ProtectedRoute><Outlet /></ProtectedRoute>}>` in `AppRouter.jsx` covering all authenticated onboarding and student workspace routes; aligned `AuthProvider.jsx` `isAuthenticated` to `Boolean(user && accessToken)` so `LoginPage` and `ProtectedRoute` can never disagree or loop; preserved all 11 `<AdminRoute>` guards and public/auth routes. | `Client/src/app/router/AppRouter.jsx`, `Client/src/app/providers/AuthProvider.jsx` |
| **HIGH-01** | **RESOLVED** | Implemented `AcademicPreferencesPage.jsx` faithful to `screens/stitch_smart_ai_study_planner/academic_preferences/code.html` inside `WorkspaceLayout` with full 8-tab Settings sub-navigation, connected to existing `onboardingService` (`GET/PUT /onboarding/academic-profile`), `profileService` fallback, `schedulePreferencesService` (`GET/PATCH /users/me/preferences`), and `subjectsService` (`GET /subjects`), registered on `/settings/academic`. | `Client/src/features/profile/pages/AcademicPreferencesPage.jsx`, `Client/src/features/profile/validations/academicPreferencesUtils.js`, `Client/src/features/availability/validations/schedulePreferencesValidation.js`, `Client/src/app/router/AppRouter.jsx` |
| **HIGH-02** | **RESOLVED** | Implemented `SubjectsSetupOnboardingPage.jsx` (`onboarding_subjects_setup/code.html`) on `/onboarding/subjects` backed by `subjectsService` (`GET/POST/PATCH/DELETE /subjects`), and `StudyGoalsOnboardingPage.jsx` (`onboarding_study_goals/code.html`) on `/onboarding/goals` backed by `schedulePreferencesService` (`GET/PATCH /users/me/preferences`), preserving the canonical sequence `profile` → `subjects` → `goals` → `availability` → `complete`. | `Client/src/features/onboarding/pages/SubjectsSetupOnboardingPage.jsx`, `Client/src/features/onboarding/pages/StudyGoalsOnboardingPage.jsx`, `Client/src/features/onboarding/validations/onboardingStepsUtils.js`, `Client/src/app/router/AppRouter.jsx` |
| **HIGH-03** | **RESOLVED** | Updated `billingService.fetchPlanCatalog()` from `GET /plans` to `GET /billing/plans` per SRS §12.2, eliminating collision with `plannerService.listPlans()` (`GET /plans`) and `adminPlansService` (`GET /admin/plans`). | `Client/src/features/billing/services/billingService.js` |
| **MED-01** | **RESOLVED** | Added optional deterministic clock parameter (`options.now`, defaulting to `new Date()`) to `normalizeTask` in `tasksService.js` (and hardened `list.map((item) => normalizeTask(item))`), and passed fixed `now` in `tasksManagement.test.mjs`. | `Client/src/features/tasks/services/tasksService.js`, `Client/src/tests/unit/tasksManagement.test.mjs` |
| **MED-02** | **RESOLVED (Script Only)** | Added `"test": "node --test src/tests/unit/*.test.mjs"` to `Client/package.json` without removing or modifying any installed dependencies. | `Client/package.json` |
| **LOW-03** | **RESOLVED** | Replaced `<PendingScreenNotice title="Exam Details" />` on `/exams/:id` with `ExamDetailRedirect` redirecting safely to `/exams/:id/edit` (or `/exams` if missing). Only the `*` catch-all route still renders `PendingScreenNotice` (`Page Not Found`). | `Client/src/app/router/AppRouter.jsx` |

### 16.2 Post-Correction Coverage & Verification Results

- **Stitch Reference Coverage:** **67 / 67** implemented (**100%** — all previously pending screens now active, zero dead-end internal links).
- **Stage 2 Regression Tests Added:** `Client/src/tests/unit/stage2Corrections.test.mjs` (6 new test cases covering `CRIT-01`, `HIGH-01`, `HIGH-02`, `HIGH-03`, `MED-01`, and extended schedule preferences serialization).

| Check | Command Executed | Actual Post-Stage-2 Result |
|---|---|---|
| ESLint | `npm run lint` | **PASS** (`exit 0`, `0` errors, `0` warnings) |
| Unit Tests (All 61 files) | `npm test` (`node --test src/tests/unit/*.test.mjs`) | **PASS** (`240 / 240` passed, `0` failed in `5.93s`) |
| Production Build | `npm run build` | **PASS** (`exit 0`, `1,046` modules transformed in `16.39s`) |
| API Endpoint Disambiguation | Static `httpClient` audit | **PASS** (`/billing/plans` vs `/plans` vs `/admin/plans` — zero collisions) |
| Pending Route Audit | `AppRouter.jsx` check | **PASS** (`0` pending screens; `PendingScreenNotice` used only on `*` 404 fallback) |

### 16.3 Deferred / Explicitly Out-of-Scope Items (Preserved Intact)

- **HIGH-04:** Backend Express + MySQL API implementation (`Server/src`).
- **MED-03:** Route-level `React.lazy()` code splitting (non-blocking Vite chunk size advisory).
- **MED-04:** Legacy form modals (`ExamFormModal.jsx`, `SubjectFormModal.jsx`, `TaskFormModal.jsx`) retained untouched.
- **MED-02 (Dependencies):** Unused runtime packages in `Client/package.json` retained untouched.
- **LOW-01 & LOW-02:** `Client/src/App.css` and `SessionExpiredPage.jsx` retained untouched.
