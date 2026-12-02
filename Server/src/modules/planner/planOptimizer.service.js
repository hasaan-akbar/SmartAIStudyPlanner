import { hasTimeOverlap, isPastDate } from '../../utils/dateUtils.js';
import { ApiError } from '../../utils/ApiError.js';

/**
 * Deterministic scheduling validator and workload optimizer (FR-PLAN-02, BR-04, BR-05, BR-06).
 * Runs both before AI generation (capacity/priority scoring) and after AI generation
 * (conflict, past-date, availability, and ownership validation).
 */
export const planOptimizerService = {
  /**
   * Checks a proposed list of sessions for internal overlaps and past-date violations.
   * @param {Array<{ starts_at: string, ends_at: string }>} sessions
   * @param {Date} [now]
   * @returns {{ valid: boolean, conflicts: Array<Record<string, unknown>>, pastDates: number[] }}
   */
  validateDeterministicRules(sessions = [], now = new Date()) {
    const conflicts = [];
    const pastDates = [];

    for (let i = 0; i < sessions.length; i += 1) {
      if (isPastDate(sessions[i]?.starts_at, now)) {
        pastDates.push(i);
      }
      for (let j = i + 1; j < sessions.length; j += 1) {
        if (
          hasTimeOverlap(
            sessions[i]?.starts_at,
            sessions[i]?.ends_at,
            sessions[j]?.starts_at,
            sessions[j]?.ends_at
          )
        ) {
          conflicts.push({ firstIndex: i, secondIndex: j });
        }
      }
    }

    return {
      valid: conflicts.length === 0 && pastDates.length === 0,
      conflicts,
      pastDates,
    };
  },

  async optimizeSchedule(_userId, _candidatePlan) {
    // TODO(phase-planner): Rebalance sessions against exam proximity, task priority, and daily caps.
    throw ApiError.notImplemented('planOptimizerService.optimizeSchedule is awaiting implementation.');
  },
};

export default planOptimizerService;
