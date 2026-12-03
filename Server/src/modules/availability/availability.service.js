import { ERROR_CODES } from '../../constants/errorCodes.js';
import { withTransaction } from '../../database/connection.js';
import { ApiError } from '../../utils/ApiError.js';
import { availabilityRepository as defaultAvailabilityRepository } from './availability.repository.js';
import { parseTimeToMinutes } from './availability.validation.js';

const WEEKDAY_DISPLAY_ORDER = Object.freeze([1, 2, 3, 4, 5, 6, 0]);
const WEEKDAY_SHORT_LABELS = Object.freeze({
  0: 'Sun',
  1: 'Mon',
  2: 'Tue',
  3: 'Wed',
  4: 'Thu',
  5: 'Fri',
  6: 'Sat',
});

function toIsoTimestamp(value) {
  if (!value) return null;
  if (value instanceof Date) return value.toISOString();
  const parsed = new Date(value);
  return Number.isNaN(parsed.getTime()) ? String(value) : parsed.toISOString();
}

function formatRuleRow(row) {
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

/**
 * Formats an `availability_exceptions` row with both canonical ISO timestamps and
 * frontend `availabilityValidation.js` date/HH:MM fields for seamless hydration.
 */
function formatExceptionRow(row) {
  const startsAtIso = toIsoTimestamp(row.starts_at);
  const endsAtIso = toIsoTimestamp(row.ends_at);
  const startDateObj = startsAtIso ? new Date(startsAtIso) : null;
  const endDateObj = endsAtIso ? new Date(endsAtIso) : null;

  const pad = (n) => String(n).padStart(2, '0');
  const date = startDateObj
    ? `${startDateObj.getUTCFullYear()}-${pad(startDateObj.getUTCMonth() + 1)}-${pad(
        startDateObj.getUTCDate()
      )}`
    : null;
  const startTime = startDateObj
    ? `${pad(startDateObj.getUTCHours())}:${pad(startDateObj.getUTCMinutes())}:00`
    : null;
  const endTime = endDateObj
    ? `${pad(endDateObj.getUTCHours())}:${pad(endDateObj.getUTCMinutes())}:00`
    : null;

  return {
    id: row.id,
    starts_at: startsAtIso,
    ends_at: endsAtIso,
    date,
    exception_date: date,
    start_time: startTime,
    end_time: endTime,
    exception_type: row.exception_type || 'UNAVAILABLE',
    notes: row.notes ?? '',
    reason: row.notes || 'Unavailable period',
    created_at: toIsoTimestamp(row.created_at),
  };
}

function buildDailyCapacities(rules) {
  if (!Array.isArray(rules) || rules.length === 0) {
    return [];
  }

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

    let totalMinutes = 0;
    for (const r of dayRules) {
      const s = parseTimeToMinutes(String(r.start_time));
      const e = parseTimeToMinutes(String(r.end_time));
      if (!Number.isNaN(s) && !Number.isNaN(e) && e > s) {
        totalMinutes += e - s;
      }
    }

    return {
      weekday,
      is_active: true,
      max_study_minutes:
        explicitCap !== null && explicitCap !== undefined ? Number(explicitCap) : totalMinutes,
    };
  });
}

function buildSummary(rules, dailyCapacities) {
  if (!Array.isArray(rules) || rules.length === 0) {
    return {
      activeDays: 0,
      totalRules: 0,
      totalWeeklyCapacityHours: 0,
      totalFreeWindowHours: 0,
      maxDayWindowHours: 0,
      longestSingleBlockHours: 0,
      activeDayLabels: [],
    };
  }

  const dayMinutes = new Map();
  let totalFreeMinutes = 0;
  let longestBlockMinutes = 0;

  for (const rule of rules) {
    const weekday = Number(rule.weekday);
    const s = parseTimeToMinutes(String(rule.start_time));
    const e = parseTimeToMinutes(String(rule.end_time));
    if (!Number.isNaN(s) && !Number.isNaN(e) && e > s) {
      const dur = e - s;
      totalFreeMinutes += dur;
      if (dur > longestBlockMinutes) longestBlockMinutes = dur;
      dayMinutes.set(weekday, (dayMinutes.get(weekday) || 0) + dur);
    }
  }

  let maxDayWindowMinutes = 0;
  for (const mins of dayMinutes.values()) {
    if (mins > maxDayWindowMinutes) maxDayWindowMinutes = mins;
  }

  const totalCapacityMinutes = dailyCapacities
    .filter((d) => d.is_active)
    .reduce((sum, d) => sum + Number(d.max_study_minutes || 0), 0);

  const activeDayLabels = WEEKDAY_DISPLAY_ORDER.filter((d) => dayMinutes.has(d)).map(
    (d) => WEEKDAY_SHORT_LABELS[d]
  );

  return {
    activeDays: dayMinutes.size,
    totalRules: rules.length,
    totalWeeklyCapacityHours: Number((totalCapacityMinutes / 60).toFixed(1)),
    totalFreeWindowHours: Number((totalFreeMinutes / 60).toFixed(1)),
    maxDayWindowHours: Number((maxDayWindowMinutes / 60).toFixed(1)),
    longestSingleBlockHours: Number((longestBlockMinutes / 60).toFixed(1)),
    activeDayLabels,
  };
}

/**
 * Factory creating the Weekly Availability & Exceptions service with injectable dependencies
 * for isolated automated testing while defaulting to live MySQL adapters.
 */
export function createAvailabilityService({
  repository = defaultAvailabilityRepository,
  transactionRunner = withTransaction,
} = {}) {
  return {
    repository,

    /**
     * GET /api/v1/availability/rules
     * Returns recurring weekly availability windows, daily capacities, exceptions,
     * timezone, time_format, and computed summary metrics (handles empty schedules cleanly).
     */
    async getRules(userId) {
      const [meta, ruleRows, exceptionRows] = await Promise.all([
        repository.findUserAvailabilityMeta(userId),
        repository.findRulesByUser(userId),
        repository.findExceptionsByUser(userId),
      ]);

      const rules = ruleRows.map(formatRuleRow);
      const dailyCapacities = buildDailyCapacities(rules);
      const exceptions = exceptionRows.map(formatExceptionRow);

      return {
        rules,
        daily_capacities: dailyCapacities,
        exceptions,
        timezone: meta?.timezone || 'UTC',
        time_format: meta?.time_format === '12h' ? '12h' : '24h',
        summary: buildSummary(rules, dailyCapacities),
      };
    },

    /**
     * PUT /api/v1/availability/rules
     * Atomically replaces recurring weekly availability rules (and optional embedded
     * exceptions, timezone, and time_format) inside a single transaction.
     */
    async saveRules(userId, payload) {
      return transactionRunner(async (connection) => {
        const savedRules = await repository.replaceRulesForUser(userId, payload.rules, connection);

        let savedExceptions;
        if (payload.exceptions !== undefined) {
          savedExceptions = await repository.replaceExceptionsForUser(
            userId,
            payload.exceptions,
            connection
          );
        } else {
          savedExceptions = await repository.findExceptionsByUser(userId, connection);
        }

        if (payload.timezone || payload.time_format) {
          await repository.updateUserAvailabilityMeta(
            userId,
            {
              timezone: payload.timezone || null,
              timeFormat: payload.time_format || null,
            },
            connection
          );
        }

        const meta = await repository.findUserAvailabilityMeta(userId, connection);
        const formattedRules = savedRules.map(formatRuleRow);
        const dailyCapacities = buildDailyCapacities(formattedRules);

        return {
          saved: true,
          rules: formattedRules,
          daily_capacities: dailyCapacities,
          exceptions: savedExceptions.map(formatExceptionRow),
          timezone: meta?.timezone || payload.timezone || 'UTC',
          time_format: meta?.time_format === '12h' ? '12h' : payload.time_format || '24h',
          summary: buildSummary(formattedRules, dailyCapacities),
        };
      });
    },

    /**
     * GET /api/v1/availability/exceptions
     */
    async listExceptions(userId) {
      const rows = await repository.findExceptionsByUser(userId);
      return {
        exceptions: rows.map(formatExceptionRow),
      };
    },

    /**
     * POST /api/v1/availability/exceptions
     * Validates non-overlapping exception intervals for `userId` and persists atomically.
     */
    async createException(userId, payload) {
      return transactionRunner(async (connection) => {
        const overlap = await repository.findOverlappingException(
          userId,
          payload.starts_at,
          payload.ends_at,
          connection
        );
        if (overlap) {
          throw ApiError.conflict(
            'This unavailable period overlaps with an existing scheduled exception.',
            ERROR_CODES.SCHEDULE_CONFLICT
          );
        }

        const created = await repository.createExceptionForUser(userId, payload, connection);
        return formatExceptionRow(created);
      });
    },

    /**
     * DELETE /api/v1/availability/exceptions/:id
     */
    async deleteException(userId, exceptionId) {
      await transactionRunner(async (connection) => {
        const deleted = await repository.deleteExceptionForUser(
          Number(exceptionId),
          userId,
          connection
        );
        if (!deleted) {
          throw ApiError.notFound(
            'The requested availability exception could not be found on your account.',
            ERROR_CODES.RESOURCE_NOT_FOUND
          );
        }
      });
    },
  };
}

export const availabilityService = createAvailabilityService();

export default availabilityService;
