import { ERROR_CODES } from '../../constants/errorCodes.js';
import { FEATURE_KEYS } from '../../constants/subscriptionPlans.js';
import { withTransaction } from '../../database/connection.js';
import { ApiError } from '../../utils/ApiError.js';
import { aiRepository as defaultAIRepository } from '../ai/ai.repository.js';
import { aiUsageService as defaultAIUsageService } from '../ai/aiUsage.service.js';
import {
  createPlanAdjustmentService,
  planAdjustmentService as defaultPlanAdjustmentService,
} from './planAdjustment.service.js';
import {
  createPlanGeneratorService,
  formatStudyPlanResponse,
  planGeneratorService as defaultPlanGeneratorService,
} from './planGenerator.service.js';
import { plannerRepository as defaultPlannerRepository } from './planner.repository.js';
import { planOptimizerService } from './planOptimizer.service.js';

function parseMetadata(raw) {
  if (!raw) return {};
  if (typeof raw === 'object') return raw;
  try {
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed === 'object' ? parsed : {};
  } catch {
    return {};
  }
}

/**
 * Factory creating the primary Study Planner facade service (FR-PLAN-01..05) with injectable
 * dependencies for isolated automated tests while defaulting to live MySQL adapters.
 */
export function createPlannerService({
  plannerRepository = defaultPlannerRepository,
  aiRepository = defaultAIRepository,
  aiUsageService = defaultAIUsageService,
  aiProviderFactory = undefined,
  transactionRunner = withTransaction,
  nowProvider = () => new Date(),
  generatorService = null,
  adjustmentService = null,
} = {}) {
  const generator =
    generatorService ||
    (aiProviderFactory || plannerRepository !== defaultPlannerRepository || aiRepository !== defaultAIRepository
      ? createPlanGeneratorService({
          plannerRepository,
          aiRepository,
          aiUsageService,
          aiProviderFactory,
          transactionRunner,
          nowProvider,
        })
      : defaultPlanGeneratorService);

  const adjustment =
    adjustmentService ||
    (aiProviderFactory || plannerRepository !== defaultPlannerRepository || aiRepository !== defaultAIRepository
      ? createPlanAdjustmentService({
          plannerRepository,
          aiRepository,
          aiUsageService,
          aiProviderFactory,
          transactionRunner,
          nowProvider,
        })
      : defaultPlanAdjustmentService);

  return {
    repository: plannerRepository,
    generator,
    optimizer: planOptimizerService,
    adjustment,

    /**
     * GET /api/v1/plans/config
     * Returns authoritative planner defaults, readiness counts, and remaining weekly generation quota.
     */
    async getPlannerConfiguration(userId) {
      const [context, quota, activePlan] = await Promise.all([
        plannerRepository.findUserPlannerContext(userId),
        aiUsageService.getFeatureQuotaStatus(userId, FEATURE_KEYS.AI_PLAN_GENERATION),
        plannerRepository.findActivePlanForUser(userId),
      ]);

      const activeWeekdays = new Set(
        context.availabilityRules.map((r) => Number(r.weekday))
      );

      return {
        defaults: {
          daily_capacity_minutes: Number(context.profile?.daily_study_goal_minutes ?? 180),
          preferred_session_minutes: Number(context.profile?.preferred_session_minutes ?? 60),
          break_duration_minutes: Number(context.profile?.break_duration_minutes ?? 15),
          priority_strategy: String(context.profile?.scheduling_priority || 'exam-first'),
          timezone: String(context.profile?.timezone || 'UTC'),
          horizon_days: 14,
        },
        readiness: {
          active_subjects_count: context.subjects.length,
          pending_tasks_count: context.tasks.length,
          upcoming_exams_count: context.exams.length,
          active_availability_days: activeWeekdays.size,
          availability_exceptions_count: context.availabilityExceptions.length,
          can_generate: context.subjects.length > 0 && activeWeekdays.size > 0,
        },
        active_plan_id: activePlan?.id ?? null,
        quota,
      };
    },

    async generatePlan(userId, payload) {
      return generator.generateDraft(userId, payload);
    },

    /**
     * GET /api/v1/plans/jobs/:jobId
     * Resolves a tracked generation job reference strictly owned by `userId`.
     */
    async getGenerationJobStatus(userId, jobId) {
      const plans = await plannerRepository.findPlansByUser(userId);
      const matched = plans.find((plan) => {
        const meta = parseMetadata(plan.metadata_json);
        return (
          meta.job_id === jobId ||
          `plan-job-${plan.id}` === jobId ||
          String(plan.id) === String(jobId)
        );
      });

      if (!matched) {
        throw ApiError.notFound(
          'The requested study plan generation job could not be found.',
          ERROR_CODES.PLAN_NOT_FOUND
        );
      }

      const [persistedSessions, recs] = await Promise.all([
        matched.status === 'active'
          ? plannerRepository.findSessionsByPlanId(matched.id, userId)
          : Promise.resolve([]),
        aiRepository.findRecommendationsByUser(userId, { planId: matched.id }),
      ]);

      return formatStudyPlanResponse(matched, {
        persistedSessions,
        recommendations: recs.map((r) => ({
          id: r.id,
          category_label: r.category_label,
          title: r.title,
          summary: r.summary,
          status: r.status,
        })),
      });
    },

    async listPlans(userId, filters = {}) {
      const rows = await plannerRepository.findPlansByUser(userId, filters);
      const plans = await Promise.all(
        rows.map(async (row) => {
          const persistedSessions =
            row.status === 'active'
              ? await plannerRepository.findSessionsByPlanId(row.id, userId)
              : [];
          return formatStudyPlanResponse(row, { persistedSessions });
        })
      );

      return {
        plans,
        total: plans.length,
      };
    },

    async getActivePlan(userId) {
      const activePlan = await plannerRepository.findActivePlanForUser(userId);
      if (!activePlan) {
        return { plan: null };
      }

      const [persistedSessions, recs] = await Promise.all([
        plannerRepository.findSessionsByPlanId(activePlan.id, userId),
        aiRepository.findRecommendationsByUser(userId, { planId: activePlan.id }),
      ]);

      return {
        plan: formatStudyPlanResponse(activePlan, {
          persistedSessions,
          recommendations: recs.map((r) => ({
            id: r.id,
            category_label: r.category_label,
            title: r.title,
            summary: r.summary,
            status: r.status,
          })),
        }),
      };
    },

    async getPlanById(userId, planId) {
      const plan = await plannerRepository.findPlanByIdForUser(Number(planId), userId);
      if (!plan) {
        throw ApiError.notFound(
          'The requested study plan could not be found.',
          ERROR_CODES.PLAN_NOT_FOUND
        );
      }

      const [persistedSessions, recs] = await Promise.all([
        plan.status === 'active'
          ? plannerRepository.findSessionsByPlanId(plan.id, userId)
          : Promise.resolve([]),
        aiRepository.findRecommendationsByUser(userId, { planId: plan.id }),
      ]);

      return formatStudyPlanResponse(plan, {
        persistedSessions,
        recommendations: recs.map((r) => ({
          id: r.id,
          category_label: r.category_label,
          title: r.title,
          summary: r.summary,
          status: r.status,
        })),
      });
    },

    async updateOrConfirmPlan(userId, planId, payload) {
      return adjustment.applyDraftEditsOrConfirm(userId, planId, payload);
    },

    async regeneratePlan(userId, planId, payload = {}) {
      return adjustment.regeneratePlan(userId, planId, payload);
    },

    async deletePlan(userId, planId) {
      await transactionRunner(async (connection) => {
        const deleted = await plannerRepository.deletePlanForUser(
          Number(planId),
          userId,
          connection
        );
        if (!deleted) {
          throw ApiError.notFound(
            'The requested study plan could not be found.',
            ERROR_CODES.PLAN_NOT_FOUND
          );
        }
      });
    },
  };
}

export const plannerService = createPlannerService();

export default plannerService;
