import { ERROR_CODES } from '../../constants/errorCodes.js';
import { withTransaction } from '../../database/connection.js';
import { ApiError } from '../../utils/ApiError.js';
import { isValidIanaTimezone, parseUtcDate } from '../../utils/dateUtils.js';
import { DATE_ONLY_REGEX } from '../../validators/common.validation.js';
import { calendarRepository as defaultCalendarRepository } from './calendar.repository.js';

const MAX_TIMETABLE_RANGE_DAYS = 93;
const DEFAULT_EXAM_DURATION_MINUTES = 90;

function toIsoTimestamp(value) {
  if (!value) return null;
  if (value instanceof Date) return value.toISOString();
  const parsed = new Date(value);
  return Number.isNaN(parsed.getTime()) ? String(value) : parsed.toISOString();
}

/**
 * Extracts calendar parts (`year, month, day, hour, minute, second`) for a UTC instant
 * in any valid IANA timezone using the built-in `Intl.DateTimeFormat` engine.
 */
export function getZonedParts(date, timeZone = 'UTC') {
  const safeTz = isValidIanaTimezone(timeZone) ? timeZone : 'UTC';
  const d = parseUtcDate(date) || new Date();
  const formatter = new Intl.DateTimeFormat('en-CA', {
    timeZone: safeTz,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hourCycle: 'h23',
  });
  const parts = formatter.formatToParts(d);
  const map = {};
  for (const part of parts) {
    if (part.type !== 'literal') {
      map[part.type] = part.value;
    }
  }
  const hour = map.hour === '24' ? '00' : map.hour;
  return {
    year: Number(map.year),
    month: Number(map.month),
    day: Number(map.day),
    hour: Number(hour),
    minute: Number(map.minute),
    second: Number(map.second),
    dateKey: `${map.year}-${map.month}-${map.day}`,
    timeHHMM: `${hour}:${map.minute}`,
  };
}

/**
 * Converts a local calendar wall-clock boundary (`YYYY-MM-DD` start `00:00:00.000` or
 * end `23:59:59.999`) in `timeZone` into its exact UTC `Date` (DST-safe via two-pass refinement).
 */
export function zonedDateBoundaryToUtc(dateStr, boundary = 'start', timeZone = 'UTC') {
  const [y, m, d] = dateStr.split('-').map(Number);
  const h = boundary === 'end' ? 23 : 0;
  const min = boundary === 'end' ? 59 : 0;
  const sec = boundary === 'end' ? 59 : 0;
  const ms = boundary === 'end' ? 999 : 0;

  const targetLocalAsUtcMs = Date.UTC(y, m - 1, d, h, min, sec, ms);
  const safeTz = isValidIanaTimezone(timeZone) ? timeZone : 'UTC';

  // Two-pass fixed-point offset resolution handles DST transitions accurately
  let guessMs = targetLocalAsUtcMs;
  for (let pass = 0; pass < 2; pass += 1) {
    const observed = getZonedParts(new Date(guessMs), safeTz);
    const observedAsUtcMs = Date.UTC(
      observed.year,
      observed.month - 1,
      observed.day,
      observed.hour,
      observed.minute,
      observed.second,
      ms
    );
    const offsetMs = observedAsUtcMs - guessMs;
    guessMs = targetLocalAsUtcMs - offsetMs;
  }

  return new Date(guessMs);
}

/**
 * Resolves `[fromUtc, toUtc]` boundaries from optional `from`/`to` inputs in `timeZone`.
 * Defaults to the current Monday–Sunday week in `timeZone` when omitted.
 */
export function resolveTimetableRange({ from = null, to = null, timeZone = 'UTC', now = new Date() }) {
  const safeTz = isValidIanaTimezone(timeZone) ? timeZone : 'UTC';
  let fromUtc;
  let toUtc;

  if (!from && !to) {
    const todayParts = getZonedParts(now, safeTz);
    const todayNoonUtc = new Date(Date.UTC(todayParts.year, todayParts.month - 1, todayParts.day, 12, 0, 0));
    const dayOfWeek = todayNoonUtc.getUTCDay();
    const diffToMonday = dayOfWeek === 0 ? -6 : 1 - dayOfWeek;
    const monday = new Date(todayNoonUtc.getTime() + diffToMonday * 86_400_000);
    const sunday = new Date(monday.getTime() + 6 * 86_400_000);
    const pad = (n) => String(n).padStart(2, '0');
    const monStr = `${monday.getUTCFullYear()}-${pad(monday.getUTCMonth() + 1)}-${pad(monday.getUTCDate())}`;
    const sunStr = `${sunday.getUTCFullYear()}-${pad(sunday.getUTCMonth() + 1)}-${pad(sunday.getUTCDate())}`;
    fromUtc = zonedDateBoundaryToUtc(monStr, 'start', safeTz);
    toUtc = zonedDateBoundaryToUtc(sunStr, 'end', safeTz);
  } else {
    if (from) {
      fromUtc = DATE_ONLY_REGEX.test(from)
        ? zonedDateBoundaryToUtc(from, 'start', safeTz)
        : parseUtcDate(from);
    }
    if (to) {
      toUtc = DATE_ONLY_REGEX.test(to)
        ? zonedDateBoundaryToUtc(to, 'end', safeTz)
        : parseUtcDate(to);
    }
    if (fromUtc && !toUtc) {
      toUtc = new Date(fromUtc.getTime() + 7 * 86_400_000 - 1);
    } else if (!fromUtc && toUtc) {
      fromUtc = new Date(toUtc.getTime() - 7 * 86_400_000 + 1);
    }
  }

  if (!fromUtc || !toUtc || toUtc.getTime() < fromUtc.getTime()) {
    throw ApiError.badRequest(
      'End date (to) must be on or after start date (from).',
      { to: 'to must be on or after from.' },
      ERROR_CODES.VALIDATION_ERROR
    );
  }

  const spanDays = (toUtc.getTime() - fromUtc.getTime()) / 86_400_000;
  if (spanDays > MAX_TIMETABLE_RANGE_DAYS) {
    throw ApiError.badRequest(
      `Calendar date range cannot exceed ${MAX_TIMETABLE_RANGE_DAYS} days.`,
      { to: `Date range exceeds maximum window of ${MAX_TIMETABLE_RANGE_DAYS} days.` },
      ERROR_CODES.VALIDATION_ERROR
    );
  }

  return {
    fromUtc,
    toUtc,
    timezone: safeTz,
  };
}

function buildLocalProjection(startsAt, endsAt, timeZone) {
  const startParts = getZonedParts(startsAt, timeZone);
  const endParts = getZonedParts(endsAt || startsAt, timeZone);
  return {
    timezone: timeZone,
    local_date_key: startParts.dateKey,
    local_start_time: startParts.timeHHMM,
    local_end_time: endParts.timeHHMM,
  };
}

/**
 * Formats a standalone editable `calendar_events` record.
 */
function formatStandaloneEvent(row, timeZone) {
  const startsIso = toIsoTimestamp(row.starts_at);
  const endsIso = toIsoTimestamp(row.ends_at);
  const durationMinutes =
    startsIso && endsIso
      ? Math.max(0, Math.round((new Date(endsIso).getTime() - new Date(startsIso).getTime()) / 60_000))
      : 0;

  return {
    id: `event-${row.id}`,
    event_id: row.id,
    source_type: 'calendar_event',
    source_id: row.id,
    kind: String(row.event_type || 'personal').toLowerCase(),
    event_type: String(row.event_type || 'personal').toLowerCase(),
    is_derived: false,
    is_editable: true,
    is_deletable: true,
    is_all_day: durationMinutes === 0,
    canonical_endpoint: `/api/v1/calendar/events/${row.id}`,
    title: row.title,
    starts_at: startsIso,
    ends_at: endsIso,
    duration_minutes: durationMinutes,
    subject_id: null,
    subject_code: '',
    subject_name: '',
    subject_color: '',
    plan_id: null,
    status: 'scheduled',
    notes: row.notes ?? '',
    created_at: toIsoTimestamp(row.created_at),
    updated_at: toIsoTimestamp(row.updated_at),
    ...buildLocalProjection(startsIso, endsIso, timeZone),
  };
}

/**
 * Detects overlapping non-completed timed events on the same local date (BR-04).
 */
function detectTimetableConflicts(events = []) {
  const timed = events
    .filter(
      (ev) =>
        !ev.is_all_day &&
        ev.kind !== 'availability' &&
        ev.status !== 'completed' &&
        ev.status !== 'skipped' &&
        ev.starts_at &&
        ev.ends_at
    )
    .map((ev) => ({
      ev,
      startMs: new Date(ev.starts_at).getTime(),
      endMs: new Date(ev.ends_at).getTime(),
    }))
    .filter((x) => !Number.isNaN(x.startMs) && !Number.isNaN(x.endMs) && x.endMs > x.startMs)
    .sort((a, b) => a.startMs - b.startMs);

  const conflicts = [];
  for (let i = 0; i < timed.length; i += 1) {
    for (let j = i + 1; j < timed.length; j += 1) {
      const a = timed[i];
      const b = timed[j];
      if (b.startMs >= a.endMs) break;
      const overlapMinutes = Math.round((Math.min(a.endMs, b.endMs) - b.startMs) / 60_000);
      if (overlapMinutes > 0) {
        conflicts.push({
          id: `${a.ev.id}__${b.ev.id}`,
          local_date_key: a.ev.local_date_key,
          first_event_id: a.ev.id,
          second_event_id: b.ev.id,
          overlap_minutes: overlapMinutes,
          message: `"${a.ev.title}" overlaps "${b.ev.title}" by ${overlapMinutes} min.`,
        });
      }
    }
  }
  return conflicts;
}

function matchesStatusFilter(event, statusFilter) {
  if (!statusFilter) return true;
  if (statusFilter === 'overdue') {
    return Boolean(event.is_overdue);
  }
  if (statusFilter === 'upcoming') {
    return event.status !== 'completed' && event.status !== 'skipped' && !event.is_past;
  }
  if (statusFilter === 'past') {
    return Boolean(event.is_past);
  }
  return String(event.status || '').toLowerCase() === statusFilter;
}

/**
 * Factory creating the Calendar & Timetable Aggregation + Standalone Events service (SRS §9, BR-01, BR-04).
 *
 * Guarantees:
 * - Aggregates canonical sources (`study_sessions`, `tasks`, `exams`, `availability`, `calendar_events`)
 *   without duplicating tasks, exams, or sessions into `calendar_events`.
 * - Clearly distinguishes read-only derived items (`is_derived: true, is_editable: false`) from
 *   independently editable standalone calendar events (`is_derived: false, is_editable: true`).
 * - Handles IANA timezone range conversion and local-date projection consistently.
 */
export function createCalendarService({
  repository = defaultCalendarRepository,
  transactionRunner = withTransaction,
  nowProvider = () => new Date(),
} = {}) {
  return {
    repository,

    /**
     * GET /api/v1/calendar
     * Unified, timezone-aware timetable aggregation across canonical user sources.
     */
    async getTimetable(userId, filters = {}) {
      const now = nowProvider();
      const userTimezone = filters.timezone || (await repository.findUserTimezone(userId));
      const { fromUtc, toUtc, timezone } = resolveTimetableRange({
        from: filters.from,
        to: filters.to,
        timeZone: userTimezone,
        now,
      });

      const kindSet = Array.isArray(filters.kinds) && filters.kinds.length > 0 ? new Set(filters.kinds) : null;
      const wantsSessions = !kindSet || kindSet.has('session');
      const wantsTasks = (!kindSet || kindSet.has('task')) && !filters.planId;
      const wantsExams = (!kindSet || kindSet.has('exam')) && !filters.planId;
      const wantsStandalone =
        (!kindSet || kindSet.has('personal') || kindSet.has('reminder')) &&
        !filters.subjectId &&
        !filters.planId;
      const wantsAvailabilityEvents =
        filters.includeAvailability !== false &&
        (!kindSet || kindSet.has('availability')) &&
        !filters.subjectId &&
        !filters.planId;

      const [sessionRows, taskRows, examRows, standaloneRes, availabilityRules, availabilityExceptions] =
        await Promise.all([
          wantsSessions
            ? repository.findStudySessionsInRange(userId, {
                fromUtc,
                toUtc,
                subjectId: filters.subjectId,
                planId: filters.planId,
              })
            : Promise.resolve([]),
          wantsTasks
            ? repository.findTaskDeadlinesInRange(userId, {
                fromUtc,
                toUtc,
                subjectId: filters.subjectId,
              })
            : Promise.resolve([]),
          wantsExams
            ? repository.findExamsInRange(userId, {
                fromUtc,
                toUtc,
                subjectId: filters.subjectId,
              })
            : Promise.resolve([]),
          wantsStandalone
            ? repository.findEventsInRangeForUser(userId, { fromUtc, toUtc, limit: 200 })
            : Promise.resolve({ rows: [], total: 0 }),
          filters.includeAvailability !== false
            ? repository.findAvailabilityRulesForUser(userId)
            : Promise.resolve([]),
          wantsAvailabilityEvents
            ? repository.findAvailabilityExceptionsInRange(userId, { fromUtc, toUtc })
            : Promise.resolve([]),
        ]);

      const nowMs = now.getTime();
      const events = [];

      // 1. Derived read-only study sessions (canonical edits live at /api/v1/sessions/:id)
      for (const s of sessionRows) {
        const startsIso = toIsoTimestamp(s.starts_at);
        const endsIso = toIsoTimestamp(s.ends_at);
        const durationMinutes = Number(s.planned_minutes || 60);
        const isPast = Boolean(endsIso && new Date(endsIso).getTime() < nowMs);
        events.push({
          id: `session-${s.id}`,
          source_type: 'session',
          source_id: s.id,
          kind: 'session',
          is_derived: true,
          is_editable: false,
          is_deletable: false,
          is_all_day: false,
          canonical_endpoint: `/api/v1/sessions/${s.id}`,
          title: s.title || 'Study Session',
          starts_at: startsIso,
          ends_at: endsIso,
          duration_minutes: durationMinutes,
          actual_minutes: s.actual_minutes !== null && s.actual_minutes !== undefined ? Number(s.actual_minutes) : null,
          subject_id: s.subject_id ?? null,
          subject_code: s.subject_code || '',
          subject_name: s.subject_name || '',
          subject_color: s.subject_color || '',
          plan_id: s.plan_id ?? null,
          plan_title: s.plan_title || null,
          plan_generation_source: s.plan_generation_source || null,
          task_id: s.task_id ?? null,
          status: String(s.status || 'scheduled').toLowerCase(),
          is_past: isPast,
          is_overdue: false,
          notes: s.notes ?? '',
          ...buildLocalProjection(startsIso, endsIso, timezone),
        });
      }

      // 2. Derived read-only task deadlines (canonical edits live at /api/v1/tasks/:id)
      for (const t of taskRows) {
        const dueIso = toIsoTimestamp(t.due_at);
        const isCompleted = String(t.status || '').toLowerCase() === 'completed';
        const isPast = Boolean(dueIso && new Date(dueIso).getTime() < nowMs);
        const isOverdue = !isCompleted && isPast;
        events.push({
          id: `task-${t.id}`,
          source_type: 'task',
          source_id: t.id,
          kind: 'task',
          is_derived: true,
          is_editable: false,
          is_deletable: false,
          is_all_day: true,
          canonical_endpoint: `/api/v1/tasks/${t.id}`,
          title: t.title,
          starts_at: dueIso,
          ends_at: dueIso,
          duration_minutes: Number(t.estimated_minutes || 0),
          subject_id: t.subject_id ?? null,
          subject_code: t.subject_code || '',
          subject_name: t.subject_name || '',
          subject_color: t.subject_color || '',
          plan_id: null,
          priority: t.priority || 'medium',
          status: String(t.status || 'pending').toLowerCase(),
          is_past: isPast,
          is_overdue: isOverdue,
          notes: t.description ?? '',
          ...buildLocalProjection(dueIso, dueIso, timezone),
        });
      }

      // 3. Derived read-only examinations (canonical edits live at /api/v1/exams/:id)
      for (const e of examRows) {
        const startsIso = toIsoTimestamp(e.starts_at);
        const endsIso = startsIso
          ? new Date(new Date(startsIso).getTime() + DEFAULT_EXAM_DURATION_MINUTES * 60_000).toISOString()
          : null;
        const isPast = Boolean(startsIso && new Date(startsIso).getTime() < nowMs);
        events.push({
          id: `exam-${e.id}`,
          source_type: 'exam',
          source_id: e.id,
          kind: 'exam',
          is_derived: true,
          is_editable: false,
          is_deletable: false,
          is_all_day: false,
          canonical_endpoint: `/api/v1/exams/${e.id}`,
          title: e.title,
          starts_at: startsIso,
          ends_at: endsIso,
          duration_minutes: DEFAULT_EXAM_DURATION_MINUTES,
          subject_id: e.subject_id ?? null,
          subject_code: e.subject_code || '',
          subject_name: e.subject_name || '',
          subject_color: e.subject_color || '',
          plan_id: null,
          importance: e.importance || 'medium',
          location: e.location || '',
          status: isPast ? 'completed' : 'scheduled',
          is_past: isPast,
          is_overdue: false,
          notes: e.notes ?? '',
          ...buildLocalProjection(startsIso, endsIso, timezone),
        });
      }

      // 4. Derived read-only availability exceptions (canonical edits live at /api/v1/availability/exceptions)
      for (const ex of availabilityExceptions) {
        const startsIso = toIsoTimestamp(ex.starts_at);
        const endsIso = toIsoTimestamp(ex.ends_at);
        const durationMinutes =
          startsIso && endsIso
            ? Math.max(0, Math.round((new Date(endsIso).getTime() - new Date(startsIso).getTime()) / 60_000))
            : 0;
        events.push({
          id: `exception-${ex.id}`,
          source_type: 'availability_exception',
          source_id: ex.id,
          kind: 'availability',
          is_derived: true,
          is_editable: false,
          is_deletable: false,
          is_all_day: false,
          canonical_endpoint: `/api/v1/availability/exceptions/${ex.id}`,
          title: ex.notes || 'Unavailable Period',
          starts_at: startsIso,
          ends_at: endsIso,
          duration_minutes: durationMinutes,
          subject_id: null,
          subject_code: '',
          subject_name: '',
          subject_color: '',
          plan_id: null,
          exception_type: ex.exception_type || 'UNAVAILABLE',
          status: 'scheduled',
          is_past: Boolean(endsIso && new Date(endsIso).getTime() < nowMs),
          is_overdue: false,
          notes: ex.notes ?? '',
          ...buildLocalProjection(startsIso, endsIso, timezone),
        });
      }

      // 5. Independently editable standalone `calendar_events` (personal / reminder only)
      for (const ev of standaloneRes.rows || []) {
        const evKind = String(ev.event_type || 'personal').toLowerCase();
        if (kindSet && !kindSet.has(evKind)) continue;
        const formatted = formatStandaloneEvent(ev, timezone);
        formatted.is_past = Boolean(formatted.ends_at && new Date(formatted.ends_at).getTime() < nowMs);
        formatted.is_overdue = false;
        events.push(formatted);
      }

      // Apply optional status filter & sort chronologically by canonical UTC timestamp
      const filteredEvents = events
        .filter((ev) => matchesStatusFilter(ev, filters.status))
        .sort((a, b) => new Date(a.starts_at).getTime() - new Date(b.starts_at).getTime());

      const conflicts = detectTimetableConflicts(filteredEvents);

      const countsByKind = {
        session: 0,
        exam: 0,
        task: 0,
        availability: 0,
        personal: 0,
        reminder: 0,
      };
      for (const ev of filteredEvents) {
        if (Object.prototype.hasOwnProperty.call(countsByKind, ev.kind)) {
          countsByKind[ev.kind] += 1;
        }
      }

      return {
        range: {
          from: fromUtc.toISOString(),
          to: toUtc.toISOString(),
          timezone,
          local_start_date: getZonedParts(fromUtc, timezone).dateKey,
          local_end_date: getZonedParts(toUtc, timezone).dateKey,
        },
        events: filteredEvents,
        conflicts,
        availability_rules: availabilityRules.map((r) => ({
          id: r.id,
          weekday: Number(r.weekday),
          start_time: String(r.start_time).slice(0, 8),
          end_time: String(r.end_time).slice(0, 8),
          max_study_minutes: r.max_study_minutes !== null ? Number(r.max_study_minutes) : null,
        })),
        summary: {
          total_events: filteredEvents.length,
          conflict_count: conflicts.length,
          counts_by_kind: countsByKind,
        },
      };
    },

    /**
     * GET /api/v1/calendar/events
     * Lists independently editable standalone `calendar_events` for the authenticated user.
     */
    async listEvents(userId, filters = {}) {
      const now = nowProvider();
      const userTimezone = filters.timezone || (await repository.findUserTimezone(userId));
      const safeTz = isValidIanaTimezone(userTimezone) ? userTimezone : 'UTC';

      let fromUtc = null;
      let toUtc = null;
      if (filters.from || filters.to) {
        const resolved = resolveTimetableRange({
          from: filters.from,
          to: filters.to,
          timeZone: safeTz,
          now,
        });
        fromUtc = resolved.fromUtc;
        toUtc = resolved.toUtc;
      }

      const { rows, total } = await repository.findEventsInRangeForUser(userId, {
        fromUtc,
        toUtc,
        eventType: filters.eventType || null,
        page: filters.page || 1,
        limit: filters.limit || 50,
      });

      const page = Math.max(1, Number(filters.page) || 1);
      const limit = Math.min(100, Math.max(1, Number(filters.limit) || 50));

      return {
        events: rows.map((row) => formatStandaloneEvent(row, safeTz)),
        timezone: safeTz,
        pagination: {
          page,
          limit,
          total,
          totalPages: Math.max(1, Math.ceil(total / limit)),
        },
      };
    },

    /**
     * POST /api/v1/calendar/events
     * Creates an independently editable standalone `calendar_events` record (`personal` or `reminder`).
     */
    async createEvent(userId, payload = {}) {
      const userTimezone = await repository.findUserTimezone(userId);
      return transactionRunner(async (connection) => {
        const created = await repository.createEventForUser(userId, payload, connection);
        return formatStandaloneEvent(created, userTimezone);
      });
    },

    /**
     * PATCH /api/v1/calendar/events/:id
     * Updates an owned standalone `calendar_events` record.
     */
    async updateEvent(userId, eventId, payload = {}) {
      const numericId = Number(eventId);
      const userTimezone = await repository.findUserTimezone(userId);

      return transactionRunner(async (connection) => {
        const existing = await repository.findEventByIdForUser(numericId, userId, connection);
        if (!existing) {
          throw ApiError.notFound(
            'The requested calendar event could not be found.',
            ERROR_CODES.RESOURCE_NOT_FOUND
          );
        }

        const nextStartsAt = payload.starts_at ? parseUtcDate(payload.starts_at) : parseUtcDate(existing.starts_at);
        const nextEndsAt = payload.ends_at ? parseUtcDate(payload.ends_at) : parseUtcDate(existing.ends_at);
        if (!nextStartsAt || !nextEndsAt || nextEndsAt.getTime() < nextStartsAt.getTime()) {
          throw ApiError.badRequest(
            'Event ends_at must be on or after starts_at.',
            { ends_at: 'ends_at must be on or after starts_at.' },
            ERROR_CODES.VALIDATION_ERROR
          );
        }

        const updated = await repository.updateEventForUser(numericId, userId, payload, connection);
        return formatStandaloneEvent(updated, userTimezone);
      });
    },

    /**
     * DELETE /api/v1/calendar/events/:id
     * Deletes an owned standalone `calendar_events` record.
     */
    async deleteEvent(userId, eventId) {
      await transactionRunner(async (connection) => {
        const deleted = await repository.deleteEventForUser(Number(eventId), userId, connection);
        if (!deleted) {
          throw ApiError.notFound(
            'The requested calendar event could not be found.',
            ERROR_CODES.RESOURCE_NOT_FOUND
          );
        }
      });
    },
  };
}

export const calendarService = createCalendarService();

export default calendarService;
