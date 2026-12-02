import {
  ADMIN_ROUTES,
  ONBOARDING_ROUTES,
  WORKSPACE_ROUTES,
} from '../../../app/constants/routes.js';
import { normalizeApiError } from '../../../services/api/errorNormalizer.js';
import httpClient from '../../../services/api/httpClient.js';

const ONBOARDING_PROGRESS_STORAGE_KEY = 'sasp_onboarding_progress_v1';
const ACADEMIC_PROFILE_DRAFT_KEY = 'sasp_onboarding_academic_profile_draft_v1';
const NOTIFICATION_PREFS_DRAFT_KEY = 'sasp_onboarding_notifications_draft_v1';

export const ONBOARDING_OVERVIEW_STEPS = [
  {
    key: 'profile',
    number: 1,
    route: ONBOARDING_ROUTES.PROFILE,
    title: 'Academic profile & term',
    icon: 'person',
    description:
      'Confirm your degree program, current semester, and preferred focus session length.',
  },
  {
    key: 'subjects',
    number: 2,
    route: ONBOARDING_ROUTES.SUBJECTS,
    title: 'Subjects & syllabus topics',
    icon: 'menu_book',
    description:
      'Add your active courses and list the core topics you want to master this term.',
  },
  {
    key: 'goals',
    number: 3,
    route: ONBOARDING_ROUTES.GOALS,
    title: 'Assignments & exam dates',
    icon: 'event_upcoming',
    description:
      'Record key deadlines and examination dates so study blocks prioritize what is due soonest.',
  },
  {
    key: 'availability',
    number: 4,
    route: ONBOARDING_ROUTES.AVAILABILITY,
    title: 'Weekly study availability',
    icon: 'calendar_view_week',
    description:
      'Set your weekly study hour goal and open time windows to generate your first balanced plan.',
  },
];

export function extractFirstName(fullName) {
  const trimmed = String(fullName ?? '').trim();
  if (!trimmed) return '';
  return trimmed.split(/\s+/)[0] || '';
}

export function resolveOnboardingRedirect(user, backendStatus = null, allowRevisit = false) {
  if (user && String(user.role || '').toUpperCase() === 'ADMIN') {
    return ADMIN_ROUTES.DASHBOARD;
  }

  if (allowRevisit) {
    return null;
  }

  const completedFromBackend = Boolean(backendStatus?.completed);
  const completedFromUser = Boolean(
    user && (user.onboardingCompleted === true || user.onboarding_completed_at)
  );

  if (completedFromBackend || completedFromUser) {
    return WORKSPACE_ROUTES.DASHBOARD;
  }

  return null;
}

export function getNextOnboardingRoute(completedSteps = []) {
  const completedSet = new Set(Array.isArray(completedSteps) ? completedSteps : []);
  const nextStep = ONBOARDING_OVERVIEW_STEPS.find((step) => !completedSet.has(step.key));
  return nextStep ? nextStep.route : ONBOARDING_ROUTES.COMPLETE;
}

export function calculateOnboardingProgressPercent(completedSteps = []) {
  const completedCount = Array.isArray(completedSteps)
    ? ONBOARDING_OVERVIEW_STEPS.filter((step) => completedSteps.includes(step.key)).length
    : 0;
  if (completedCount === 0) return 10;
  return Math.min(100, Math.round((completedCount / ONBOARDING_OVERVIEW_STEPS.length) * 100));
}

export const onboardingProgressStorage = {
  read() {
    try {
      const raw = window.sessionStorage.getItem(ONBOARDING_PROGRESS_STORAGE_KEY);
      if (!raw) {
        return { started: false, skipped: false, completedSteps: [] };
      }
      const parsed = JSON.parse(raw);
      return {
        started: Boolean(parsed.started),
        skipped: Boolean(parsed.skipped),
        completedSteps: Array.isArray(parsed.completedSteps) ? parsed.completedSteps : [],
      };
    } catch {
      return { started: false, skipped: false, completedSteps: [] };
    }
  },

  write(nextState) {
    try {
      window.sessionStorage.setItem(
        ONBOARDING_PROGRESS_STORAGE_KEY,
        JSON.stringify({
          started: Boolean(nextState.started),
          skipped: Boolean(nextState.skipped),
          completedSteps: Array.isArray(nextState.completedSteps)
            ? nextState.completedSteps
            : [],
        })
      );
    } catch {
      // Ignore storage access errors in restricted contexts
    }
  },

  markStepCompleted(stepKey) {
    const current = this.read();
    const completedSteps = current.completedSteps.includes(stepKey)
      ? current.completedSteps
      : [...current.completedSteps, stepKey];
    const next = { ...current, started: true, skipped: false, completedSteps };
    this.write(next);
    return next;
  },

  readAcademicProfileDraft() {
    try {
      const raw = window.sessionStorage.getItem(ACADEMIC_PROFILE_DRAFT_KEY);
      if (!raw) return null;
      const parsed = JSON.parse(raw);
      return {
        educationLevel: parsed.educationLevel || 'undergraduate',
        institutionName: parsed.institutionName || '',
        degreeProgram: parsed.degreeProgram || '',
        currentSemester: parsed.currentSemester || '',
        academicPeriod: parsed.academicPeriod || '',
      };
    } catch {
      return null;
    }
  },

  saveAcademicProfileDraft(draft) {
    try {
      window.sessionStorage.setItem(ACADEMIC_PROFILE_DRAFT_KEY, JSON.stringify(draft));
    } catch {
      // Ignore storage access errors
    }
  },

  readNotificationPrefsDraft() {
    try {
      const raw = window.sessionStorage.getItem(NOTIFICATION_PREFS_DRAFT_KEY);
      return raw ? JSON.parse(raw) : null;
    } catch {
      return null;
    }
  },

  saveNotificationPrefsDraft(prefs) {
    try {
      window.sessionStorage.setItem(NOTIFICATION_PREFS_DRAFT_KEY, JSON.stringify(prefs));
    } catch {
      // Ignore storage access errors
    }
  },

  markCompleted() {
    const next = {
      started: true,
      skipped: false,
      completed: true,
      completedSteps: ONBOARDING_OVERVIEW_STEPS.map((s) => s.key),
    };
    this.write(next);
    return next;
  },
};

/**
 * Onboarding API integration boundary aligned with SRS §9, §11 (`user_profiles`), & §16.2:
 * - GET  /api/v1/onboarding/status
 * - POST /api/v1/onboarding/start
 * - POST /api/v1/onboarding/skip
 * - GET  /api/v1/onboarding/academic-profile
 * - PUT  /api/v1/onboarding/academic-profile
 */
export const onboardingService = {
  async fetchStatus() {
    const response = await httpClient.get('/onboarding/status');
    const payload = response.data?.data ?? response.data ?? {};
    return {
      completed: Boolean(payload.completed ?? payload.onboardingCompleted),
      completedSteps: Array.isArray(payload.completedSteps) ? payload.completedSteps : [],
      currentStep: payload.currentStep ?? null,
    };
  },

  async fetchAcademicProfile() {
    try {
      const response = await httpClient.get('/onboarding/academic-profile');
      const payload = response.data?.data ?? response.data ?? {};
      const profile = payload.profile ?? payload;
      if (!profile || typeof profile !== 'object') return null;

      return {
        educationLevel: profile.educationLevel ?? profile.education_level ?? 'undergraduate',
        institutionName: profile.institutionName ?? profile.institution ?? '',
        degreeProgram: profile.degreeProgram ?? profile.program ?? '',
        currentSemester: profile.currentSemester ?? profile.semester ?? '',
        academicPeriod: profile.academicPeriod ?? profile.academic_period ?? '',
      };
    } catch (error) {
      throw normalizeApiError(error, 'onboardingProfile');
    }
  },

  async saveAcademicProfile(profile) {
    try {
      const requestBody = {
        education_level: profile.educationLevel,
        institution: profile.institutionName.trim(),
        program: profile.degreeProgram.trim(),
        semester: profile.currentSemester,
        academic_period: profile.academicPeriod.trim(),
      };
      const response = await httpClient.put('/onboarding/academic-profile', requestBody);
      return response.data?.data ?? response.data ?? { saved: true };
    } catch (error) {
      throw normalizeApiError(error, 'onboardingProfile');
    }
  },

  async completeOnboarding({ notificationPreferences }) {
    try {
      const response = await httpClient.post('/onboarding/complete', {
        notification_preferences: notificationPreferences,
      });
      const payload = response.data?.data ?? response.data ?? {};
      return {
        completed: true,
        onboardingCompletedAt: payload.onboarding_completed_at ?? payload.completedAt ?? null,
        summary: payload.summary ?? null,
      };
    } catch (error) {
      throw normalizeApiError(error, 'onboardingComplete');
    }
  },

  async markStarted() {
    await httpClient.post('/onboarding/start');
  },

  async markSkipped() {
    await httpClient.post('/onboarding/skip');
  },
};
