import { ERROR_CODES } from '../../constants/errorCodes.js';
import { withTransaction } from '../../database/connection.js';
import { ApiError } from '../../utils/ApiError.js';
import { onboardingRepository as defaultOnboardingRepository } from './onboarding.repository.js';
import { ONBOARDING_STEP_KEYS, parseTimeToMinutes } from './onboarding.validation.js';

const WEEKDAY_SHORT_LABELS = Object.freeze({
  0: 'Sun',
  1: 'Mon',
  2: 'Tue',
  3: 'Wed',
  4: 'Thu',
  5: 'Fri',
  6: 'Sat',
});

const WEEKDAY_DISPLAY_ORDER = Object.freeze([1, 2, 3, 4, 5, 6, 0]);

function safeParseJson(value, fallback) {
  if (value === null || value === undefined) return fallback;
  if (typeof value === 'object') return value;
  if (typeof value === 'string') {
    try {
      return JSON.parse(value);
    } catch {
      return fallback;
    }
  }
  return fallback;
}

function toIsoTimestamp(value) {
  if (!value) return null;
  if (value instanceof Date) return value.toISOString();
  const parsed = new Date(value);
  return Number.isNaN(parsed.getTime()) ? String(value) : parsed.toISOString();
}

function hasCompleteAcademicProfile(row) {
  return Boolean(
    row &&
      row.education_level &&
      row.institution &&
      row.program &&
      row.semester &&
      row.academic_period
  );
}

function computeCompletedSteps(row, activeSubjects = [], availabilityRules = [], extraSteps = []) {
  const stepSet = new Set();

  const stored = safeParseJson(row?.onboarding_completed_steps_json, []);
  if (Array.isArray(stored)) {
    for (const key of stored) {
      if (ONBOARDING_STEP_KEYS.includes(key)) {
        stepSet.add(key);
      }
    }
  }

  for (const key of extraSteps) {
    if (ONBOARDING_STEP_KEYS.includes(key)) {
      stepSet.add(key);
    }
  }

  if (hasCompleteAcademicProfile(row)) {
    stepSet.add('profile');
  }

  if (Array.isArray(activeSubjects) && activeSubjects.length > 0) {
    stepSet.add('subjects');
  }

  if (row && row.weekly_study_goal_hours !== null && row.weekly_study_goal_hours !== undefined) {
    stepSet.add('goals');
  }

  if (Array.isArray(availabilityRules) && availabilityRules.length > 0) {
    stepSet.add('availability');
  }

  return ONBOARDING_STEP_KEYS.filter((key) => stepSet.has(key));
}

function resolveCurrentStep(completedSteps, onboardingCompletedAt) {
  if (onboardingCompletedAt) {
    return 'completed';
  }
  const nextIncomplete = ONBOARDING_STEP_KEYS.find((key) => !completedSteps.includes(key));
  return nextIncomplete || 'complete';
}

function formatAcademicProfile(row) {
  const educationLevel = row?.education_level ?? null;
  const institution = row?.institution ?? null;
  const program = row?.program ?? null;
  const semester = row?.semester ?? null;
  const academicPeriod = row?.academic_period ?? null;

  return {
    education_level: educationLevel,
    institution,
    program,
    semester,
    academic_period: academicPeriod,
    // CamelCase aliases for seamless frontend consumption
    educationLevel,
    institutionName: institution,
    degreeProgram: program,
    currentSemester: semester,
    academicPeriod,
  };
}

function formatStudyGoals(row) {
  const dailyMinutes = Number(row?.daily_study_goal_minutes ?? 180);
  const dailyHours = Number((dailyMinutes / 60).toFixed(1));
  const weeklyHours =
    row?.weekly_study_goal_hours !== null && row?.weekly_study_goal_hours !== undefined
      ? Number(row.weekly_study_goal_hours)
      : null;

  return {
    daily_study_goal_minutes: dailyMinutes,
    daily_capacity_hours: dailyHours,
    weekly_study_goal_hours: weeklyHours,
    preferred_session_minutes: Number(row?.preferred_session_minutes ?? 60),
    break_duration_minutes: Number(row?.break_duration_minutes ?? 10),
    break_reminders_enabled:
      row?.break_reminders_enabled === undefined || row?.break_reminders_enabled === null
        ? true
        : Boolean(row.break_reminders_enabled),
    default_horizon_days: Number(row?.default_horizon_days ?? 14),
    scheduling_priority: row?.scheduling_priority || 'balanced',
    timezone: row?.timezone || 'UTC',
  };
}

function formatSubjectRow(row) {
  const targetMinutes = Number(row.target_minutes ?? 180);
  return {
    id: row.id,
    name: row.name,
    code: row.code ?? null,
    difficulty: row.difficulty || 'standard',
    target_minutes: targetMinutes,
    target_hours: Number((targetMinutes / 60).toFixed(1)),
    color: row.color || 'teal',
    description: row.description ?? null,
    status: row.status || 'active',
  };
}

function formatAvailabilityRuleRow(row) {
  return {
    id: row.id,
    weekday: Number(row.weekday),
    start_time: String(row.start_time).slice(0, 8),
    end_time: String(row.end_time).slice(0, 8),
    max_study_minutes:
      row.max_study_minutes !== null && row.max_study_minutes !== undefined
        ? Number(row.max_study_minutes)
        : null,
    is_active: Boolean(row.is_active),
  };
}

function buildDailyCapacities(rules) {
  const rulesByDay = new Map();
  for (const rule of rules) {
    const weekday = Number(rule.weekday);
    if (!rulesByDay.has(weekday)) {
      rulesByDay.set(weekday, []);
    }
    rulesByDay.get(weekday).push(rule);
  }

  return WEEKDAY_DISPLAY_ORDER.map((weekday) => {
    const dayRules = rulesByDay.get(weekday) || [];
    if (dayRules.length === 0) {
      return {
        weekday,
        is_active: false,
        max_study_minutes: 0,
      };
    }

    const explicitCap = dayRules.find(
      (r) => r.max_study_minutes !== null && r.max_study_minutes !== undefined
    )?.max_study_minutes;

    let windowMinutes = 0;
    for (const r of dayRules) {
      const startMins = parseTimeToMinutes(String(r.start_time));
      const endMins = parseTimeToMinutes(String(r.end_time));
      if (!Number.isNaN(startMins) && !Number.isNaN(endMins) && endMins > startMins) {
        windowMinutes += endMins - startMins;
      }
    }

    return {
      weekday,
      is_active: true,
      max_study_minutes:
        explicitCap !== null && explicitCap !== undefined ? Number(explicitCap) : windowMinutes,
    };
  });
}

function buildAvailabilitySummary(rules) {
  if (!Array.isArray(rules) || rules.length === 0) {
    return {
      activeDays: 0,
      totalRules: 0,
      totalWeeklyCapacityHours: 0,
      totalFreeWindowHours: 0,
      headline: 'Not configured yet',
      detail: 'Add your weekly availability windows so the planner knows when to schedule study blocks.',
    };
  }

  const dailyCapacities = buildDailyCapacities(rules);
  const activeWeekdaySet = new Set();
  let totalFreeMinutes = 0;

  for (const rule of rules) {
    activeWeekdaySet.add(Number(rule.weekday));
    const startMins = parseTimeToMinutes(String(rule.start_time));
    const endMins = parseTimeToMinutes(String(rule.end_time));
    if (!Number.isNaN(startMins) && !Number.isNaN(endMins) && endMins > startMins) {
      totalFreeMinutes += endMins - startMins;
    }
  }

  const totalCapacityMinutes = dailyCapacities
    .filter((d) => d.is_active)
    .reduce((sum, d) => sum + Number(d.max_study_minutes || 0), 0);

  const orderedDayLabels = WEEKDAY_DISPLAY_ORDER.filter((d) => activeWeekdaySet.has(d)).map(
    (d) => WEEKDAY_SHORT_LABELS[d]
  );

  const totalWeeklyCapacityHours = Number((totalCapacityMinutes / 60).toFixed(1));
  const totalFreeWindowHours = Number((totalFreeMinutes / 60).toFixed(1));
  const activeDays = activeWeekdaySet.size;
  const dayWord = activeDays === 1 ? 'day' : 'days';
  const windowWord = rules.length === 1 ? 'window' : 'windows';

  return {
    activeDays,
    totalRules: rules.length,
    totalWeeklyCapacityHours,
    totalFreeWindowHours,
    headline: `${activeDays} active ${dayWord} · ${totalWeeklyCapacityHours} hrs/wk`,
    detail: `${rules.length} study ${windowWord} across ${orderedDayLabels.join(', ')}`,
  };
}

function buildOnboardingSummary(row, activeSubjects, availabilityRules) {
  const notificationPreferences = safeParseJson(row?.notification_preferences_json, null);

  return {
    academicProfile: formatAcademicProfile(row),
    subjectsCount: activeSubjects.length,
    subjects: activeSubjects.map(formatSubjectRow),
    goals: formatStudyGoals(row),
    availability: buildAvailabilitySummary(availabilityRules),
    notificationPreferences,
  };
}

/**
 * Factory creating the Onboarding domain service with injectable dependencies
 * for isolated automated testing while defaulting to live MySQL adapters.
 */
export function createOnboardingService({
  repository = defaultOnboardingRepository,
  transactionRunner = withTransaction,
  getNow = () => new Date(),
} = {}) {
  async function loadAuthenticatedSnapshot(userId, connection = null) {
    if (!userId) {
      throw ApiError.unauthorized('Authentication is required.', ERROR_CODES.UNAUTHORIZED);
    }

    const row = await repository.findUserAndProfile(userId, connection);
    if (!row) {
      throw ApiError.unauthorized(
        'Authenticated user account could not be found.',
        ERROR_CODES.UNAUTHORIZED
      );
    }

    const [activeSubjects, availabilityRules] = await Promise.all([
      repository.findActiveSubjectsByUserId(userId, connection),
      repository.findAvailabilityRulesByUserId(userId, connection),
    ]);

    return { row, activeSubjects, availabilityRules };
  }

  function buildStatusResponse(row, activeSubjects, availabilityRules) {
    const completedSteps = computeCompletedSteps(row, activeSubjects, availabilityRules);
    const completed = Boolean(row.onboarding_completed_at);
    const currentStep = resolveCurrentStep(completedSteps, row.onboarding_completed_at);
    const progressPercent = completed
      ? 100
      : Math.round((completedSteps.length / ONBOARDING_STEP_KEYS.length) * 100);

    return {
      completed,
      started: Boolean(row.onboarding_started_at || completedSteps.length > 0 || completed),
      skipped: Boolean(row.onboarding_skipped_at && !completed),
      completedSteps,
      currentStep,
      completedCount: completedSteps.length,
      totalSteps: ONBOARDING_STEP_KEYS.length,
      progressPercent,
      onboarding_started_at: toIsoTimestamp(row.onboarding_started_at),
      onboarding_skipped_at: toIsoTimestamp(row.onboarding_skipped_at),
      onboarding_completed_at: toIsoTimestamp(row.onboarding_completed_at),
      summary: buildOnboardingSummary(row, activeSubjects, availabilityRules),
    };
  }

  return {
    repository,

    /**
     * GET /api/v1/onboarding/status
     * Returns accurate onboarding completion and partial step progress for `userId`.
     */
    async getStatus(userId) {
      const { row, activeSubjects, availabilityRules } = await loadAuthenticatedSnapshot(userId);
      return buildStatusResponse(row, activeSubjects, availabilityRules);
    },

    /**
     * POST /api/v1/onboarding/start
     * Marks onboarding as started (idempotent; preserves existing saved progress).
     */
    async startOnboarding(userId) {
      const now = getNow();
      return transactionRunner(async (connection) => {
        const { row, activeSubjects, availabilityRules } = await loadAuthenticatedSnapshot(
          userId,
          connection
        );

        await repository.ensureUserProfile(userId, connection);

        const completedSteps = computeCompletedSteps(row, activeSubjects, availabilityRules);
        const currentStep = resolveCurrentStep(completedSteps, row.onboarding_completed_at);

        await repository.markOnboardingStarted(
          userId,
          { startedAt: now, currentStep },
          connection
        );

        const refreshed = await loadAuthenticatedSnapshot(userId, connection);
        return {
          started: true,
          ...buildStatusResponse(
            refreshed.row,
            refreshed.activeSubjects,
            refreshed.availabilityRules
          ),
        };
      });
    },

    /**
     * POST /api/v1/onboarding/skip
     * Marks onboarding as skipped while preserving any partially completed onboarding data.
     */
    async skipOnboarding(userId) {
      const now = getNow();
      return transactionRunner(async (connection) => {
        await loadAuthenticatedSnapshot(userId, connection);
        await repository.ensureUserProfile(userId, connection);
        await repository.markOnboardingSkipped(userId, { skippedAt: now }, connection);

        const refreshed = await loadAuthenticatedSnapshot(userId, connection);
        return {
          skipped: !refreshed.row.onboarding_completed_at,
          ...buildStatusResponse(
            refreshed.row,
            refreshed.activeSubjects,
            refreshed.availabilityRules
          ),
        };
      });
    },

    /**
     * GET /api/v1/onboarding/academic-profile
     * Returns saved academic profile fields for the authenticated learner.
     */
    async getAcademicProfile(userId) {
      const { row, activeSubjects, availabilityRules } = await loadAuthenticatedSnapshot(userId);
      const completedSteps = computeCompletedSteps(row, activeSubjects, availabilityRules);

      return {
        profile: formatAcademicProfile(row),
        completedSteps,
        currentStep: resolveCurrentStep(completedSteps, row.onboarding_completed_at),
      };
    },

    /**
     * PUT /api/v1/onboarding/academic-profile
     * Atomically saves Step 1 academic profile data and updates onboarding progress.
     */
    async saveAcademicProfile(userId, payload) {
      const now = getNow();
      return transactionRunner(async (connection) => {
        const { row, activeSubjects, availabilityRules } = await loadAuthenticatedSnapshot(
          userId,
          connection
        );

        await repository.ensureUserProfile(userId, connection);

        const completedSteps = computeCompletedSteps(
          row,
          activeSubjects,
          availabilityRules,
          ['profile']
        );
        const currentStep = resolveCurrentStep(completedSteps, row.onboarding_completed_at);

        await repository.saveAcademicProfile(
          userId,
          {
            educationLevel: payload.education_level,
            institution: payload.institution,
            program: payload.program,
            semester: payload.semester,
            academicPeriod: payload.academic_period,
            startedAt: now,
            completedSteps,
            currentStep,
          },
          connection
        );

        const refreshed = await loadAuthenticatedSnapshot(userId, connection);
        const refreshedSteps = computeCompletedSteps(
          refreshed.row,
          refreshed.activeSubjects,
          refreshed.availabilityRules
        );

        return {
          saved: true,
          profile: formatAcademicProfile(refreshed.row),
          completedSteps: refreshedSteps,
          currentStep: resolveCurrentStep(refreshedSteps, refreshed.row.onboarding_completed_at),
        };
      });
    },

    /**
     * GET /api/v1/onboarding/subjects
     * Returns initial active subjects for the authenticated learner during onboarding.
     */
    async getOnboardingSubjects(userId) {
      const { row, activeSubjects, availabilityRules } = await loadAuthenticatedSnapshot(userId);
      const completedSteps = computeCompletedSteps(row, activeSubjects, availabilityRules);

      return {
        subjects: activeSubjects.map(formatSubjectRow),
        count: activeSubjects.length,
        completedSteps,
        currentStep: resolveCurrentStep(completedSteps, row.onboarding_completed_at),
      };
    },

    /**
     * PUT /api/v1/onboarding/subjects
     * Idempotently saves initial onboarding subjects into the canonical `subjects` table
     * without duplicating rows on repeated submissions.
     */
    async saveOnboardingSubjects(userId, payload) {
      const now = getNow();
      return transactionRunner(async (connection) => {
        const { row, activeSubjects, availabilityRules } = await loadAuthenticatedSnapshot(
          userId,
          connection
        );

        await repository.ensureUserProfile(userId, connection);
        const savedSubjects = await repository.upsertInitialSubjects(
          userId,
          payload.subjects,
          connection
        );

        const completedSteps = computeCompletedSteps(
          row,
          savedSubjects,
          availabilityRules,
          ['subjects']
        );
        const currentStep = resolveCurrentStep(completedSteps, row.onboarding_completed_at);

        await repository.updateOnboardingProgress(
          userId,
          {
            startedAt: now,
            completedSteps,
            currentStep,
            clearSkipped: true,
          },
          connection
        );

        return {
          saved: true,
          subjects: savedSubjects.map(formatSubjectRow),
          count: savedSubjects.length,
          completedSteps,
          currentStep,
        };
      });
    },

    /**
     * GET /api/v1/onboarding/goals
     * Returns saved study goals and scheduling preferences for the authenticated learner.
     */
    async getStudyGoals(userId) {
      const { row, activeSubjects, availabilityRules } = await loadAuthenticatedSnapshot(userId);
      const completedSteps = computeCompletedSteps(row, activeSubjects, availabilityRules);

      return {
        goals: formatStudyGoals(row),
        completedSteps,
        currentStep: resolveCurrentStep(completedSteps, row.onboarding_completed_at),
      };
    },

    /**
     * PUT /api/v1/onboarding/goals
     * Atomically saves Step 3 study goals & scheduling preferences on `user_profiles`
     * (and updates `users.timezone` when provided).
     */
    async saveStudyGoals(userId, payload) {
      const now = getNow();
      return transactionRunner(async (connection) => {
        const { row, activeSubjects, availabilityRules } = await loadAuthenticatedSnapshot(
          userId,
          connection
        );

        await repository.ensureUserProfile(userId, connection);

        const completedSteps = computeCompletedSteps(
          row,
          activeSubjects,
          availabilityRules,
          ['goals']
        );
        const currentStep = resolveCurrentStep(completedSteps, row.onboarding_completed_at);

        const weeklyHours =
          payload.weekly_study_goal_hours !== null && payload.weekly_study_goal_hours !== undefined
            ? payload.weekly_study_goal_hours
            : Math.min(84, Math.max(1, Math.round((payload.daily_study_goal_minutes / 60) * 5)));

        await repository.saveStudyGoals(
          userId,
          {
            dailyStudyGoalMinutes: payload.daily_study_goal_minutes,
            weeklyStudyGoalHours: weeklyHours,
            preferredSessionMinutes: payload.preferred_session_minutes,
            breakDurationMinutes: payload.break_duration_minutes,
            breakRemindersEnabled: payload.break_reminders_enabled,
            schedulingPriority: payload.scheduling_priority,
            defaultHorizonDays: payload.default_horizon_days,
            startedAt: now,
            completedSteps,
            currentStep,
          },
          connection
        );

        if (payload.timezone) {
          await repository.updateUserTimezone(userId, payload.timezone, connection);
        }

        const refreshed = await loadAuthenticatedSnapshot(userId, connection);
        const refreshedSteps = computeCompletedSteps(
          refreshed.row,
          refreshed.activeSubjects,
          refreshed.availabilityRules
        );

        return {
          saved: true,
          goals: formatStudyGoals(refreshed.row),
          completedSteps: refreshedSteps,
          currentStep: resolveCurrentStep(refreshedSteps, refreshed.row.onboarding_completed_at),
        };
      });
    },

    /**
     * GET /api/v1/onboarding/availability
     * Returns saved weekly availability windows and daily capacities for `userId`.
     */
    async getOnboardingAvailability(userId) {
      const { row, activeSubjects, availabilityRules } = await loadAuthenticatedSnapshot(userId);
      const completedSteps = computeCompletedSteps(row, activeSubjects, availabilityRules);
      const formattedRules = availabilityRules.map(formatAvailabilityRuleRow);

      return {
        rules: formattedRules,
        daily_capacities: buildDailyCapacities(formattedRules),
        timezone: row.timezone || 'UTC',
        summary: buildAvailabilitySummary(formattedRules),
        completedSteps,
        currentStep: resolveCurrentStep(completedSteps, row.onboarding_completed_at),
      };
    },

    /**
     * PUT /api/v1/onboarding/availability
     * Atomically replaces recurring weekly availability windows in `availability_rules`
     * so repeated submissions remain strictly idempotent with zero duplicate windows.
     */
    async saveOnboardingAvailability(userId, payload) {
      const now = getNow();
      return transactionRunner(async (connection) => {
        const { row, activeSubjects } = await loadAuthenticatedSnapshot(userId, connection);

        await repository.ensureUserProfile(userId, connection);
        const savedRules = await repository.replaceAvailabilityRules(
          userId,
          payload.rules,
          connection
        );

        if (payload.timezone) {
          await repository.updateUserTimezone(userId, payload.timezone, connection);
        }

        const completedSteps = computeCompletedSteps(
          row,
          activeSubjects,
          savedRules,
          ['availability']
        );
        const currentStep = resolveCurrentStep(completedSteps, row.onboarding_completed_at);

        await repository.updateOnboardingProgress(
          userId,
          {
            startedAt: now,
            completedSteps,
            currentStep,
            clearSkipped: true,
          },
          connection
        );

        const refreshed = await loadAuthenticatedSnapshot(userId, connection);
        const formattedRules = savedRules.map(formatAvailabilityRuleRow);

        return {
          saved: true,
          rules: formattedRules,
          daily_capacities: buildDailyCapacities(formattedRules),
          timezone: refreshed.row.timezone || 'UTC',
          summary: buildAvailabilitySummary(formattedRules),
          completedSteps,
          currentStep,
        };
      });
    },

    /**
     * POST /api/v1/onboarding/complete
     * Atomically finalizes onboarding, persists optional notification preferences,
     * preserves original completion timestamp on repeated calls (idempotent), and
     * returns the summary consumed by OnboardingCompletePage.
     */
    async completeOnboarding(userId, payload = {}) {
      const now = getNow();
      return transactionRunner(async (connection) => {
        const { row, activeSubjects, availabilityRules } = await loadAuthenticatedSnapshot(
          userId,
          connection
        );

        const alreadyCompleted = Boolean(row.onboarding_completed_at);
        await repository.ensureUserProfile(userId, connection);

        const completedSteps = computeCompletedSteps(row, activeSubjects, availabilityRules);
        const notificationPreferences =
          payload && payload.notification_preferences !== undefined
            ? payload.notification_preferences
            : null;

        await repository.markOnboardingCompleted(
          userId,
          {
            completedAt: now,
            notificationPreferences,
            completedSteps,
          },
          connection
        );

        const refreshed = await loadAuthenticatedSnapshot(userId, connection);
        const refreshedSteps = computeCompletedSteps(
          refreshed.row,
          refreshed.activeSubjects,
          refreshed.availabilityRules
        );
        const storedPrefs = safeParseJson(refreshed.row.notification_preferences_json, null);

        return {
          completed: true,
          alreadyCompleted,
          onboarding_completed_at: toIsoTimestamp(refreshed.row.onboarding_completed_at),
          completedSteps: refreshedSteps,
          currentStep: 'completed',
          notification_preferences: storedPrefs,
          summary: buildOnboardingSummary(
            refreshed.row,
            refreshed.activeSubjects,
            refreshed.availabilityRules
          ),
        };
      });
    },
  };
}

export const onboardingService = createOnboardingService();

export default onboardingService;
