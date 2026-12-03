import { ERROR_CODES } from '../../constants/errorCodes.js';
import { withTransaction } from '../../database/connection.js';
import { ApiError } from '../../utils/ApiError.js';
import { addMinutes, parseUtcDate } from '../../utils/dateUtils.js';
import { sessionRepository as defaultSessionRepository } from './session.repository.js';

const MAX_SESSION_DURATION_SECONDS = 24 * 60 * 60; // 24 hours hard ceiling
const FUTURE_CLOCK_SKEW_TOLERANCE_MS = 60_000; // 60 seconds clock skew tolerance

const ALLOWED_TRANSITIONS = Object.freeze({
  scheduled: new Set(['in_progress', 'completed', 'skipped']),
  in_progress: new Set(['paused', 'completed', 'skipped']),
  paused: new Set(['in_progress', 'completed', 'skipped']),
  completed: new Set([]),
  skipped: new Set([]),
});

function toIsoTimestamp(value) {
  if (!value) return null;
  if (value instanceof Date) return value.toISOString();
  const parsed = new Date(value);
  return Number.isNaN(parsed.getTime()) ? String(value) : parsed.toISOString();
}

/**
 * Computes authoritative elapsed focus seconds strictly from server timestamps.
 */
export function computeServerElapsedSeconds(row, now = new Date()) {
  const baseSeconds = Math.max(0, Math.floor(Number(row?.accumulated_seconds || 0)));
  if (String(row?.status || '').toLowerCase() !== 'in_progress' || !row?.segment_started_at) {
    return Math.min(MAX_SESSION_DURATION_SECONDS, baseSeconds);
  }
  const segStart = parseUtcDate(row.segment_started_at);
  const nowDate = parseUtcDate(now) || new Date();
  if (!segStart) {
    return Math.min(MAX_SESSION_DURATION_SECONDS, baseSeconds);
  }
  const liveDelta = Math.max(0, Math.floor((nowDate.getTime() - segStart.getTime()) / 1000));
  return Math.min(MAX_SESSION_DURATION_SECONDS, baseSeconds + liveDelta);
}

/**
 * Normalizes a persisted `study_sessions` row into the canonical API DTO consumed by
 * `Client/src/features/sessions/services/sessionsService.js` and Screen 31 (`useFocusSession`).
 */
export function formatSessionRow(row, now = new Date(), extra = {}) {
  if (!row) return null;
  const elapsedSeconds = computeServerElapsedSeconds(row, now);
  const plannedMinutes = Number(row.planned_minutes || 60);
  const actualMinutes =
    row.actual_minutes !== null && row.actual_minutes !== undefined
      ? Number(row.actual_minutes)
      : row.status === 'in_progress' || row.status === 'paused'
        ? Math.floor(elapsedSeconds / 60)
        : 0;

  return {
    id: row.id,
    plan_id: row.plan_id ?? null,
    subject_id: row.subject_id ?? null,
    task_id: row.task_id ?? null,
    subject_code: row.subject_code || '',
    subject_name: row.subject_name || '',
    subject_color: row.subject_color || '',
    task_title: row.task_title || '',
    title: row.title || 'Focus Study Session',
    starts_at: toIsoTimestamp(row.starts_at),
    ends_at: toIsoTimestamp(row.ends_at),
    planned_minutes: plannedMinutes,
    actual_minutes: actualMinutes,
    actual_started_at: toIsoTimestamp(row.actual_started_at),
    actual_ended_at: toIsoTimestamp(row.actual_ended_at),
    segment_started_at: toIsoTimestamp(row.segment_started_at),
    accumulated_seconds: Math.max(0, Math.floor(Number(row.accumulated_seconds || 0))),
    elapsed_seconds: elapsedSeconds,
    remaining_seconds: Math.max(0, plannedMinutes * 60 - elapsedSeconds),
    status: String(row.status || 'scheduled').toLowerCase(),
    notes: row.notes ?? '',
    created_at: toIsoTimestamp(row.created_at),
    updated_at: toIsoTimestamp(row.updated_at),
    ...extra,
  };
}

function appendNote(existingNotes, nextNotes, reason = null) {
  if (nextNotes !== undefined) {
    return nextNotes;
  }
  if (!reason) {
    return existingNotes ?? null;
  }
  const base = String(existingNotes || '').trim();
  const suffix = `[Interrupted] ${reason}`;
  const combined = base ? `${base}\n${suffix}` : suffix;
  return combined.slice(0, 1000);
}

/**
 * Validates linked subject / task / plan ownership strictly for `userId` (BR-01).
 */
async function verifyOwnedAssociations(repository, userId, { subject_id, task_id, plan_id }, connection) {
  let resolvedSubjectId = subject_id ?? null;

  if (resolvedSubjectId !== null) {
    const subject = await repository.findOwnedSubject(resolvedSubjectId, userId, connection);
    if (!subject) {
      throw ApiError.notFound(
        'The selected subject could not be found on your account.',
        ERROR_CODES.SUBJECT_NOT_FOUND
      );
    }
  }

  if (task_id !== null && task_id !== undefined) {
    const task = await repository.findOwnedTask(task_id, userId, connection);
    if (!task) {
      throw ApiError.notFound(
        'The selected task could not be found on your account.',
        ERROR_CODES.TASK_NOT_FOUND
      );
    }
    if (resolvedSubjectId === null && task.subject_id !== null && task.subject_id !== undefined) {
      resolvedSubjectId = Number(task.subject_id);
    }
  }

  if (plan_id !== null && plan_id !== undefined) {
    const plan = await repository.findOwnedPlan(plan_id, userId, connection);
    if (!plan) {
      throw ApiError.notFound(
        'The referenced study plan could not be found on your account.',
        ERROR_CODES.PLAN_NOT_FOUND
      );
    }
  }

  return resolvedSubjectId;
}

/**
 * Computes and validates authoritative duration for an ad-hoc / offline-completed session
 * from `[startsAt, endsAt]` timestamps without blindly trusting client-submitted duration.
 */
function calculateAndValidateTimestampDuration({ startsAt, endsAt, clientMinutes, clientSeconds, now }) {
  const startDate = parseUtcDate(startsAt);
  const endDate = parseUtcDate(endsAt);
  const nowDate = parseUtcDate(now) || new Date();

  if (!startDate || !endDate || endDate.getTime() <= startDate.getTime()) {
    throw ApiError.badRequest(
      'Session ends_at must be strictly after starts_at.',
      { ends_at: 'ends_at must be strictly after starts_at.' },
      ERROR_CODES.VALIDATION_ERROR
    );
  }

  if (endDate.getTime() > nowDate.getTime() + FUTURE_CLOCK_SKEW_TOLERANCE_MS) {
    throw ApiError.badRequest(
      'Completed session end timestamp cannot be in the future.',
      { ends_at: 'Completed session ends_at cannot be in the future.' },
      ERROR_CODES.VALIDATION_ERROR
    );
  }

  const wallSpanSeconds = Math.floor((endDate.getTime() - startDate.getTime()) / 1000);
  if (wallSpanSeconds > MAX_SESSION_DURATION_SECONDS) {
    throw ApiError.badRequest(
      'Session duration between starts_at and ends_at cannot exceed 24 hours.',
      { ends_at: 'Session span exceeds the 24-hour maximum.' },
      ERROR_CODES.VALIDATION_ERROR
    );
  }

  if (clientSeconds !== undefined && clientSeconds !== null) {
    if (clientSeconds > wallSpanSeconds + 60) {
      throw ApiError.badRequest(
        'Submitted session duration exceeds the elapsed wall-clock window between starts_at and ends_at.',
        {
          actual_seconds: `Submitted ${clientSeconds}s exceeds elapsed timestamp window (${wallSpanSeconds}s).`,
        },
        ERROR_CODES.VALIDATION_ERROR
      );
    }
  }

  const maxAllowedMinutes = Math.max(1, Math.ceil(wallSpanSeconds / 60));
  if (clientMinutes !== undefined && clientMinutes !== null) {
    if (clientMinutes > maxAllowedMinutes + 1) {
      throw ApiError.badRequest(
        'Submitted actual_minutes exceeds the elapsed wall-clock window between starts_at and ends_at.',
        {
          actual_minutes: `Submitted ${clientMinutes} min exceeds elapsed timestamp window (${maxAllowedMinutes} min).`,
        },
        ERROR_CODES.VALIDATION_ERROR
      );
    }
  }

  let validatedSeconds = wallSpanSeconds;
  if (clientSeconds !== undefined && clientSeconds !== null) {
    validatedSeconds = Math.min(wallSpanSeconds, Math.max(0, Math.floor(clientSeconds)));
  } else if (clientMinutes !== undefined && clientMinutes !== null) {
    validatedSeconds = Math.min(wallSpanSeconds, Math.max(0, Math.round(clientMinutes) * 60));
  }

  const validatedMinutes =
    validatedSeconds > 0 ? Math.max(1, Math.round(validatedSeconds / 60)) : 0;

  return {
    accumulatedSeconds: validatedSeconds,
    actualMinutes: validatedMinutes,
  };
}

/**
 * Factory creating the Focus Study Session domain service (FR-SESSION-01..02, BR-01, BR-04, BR-08).
 *
 * Guarantees:
 * - Server-authoritative timestamp tracking and duration calculation.
 * - Strict session state machine preventing invalid transitions.
 * - Single concurrent `in_progress` focus session per user + safe duplicate start / idempotent retries.
 * - Strict `user_id` ownership verification on sessions and linked subjects, tasks, and plans.
 */
export function createSessionService({
  repository = defaultSessionRepository,
  transactionRunner = withTransaction,
  nowProvider = () => new Date(),
} = {}) {
  return {
    repository,

    /**
     * GET /api/v1/sessions
     */
    async listSessions(userId, filters = {}) {
      const now = nowProvider();
      const { rows, total } = await repository.findInRangeForUser(userId, filters);
      const page = Math.max(1, Number(filters.page) || 1);
      const limit = Math.min(200, Math.max(1, Number(filters.limit) || 100));

      return {
        sessions: rows.map((row) => formatSessionRow(row, now)),
        pagination: {
          page,
          limit,
          total,
          totalPages: Math.max(1, Math.ceil(total / limit)),
        },
      };
    },

    /**
     * GET /api/v1/sessions/active
     * Returns the user's currently active (`in_progress`) or paused (`paused`) focus session
     * with live server-computed elapsed/remaining timers, or `{ session: null }`.
     */
    async getActiveSession(userId) {
      const now = nowProvider();
      const active = await repository.findActiveOrPausedForUser(userId);
      return {
        session: active ? formatSessionRow(active, now) : null,
      };
    },

    /**
     * GET /api/v1/sessions/:id
     */
    async getSessionById(userId, sessionId) {
      const now = nowProvider();
      const session = await repository.findByIdForUser(Number(sessionId), userId);
      if (!session) {
        throw ApiError.notFound(
          'The requested study session could not be found.',
          ERROR_CODES.SESSION_NOT_FOUND
        );
      }
      return formatSessionRow(session, now);
    },

    /**
     * POST /api/v1/sessions/start
     * Starts a new ad-hoc focus session immediately in `in_progress` state with server-recorded
     * `actual_started_at` and `segment_started_at`. Safely deduplicates retried start requests
     * via `X-Idempotency-Key` / `Idempotency-Key` and prevents concurrent active sessions.
     */
    async startAdhocFocusSession(userId, payload = {}) {
      const now = nowProvider();
      const idempotencyKey = payload.idempotency_key || null;

      return transactionRunner(async (connection) => {
        if (idempotencyKey) {
          const existingByKey = await repository.findByIdempotencyKeyForUser(
            userId,
            idempotencyKey,
            connection
          );
          if (existingByKey) {
            return formatSessionRow(existingByKey, now, {
              idempotent_replay: true,
              duplicate_start: true,
            });
          }
        }

        const currentActive = await repository.findActiveOrPausedForUser(
          userId,
          { activeOnly: true },
          connection
        );
        if (currentActive) {
          throw ApiError.conflict(
            'You already have an active focus study session in progress. Pause, complete, or cancel it before starting another.',
            ERROR_CODES.SESSION_CONFLICT,
            { active_session_id: currentActive.id }
          );
        }

        const resolvedSubjectId = await verifyOwnedAssociations(
          repository,
          userId,
          {
            subject_id: payload.subject_id,
            task_id: payload.task_id,
            plan_id: payload.plan_id,
          },
          connection
        );

        const plannedMinutes = Number(payload.planned_minutes || 45);
        const endsAt = addMinutes(now, plannedMinutes);

        const created = await repository.createForUser(
          userId,
          {
            plan_id: payload.plan_id ?? null,
            subject_id: resolvedSubjectId,
            task_id: payload.task_id ?? null,
            title: payload.title || 'Focus Study Session',
            starts_at: now,
            ends_at: endsAt,
            planned_minutes: plannedMinutes,
            actual_minutes: 0,
            actual_started_at: now,
            actual_ended_at: null,
            segment_started_at: now,
            accumulated_seconds: 0,
            idempotency_key: idempotencyKey,
            status: 'in_progress',
            notes: payload.notes ?? null,
          },
          connection
        );

        return formatSessionRow(created, now, { idempotent_replay: false });
      });
    },

    /**
     * POST /api/v1/sessions
     * Creates a scheduled, in-progress, or ad-hoc completed focus session (matching
     * `sessionsService.createFocusSession` in Screen 31), enforcing ownership, overlap checks,
     * server-verified timestamp duration calculations, and idempotency key deduplication.
     */
    async createSession(userId, payload = {}) {
      const now = nowProvider();
      const idempotencyKey = payload.idempotency_key || null;

      return transactionRunner(async (connection) => {
        if (idempotencyKey) {
          const existingByKey = await repository.findByIdempotencyKeyForUser(
            userId,
            idempotencyKey,
            connection
          );
          if (existingByKey) {
            return formatSessionRow(existingByKey, now, { idempotent_replay: true });
          }
        }

        const status = payload.status || 'scheduled';
        if (status === 'in_progress') {
          const currentActive = await repository.findActiveOrPausedForUser(
            userId,
            { activeOnly: true },
            connection
          );
          if (currentActive) {
            throw ApiError.conflict(
              'You already have an active focus session in progress.',
              ERROR_CODES.SESSION_CONFLICT,
              { active_session_id: currentActive.id }
            );
          }
        }

        const resolvedSubjectId = await verifyOwnedAssociations(
          repository,
          userId,
          {
            subject_id: payload.subject_id,
            task_id: payload.task_id,
            plan_id: payload.plan_id,
          },
          connection
        );

        let startsAt = payload.starts_at ? parseUtcDate(payload.starts_at) : null;
        let endsAt = payload.ends_at ? parseUtcDate(payload.ends_at) : null;
        let plannedMinutes = payload.planned_minutes ?? null;
        let actualMinutes = null;
        let actualStartedAt = null;
        let actualEndedAt = null;
        let segmentStartedAt = null;
        let accumulatedSeconds = 0;

        if (status === 'in_progress') {
          plannedMinutes = plannedMinutes || 45;
          startsAt = now;
          endsAt = addMinutes(now, plannedMinutes);
          actualMinutes = 0;
          actualStartedAt = now;
          segmentStartedAt = now;
        } else if (status === 'completed') {
          if (!endsAt) {
            endsAt = now;
          }
          if (!startsAt) {
            const fallbackMins = payload.actual_minutes || plannedMinutes || 45;
            startsAt = addMinutes(endsAt, -Math.max(1, fallbackMins));
          }
          const duration = calculateAndValidateTimestampDuration({
            startsAt,
            endsAt,
            clientMinutes: payload.actual_minutes,
            clientSeconds: payload.actual_seconds,
            now,
          });
          actualMinutes = duration.actualMinutes;
          accumulatedSeconds = duration.accumulatedSeconds;
          plannedMinutes = plannedMinutes || Math.max(1, actualMinutes || 45);
          actualStartedAt = startsAt;
          actualEndedAt = endsAt;
        } else {
          // status === 'scheduled'
          const overlap = await repository.findOverlappingForUser(
            userId,
            startsAt,
            endsAt,
            null,
            connection
          );
          if (overlap) {
            throw ApiError.conflict(
              `This study session overlaps existing session "${overlap.title || 'Study Session'}".`,
              ERROR_CODES.SESSION_CONFLICT,
              { conflicting_session_id: overlap.id }
            );
          }
          const spanMins = Math.max(1, Math.round((endsAt.getTime() - startsAt.getTime()) / 60_000));
          plannedMinutes = plannedMinutes || spanMins;
        }

        const created = await repository.createForUser(
          userId,
          {
            plan_id: payload.plan_id ?? null,
            subject_id: resolvedSubjectId,
            task_id: payload.task_id ?? null,
            title: payload.title || 'Focus Study Session',
            starts_at: startsAt,
            ends_at: endsAt,
            planned_minutes: plannedMinutes,
            actual_minutes: actualMinutes,
            actual_started_at: actualStartedAt,
            actual_ended_at: actualEndedAt,
            segment_started_at: segmentStartedAt,
            accumulated_seconds: accumulatedSeconds,
            idempotency_key: idempotencyKey,
            status,
            notes: payload.notes ?? null,
          },
          connection
        );

        return formatSessionRow(created, now, { idempotent_replay: false });
      });
    },

    /**
     * POST /api/v1/sessions/:id/start
     * Starts a `scheduled` session or resumes a `paused` session.
     * Duplicate start on the SAME already-`in_progress` session is idempotent (no timer reset).
     */
    async startSessionById(userId, sessionId, payload = {}) {
      const now = nowProvider();
      return transactionRunner(async (connection) => {
        const session = await repository.findByIdForUser(Number(sessionId), userId, connection);
        if (!session) {
          throw ApiError.notFound(
            'The requested study session could not be found.',
            ERROR_CODES.SESSION_NOT_FOUND
          );
        }

        const currentStatus = String(session.status).toLowerCase();
        if (currentStatus === 'in_progress') {
          return formatSessionRow(session, now, { duplicate_start: true });
        }

        if (!ALLOWED_TRANSITIONS[currentStatus]?.has('in_progress')) {
          throw ApiError.conflict(
            `Cannot start a study session that is already '${currentStatus}'.`,
            ERROR_CODES.SESSION_CONFLICT,
            { current_status: currentStatus, requested_status: 'in_progress', reason: 'INVALID_STATE_TRANSITION' }
          );
        }

        const otherActive = await repository.findActiveOrPausedForUser(
          userId,
          { activeOnly: true },
          connection
        );
        if (otherActive && Number(otherActive.id) !== Number(session.id)) {
          throw ApiError.conflict(
            'Another focus study session is already in progress. Pause or complete it first.',
            ERROR_CODES.SESSION_CONFLICT,
            { active_session_id: otherActive.id }
          );
        }

        const updated = await repository.updateForUser(
          session.id,
          userId,
          {
            status: 'in_progress',
            actual_started_at: session.actual_started_at || now,
            segment_started_at: now,
            notes: payload.notes !== undefined ? payload.notes : session.notes,
          },
          connection
        );

        return formatSessionRow(updated, now, { duplicate_start: false });
      });
    },

    /**
     * POST /api/v1/sessions/:id/pause
     * Pauses an `in_progress` session and banks elapsed focus seconds server-side.
     */
    async pauseSession(userId, sessionId, payload = {}) {
      const now = nowProvider();
      return transactionRunner(async (connection) => {
        const session = await repository.findByIdForUser(Number(sessionId), userId, connection);
        if (!session) {
          throw ApiError.notFound(
            'The requested study session could not be found.',
            ERROR_CODES.SESSION_NOT_FOUND
          );
        }

        const currentStatus = String(session.status).toLowerCase();
        if (currentStatus !== 'in_progress') {
          throw ApiError.conflict(
            `Cannot pause a study session while its status is '${currentStatus}'.`,
            ERROR_CODES.SESSION_CONFLICT,
            { current_status: currentStatus, requested_status: 'paused', reason: 'INVALID_STATE_TRANSITION' }
          );
        }

        const totalSeconds = computeServerElapsedSeconds(session, now);
        const updated = await repository.updateForUser(
          session.id,
          userId,
          {
            status: 'paused',
            accumulated_seconds: totalSeconds,
            segment_started_at: null,
            actual_minutes: Math.floor(totalSeconds / 60),
            notes: appendNote(session.notes, payload.notes, null),
          },
          connection
        );

        return formatSessionRow(updated, now);
      });
    },

    /**
     * POST /api/v1/sessions/:id/interrupt
     * Safely handles an interrupted active focus session: freezes server-calculated elapsed time,
     * appends optional interruption reason, and either keeps the session recoverable (`paused`)
     * or cancels it (`skipped`) when `payload.cancel === true`.
     */
    async interruptSession(userId, sessionId, payload = {}) {
      const now = nowProvider();
      return transactionRunner(async (connection) => {
        const session = await repository.findByIdForUser(Number(sessionId), userId, connection);
        if (!session) {
          throw ApiError.notFound(
            'The requested study session could not be found.',
            ERROR_CODES.SESSION_NOT_FOUND
          );
        }

        const currentStatus = String(session.status).toLowerCase();
        if (currentStatus !== 'in_progress') {
          throw ApiError.conflict(
            `Cannot interrupt a study session while its status is '${currentStatus}'.`,
            ERROR_CODES.SESSION_CONFLICT,
            { current_status: currentStatus, reason: 'INVALID_STATE_TRANSITION' }
          );
        }

        const totalSeconds = computeServerElapsedSeconds(session, now);
        const nextStatus = payload.cancel ? 'skipped' : 'paused';
        const updated = await repository.updateForUser(
          session.id,
          userId,
          {
            status: nextStatus,
            accumulated_seconds: totalSeconds,
            segment_started_at: null,
            actual_ended_at: payload.cancel ? now : null,
            actual_minutes: Math.floor(totalSeconds / 60),
            notes: appendNote(session.notes, payload.notes, payload.reason),
          },
          connection
        );

        return formatSessionRow(updated, now, { interrupted: true });
      });
    },

    /**
     * POST /api/v1/sessions/:id/resume
     * Resumes a `paused` focus session cleanly.
     */
    async resumeSession(userId, sessionId, payload = {}) {
      const now = nowProvider();
      return transactionRunner(async (connection) => {
        const session = await repository.findByIdForUser(Number(sessionId), userId, connection);
        if (!session) {
          throw ApiError.notFound(
            'The requested study session could not be found.',
            ERROR_CODES.SESSION_NOT_FOUND
          );
        }

        const currentStatus = String(session.status).toLowerCase();
        if (currentStatus !== 'paused') {
          throw ApiError.conflict(
            `Only paused study sessions can be resumed (current status: '${currentStatus}').`,
            ERROR_CODES.SESSION_CONFLICT,
            { current_status: currentStatus, requested_status: 'in_progress', reason: 'INVALID_STATE_TRANSITION' }
          );
        }

        const otherActive = await repository.findActiveOrPausedForUser(
          userId,
          { activeOnly: true },
          connection
        );
        if (otherActive && Number(otherActive.id) !== Number(session.id)) {
          throw ApiError.conflict(
            'Another focus study session is already in progress. Pause or complete it first.',
            ERROR_CODES.SESSION_CONFLICT,
            { active_session_id: otherActive.id }
          );
        }

        const updated = await repository.updateForUser(
          session.id,
          userId,
          {
            status: 'in_progress',
            segment_started_at: now,
            notes: payload.notes !== undefined ? payload.notes : session.notes,
          },
          connection
        );

        return formatSessionRow(updated, now);
      });
    },

    /**
     * POST /api/v1/sessions/:id/cancel
     * Cancels/skips a non-terminal session (`scheduled | in_progress | paused` -> `skipped`).
     */
    async cancelSession(userId, sessionId, payload = {}) {
      const now = nowProvider();
      return transactionRunner(async (connection) => {
        const session = await repository.findByIdForUser(Number(sessionId), userId, connection);
        if (!session) {
          throw ApiError.notFound(
            'The requested study session could not be found.',
            ERROR_CODES.SESSION_NOT_FOUND
          );
        }

        const currentStatus = String(session.status).toLowerCase();
        if (!ALLOWED_TRANSITIONS[currentStatus]?.has('skipped')) {
          throw ApiError.conflict(
            `Cannot cancel a study session that is already '${currentStatus}'.`,
            ERROR_CODES.SESSION_CONFLICT,
            { current_status: currentStatus, requested_status: 'skipped', reason: 'INVALID_STATE_TRANSITION' }
          );
        }

        const totalSeconds = computeServerElapsedSeconds(session, now);
        const updated = await repository.updateForUser(
          session.id,
          userId,
          {
            status: 'skipped',
            accumulated_seconds: totalSeconds,
            segment_started_at: null,
            actual_ended_at: now,
            actual_minutes: Math.floor(totalSeconds / 60),
            notes: appendNote(session.notes, payload.notes, payload.reason),
          },
          connection
        );

        return formatSessionRow(updated, now);
      });
    },

    /**
     * POST /api/v1/sessions/:id/complete
     * Atomically completes a study session using authoritative server-side duration calculation
     * (never trusting inflated client durations) and supports idempotent retry keys.
     */
    async completeSession(userId, sessionId, payload = {}) {
      const now = nowProvider();
      const idempotencyKey = payload.idempotency_key || null;

      return transactionRunner(async (connection) => {
        const session = await repository.findByIdForUser(Number(sessionId), userId, connection);
        if (!session) {
          throw ApiError.notFound(
            'The requested study session could not be found.',
            ERROR_CODES.SESSION_NOT_FOUND
          );
        }

        const currentStatus = String(session.status).toLowerCase();
        if (currentStatus === 'completed') {
          if (idempotencyKey && session.idempotency_key === idempotencyKey) {
            return formatSessionRow(session, now, { idempotent_replay: true });
          }
          throw ApiError.conflict(
            'This study session has already been completed.',
            ERROR_CODES.SESSION_CONFLICT,
            { current_status: 'completed', reason: 'INVALID_STATE_TRANSITION' }
          );
        }

        if (!ALLOWED_TRANSITIONS[currentStatus]?.has('completed')) {
          throw ApiError.conflict(
            `Cannot complete a study session whose status is '${currentStatus}'.`,
            ERROR_CODES.SESSION_CONFLICT,
            { current_status: currentStatus, requested_status: 'completed', reason: 'INVALID_STATE_TRANSITION' }
          );
        }

        let finalAccumulatedSeconds;
        let finalActualMinutes;
        let finalStartedAt = session.actual_started_at ? parseUtcDate(session.actual_started_at) : null;
        let finalEndedAt = now;
        let durationSource;

        if (finalStartedAt) {
          // Server-tracked focus session: calculate duration strictly from server timestamps!
          finalAccumulatedSeconds = computeServerElapsedSeconds(session, now);
          finalActualMinutes =
            finalAccumulatedSeconds > 0 ? Math.max(1, Math.round(finalAccumulatedSeconds / 60)) : 0;
          durationSource = 'server_timer';
        } else {
          // Offline / scheduled session completed directly: validate against [starts_at, ends_at] timestamps
          const candidateEnd = payload.ends_at ? parseUtcDate(payload.ends_at) : now;
          const candidateStart = parseUtcDate(session.starts_at) || addMinutes(candidateEnd, -(session.planned_minutes || 45));

          // If scheduled start is in the future relative to completion time, anchor using validated window ending at `now`
          const effectiveEnd = candidateEnd.getTime() <= now.getTime() + FUTURE_CLOCK_SKEW_TOLERANCE_MS
            ? candidateEnd
            : now;
          const effectiveStart =
            candidateStart.getTime() < effectiveEnd.getTime()
              ? candidateStart
              : addMinutes(effectiveEnd, -Math.max(1, Math.min(session.planned_minutes || 45, payload.actual_minutes || 1)));

          const duration = calculateAndValidateTimestampDuration({
            startsAt: effectiveStart,
            endsAt: effectiveEnd,
            clientMinutes: payload.actual_minutes,
            clientSeconds: payload.actual_seconds,
            now,
          });
          finalAccumulatedSeconds = duration.accumulatedSeconds;
          finalActualMinutes = duration.actualMinutes;
          finalStartedAt = effectiveStart;
          finalEndedAt = effectiveEnd;
          durationSource = 'validated_timestamps';
        }

        const updated = await repository.updateForUser(
          session.id,
          userId,
          {
            status: 'completed',
            actual_started_at: finalStartedAt,
            actual_ended_at: finalEndedAt,
            segment_started_at: null,
            accumulated_seconds: finalAccumulatedSeconds,
            actual_minutes: finalActualMinutes,
            idempotency_key: idempotencyKey || session.idempotency_key || null,
            notes: payload.notes !== undefined ? payload.notes : session.notes,
          },
          connection
        );

        return formatSessionRow(updated, now, {
          duration_source: durationSource,
          idempotent_replay: false,
        });
      });
    },

    /**
     * PATCH /api/v1/sessions/:id
     * Supports rescheduling (`scheduled` sessions with overlap check), updating notes/title,
     * and state transitions routed cleanly through the strict state machine.
     */
    async updateSession(userId, sessionId, payload = {}) {
      const numericId = Number(sessionId);

      // Route explicit status transitions through the strict state machine handlers
      if (payload.status === 'in_progress') {
        return this.startSessionById(userId, numericId, { notes: payload.notes });
      }
      if (payload.status === 'paused') {
        return this.pauseSession(userId, numericId, { notes: payload.notes });
      }
      if (payload.status === 'completed') {
        return this.completeSession(userId, numericId, payload);
      }
      if (payload.status === 'skipped') {
        return this.cancelSession(userId, numericId, { notes: payload.notes });
      }

      const now = nowProvider();
      return transactionRunner(async (connection) => {
        const session = await repository.findByIdForUser(numericId, userId, connection);
        if (!session) {
          throw ApiError.notFound(
            'The requested study session could not be found.',
            ERROR_CODES.SESSION_NOT_FOUND
          );
        }

        const currentStatus = String(session.status).toLowerCase();
        if (payload.status === 'scheduled' && currentStatus !== 'scheduled') {
          throw ApiError.conflict(
            `Cannot revert a '${currentStatus}' study session back to 'scheduled'.`,
            ERROR_CODES.SESSION_CONFLICT,
            { current_status: currentStatus, requested_status: 'scheduled', reason: 'INVALID_STATE_TRANSITION' }
          );
        }

        const isRescheduling = payload.starts_at !== undefined || payload.ends_at !== undefined;
        if (isRescheduling && (currentStatus === 'completed' || currentStatus === 'skipped')) {
          throw ApiError.conflict(
            `Cannot reschedule a study session that is already '${currentStatus}'.`,
            ERROR_CODES.SESSION_CONFLICT,
            { current_status: currentStatus, reason: 'INVALID_STATE_TRANSITION' }
          );
        }

        const nextStartsAt = payload.starts_at ? parseUtcDate(payload.starts_at) : parseUtcDate(session.starts_at);
        const nextEndsAt = payload.ends_at ? parseUtcDate(payload.ends_at) : parseUtcDate(session.ends_at);
        if (!nextStartsAt || !nextEndsAt || nextEndsAt.getTime() <= nextStartsAt.getTime()) {
          throw ApiError.badRequest(
            'Session ends_at must be strictly after starts_at.',
            { ends_at: 'ends_at must be strictly after starts_at.' },
            ERROR_CODES.VALIDATION_ERROR
          );
        }

        if (isRescheduling) {
          const overlap = await repository.findOverlappingForUser(
            userId,
            nextStartsAt,
            nextEndsAt,
            numericId,
            connection
          );
          if (overlap) {
            throw ApiError.conflict(
              `Rescheduled time overlaps existing session "${overlap.title || 'Study Session'}".`,
              ERROR_CODES.SESSION_CONFLICT,
              { conflicting_session_id: overlap.id }
            );
          }
        }

        if (payload.subject_id !== undefined || payload.task_id !== undefined) {
          await verifyOwnedAssociations(
            repository,
            userId,
            {
              subject_id: payload.subject_id ?? null,
              task_id: payload.task_id ?? null,
              plan_id: null,
            },
            connection
          );
        }

        const updates = {};
        if (payload.title !== undefined) updates.title = payload.title;
        if (payload.notes !== undefined) updates.notes = payload.notes;
        if (payload.subject_id !== undefined) updates.subject_id = payload.subject_id;
        if (payload.task_id !== undefined) updates.task_id = payload.task_id;
        if (payload.starts_at !== undefined) updates.starts_at = nextStartsAt;
        if (payload.ends_at !== undefined) updates.ends_at = nextEndsAt;
        if (payload.planned_minutes !== undefined) {
          updates.planned_minutes = payload.planned_minutes;
        } else if (isRescheduling) {
          updates.planned_minutes = Math.max(
            1,
            Math.round((nextEndsAt.getTime() - nextStartsAt.getTime()) / 60_000)
          );
        }

        const updated = await repository.updateForUser(numericId, userId, updates, connection);
        return formatSessionRow(updated, now);
      });
    },
  };
}

export const sessionService = createSessionService();

export default sessionService;
