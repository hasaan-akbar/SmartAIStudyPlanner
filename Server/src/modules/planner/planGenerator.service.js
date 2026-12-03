import { ERROR_CODES } from '../../constants/errorCodes.js';
import { HTTP_STATUS } from '../../constants/httpStatus.js';
import { FEATURE_KEYS } from '../../constants/subscriptionPlans.js';
import { withTransaction } from '../../database/connection.js';
import { getAIProvider } from '../../providers/ai/aiProvider.factory.js';
import { ApiError } from '../../utils/ApiError.js';
import { logger } from '../../utils/logger.js';
import { aiRepository as defaultAIRepository } from '../ai/ai.repository.js';
import { aiUsageService as defaultAIUsageService } from '../ai/aiUsage.service.js';
import { promptBuilderService } from '../ai/promptBuilder.service.js';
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

function toIsoDate(date) {
  const d = date instanceof Date ? date : new Date(date);
  if (Number.isNaN(d.getTime())) return '';
  const pad = (n) => String(n).padStart(2, '0');
  return `${d.getUTCFullYear()}-${pad(d.getUTCMonth() + 1)}-${pad(d.getUTCDate())}`;
}

function addCalendarDaysUtc(dateStr, daysToAdd) {
  const [y, m, d] = dateStr.split('-').map(Number);
  return toIsoDate(new Date(Date.UTC(y, m - 1, d + daysToAdd)));
}

function diffDaysInclusive(startStr, endStr) {
  const [sy, sm, sd] = startStr.split('-').map(Number);
  const [ey, em, ed] = endStr.split('-').map(Number);
  return Math.round((Date.UTC(ey, em - 1, ed) - Date.UTC(sy, sm - 1, sd)) / 86_400_000) + 1;
}

function toIsoTimestamp(value) {
  if (!value) return null;
  if (value instanceof Date) return value.toISOString();
  const parsed = new Date(value);
  return Number.isNaN(parsed.getTime()) ? String(value) : parsed.toISOString();
}

/**
 * Normalizes a persisted `study_plans` row + sessions + recommendations into the canonical API DTO
 * consumed by Screen 27, Screen 28, and Screen 29.
 */
export function formatStudyPlanResponse(planRow, { persistedSessions = [], recommendations = [], quota = null, idempotentReplay = false } = {}) {
  if (!planRow) return null;
  const meta = parseMetadata(planRow.metadata_json);
  const isConfirmed = String(planRow.status || 'draft').toLowerCase() === 'active';

  const rawSessions =
    isConfirmed && Array.isArray(persistedSessions) && persistedSessions.length > 0
      ? persistedSessions.map((s) => ({
          id: String(s.id),
          subject_id: s.subject_id ?? null,
          subject_code: s.subject_code || '',
          subject_name: s.subject_name || '',
          subject_color: s.subject_color || '',
          task_id: s.task_id ?? null,
          title: s.title || 'Study Session',
          starts_at: toIsoTimestamp(s.starts_at),
          ends_at: toIsoTimestamp(s.ends_at),
          planned_minutes: Number(s.planned_minutes || 60),
          status: String(s.status || 'scheduled').toLowerCase(),
          is_exam_anchor: Boolean(s.is_exam_anchor),
          priority_tag: s.priority_tag || '',
          rationale: s.notes || s.rationale || '',
        }))
      : Array.isArray(meta.sessions)
        ? meta.sessions.map((s, idx) => ({
            id: String(s.id ?? `draft-sess-${planRow.id}-${idx + 1}`),
            subject_id: s.subject_id ?? null,
            subject_code: s.subject_code || '',
            subject_name: s.subject_name || '',
            subject_color: s.subject_color || '',
            task_id: s.task_id ?? null,
            title: s.title || 'Study Session',
            starts_at: toIsoTimestamp(s.starts_at),
            ends_at: toIsoTimestamp(s.ends_at),
            planned_minutes: Number(s.planned_minutes || 60),
            status: String(s.status || (isConfirmed ? 'scheduled' : 'draft')).toLowerCase(),
            is_exam_anchor: Boolean(s.is_exam_anchor),
            priority_tag: s.priority_tag || '',
            rationale: s.rationale || '',
          }))
        : [];

  const totalPlannedMinutes = rawSessions.reduce((sum, s) => sum + (Number(s.planned_minutes) || 0), 0);
  const unscheduledItems = Array.isArray(meta.unscheduled_items) ? meta.unscheduled_items : [];
  const warnings = Array.isArray(meta.warnings) ? meta.warnings : [];
  const assumptions = Array.isArray(meta.assumptions) ? meta.assumptions : [];
  const rationaleHighlights = Array.isArray(meta.rationale_highlights) ? meta.rationale_highlights : [];

  const startDate = planRow.planning_start_date
    ? String(planRow.planning_start_date).slice(0, 10)
    : String(meta.config?.start_date || '').slice(0, 10);
  const endDate = planRow.planning_end_date
    ? String(planRow.planning_end_date).slice(0, 10)
    : String(meta.config?.end_date || '').slice(0, 10);

  return {
    id: planRow.id,
    job_id: meta.job_id || `plan-job-${planRow.id}`,
    title: planRow.title,
    status: String(planRow.status || 'draft').toLowerCase(),
    generation_source: String(planRow.generation_source || 'deterministic').toLowerCase(),
    version_no: Number(planRow.version_no || 1),
    start_date: startDate,
    end_date: endDate,
    planning_start_date: startDate,
    planning_end_date: endDate,
    stage: 'finalizing',
    stage_message:
      planRow.generation_source === 'ai'
        ? 'AI-assisted study plan ready for review.'
        : 'Deterministic study plan ready for review.',
    progress_percent: 100,
    ai_fallback_used: Boolean(meta.ai_fallback_used),
    ai_telemetry_status: meta.ai_telemetry_status || null,
    idempotent_replay: Boolean(idempotentReplay),
    sessions: rawSessions,
    session_count: rawSessions.length,
    total_planned_minutes: totalPlannedMinutes,
    unscheduled_items: unscheduledItems,
    unscheduled_count: unscheduledItems.length,
    warnings,
    assumptions,
    rationale_highlights: rationaleHighlights,
    recommendations,
    config: meta.config || null,
    quota,
    generated_at: toIsoTimestamp(planRow.generated_at),
    created_at: toIsoTimestamp(planRow.created_at),
    updated_at: toIsoTimestamp(planRow.updated_at),
  };
}

/**
 * Resolves effective planner configuration from payload + persisted user profile defaults,
 * validating that any explicitly selected subject/task/exam IDs belong to the authenticated user.
 */
export function resolveEffectivePlannerConfig(configPayload = {}, userContext = {}, now = new Date()) {
  const profile = userContext.profile || {};
  const todayUtc = toIsoDate(now);

  const horizonDaysInput = configPayload.horizon_days ? Number(configPayload.horizon_days) : null;
  const startDate = configPayload.start_date || todayUtc;
  const endDate =
    configPayload.end_date ||
    addCalendarDaysUtc(startDate, Math.max(1, horizonDaysInput || 14) - 1);
  const horizonDays = Math.max(1, diffDaysInclusive(startDate, endDate));

  const dailyCapacityMinutes =
    configPayload.daily_capacity_minutes ?? Number(profile.daily_study_goal_minutes || 180);
  const preferredSessionMinutes =
    configPayload.preferred_session_minutes ?? Number(profile.preferred_session_minutes || 60);
  const breakMinutes = Number(profile.break_duration_minutes ?? 15);
  const priorityStrategy =
    configPayload.priority_strategy || String(profile.scheduling_priority || 'exam-first');
  const timezone = configPayload.timezone || String(profile.timezone || 'UTC');

  if (preferredSessionMinutes > dailyCapacityMinutes) {
    throw ApiError.badRequest(
      'Preferred session duration cannot exceed your daily study capacity.',
      {
        preferred_session_minutes: `Preferred session (${preferredSessionMinutes} min) exceeds daily capacity (${dailyCapacityMinutes} min).`,
      },
      ERROR_CODES.VALIDATION_ERROR
    );
  }

  const allSubjects = Array.isArray(userContext.subjects) ? userContext.subjects : [];
  const allTasks = Array.isArray(userContext.tasks) ? userContext.tasks : [];
  const allExams = Array.isArray(userContext.exams) ? userContext.exams : [];

  const ownedSubjectMap = new Map(allSubjects.map((s) => [Number(s.id), s]));
  const ownedTaskMap = new Map(allTasks.map((t) => [Number(t.id), t]));
  const ownedExamMap = new Map(allExams.map((e) => [Number(e.id), e]));

  let selectedSubjects = allSubjects;
  if (Array.isArray(configPayload.subject_ids)) {
    if (configPayload.subject_ids.length === 0) {
      throw ApiError.badRequest(
        'Select at least one active subject to include in your study plan.',
        { subject_ids: 'At least one active subject must be selected.' },
        ERROR_CODES.VALIDATION_ERROR
      );
    }
    const missingSubjectIds = configPayload.subject_ids.filter((id) => !ownedSubjectMap.has(Number(id)));
    if (missingSubjectIds.length > 0) {
      throw ApiError.badRequest(
        'One or more selected subjects do not exist or are not active on your account.',
        { subject_ids: `Unknown or inactive subject IDs: ${missingSubjectIds.join(', ')}` },
        ERROR_CODES.VALIDATION_ERROR
      );
    }
    selectedSubjects = configPayload.subject_ids.map((id) => ownedSubjectMap.get(Number(id)));
  }

  const selectedSubjectIdSet = new Set(selectedSubjects.map((s) => Number(s.id)));

  let selectedTasks;
  if (Array.isArray(configPayload.task_ids)) {
    const invalidTaskIds = configPayload.task_ids.filter((id) => !ownedTaskMap.has(Number(id)));
    if (invalidTaskIds.length > 0) {
      throw ApiError.badRequest(
        'One or more selected tasks do not exist on your account.',
        { task_ids: `Unknown task IDs: ${invalidTaskIds.join(', ')}` },
        ERROR_CODES.VALIDATION_ERROR
      );
    }
    selectedTasks = configPayload.task_ids.map((id) => ownedTaskMap.get(Number(id)));
  } else {
    selectedTasks = allTasks.filter(
      (t) => t.subject_id === null || selectedSubjectIdSet.has(Number(t.subject_id))
    );
  }

  let selectedExams;
  if (Array.isArray(configPayload.exam_ids)) {
    const invalidExamIds = configPayload.exam_ids.filter((id) => !ownedExamMap.has(Number(id)));
    if (invalidExamIds.length > 0) {
      throw ApiError.badRequest(
        'One or more selected exams do not exist on your account.',
        { exam_ids: `Unknown exam IDs: ${invalidExamIds.join(', ')}` },
        ERROR_CODES.VALIDATION_ERROR
      );
    }
    selectedExams = configPayload.exam_ids.map((id) => ownedExamMap.get(Number(id)));
  } else {
    selectedExams = allExams.filter((e) => selectedSubjectIdSet.has(Number(e.subject_id)));
  }

  return {
    title: configPayload.title || null,
    startDate,
    endDate,
    horizonDays,
    dailyCapacityMinutes,
    preferredSessionMinutes,
    breakMinutes,
    priorityStrategy,
    timezone,
    selectedSubjects,
    selectedTasks,
    selectedExams,
    configSnapshot: {
      start_date: startDate,
      end_date: endDate,
      horizon_days: horizonDays,
      daily_capacity_minutes: dailyCapacityMinutes,
      preferred_session_minutes: preferredSessionMinutes,
      priority_strategy: priorityStrategy,
      timezone,
      subject_ids: selectedSubjects.map((s) => Number(s.id)),
      task_ids: selectedTasks.map((t) => Number(t.id)),
      exam_ids: selectedExams.map((e) => Number(e.id)),
    },
  };
}

/**
 * Attempts optional AI enrichment via the configured provider boundary with strict
 * timeout handling, data minimization, schema validation, and safe deterministic fallback (BR-11).
 */
export async function runAIEnrichmentWithFallback({
  baselinePlan,
  effectiveConfig,
  userContext,
  aiProvider,
  now = new Date(),
}) {
  const providerName = aiProvider?.providerName || 'unconfigured';
  const modelName = aiProvider?.model || null;

  if (!aiProvider || typeof aiProvider.isConfigured !== 'function' || !aiProvider.isConfigured()) {
    return {
      finalPlan: {
        ...baselinePlan,
        generation_source: 'deterministic',
        assumptions: [
          ...baselinePlan.assumptions,
          'Generated using the deterministic constraint scheduler (external AI provider not configured).',
        ],
      },
      aiFallbackUsed: true,
      telemetry: {
        provider: providerName,
        model: modelName,
        status: 'FALLBACK',
        tokenUsage: null,
        latencyMs: 0,
        errorCategory: 'AI_UNCONFIGURED',
      },
    };
  }

  const minimizedContext = promptBuilderService.buildStudyPlanContext({
    horizon: {
      start_date: effectiveConfig.startDate,
      end_date: effectiveConfig.endDate,
      horizon_days: effectiveConfig.horizonDays,
      timezone: effectiveConfig.timezone,
    },
    subjects: effectiveConfig.selectedSubjects,
    tasks: effectiveConfig.selectedTasks,
    exams: effectiveConfig.selectedExams,
    availability: userContext.availabilityRules,
    exceptions: userContext.availabilityExceptions,
    baselineSessions: baselinePlan.sessions,
    unscheduledItems: baselinePlan.unscheduled_items,
    preferences: {
      daily_study_goal_minutes: effectiveConfig.dailyCapacityMinutes,
      preferred_session_minutes: effectiveConfig.preferredSessionMinutes,
      priority_strategy: effectiveConfig.priorityStrategy,
    },
  });

  const promptPayload = promptBuilderService.buildStudyPlanPrompt(minimizedContext);
  const startedAt = Date.now();

  try {
    const aiResponse = await aiProvider.generateStudyPlan(promptPayload);
    const validation = planOptimizerService.validateUntrustedAIPlanOutput({
      rawOutput: aiResponse?.rawText,
      baselinePlan,
      userContext: {
        subjects: effectiveConfig.selectedSubjects,
        tasks: effectiveConfig.selectedTasks,
        exams: effectiveConfig.selectedExams,
        availabilityRules: userContext.availabilityRules,
        availabilityExceptions: userContext.availabilityExceptions,
        existingConfirmedSessions: userContext.existingConfirmedSessions,
      },
      options: {
        dailyCapacityMinutes: effectiveConfig.dailyCapacityMinutes,
        now,
      },
    });

    if (!validation.valid || !validation.enrichedPlan) {
      logger.warn('AI study plan output failed strict validation; falling back to deterministic plan', {
        provider: aiResponse?.provider || providerName,
        errorCount: validation.errors.length,
      });

      return {
        finalPlan: {
          ...baselinePlan,
          generation_source: 'deterministic',
          warnings: [
            ...baselinePlan.warnings,
            'AI advisory output did not pass schedule safety validation; deterministic schedule was used safely.',
          ],
        },
        aiFallbackUsed: true,
        telemetry: {
          provider: aiResponse?.provider || providerName,
          model: aiResponse?.model || modelName,
          status: 'VALIDATION_ERROR',
          tokenUsage: aiResponse?.tokenUsage ?? null,
          latencyMs: aiResponse?.latencyMs ?? Date.now() - startedAt,
          errorCategory: 'AI_OUTPUT_INVALID',
        },
      };
    }

    return {
      finalPlan: validation.enrichedPlan,
      aiFallbackUsed: false,
      telemetry: {
        provider: aiResponse?.provider || providerName,
        model: aiResponse?.model || modelName,
        status: 'SUCCESS',
        tokenUsage: aiResponse?.tokenUsage ?? null,
        latencyMs: aiResponse?.latencyMs ?? Date.now() - startedAt,
        errorCategory: null,
      },
    };
  } catch (error) {
    const isTimeout =
      error?.statusCode === HTTP_STATUS.GATEWAY_TIMEOUT ||
      error?.details?.category === 'TIMEOUT' ||
      error?.name === 'AbortError';

    const status = isTimeout ? 'TIMEOUT' : 'PROVIDER_ERROR';
    const errorCategory = isTimeout ? 'AI_TIMEOUT' : error?.details?.category || 'PROVIDER_FAILURE';

    logger.warn('AI study plan provider call failed; falling back to deterministic plan', {
      provider: providerName,
      status,
      errorCategory,
    });

    return {
      finalPlan: {
        ...baselinePlan,
        generation_source: 'deterministic',
        warnings: [
          ...baselinePlan.warnings,
          isTimeout
            ? 'AI optimization timed out; deterministic schedule was generated immediately to protect your workflow.'
            : 'AI provider was temporarily unavailable; deterministic schedule was generated safely.',
        ],
      },
      aiFallbackUsed: true,
      telemetry: {
        provider: providerName,
        model: modelName,
        status,
        tokenUsage: null,
        latencyMs: Date.now() - startedAt,
        errorCategory,
      },
    };
  }
}

/**
 * Factory creating the Study Plan Generation pipeline service (SRS §13.2, FR-PLAN-01, FR-AI-01..04).
 */
export function createPlanGeneratorService({
  plannerRepository = defaultPlannerRepository,
  aiRepository = defaultAIRepository,
  aiUsageService = defaultAIUsageService,
  aiProviderFactory = () => getAIProvider(),
  transactionRunner = withTransaction,
  nowProvider = () => new Date(),
} = {}) {
  return {
    /**
     * Executes the complete 9-step SRS plan generation pipeline:
     * 1. Check idempotency key to prevent duplicate generation or double quota charges on retries
     * 2. Enforce authoritative server-side `ai_plan_generation` quota (`subscriptions` + `feature_entitlements` + `usage_records`)
     * 3. Load real persisted academic context for `userId`
     * 4. Validate effective configuration & ownership of selected subject/task/exam IDs
     * 5. Generate guaranteed conflict-free deterministic baseline schedule (BR-03..06)
     * 6. Invoke optional AI enrichment via provider boundary with bounded timeout & untrusted JSON validation (BR-11)
     * 7. Persist draft `study_plans`, grounded `ai_recommendations`, `ai_requests` telemetry, and `usage_records` atomically
     */
    async generateDraft(userId, configPayload = {}) {
      const now = nowProvider();
      const idempotencyKey = configPayload.idempotency_key || null;

      // 1. Safe retry deduplication via per-user idempotency key
      if (idempotencyKey) {
        const existingPlan = await plannerRepository.findPlanByIdempotencyKeyForUser(
          userId,
          idempotencyKey
        );
        if (existingPlan) {
          const [existingRecs, quotaStatus] = await Promise.all([
            aiRepository.findRecommendationsByUser(userId, { planId: existingPlan.id }),
            aiUsageService.getFeatureQuotaStatus(userId, FEATURE_KEYS.AI_PLAN_GENERATION),
          ]);
          return formatStudyPlanResponse(existingPlan, {
            recommendations: existingRecs.map((r) => ({
              id: r.id,
              category_label: r.category_label,
              title: r.title,
              summary: r.summary,
              status: r.status,
            })),
            quota: quotaStatus,
            idempotentReplay: true,
          });
        }
      }

      // 2. Authoritative server-side quota check (never trusting client tier flags!)
      await aiUsageService.assertQuotaAvailable(userId, FEATURE_KEYS.AI_PLAN_GENERATION, {
        errorCode: ERROR_CODES.PLAN_LIMIT_REACHED,
      });

      // 3. Load persisted user academic context
      const userContext = await plannerRepository.findUserPlannerContext(userId);

      // 4. Resolve & validate effective config + selected ID ownership
      const effectiveConfig = resolveEffectivePlannerConfig(configPayload, userContext, now);

      // 5. Generate deterministic baseline schedule (always runs & enforces hard constraints)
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
        existingConfirmedSessions: userContext.existingConfirmedSessions,
        now,
      });

      // 6. Optional AI enrichment with bounded timeout, schema validation & deterministic fallback
      const aiProvider = aiProviderFactory();
      const { finalPlan, aiFallbackUsed, telemetry } = await runAIEnrichmentWithFallback({
        baselinePlan,
        effectiveConfig,
        userContext,
        aiProvider,
        now,
      });

      // 7. Persist draft plan, recommendations, AI telemetry, and quota usage atomically
      return transactionRunner(async (connection) => {
        const jobId = `plan-job-${userId}-${now.getTime()}`;
        const metadata = {
          job_id: jobId,
          ai_fallback_used: aiFallbackUsed,
          ai_telemetry_status: telemetry.status,
          config: effectiveConfig.configSnapshot,
          sessions: finalPlan.sessions.map((s, idx) => ({
            ...s,
            id: `draft-sess-${idx + 1}`,
          })),
          unscheduled_items: finalPlan.unscheduled_items,
          warnings: finalPlan.warnings,
          assumptions: finalPlan.assumptions,
          rationale_highlights: finalPlan.rationale_highlights,
        };

        const createdPlan = await plannerRepository.createPlanWithMetadata(
          userId,
          {
            title: finalPlan.title,
            status: 'draft',
            generationSource: finalPlan.generation_source,
            versionNo: 1,
            idempotencyKey,
            planningStartDate: finalPlan.planning_start_date,
            planningEndDate: finalPlan.planning_end_date,
            metadata,
            generatedAt: now,
          },
          connection
        );

        const createdRecommendations = [];
        for (const rec of (finalPlan.recommendations || []).slice(0, 3)) {
          const savedRec = await aiRepository.createRecommendationForUser(
            userId,
            {
              planId: createdPlan.id,
              categoryLabel: rec.category_label,
              title: rec.title,
              summary: rec.summary,
              details: {
                related_items: rec.related_items || [],
                reasoning: rec.reasoning || [],
                considerations: rec.considerations || [],
                warnings: rec.warnings || [],
                proposed_changes: rec.proposed_changes || [],
                editable_fields: rec.editable_fields || [],
              },
            },
            connection
          );
          if (savedRec) {
            createdRecommendations.push({
              id: savedRec.id,
              category_label: savedRec.category_label,
              title: savedRec.title,
              summary: savedRec.summary,
              status: savedRec.status,
            });
          }
        }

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

        return formatStudyPlanResponse(createdPlan, {
          recommendations: createdRecommendations,
          quota: updatedQuota,
          idempotentReplay: false,
        });
      });
    },
  };
}

export const planGeneratorService = createPlanGeneratorService();

export default planGeneratorService;
