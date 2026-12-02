import { normalizeApiError } from '../../../services/api/errorNormalizer.js';
import httpClient from '../../../services/api/httpClient.js';
import { emitDashboardInvalidate } from '../../dashboard/services/dashboardService.js';
import { emitCalendarInvalidate } from '../../exams/services/examsService.js';
import { emitSessionsInvalidate } from '../../sessions/services/sessionsService.js';
import { emitPlannerInvalidate } from '../../tasks/services/tasksService.js';
import {
  normalizeGeneratedPlanResponse,
  serializePlanGenerationPayload,
} from '../validations/plannerConfigValidation.js';
import { normalizeReviewPlanDetails } from '../validations/planReviewUtils.js';

const PLANNER_GEN_STATE_KEY = 'sasp_planner_generation_state_v1';
const PLAN_GENERATION_TIMEOUT_MS = 45000;

function isCanceledError(error) {
  return (
    error?.code === 'ERR_CANCELED' ||
    error?.name === 'CanceledError' ||
    error?.name === 'AbortError'
  );
}

/**
 * Preserves active generation inputs, idempotency key, job ID, and draft ID across
 * reloads and retries so user selections and backend identifiers are never lost.
 */
export const plannerGenerationStorage = {
  read() {
    try {
      const raw = window.sessionStorage.getItem(PLANNER_GEN_STATE_KEY);
      if (!raw) return null;
      const parsed = JSON.parse(raw);
      return parsed && typeof parsed === 'object' ? parsed : null;
    } catch {
      return null;
    }
  },

  save(state) {
    try {
      window.sessionStorage.setItem(PLANNER_GEN_STATE_KEY, JSON.stringify(state));
    } catch {
      // Ignore storage access errors
    }
  },

  clear() {
    try {
      window.sessionStorage.removeItem(PLANNER_GEN_STATE_KEY);
    } catch {
      // Ignore storage access errors
    }
  },
};

/**
 * Centralized Study Planner API boundary aligned with SRS §12.2:
 * - GET    /api/v1/users/me             (student academic profile context)
 * - POST   /api/v1/plans/generate       (initiate AI / deterministic draft generation)
 * - GET    /api/v1/plans/jobs/:jobId    (poll async generation job status when provided)
 * - GET    /api/v1/plans/:id            (retrieve generated plan draft by ID)
 * - PATCH  /api/v1/plans/:id            (accept & save confirmed plan to timetable)
 * - DELETE /api/v1/plans/:id            (discard unconfirmed draft)
 *
 * Security (SRS §10.2): Never embeds or transmits AI provider API keys from the frontend.
 */
export const plannerService = {
  async fetchAcademicProfile({ signal } = {}) {
    try {
      const response = await httpClient.get('/users/me', { signal });
      const root = response.data?.data ?? response.data ?? null;
      if (!root || typeof root !== 'object') return null;
      const profile = root.profile && typeof root.profile === 'object' ? root.profile : root;
      return {
        name: String(root.name ?? profile.name ?? '').trim(),
        program: String(profile.program ?? '').trim(),
        semester: String(profile.semester ?? '').trim(),
        institution: String(profile.institution ?? '').trim(),
        educationLevel: String(profile.education_level ?? profile.educationLevel ?? '').trim(),
        dailyStudyGoalMinutes:
          Number(profile.daily_study_goal_minutes ?? profile.dailyStudyGoalMinutes ?? 0) || 0,
      };
    } catch (error) {
      if (isCanceledError(error)) {
        const canceled = new Error('Profile request canceled');
        canceled.isCanceled = true;
        throw canceled;
      }
      throw normalizeApiError(error, 'planner');
    }
  },

  async generatePlan(config, { signal, idempotencyKey } = {}) {
    try {
      const body = serializePlanGenerationPayload(config);
      const headers = idempotencyKey ? { 'X-Idempotency-Key': idempotencyKey } : undefined;
      const response = await httpClient.post('/plans/generate', body, {
        signal,
        headers,
        timeout: PLAN_GENERATION_TIMEOUT_MS,
      });
      const normalized = normalizeGeneratedPlanResponse(response.data);
      emitPlannerInvalidate();
      return normalized;
    } catch (error) {
      if (isCanceledError(error)) {
        const canceled = new Error('Plan generation canceled');
        canceled.isCanceled = true;
        throw canceled;
      }
      throw normalizeApiError(error, 'planner');
    }
  },

  async fetchGenerationStatus(jobId, { signal } = {}) {
    try {
      const response = await httpClient.get(`/plans/jobs/${encodeURIComponent(jobId)}`, {
        signal,
      });
      return normalizeGeneratedPlanResponse(response.data);
    } catch (error) {
      if (isCanceledError(error)) {
        const canceled = new Error('Status poll canceled');
        canceled.isCanceled = true;
        throw canceled;
      }
      throw normalizeApiError(error, 'planner');
    }
  },

  async fetchPlanById(planId, { signal } = {}) {
    try {
      const response = await httpClient.get(`/plans/${encodeURIComponent(planId)}`, { signal });
      return normalizeReviewPlanDetails(response.data);
    } catch (error) {
      if (isCanceledError(error)) {
        const canceled = new Error('Plan load canceled');
        canceled.isCanceled = true;
        throw canceled;
      }
      throw normalizeApiError(error, 'planner');
    }
  },

  async listPlans({ signal } = {}) {
    try {
      const response = await httpClient.get('/plans', { signal });
      const root = response.data?.data ?? response.data ?? [];
      const list = Array.isArray(root)
        ? root
        : Array.isArray(root?.plans)
          ? root.plans
          : Array.isArray(root?.items)
            ? root.items
            : [];
      return list.map(normalizeReviewPlanDetails).filter(Boolean);
    } catch (error) {
      if (isCanceledError(error)) {
        const canceled = new Error('Plans list canceled');
        canceled.isCanceled = true;
        throw canceled;
      }
      throw normalizeApiError(error, 'planner');
    }
  },

  async savePlanDraftEdits(planId, { sessions }) {
    try {
      const response = await httpClient.patch(`/plans/${encodeURIComponent(planId)}`, {
        sessions: (Array.isArray(sessions) ? sessions : []).map((s) => ({
          id: s.id,
          subject_id: s.subjectId,
          title: s.title,
          starts_at: s.startsAt,
          ends_at: s.endsAt,
          planned_minutes: s.plannedMinutes,
        })),
      });
      emitPlannerInvalidate();
      return normalizeReviewPlanDetails(response.data);
    } catch (error) {
      throw normalizeApiError(error, 'planner');
    }
  },

  async acceptPlanDraft(planId, { sessions, preserveCompletedSessions = true } = {}) {
    try {
      const body = {
        status: 'active',
        confirmed: true,
        preserve_completed_sessions: Boolean(preserveCompletedSessions),
        ...(Array.isArray(sessions)
          ? {
              sessions: sessions.map((s) => ({
                id: s.id,
                subject_id: s.subjectId,
                title: s.title,
                starts_at: s.startsAt,
                ends_at: s.endsAt,
                planned_minutes: s.plannedMinutes,
              })),
            }
          : {}),
      };
      const response = await httpClient.patch(`/plans/${encodeURIComponent(planId)}`, body);
      const normalized =
        normalizeReviewPlanDetails(response.data) || normalizeGeneratedPlanResponse(response.data);
      emitPlannerInvalidate();
      emitCalendarInvalidate();
      emitSessionsInvalidate();
      emitDashboardInvalidate();
      return normalized;
    } catch (error) {
      throw normalizeApiError(error, 'planner');
    }
  },

  async regeneratePlanDraft(planId, { preserveCompletedSessions = true } = {}) {
    try {
      const response = await httpClient.post(
        `/plans/${encodeURIComponent(planId)}/regenerate`,
        {
          preserve_completed_sessions: Boolean(preserveCompletedSessions),
        },
        { timeout: PLAN_GENERATION_TIMEOUT_MS }
      );
      emitPlannerInvalidate();
      return normalizeReviewPlanDetails(response.data);
    } catch (error) {
      throw normalizeApiError(error, 'planner');
    }
  },

  async discardPlanDraft(planId) {
    try {
      await httpClient.delete(`/plans/${encodeURIComponent(planId)}`);
      emitPlannerInvalidate();
      return { discarded: true };
    } catch (error) {
      throw normalizeApiError(error, 'planner');
    }
  },
};
