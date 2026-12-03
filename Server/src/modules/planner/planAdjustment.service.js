import { ERROR_CODES } from '../../constants/errorCodes.js';
import { FEATURE_KEYS } from '../../constants/subscriptionPlans.js';
import { withTransaction } from '../../database/connection.js';
import { getAIProvider } from '../../providers/ai/aiProvider.factory.js';
import { ApiError } from '../../utils/ApiError.js';
import { aiRepository as defaultAIRepository } from '../ai/ai.repository.js';
import { aiUsageService as defaultAIUsageService } from '../ai/aiUsage.service.js';
import {
  formatStudyPlanResponse,
  resolveEffectivePlannerConfig,
  runAIEnrichmentWithFallback,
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
 * Factory creating the Plan Adjustment, Confirmation, Versioning & Regeneration service
 * (FR-PLAN-03, FR-PLAN-04, BR-04, BR-08).
 */
export function createPlanAdjustmentService({
  plannerRepository = defaultPlannerRepository,
  aiRepository = defaultAIRepository,
  aiUsageService = defaultAIUsageService,
  aiProviderFactory = () => getAIProvider(),
  transactionRunner = withTransaction,
  nowProvider = () => new Date(),
} = {}) {
  return {
    repository: plannerRepository,

    /**
     * PATCH /api/v1/plans/:id
     * - Saves edited draft sessions (after deterministic conflict & ownership validation)
     * - Or confirms/activates the plan (`status: 'active'` or `confirmed: true`) atomically,
     *   archiving prior active plans and preserving completed study sessions (BR-08).
     */
    async applyDraftEditsOrConfirm(userId, planId, payload = {}) {
      const numericPlanId = Number(planId);
      const now = nowProvider();

      return transactionRunner(async (connection) => {
        const existingPlan = await plannerRepository.findPlanByIdForUser(
          numericPlanId,
          userId,
          connection
        );
        if (!existingPlan) {
          throw ApiError.notFound(
            'The requested study plan could not be found.',
            ERROR_CODES.PLAN_NOT_FOUND
          );
        }

        const existingMeta = parseMetadata(existingPlan.metadata_json);
        const userContext = await plannerRepository.findUserPlannerContext(userId, connection);
        const subjectIdSet = new Set(userContext.subjects.map((s) => Number(s.id)));
        const subjectById = new Map(userContext.subjects.map((s) => [Number(s.id), s]));
        const taskIdSet = new Set(userContext.tasks.map((t) => Number(t.id)));

        const currentSessions = Array.isArray(existingMeta.sessions) ? existingMeta.sessions : [];
        const targetSessions = Array.isArray(payload.sessions)
          ? payload.sessions.map((s, idx) => {
              const subj = s.subject_id ? subjectById.get(Number(s.subject_id)) : null;
              return {
                id: s.id || `draft-sess-${numericPlanId}-${idx + 1}`,
                subject_id: s.subject_id ?? null,
                subject_code: subj?.code || '',
                subject_name: subj?.name || '',
                subject_color: subj?.color || '',
                task_id: s.task_id ?? null,
                title: s.title,
                starts_at: s.starts_at,
                ends_at: s.ends_at,
                planned_minutes: s.planned_minutes,
                status: 'draft',
                rationale: s.rationale || '',
              };
            })
          : currentSessions;

        const isActivating =
          payload.confirmed === true || String(payload.status || '').toLowerCase() === 'active';

        // Exclude sessions belonging to the plan being updated AND superseded scheduled sessions if activating
        const existingConfirmed = await plannerRepository.findConfirmedSessionsForUser(
          userId,
          { excludePlanId: numericPlanId },
          connection
        );
        const relevantBusyConfirmed = isActivating
          ? existingConfirmed.filter(
              (s) => s.plan_id === null || s.status === 'completed' || s.status === 'in_progress'
            )
          : existingConfirmed;

        if (Array.isArray(payload.sessions) || isActivating) {
          const check = planOptimizerService.validateCandidateSessions({
            sessions: targetSessions,
            subjectIdSet,
            taskIdSet,
            availabilityRules: userContext.availabilityRules,
            availabilityExceptions: userContext.availabilityExceptions,
            existingConfirmedSessions: relevantBusyConfirmed,
            disallowPast: false,
            enforceAvailabilityRules: false,
            now,
          });

          if (!check.valid) {
            if (check.conflicts.length > 0) {
              throw ApiError.conflict(
                check.conflicts[0].message ||
                  'One or more study sessions conflict with existing schedule blocks or unavailable exceptions.',
                ERROR_CODES.SCHEDULE_CONFLICT,
                {
                  conflicts: check.conflicts,
                  errors: check.errors,
                }
              );
            }
            throw ApiError.badRequest(
              check.errors[0] || 'One or more study sessions failed schedule validation.',
              { sessions: check.errors },
              ERROR_CODES.VALIDATION_ERROR
            );
          }
        }

        const nextTitle = payload.title ?? existingPlan.title;
        const nextMetadata = {
          ...existingMeta,
          sessions: targetSessions,
          confirmed_at: isActivating ? now.toISOString() : existingMeta.confirmed_at || null,
        };

        if (isActivating) {
          const { plan: activatedPlan, sessions: persistedSessions } =
            await plannerRepository.activatePlanWithSessions(
              numericPlanId,
              userId,
              {
                title: nextTitle,
                sessions: targetSessions,
                preserveCompletedSessions: payload.preserve_completed_sessions !== false,
                metadata: nextMetadata,
              },
              connection
            );

          const recs = await aiRepository.findRecommendationsByUser(
            userId,
            { planId: numericPlanId },
            connection
          );

          return formatStudyPlanResponse(activatedPlan, {
            persistedSessions,
            recommendations: recs.map((r) => ({
              id: r.id,
              category_label: r.category_label,
              title: r.title,
              summary: r.summary,
              status: r.status,
            })),
          });
        }

        const nextStatus = payload.status || existingPlan.status;
        const updatedPlan = await plannerRepository.updatePlanDraft(
          numericPlanId,
          userId,
          {
            title: nextTitle,
            status: nextStatus,
            metadata: nextMetadata,
          },
          connection
        );

        const recs = await aiRepository.findRecommendationsByUser(
          userId,
          { planId: numericPlanId },
          connection
        );

        return formatStudyPlanResponse(updatedPlan, {
          recommendations: recs.map((r) => ({
            id: r.id,
            category_label: r.category_label,
            title: r.title,
            summary: r.summary,
            status: r.status,
          })),
        });
      });
    },

    /**
     * POST /api/v1/plans/:id/regenerate
     * Increments `version_no`, re-runs deterministic + optional AI pipeline using live user data,
     * preserves completed sessions when `preserveCompletedSessions` is true (BR-08),
     * enforces authoritative weekly quota, and saves the refreshed plan as a reviewable draft.
     */
    async regeneratePlan(userId, planId, payload = {}) {
      const numericPlanId = Number(planId);
      const now = nowProvider();
      const preserveCompletedSessions = payload.preserve_completed_sessions !== false;

      const existingPlan = await plannerRepository.findPlanByIdForUser(numericPlanId, userId);
      if (!existingPlan) {
        throw ApiError.notFound(
          'The requested study plan could not be found.',
          ERROR_CODES.PLAN_NOT_FOUND
        );
      }

      // Enforce authoritative server-side weekly quota before regenerating
      await aiUsageService.assertQuotaAvailable(userId, FEATURE_KEYS.AI_PLAN_GENERATION, {
        errorCode: ERROR_CODES.PLAN_LIMIT_REACHED,
      });

      const existingMeta = parseMetadata(existingPlan.metadata_json);
      const savedConfig = existingMeta.config || {};
      const userContext = await plannerRepository.findUserPlannerContext(userId);

      // When regenerating, protect completed & in_progress sessions plus standalone manual sessions
      const preservedSessions = preserveCompletedSessions
        ? userContext.existingConfirmedSessions.filter(
            (s) => s.plan_id === null || s.status === 'completed' || s.status === 'in_progress'
          )
        : userContext.existingConfirmedSessions.filter((s) => s.plan_id === null);

      const mergedPayload = {
        title: existingPlan.title,
        start_date:
          savedConfig.start_date ||
          (existingPlan.planning_start_date ? String(existingPlan.planning_start_date).slice(0, 10) : undefined),
        end_date:
          savedConfig.end_date ||
          (existingPlan.planning_end_date ? String(existingPlan.planning_end_date).slice(0, 10) : undefined),
        horizon_days: savedConfig.horizon_days,
        subject_ids: Array.isArray(savedConfig.subject_ids) && savedConfig.subject_ids.length > 0
          ? savedConfig.subject_ids.filter((id) =>
              userContext.subjects.some((s) => Number(s.id) === Number(id))
            )
          : undefined,
        daily_capacity_minutes:
          payload.daily_capacity_minutes ?? savedConfig.daily_capacity_minutes,
        preferred_session_minutes:
          payload.preferred_session_minutes ?? savedConfig.preferred_session_minutes,
        priority_strategy: payload.priority_strategy ?? savedConfig.priority_strategy,
        timezone: savedConfig.timezone,
      };

      const effectiveConfig = resolveEffectivePlannerConfig(mergedPayload, userContext, now);
      const baselinePlan = planOptimizerService.generateDeterministicPlan({
        title: effectiveConfig.title,
        startDate: effectiveConfig.startDate,
        endDate: effectiveConfig.endDate,
        horizonDays: effectiveConfig.horizonDays,
        timezone: effectiveConfig.timezone,
        priorityStrategy: effectiveConfig.priorityStrategy,
        dailyCapacityMinutes: effectiveConfig.dailyCapacityMinutes,
        preferredSessionMinutes: effectiveConfig.preferredSessionMinutes,
        breakMinutes: effectiveConfig.breakMinutes,
        subjects: effectiveConfig.selectedSubjects,
        tasks: effectiveConfig.selectedTasks,
        exams: effectiveConfig.selectedExams,
        availabilityRules: userContext.availabilityRules,
        availabilityExceptions: userContext.availabilityExceptions,
        existingConfirmedSessions: preservedSessions,
        now,
      });

      const aiProvider = aiProviderFactory();
      const { finalPlan, aiFallbackUsed, telemetry } = await runAIEnrichmentWithFallback({
        baselinePlan,
        effectiveConfig,
        userContext: {
          ...userContext,
          existingConfirmedSessions: preservedSessions,
        },
        aiProvider,
        now,
      });

      return transactionRunner(async (connection) => {
        const nextVersion = Number(existingPlan.version_no || 1) + 1;
        const metadata = {
          ...existingMeta,
          job_id: `plan-job-${userId}-${now.getTime()}`,
          ai_fallback_used: aiFallbackUsed,
          ai_telemetry_status: telemetry.status,
          preserve_completed_sessions: preserveCompletedSessions,
          config: effectiveConfig.configSnapshot,
          sessions: finalPlan.sessions.map((s, idx) => ({
            ...s,
            id: `draft-sess-v${nextVersion}-${idx + 1}`,
          })),
          unscheduled_items: finalPlan.unscheduled_items,
          warnings: finalPlan.warnings,
          assumptions: finalPlan.assumptions,
          rationale_highlights: finalPlan.rationale_highlights,
        };

        const updatedPlan = await plannerRepository.updatePlanDraft(
          numericPlanId,
          userId,
          {
            title: finalPlan.title,
            status: 'draft',
            generationSource: finalPlan.generation_source,
            versionNo: nextVersion,
            planningStartDate: finalPlan.planning_start_date,
            planningEndDate: finalPlan.planning_end_date,
            metadata,
            generatedAt: now,
          },
          connection
        );

        await aiRepository.logAIRequestMetadata(
          {
            userId,
            featureKey: FEATURE_KEYS.AI_PLAN_GENERATION,
            provider: telemetry.provider,
            model: telemetry.model,
            status: telemetry.status,
            tokenUsage: telemetry.tokenUsage,
            latencyMs: telemetry.latencyMs,
            errorCategory: telemetry.errorCategory,
          },
          connection
        );

        const updatedQuota = await aiUsageService.consumeQuota(
          userId,
          FEATURE_KEYS.AI_PLAN_GENERATION,
          { quantity: 1, connection }
        );

        const recs = await aiRepository.findRecommendationsByUser(
          userId,
          { planId: numericPlanId },
          connection
        );

        return formatStudyPlanResponse(updatedPlan, {
          recommendations: recs.map((r) => ({
            id: r.id,
            category_label: r.category_label,
            title: r.title,
            summary: r.summary,
            status: r.status,
          })),
          quota: updatedQuota,
        });
      });
    },
  };
}

export const planAdjustmentService = createPlanAdjustmentService();

export default planAdjustmentService;
