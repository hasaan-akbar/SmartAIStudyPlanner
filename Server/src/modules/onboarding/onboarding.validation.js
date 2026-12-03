/**
 * Request validation and payload normalization for Module 02 — User Onboarding.
 *
 * Aligns strictly with:
 * - Client/src/features/onboarding/validations/academicProfileValidation.js
 * - Client/src/features/availability/validations/schedulePreferencesValidation.js
 * - Client/src/features/availability/validations/availabilityValidation.js
 * - Client/src/features/subjects/validations/subjectValidation.js
 * - SRS §9 Onboarding, §11 Schema, §12 API Contracts
 */

export const ONBOARDING_STEP_KEYS = Object.freeze(['profile', 'subjects', 'goals', 'availability']);

export const VALID_EDUCATION_LEVELS = new Set(['undergraduate', 'graduate', 'doctoral', 'other']);
export const VALID_SEMESTERS = new Set([
  'fall',
  'spring',
  'summer',
  'quarter-1',
  'quarter-2',
  'quarter-3',
]);

export const ALLOWED_SESSION_DURATIONS = new Set([25, 45, 60, 90, 120]);
export const ALLOWED_BREAK_DURATIONS = new Set([5, 10, 15, 20]);
export const ALLOWED_HORIZONS = new Set([7, 14, 30]);
export const ALLOWED_PRIORITIES = new Set([
  'exam-first',
  'deadline-first',
  'difficulty-first',
  'balanced',
]);

export const SUBJECT_COLOR_HEX_MAP = Object.freeze({
  teal: '#0f766e',
  navy: '#14243a',
  amber: '#d97706',
  green: '#15803d',
  indigo: '#4338ca',
  crimson: '#be123c',
});

const HEX_TO_COLOR_KEY = Object.freeze(
  Object.entries(SUBJECT_COLOR_HEX_MAP).reduce((acc, [key, hex]) => {
    acc[hex] = key;
    return acc;
  }, {})
);

const SUBJECT_DIFFICULTY_ALIASES = Object.freeze({
  standard: 'standard',
  easy: 'standard',
  low: 'standard',
  challenging: 'challenging',
  medium: 'challenging',
  moderate: 'challenging',
  intensive: 'intensive',
  hard: 'intensive',
  high: 'intensive',
});

const NOTIFICATION_KEY_ALIASES = Object.freeze({
  session_reminders: 'session_reminders',
  sessionReminders: 'session_reminders',
  study_session_reminders: 'session_reminders',
  studySessionReminders: 'session_reminders',
  deadline_alerts: 'deadline_alerts',
  deadlineAlerts: 'deadline_alerts',
  exam_countdowns: 'exam_countdowns',
  examCountdowns: 'exam_countdowns',
  exam_reminders: 'exam_countdowns',
  examReminders: 'exam_countdowns',
  daily_digest: 'daily_digest',
  dailyDigest: 'daily_digest',
  daily_summary: 'daily_digest',
  dailySummary: 'daily_digest',
  weekly_summary: 'weekly_summary',
  weeklySummary: 'weekly_summary',
  weekly_digest: 'weekly_summary',
  weeklyDigest: 'weekly_summary',
  break_reminders: 'break_reminders',
  breakReminders: 'break_reminders',
  email_enabled: 'email_enabled',
  emailEnabled: 'email_enabled',
  in_app_enabled: 'in_app_enabled',
  inAppEnabled: 'in_app_enabled',
  push_enabled: 'push_enabled',
  pushEnabled: 'push_enabled',
  ai_insights: 'ai_insights',
  aiInsights: 'ai_insights',
});

const TIME_24H_REGEX = /^([01]\d|2[0-3]):([0-5]\d)(?::([0-5]\d))?$/;

export const MAX_ONBOARDING_SUBJECTS = 20;
export const MAX_AVAILABILITY_RULES = 70;

function isPlainObject(value) {
  return Boolean(value) && typeof value === 'object' && !Array.isArray(value);
}

export function isValidTimezone(tz) {
  const value = String(tz ?? '').trim();
  if (!value || value.length > 64) return false;
  try {
    Intl.DateTimeFormat('en-US', { timeZone: value });
    return true;
  } catch {
    return false;
  }
}

export function parseTimeToMinutes(timeStr) {
  if (typeof timeStr !== 'string') return Number.NaN;
  const trimmed = timeStr.trim();
  const match = TIME_24H_REGEX.exec(trimmed);
  if (!match) return Number.NaN;
  const hours = Number(match[1]);
  const minutes = Number(match[2]);
  const seconds = match[3] ? Number(match[3]) : 0;
  if (seconds !== 0) return Number.NaN;
  return hours * 60 + minutes;
}

export function formatMinutesToSqlTime(totalMinutes) {
  const hours = Math.floor(totalMinutes / 60);
  const minutes = totalMinutes % 60;
  return `${String(hours).padStart(2, '0')}:${String(minutes).padStart(2, '0')}:00`;
}

/**
 * Step 1: Academic Profile Validation (`PUT /api/v1/onboarding/academic-profile`)
 */
export const academicProfileSchema = {
  body(input = {}) {
    if (!isPlainObject(input)) {
      return { errors: { body: 'Request body must be a valid JSON object.' } };
    }

    const errors = {};

    const rawEducationLevel = input.education_level ?? input.educationLevel ?? '';
    const educationLevel = String(rawEducationLevel).trim().toLowerCase();
    if (!educationLevel || !VALID_EDUCATION_LEVELS.has(educationLevel)) {
      errors.education_level =
        'Please select a valid education level (undergraduate, graduate, doctoral, or other).';
    }

    const institution = String(input.institution ?? input.institutionName ?? '').trim();
    if (!institution) {
      errors.institution = 'Please enter your university or institution name.';
    } else if (institution.length < 2) {
      errors.institution = 'Institution name must be at least 2 characters.';
    } else if (institution.length > 120) {
      errors.institution = 'Institution name must be 120 characters or fewer.';
    }

    const program = String(input.program ?? input.degreeProgram ?? '').trim();
    if (!program) {
      errors.program = 'Please enter your degree or field of study.';
    } else if (program.length < 2) {
      errors.program = 'Degree or program must be at least 2 characters.';
    } else if (program.length > 120) {
      errors.program = 'Degree or program must be 120 characters or fewer.';
    }

    const semester = String(input.semester ?? input.currentSemester ?? '').trim().toLowerCase();
    if (!semester || !VALID_SEMESTERS.has(semester)) {
      errors.semester =
        'Please select a valid semester (fall, spring, summer, quarter-1, quarter-2, or quarter-3).';
    }

    const academicPeriod = String(input.academic_period ?? input.academicPeriod ?? '').trim();
    if (!academicPeriod) {
      errors.academic_period = 'Please specify the academic period dates.';
    } else if (academicPeriod.length < 3) {
      errors.academic_period =
        'Please enter a valid academic period (e.g., Sep 2026 - Dec 2026).';
    } else if (academicPeriod.length > 80) {
      errors.academic_period = 'Academic period must be 80 characters or fewer.';
    }

    return {
      errors,
      value: {
        education_level: educationLevel,
        institution,
        program,
        semester,
        academic_period: academicPeriod,
      },
    };
  },
};

/**
 * Step 2: Initial Subjects Validation (`PUT /api/v1/onboarding/subjects`)
 */
export const onboardingSubjectsSchema = {
  body(input = {}) {
    if (!isPlainObject(input)) {
      return { errors: { body: 'Request body must be a valid JSON object.' } };
    }

    const errors = {};
    const rawSubjects = input.subjects;

    if (!Array.isArray(rawSubjects) || rawSubjects.length === 0) {
      return {
        errors: {
          subjects: 'Provide at least one subject to save during onboarding.',
        },
      };
    }

    if (rawSubjects.length > MAX_ONBOARDING_SUBJECTS) {
      return {
        errors: {
          subjects: `You can add up to ${MAX_ONBOARDING_SUBJECTS} initial subjects during onboarding.`,
        },
      };
    }

    const normalizedSubjects = [];
    const seenNames = new Set();
    const seenCodes = new Set();

    rawSubjects.forEach((raw, index) => {
      if (!isPlainObject(raw)) {
        errors[`subjects[${index}]`] = 'Each subject entry must be a JSON object.';
        return;
      }

      const name = String(raw.name ?? '').trim();
      if (!name) {
        errors[`subjects[${index}].name`] = 'Subject name is required.';
      } else if (name.length < 2) {
        errors[`subjects[${index}].name`] = 'Subject name must be at least 2 characters.';
      } else if (name.length > 120) {
        errors[`subjects[${index}].name`] = 'Subject name must be 120 characters or fewer.';
      } else {
        const nameKey = name.toLowerCase();
        if (seenNames.has(nameKey)) {
          errors[`subjects[${index}].name`] = `Duplicate subject name "${name}" in request.`;
        } else {
          seenNames.add(nameKey);
        }
      }

      const rawCode = raw.code === undefined || raw.code === null ? '' : String(raw.code).trim();
      let code = null;
      if (rawCode) {
        if (rawCode.length > 32) {
          errors[`subjects[${index}].code`] = 'Subject code must be 32 characters or fewer.';
        } else {
          const codeKey = rawCode.toLowerCase();
          if (seenCodes.has(codeKey)) {
            errors[`subjects[${index}].code`] = `Duplicate subject code "${rawCode}" in request.`;
          } else {
            seenCodes.add(codeKey);
            code = rawCode;
          }
        }
      }

      const rawDifficulty =
        raw.difficulty === undefined || raw.difficulty === null || raw.difficulty === ''
          ? 'standard'
          : String(raw.difficulty).trim().toLowerCase();
      const difficulty = SUBJECT_DIFFICULTY_ALIASES[rawDifficulty];
      if (!difficulty) {
        errors[`subjects[${index}].difficulty`] =
          'Difficulty must be standard, challenging, or intensive.';
      }

      const rawTargetMinutes = raw.target_minutes ?? raw.targetMinutes;
      const rawTargetHours =
        raw.target_hours ?? raw.targetHours ?? raw.weekly_target_hours ?? raw.weeklyTargetHours;

      let targetMinutes = 180;
      if (rawTargetMinutes !== undefined && rawTargetMinutes !== null && rawTargetMinutes !== '') {
        const parsed = Number(rawTargetMinutes);
        if (!Number.isFinite(parsed) || !Number.isInteger(parsed) || parsed < 60 || parsed > 1800) {
          errors[`subjects[${index}].target_minutes`] =
            'Weekly target minutes must be a whole number between 60 and 1800.';
        } else {
          targetMinutes = parsed;
        }
      } else if (rawTargetHours !== undefined && rawTargetHours !== null && rawTargetHours !== '') {
        const parsed = Number(rawTargetHours);
        if (!Number.isFinite(parsed) || parsed < 1 || parsed > 30) {
          errors[`subjects[${index}].target_hours`] =
            'Weekly target hours must be between 1 and 30 hours.';
        } else {
          targetMinutes = Math.round(parsed * 60);
        }
      }

      const rawColor =
        raw.color === undefined || raw.color === null || raw.color === ''
          ? 'teal'
          : String(raw.color).trim().toLowerCase();
      const color = SUBJECT_COLOR_HEX_MAP[rawColor]
        ? rawColor
        : HEX_TO_COLOR_KEY[rawColor] || null;
      if (!color) {
        errors[`subjects[${index}].color`] =
          'Color must be one of teal, navy, amber, green, indigo, or crimson.';
      }

      const rawDesc = raw.description ?? raw.notes;
      const description =
        rawDesc === undefined || rawDesc === null ? null : String(rawDesc).trim() || null;
      if (description && description.length > 240) {
        errors[`subjects[${index}].description`] =
          'Subject description must be 240 characters or fewer.';
      }

      normalizedSubjects.push({
        name,
        code,
        difficulty: difficulty || 'standard',
        target_minutes: targetMinutes,
        color: color || 'teal',
        description,
      });
    });

    return {
      errors,
      value: {
        subjects: normalizedSubjects,
      },
    };
  },
};

/**
 * Step 3: Study Goals & Preferences Validation (`PUT /api/v1/onboarding/goals`)
 */
export const studyGoalsSchema = {
  body(input = {}) {
    if (!isPlainObject(input)) {
      return { errors: { body: 'Request body must be a valid JSON object.' } };
    }

    const errors = {};

    const rawCapMinutes =
      input.daily_study_goal_minutes ??
      input.dailyStudyGoalMinutes ??
      input.daily_capacity_minutes ??
      input.dailyCapacityMinutes;
    const rawCapHours = input.daily_capacity_hours ?? input.dailyCapacityHours;

    let dailyStudyGoalMinutes = null;
    if (rawCapMinutes !== undefined && rawCapMinutes !== null && rawCapMinutes !== '') {
      const mins = Number(rawCapMinutes);
      if (!Number.isFinite(mins) || !Number.isInteger(mins) || mins < 30 || mins > 720) {
        errors.daily_study_goal_minutes =
          'Daily study goal must be between 30 and 720 minutes (0.5 to 12 hours).';
      } else if (mins % 30 !== 0) {
        errors.daily_study_goal_minutes =
          'Daily study goal must be in 30-minute (0.5-hour) increments.';
      } else {
        dailyStudyGoalMinutes = mins;
      }
    } else if (rawCapHours !== undefined && rawCapHours !== null && rawCapHours !== '') {
      const hrs = Number(rawCapHours);
      if (!Number.isFinite(hrs) || hrs < 0.5 || hrs > 12) {
        errors.daily_capacity_hours = 'Daily study capacity must be between 0.5 and 12 hours.';
      } else if (Math.abs(hrs * 2 - Math.round(hrs * 2)) > 0.001) {
        errors.daily_capacity_hours =
          'Daily study capacity must be in 0.5-hour increments (e.g., 3.5 or 4.0).';
      } else {
        dailyStudyGoalMinutes = Math.round(hrs * 60);
      }
    } else {
      errors.daily_study_goal_minutes =
        'Provide a daily study goal (daily_study_goal_minutes or daily_capacity_hours).';
    }

    const rawWeeklyHours =
      input.weekly_study_goal_hours ?? input.weeklyStudyGoalHours ?? input.weeklyGoalHours;
    let weeklyStudyGoalHours = null;
    if (rawWeeklyHours !== undefined && rawWeeklyHours !== null && rawWeeklyHours !== '') {
      const weekly = Number(rawWeeklyHours);
      if (!Number.isFinite(weekly) || weekly < 1 || weekly > 84) {
        errors.weekly_study_goal_hours = 'Weekly study goal must be between 1 and 84 hours.';
      } else {
        weeklyStudyGoalHours = Math.round(weekly);
      }
    }

    const rawSessionMinutes =
      input.preferred_session_minutes ??
      input.preferredSessionMinutes ??
      input.preferred_duration_minutes ??
      input.preferredDurationMinutes;

    let preferredSessionMinutes = null;
    if (rawSessionMinutes === undefined || rawSessionMinutes === null || rawSessionMinutes === '') {
      errors.preferred_session_minutes =
        'Select a preferred study session length (25, 45, 60, 90, or 120 minutes).';
    } else {
      const duration = Number(rawSessionMinutes);
      if (!ALLOWED_SESSION_DURATIONS.has(duration)) {
        errors.preferred_session_minutes =
          'Preferred session length must be one of 25, 45, 60, 90, or 120 minutes.';
      } else if (dailyStudyGoalMinutes !== null && duration > dailyStudyGoalMinutes) {
        errors.preferred_session_minutes =
          'Preferred session length cannot exceed your daily study capacity.';
      } else {
        preferredSessionMinutes = duration;
      }
    }

    const rawBreakMinutes = input.break_duration_minutes ?? input.breakDurationMinutes;
    let breakDurationMinutes = 10;
    if (rawBreakMinutes !== undefined && rawBreakMinutes !== null && rawBreakMinutes !== '') {
      const brk = Number(rawBreakMinutes);
      if (!ALLOWED_BREAK_DURATIONS.has(brk)) {
        errors.break_duration_minutes =
          'Break duration must be one of 5, 10, 15, or 20 minutes.';
      } else {
        breakDurationMinutes = brk;
      }
    }

    const rawBreakReminders = input.break_reminders_enabled ?? input.breakRemindersEnabled;
    let breakRemindersEnabled = true;
    if (rawBreakReminders !== undefined && rawBreakReminders !== null) {
      if (typeof rawBreakReminders !== 'boolean') {
        errors.break_reminders_enabled = 'break_reminders_enabled must be a boolean value.';
      } else {
        breakRemindersEnabled = rawBreakReminders;
      }
    }

    const rawHorizon =
      input.default_horizon_days ??
      input.defaultHorizonDays ??
      input.planning_horizon_days ??
      input.planningHorizonDays;
    let defaultHorizonDays = 14;
    if (rawHorizon !== undefined && rawHorizon !== null && rawHorizon !== '') {
      const horizon = Number(rawHorizon);
      if (!ALLOWED_HORIZONS.has(horizon)) {
        errors.default_horizon_days = 'Planning horizon must be 7, 14, or 30 days.';
      } else {
        defaultHorizonDays = horizon;
      }
    }

    const rawPriority =
      input.scheduling_priority ??
      input.schedulingPriority ??
      input.priority_strategy ??
      input.priorityStrategy;
    let schedulingPriority = 'balanced';
    if (rawPriority !== undefined && rawPriority !== null && rawPriority !== '') {
      const normalizedPriority = String(rawPriority).trim().toLowerCase();
      if (!ALLOWED_PRIORITIES.has(normalizedPriority)) {
        errors.scheduling_priority =
          'Scheduling priority must be exam-first, deadline-first, difficulty-first, or balanced.';
      } else {
        schedulingPriority = normalizedPriority;
      }
    }

    const rawTimezone = input.timezone;
    let timezone = null;
    if (rawTimezone !== undefined && rawTimezone !== null && String(rawTimezone).trim() !== '') {
      const tz = String(rawTimezone).trim();
      if (!isValidTimezone(tz)) {
        errors.timezone = 'Provide a valid IANA timezone (e.g., UTC or America/New_York).';
      } else {
        timezone = tz;
      }
    }

    return {
      errors,
      value: {
        daily_study_goal_minutes: dailyStudyGoalMinutes,
        weekly_study_goal_hours: weeklyStudyGoalHours,
        preferred_session_minutes: preferredSessionMinutes,
        break_duration_minutes: breakDurationMinutes,
        break_reminders_enabled: breakRemindersEnabled,
        default_horizon_days: defaultHorizonDays,
        scheduling_priority: schedulingPriority,
        timezone,
      },
    };
  },
};

/**
 * Step 4: Weekly Availability Validation (`PUT /api/v1/onboarding/availability`)
 * Supports canonical `{ rules, daily_capacities, timezone }` and `{ schedule, timezone }` payloads.
 */
export const onboardingAvailabilitySchema = {
  body(input = {}) {
    if (!isPlainObject(input)) {
      return { errors: { body: 'Request body must be a valid JSON object.' } };
    }

    const errors = {};
    const capacityByWeekday = new Map();
    const rawRules = [];

    if (Array.isArray(input.daily_capacities)) {
      input.daily_capacities.forEach((entry, index) => {
        if (!isPlainObject(entry)) {
          errors[`daily_capacities[${index}]`] = 'Each daily capacity entry must be an object.';
          return;
        }
        const weekday = Number(entry.weekday);
        if (!Number.isInteger(weekday) || weekday < 0 || weekday > 6) {
          errors[`daily_capacities[${index}].weekday`] =
            'Weekday must be an integer between 0 (Sunday) and 6 (Saturday).';
          return;
        }
        const isActive = entry.is_active === undefined ? true : Boolean(entry.is_active);
        const maxMinutes =
          entry.max_study_minutes === undefined || entry.max_study_minutes === null
            ? null
            : Number(entry.max_study_minutes);

        if (isActive && maxMinutes !== null) {
          if (!Number.isFinite(maxMinutes) || maxMinutes < 30 || maxMinutes > 720) {
            errors[`daily_capacities[${index}].max_study_minutes`] =
              'Daily capacity must be between 30 and 720 minutes (0.5 to 12 hours).';
            return;
          }
        }
        capacityByWeekday.set(weekday, {
          is_active: isActive,
          max_study_minutes: isActive && maxMinutes !== null ? Math.round(maxMinutes) : null,
        });
      });
    }

    if (Array.isArray(input.rules)) {
      for (const rule of input.rules) {
        rawRules.push(rule);
      }
    } else if (Array.isArray(input.schedule)) {
      input.schedule.forEach((day, dayIndex) => {
        if (!isPlainObject(day)) {
          errors[`schedule[${dayIndex}]`] = 'Each schedule day must be a JSON object.';
          return;
        }
        const weekday = Number(day.weekday);
        if (!Number.isInteger(weekday) || weekday < 0 || weekday > 6) {
          errors[`schedule[${dayIndex}].weekday`] =
            'Weekday must be an integer between 0 (Sunday) and 6 (Saturday).';
          return;
        }
        if (!day.available) return;

        const capacityHours = Number(day.capacity);
        if (day.capacity !== undefined && day.capacity !== null) {
          if (!Number.isFinite(capacityHours) || capacityHours < 0.5 || capacityHours > 12) {
            errors[`schedule[${dayIndex}].capacity`] =
              'Daily study capacity must be between 0.5 and 12 hours.';
          } else {
            capacityByWeekday.set(weekday, {
              is_active: true,
              max_study_minutes: Math.round(capacityHours * 60),
            });
          }
        }

        const windows = Array.isArray(day.windows) ? day.windows : [];
        if (windows.length === 0) {
          errors[`schedule[${dayIndex}].windows`] =
            'Each available day must include at least one time window.';
          return;
        }

        for (const win of windows) {
          rawRules.push({
            weekday,
            start_time: win?.start ?? win?.start_time,
            end_time: win?.end ?? win?.end_time,
            max_study_minutes: capacityByWeekday.get(weekday)?.max_study_minutes ?? null,
            is_active: true,
          });
        }
      });
    } else {
      errors.rules = 'Provide a non-empty rules array or weekly schedule.';
    }

    if (rawRules.length > MAX_AVAILABILITY_RULES) {
      errors.rules = `A maximum of ${MAX_AVAILABILITY_RULES} availability windows can be saved.`;
    }

    const normalizedRules = [];
    const intervalsByWeekday = new Map();

    rawRules.forEach((rule, index) => {
      if (!isPlainObject(rule)) {
        errors[`rules[${index}]`] = 'Each availability rule must be a JSON object.';
        return;
      }

      if (rule.is_active === false) {
        return;
      }

      const weekday = Number(rule.weekday);
      if (!Number.isInteger(weekday) || weekday < 0 || weekday > 6) {
        errors[`rules[${index}].weekday`] =
          'Weekday must be an integer between 0 (Sunday) and 6 (Saturday).';
        return;
      }

      const startStr = String(rule.start_time ?? rule.start ?? '').trim();
      const endStr = String(rule.end_time ?? rule.end ?? '').trim();
      const startMins = parseTimeToMinutes(startStr);
      const endMins = parseTimeToMinutes(endStr);

      if (Number.isNaN(startMins)) {
        errors[`rules[${index}].start_time`] =
          'Start time must be a valid 24-hour time in HH:MM or HH:MM:00 format.';
      }
      if (Number.isNaN(endMins)) {
        errors[`rules[${index}].end_time`] =
          'End time must be a valid 24-hour time in HH:MM or HH:MM:00 format.';
      }
      if (!Number.isNaN(startMins) && !Number.isNaN(endMins) && endMins <= startMins) {
        errors[`rules[${index}].end_time`] = 'End time must be strictly after start time.';
      }

      let maxStudyMinutes =
        rule.max_study_minutes !== undefined && rule.max_study_minutes !== null
          ? Number(rule.max_study_minutes)
          : capacityByWeekday.get(weekday)?.max_study_minutes ?? null;

      if (maxStudyMinutes !== null) {
        if (!Number.isFinite(maxStudyMinutes) || maxStudyMinutes < 30 || maxStudyMinutes > 720) {
          errors[`rules[${index}].max_study_minutes`] =
            'max_study_minutes must be between 30 and 720 minutes.';
          maxStudyMinutes = null;
        } else {
          maxStudyMinutes = Math.round(maxStudyMinutes);
        }
      }

      if (!Number.isNaN(startMins) && !Number.isNaN(endMins) && endMins > startMins) {
        if (!intervalsByWeekday.has(weekday)) {
          intervalsByWeekday.set(weekday, []);
        }
        intervalsByWeekday.get(weekday).push({
          index,
          startMins,
          endMins,
        });

        normalizedRules.push({
          weekday,
          start_time: formatMinutesToSqlTime(startMins),
          end_time: formatMinutesToSqlTime(endMins),
          max_study_minutes: maxStudyMinutes,
          is_active: true,
        });
      }
    });

    // Pairwise overlap detection per weekday (adjacent windows where a.end === b.start are allowed)
    for (const [weekday, intervals] of intervalsByWeekday.entries()) {
      intervals.sort((a, b) => a.startMins - b.startMins || a.endMins - b.endMins);
      for (let i = 1; i < intervals.length; i += 1) {
        const prev = intervals[i - 1];
        const curr = intervals[i];
        if (curr.startMins < prev.endMins) {
          errors[`rules[${curr.index}]`] =
            `Availability window on weekday ${weekday} overlaps with another window on the same day.`;
        }
      }
    }

    if (normalizedRules.length === 0 && Object.keys(errors).length === 0) {
      errors.rules = 'Add at least one active weekly availability window (SRS BR-05).';
    }

    const rawTimezone = input.timezone;
    let timezone = null;
    if (rawTimezone !== undefined && rawTimezone !== null && String(rawTimezone).trim() !== '') {
      const tz = String(rawTimezone).trim();
      if (!isValidTimezone(tz)) {
        errors.timezone = 'Provide a valid IANA timezone (e.g., UTC or America/New_York).';
      } else {
        timezone = tz;
      }
    }

    // Sort canonically by weekday then start_time
    normalizedRules.sort(
      (a, b) => a.weekday - b.weekday || a.start_time.localeCompare(b.start_time)
    );

    return {
      errors,
      value: {
        rules: normalizedRules,
        timezone,
      },
    };
  },
};

/**
 * Step 5: Complete Onboarding Validation (`POST /api/v1/onboarding/complete`)
 */
export const completeOnboardingSchema = {
  body(input = {}) {
    if (input === undefined || input === null) {
      return { errors: {}, value: { notification_preferences: null } };
    }

    if (!isPlainObject(input)) {
      return { errors: { body: 'Request body must be a valid JSON object.' } };
    }

    const errors = {};
    const rawPrefs = input.notification_preferences ?? input.notificationPreferences;

    if (rawPrefs === undefined || rawPrefs === null) {
      return {
        errors: {},
        value: {
          notification_preferences: null,
        },
      };
    }

    if (!isPlainObject(rawPrefs)) {
      return {
        errors: {
          notification_preferences: 'notification_preferences must be a plain key/value object.',
        },
      };
    }

    const entries = Object.entries(rawPrefs);
    if (entries.length > 20) {
      return {
        errors: {
          notification_preferences: 'notification_preferences contains too many keys.',
        },
      };
    }

    const normalized = {};
    for (const [key, val] of entries) {
      const canonicalKey = NOTIFICATION_KEY_ALIASES[key];
      if (!canonicalKey) {
        errors[`notification_preferences.${key}`] =
          `Unsupported notification preference key "${key}".`;
        continue;
      }
      if (typeof val !== 'boolean') {
        errors[`notification_preferences.${key}`] =
          `Notification preference "${key}" must be a boolean value.`;
        continue;
      }
      normalized[canonicalKey] = val;
    }

    return {
      errors,
      value: {
        notification_preferences: Object.keys(normalized).length > 0 ? normalized : null,
      },
    };
  },
};

export default {
  ONBOARDING_STEP_KEYS,
  VALID_EDUCATION_LEVELS,
  VALID_SEMESTERS,
  ALLOWED_SESSION_DURATIONS,
  ALLOWED_BREAK_DURATIONS,
  ALLOWED_HORIZONS,
  ALLOWED_PRIORITIES,
  SUBJECT_COLOR_HEX_MAP,
  isValidTimezone,
  parseTimeToMinutes,
  formatMinutesToSqlTime,
  academicProfileSchema,
  onboardingSubjectsSchema,
  studyGoalsSchema,
  onboardingAvailabilitySchema,
  completeOnboardingSchema,
};
