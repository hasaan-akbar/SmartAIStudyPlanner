# Architecture & Structure Decisions

This document records how the clean-slate folder structure of **Smart AI Study Planner** was validated against `Docs/SRS/Smart_AI_Study_Planner_SRS_v2_6th_Semester.docx` (SRS v2.0, 26-Nov-2026).

---

## 1. Module Classification Against SRS v2.0

### Category A — Confirmed by SRS v2.0

The following modules are explicitly defined across SRS Sections 7 (Functional Requirements), 8 (Subscription & Entitlements), 9 (Screen Inventory), 11 (MySQL Design), 12 (API Groups), and 16.2 (Recommended Project Structure):

| Domain | Client Feature | Server Module | SRS Reference | Priority / Release Guidance |
|---|---|---|---|---|
| Authentication | `features/auth/` | `modules/auth/` | `FR-AUTH-01`–`07`, §9, §11, §12 | P1 (MVP) |
| User Profile & Account | `features/profile/` | `modules/users/` | `FR-PROF-01`–`02`, `FR-ACCOUNT-01`, §11 `users`, `user_profiles` | P1 (MVP) / P2 (Deletion) |
| Academic Onboarding | `features/onboarding/` | `modules/onboarding/` | §9 First-time onboarding, §16.2, §17.1 | P1 (MVP) |
| Learner Dashboard | `features/dashboard/` | *(aggregates via `analytics` / `planner` / `tasks`)* | `FR-DASH-01`, §9, §12 `/dashboard/summary` | P1 (MVP) |
| Subjects & Topics | `features/subjects/` | `modules/subjects/` | `FR-SUBJ-01`–`03`, §11 `subjects`, `topics` | P1 (MVP) |
| Tasks & Subtasks | `features/tasks/` | `modules/tasks/` | `FR-TASK-01`–`04`, §11 `tasks`, `task_subtasks` | P1 (MVP) |
| Exams | `features/exams/` | `modules/exams/` | `FR-EXAM-01`, §11 `exams`, §12 `/exams` | P1 (MVP) |
| Availability | `features/availability/` | `modules/availability/` | `FR-AVAIL-01`, §11 `availability_rules`, `availability_exceptions` | P1 (MVP) |
| AI Study Planning | `features/planner/` | `modules/planner/` | `FR-PLAN-01`–`05`, §11 `study_plans`, §13 | P1 (MVP) / P2 (`FR-PLAN-05`) |
| Study Sessions & Pomodoro | `features/sessions/` | `modules/sessions/` | `FR-SESSION-01`–`02`, §11 `study_sessions` | P1 (MVP) |
| Timetable / Calendar UI | `features/calendar/` | *(see Category C below)* | §9 Timetable / Calendar views | P1 (MVP) |
| Progress & Analytics | `features/analytics/` | `modules/analytics/` | `FR-DASH-02`, §9, §12 `/analytics/progress` | P2 (Release 1) |
| Notifications & Reminders | `features/notifications/` | `modules/notifications/` | `FR-NOTIF-01`–`02`, §11 `notifications` | P1 / P2 |
| AI Integration & Assistant | `features/ai-assistant/` | `modules/ai/` | `FR-AI-01`–`04`, §11 `ai_requests`, §12 `/ai/*`, §13 | P1 (Planning) / P2 (Assistant — confirm in Appendix B) |
| Subscriptions & Entitlements | `features/billing/` | `modules/subscriptions/` | `FR-PLAN-TIER-01`, §8, §11 `subscription_plans`, `subscriptions`, `feature_entitlements`, `usage_records` | P1 (Free tier & entitlement enforcement) / P2 (Premium) |
| Payments & Webhooks | `features/billing/` | `modules/payments/` | §8.3, §11 `payments`, `invoices`, §12 `/webhooks/payment/:provider` | P2 (Release 1 — gateway pending confirmation) |
| Administration & Audit Logs | `features/admin/` | `modules/admin/` | `FR-ADMIN-01`–`04`, §11 `admin_audit_logs`, §12 `/admin/*` | P2 (Release 1 — semester scope pending confirmation) |

---

### Category B — Required Technical Architecture

Created as mandatory engineering scaffolding per SRS Sections 5, 6, 12, 14, 15, and 16:

- **Frontend (`Client/src/`):** `app/{config,constants,providers,router}`, `assets/`, `components/{ui,layout,shared}`, `services/{api,storage}`, `hooks/`, `constants/`, `styles/`, `utils/`, `tests/`.
- **Backend (`Server/src/`):** `config/`, `constants/`, `database/` (runtime connection & migration runner integration only), `middleware/`, `providers/{ai,email,payment}`, `routes/`, `utils/`, `validators/`, `app.js`, `server.js`, plus `Server/tests/` and `Server/scripts/`.
- **Root:** `Database/{docs,schema,migrations,seeds}`, `Docs/`, `Scripts/`, `.gitignore`, `.editorconfig`, `.env.example`, `README.md`.

---

### Category C — Optional, Conditional, or Pending Stakeholder Confirmation

These items are **NOT assumed as final implementation commitments** and require explicit developer/supervisor confirmation (per SRS Appendix B):

1. **Dedicated Backend `Server/src/modules/calendar/` & `calendar_events` Table — DEFERRED (Not Created on Backend):**
   - **Reason:** SRS §9 defines a Timetable / Calendar UI (`Client/src/features/calendar/` was created), but SRS §11 (MySQL Design), §12.2 (API Groups), and §16.2 (Recommended Project Structure) do **not** define a separate `calendar_events` table or backend `calendar` module. Calendar views are composed from `study_sessions`, `tasks`, and `exams`. External calendar synchronization (Google Calendar / Outlook / iCal) is explicitly listed under SRS §20 (Future Enhancements) and Appendix B.
   - **Action:** Deferred from `Server/src/modules/` until confirmed whether standalone calendar events are needed.
2. **Background Jobs (`Server/src/jobs/`) — CONDITIONAL:**
   - **Reason:** Directory created for architectural readiness, but scheduled jobs (reminder dispatch, subscription expiry sweep, plan maintenance) should only be implemented if background scheduling is required instead of request-time evaluation.
3. **Payments Gateway & Billing Policy (`modules/payments/`, `modules/subscriptions/`, `features/billing/`):**
   - **Pending per SRS Appendix B:** Payment provider selection, currency, pricing, billing interval, free quota values, trial length, grace period, cancellation, and refund policy.
4. **Admin Console & Audit Logs (`modules/admin/`, `features/admin/`):**
   - **Pending per SRS Appendix B:** Whether the full Admin panel is in the current semester MVP boundary and which team member owns it.
5. **AI Provider, Chatbot, Usage Metering & Deterministic Fallback (`modules/ai/`, `features/ai-assistant/`):**
   - **Pending per SRS Appendix B:** Final AI provider/model selection, monthly budget, rate limits, whether AI chat assistant is MVP or Release 1, and whether a non-AI deterministic scheduler is mandatory.
6. **Email Verification Enforcement & Export Features:**
   - **Pending per SRS Appendix B:** Whether email verification blocks initial dashboard entry, and whether PDF/CSV export and advanced analytics are MVP or Release 1.
7. **Root `package.json` / npm Workspaces — OMITTED:**
   - Not created unless workspace orchestration is explicitly requested.

---

## 2. Clean-Slate Reset Notes

- A complete SHA-256 verified backup of the previous implementation was created outside the active project at `../SmartAIStudyPlanner_Legacy_Backup/`.
- Legacy directories with inconsistent casing (`Client/src/Components/`, `Pages/`, `Context/`, `Layout/`, `Services/`, `Utills/`) and old backend root folders (`Server/config/`, `controllers/`, `models/`, `routes/`, `database/`, `middleware/`, `server.js`, `.env`) were removed from the active workspace so Windows NTFS paths match the clean lowercase convention.
- No live credentials or API keys were carried forward into the active workspace. All `.env.example` files contain safe placeholders only.
- No speculative SQL migrations, dummy React components, or fake backend controllers were generated.
