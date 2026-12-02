# Client (React + Vite + Tailwind CSS)

Feature-based frontend workspace for Smart AI Study Planner.

## Directory Responsibilities

- `public/` — Static public assets (`images/logo/`, `icons/`, etc.).
- `src/app/` — Application bootstrap (`config/`, `constants/`, `providers/`, `router/`).
- `src/assets/` — Bundled images, icons, fonts, and animations.
- `src/components/` — Reusable generic UI primitives (`ui/`), page shells (`layout/`), and shared domain-agnostic widgets (`shared/`).
- `src/features/` — Self-contained domain feature modules (`pages/`, `components/`, `hooks/`, `services/`, `validations/`).
- `src/services/` — Central API client/interceptors (`api/`) and client storage adapters (`storage/`).
- `src/hooks/`, `src/utils/`, `src/constants/`, `src/styles/` — Cross-cutting frontend utilities and global styles.
- `src/tests/` — Unit, component, integration, and end-to-end tests.

> **Status:** Clean skeleton initialized. Application UI and logic will be implemented in upcoming phases.
