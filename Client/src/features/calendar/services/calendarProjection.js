import { WORKSPACE_ROUTES } from '../../../app/constants/routes.js';
import { formatTaskDuration } from '../../tasks/validations/taskValidation.js';

/**
 * Pure Calendar Projection, Date/Timezone & Conflict Detection Utilities
 * Projects canonical `study_sessions`, `exams`, and `tasks` entities directly onto a
 * Monday-first Week / Day timetable without introducing a duplicate calendar schema.
 */

export const GRID_START_HOUR = 8; // 08:00
export const GRID_END_HOUR = 20; // 20:00
export const HOUR_HEIGHT_PX = 64; // 12 * 64 = 768px (matches Stitch)

export const CALENDAR_EVENT_FILTERS = [
  { key: 'all', label: 'All events' },
  { key: 'session', label: 'Study sessions' },
  { key: 'exam', label: 'Examinations' },
  { key: 'task', label: 'Task deadlines' },
];

export function toLocalDateKey(date) {
  const d = date instanceof Date ? date : new Date(date);
  if (Number.isNaN(d.getTime())) return '';
  const pad = (n) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

export function startOfLocalDay(date) {
  const d = date instanceof Date ? date : new Date(date);
  return new Date(d.getFullYear(), d.getMonth(), d.getDate(), 0, 0, 0, 0);
}

/**
 * Returns the Monday (00:00 local) of the week containing `anchorDate`.
 */
export function getWeekStartMonday(anchorDate = new Date()) {
  const base = startOfLocalDay(anchorDate);
  const diffToMonday = (base.getDay() + 6) % 7;
  base.setDate(base.getDate() - diffToMonday);
  return base;
}

export function addDays(date, deltaDays) {
  const next = startOfLocalDay(date);
  next.setDate(next.getDate() + deltaDays);
  return next;
}

/**
 * Builds the 7-day Monday..Sunday descriptors for the week containing `anchorDate`.
 */
export function buildWeekDays(anchorDate = new Date(), now = new Date()) {
  const monday = getWeekStartMonday(anchorDate);
  const todayKey = toLocalDateKey(now);
  const shortWeekdayFmt = new Intl.DateTimeFormat('en-US', { weekday: 'short' });

  return Array.from({ length: 7 }, (_, idx) => {
    const date = addDays(monday, idx);
    const key = toLocalDateKey(date);
    const shortName = shortWeekdayFmt.format(date).toUpperCase();
    return {
      key,
      date,
      dayNumber: date.getDate(),
      shortLabel: shortName,
      letterLabel: `${shortName[0]} ${date.getDate()}`,
      isToday: key === todayKey,
    };
  });
}

export function formatWeekRangeLabel(weekDays) {
  if (!Array.isArray(weekDays) || weekDays.length === 0) return '';
  const first = weekDays[0].date;
  const last = weekDays[weekDays.length - 1].date;
  const monthDayFmt = new Intl.DateTimeFormat('en-US', { month: 'short', day: 'numeric' });
  return `${monthDayFmt.format(first)} – ${monthDayFmt.format(last)}, ${last.getFullYear()}`;
}

export function formatDayHeading(date, now = new Date()) {
  const d = date instanceof Date ? date : new Date(date);
  const isToday = toLocalDateKey(d) === toLocalDateKey(now);
  const fmt = new Intl.DateTimeFormat('en-US', {
    weekday: 'short',
    month: 'short',
    day: 'numeric',
  });
  return isToday ? `${fmt.format(d)} · Today` : fmt.format(d);
}

export function formatFullDayLabel(date) {
  const d = date instanceof Date ? date : new Date(date);
  return new Intl.DateTimeFormat('en-US', {
    weekday: 'long',
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  }).format(d);
}

export function getLocalTimezoneAbbreviation(date = new Date()) {
  try {
    const parts = new Intl.DateTimeFormat('en-US', { timeZoneName: 'short' }).formatToParts(date);
    const tz = parts.find((p) => p.type === 'timeZoneName')?.value;
    return tz || 'LOCAL';
  } catch {
    return 'LOCAL';
  }
}

export function formatTimeHHMM(date) {
  const d = date instanceof Date ? date : new Date(date);
  if (Number.isNaN(d.getTime())) return '';
  const pad = (n) => String(n).padStart(2, '0');
  return `${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

function getMinutesSinceMidnight(date) {
  return date.getHours() * 60 + date.getMinutes();
}

function resolveSessionCardClasses(colorKey) {
  const key = String(colorKey ?? 'teal').toLowerCase();
  if (key === 'amber') {
    return 'border-warning/40 bg-soft-amber text-on-soft-amber';
  }
  if (key === 'green') {
    return 'border-success/35 bg-soft-green text-primary-navy';
  }
  if (key === 'navy' || key === 'indigo') {
    return 'border-primary-navy/25 bg-surface-subtle text-primary-navy';
  }
  if (key === 'crimson') {
    return 'border-error/35 bg-soft-red/70 text-on-soft-red';
  }
  return 'border-primary/30 bg-soft-teal text-primary-navy';
}

/**
 * Projects canonical sessions, exams, and tasks into unified calendar render descriptors
 * while keeping every record tied to its authoritative source ID and route.
 */
export function projectCalendarEvents({
  sessions = [],
  exams = [],
  tasks = [],
  subjects = [],
} = {}) {
  const subjectMap = new Map((Array.isArray(subjects) ? subjects : []).map((s) => [s.id, s]));
  const events = [];

  for (const session of Array.isArray(sessions) ? sessions : []) {
    if (!session?.startsAt) continue;
    const start = new Date(session.startsAt);
    if (Number.isNaN(start.getTime())) continue;
    const durationMinutes = session.plannedMinutes || 60;
    const end = session.endsAt
      ? new Date(session.endsAt)
      : new Date(start.getTime() + durationMinutes * 60000);
    const safeEnd = Number.isNaN(end.getTime())
      ? new Date(start.getTime() + durationMinutes * 60000)
      : end;

    const subj = session.subjectId ? subjectMap.get(session.subjectId) : null;
    const subjectLabel = subj
      ? subj.code
        ? `${subj.code} · ${subj.name}`
        : subj.name
      : session.subjectCode && session.subjectName
        ? `${session.subjectCode} · ${session.subjectName}`
        : session.subjectLabel;
    const colorKey = subj?.color || session.subjectColorKey || 'teal';

    const statusLabel =
      session.status === 'completed'
        ? 'Completed'
        : session.status === 'in_progress'
          ? 'In Progress'
          : session.status === 'up_next'
            ? 'Scheduled · Up Next'
            : 'Scheduled';

    events.push({
      id: `session-${session.id}`,
      sourceId: session.id,
      kind: 'session',
      typeLabel: 'Study Session',
      isAllDay: false,
      dateKey: toLocalDateKey(start),
      startDate: start,
      endDate: safeEnd,
      startMinutes: getMinutesSinceMidnight(start),
      endMinutes: Math.max(getMinutesSinceMidnight(start) + 30, getMinutesSinceMidnight(safeEnd)),
      durationMinutes,
      durationLabel: `${durationMinutes} min`,
      timeRangeLabel: `${formatTimeHHMM(start)}–${formatTimeHHMM(safeEnd)}`,
      dateTimeLabel: `${formatDayHeading(start).replace(' · Today', '')} · ${formatTimeHHMM(
        start
      )}–${formatTimeHHMM(safeEnd)}`,
      title: session.title,
      shortTitle: subj?.code ? `${subj.code} · ${session.title}` : session.title,
      subjectId: session.subjectId,
      subjectLabel,
      subjectColorHex: subj?.colorHex || session.subjectColorHex,
      cardClass: resolveSessionCardClasses(colorKey),
      status: session.status,
      statusLabel,
      location: session.location || 'Study Workspace',
      notes: session.notes || '',
      route: `/sessions/${encodeURIComponent(session.id)}/focus`,
      conflictWithIds: [],
      conflictText: '',
      source: session,
    });
  }

  for (const exam of Array.isArray(exams) ? exams : []) {
    if (!exam?.startsAt) continue;
    const start = new Date(exam.startsAt);
    if (Number.isNaN(start.getTime())) continue;
    const durationMinutes = 90;
    const end = new Date(start.getTime() + durationMinutes * 60000);
    const subj = exam.subjectId ? subjectMap.get(exam.subjectId) : null;
    const subjectLabel = subj
      ? subj.code
        ? `${subj.code} · ${subj.name}`
        : subj.name
      : exam.subjectLabel;

    events.push({
      id: `exam-${exam.id}`,
      sourceId: exam.id,
      kind: 'exam',
      typeLabel: 'Examination',
      isAllDay: false,
      dateKey: toLocalDateKey(start),
      startDate: start,
      endDate: end,
      startMinutes: getMinutesSinceMidnight(start),
      endMinutes: getMinutesSinceMidnight(start) + durationMinutes,
      durationMinutes,
      durationLabel: `${durationMinutes} min`,
      timeRangeLabel: `${formatTimeHHMM(start)}–${formatTimeHHMM(end)}`,
      dateTimeLabel: `${formatDayHeading(start).replace(' · Today', '')} · ${formatTimeHHMM(
        start
      )}–${formatTimeHHMM(end)}`,
      title: exam.title,
      shortTitle: subj?.code ? `${subj.code} ${exam.title}` : exam.title,
      subjectId: exam.subjectId,
      subjectLabel,
      subjectColorHex: subj?.colorHex || exam.subjectColorHex,
      cardClass: 'bg-primary-navy text-on-primary-navy border-primary-navy',
      status: exam.isPast ? 'completed' : 'scheduled',
      statusLabel: exam.isPast ? 'Past Examination' : exam.importance || 'Scheduled Exam',
      location: exam.location || 'Location TBD',
      notes: exam.notes || '',
      route: `${WORKSPACE_ROUTES.EXAMS}/${encodeURIComponent(exam.id)}/edit`,
      conflictWithIds: [],
      conflictText: '',
      source: exam,
    });
  }

  for (const task of Array.isArray(tasks) ? tasks : []) {
    if (!task?.dueAt) continue;
    const due = new Date(task.dueAt);
    if (Number.isNaN(due.getTime())) continue;
    const subj = task.subjectId ? subjectMap.get(task.subjectId) : null;
    const subjectLabel = subj
      ? subj.code
        ? `${subj.code} · ${subj.name}`
        : subj.name
      : task.subjectLabel;

    const isOverdue = Boolean(task.isOverdue && !task.isCompleted);
    const pillClass = isOverdue
      ? 'bg-soft-red text-on-soft-red'
      : task.isCompleted
        ? 'bg-soft-green text-on-soft-green'
        : 'bg-soft-teal text-primary-navy';

    events.push({
      id: `task-${task.id}`,
      sourceId: task.id,
      kind: 'task',
      typeLabel: 'Task Deadline',
      isAllDay: true,
      dateKey: toLocalDateKey(due),
      startDate: due,
      endDate: due,
      startMinutes: getMinutesSinceMidnight(due),
      endMinutes: getMinutesSinceMidnight(due),
      durationMinutes: task.estimatedMinutes || 0,
      durationLabel: task.estimatedMinutes
        ? `Est. ${formatTaskDuration(task.estimatedMinutes)}`
        : 'Deadline',
      timeRangeLabel: `Due ${formatTimeHHMM(due)}`,
      dateTimeLabel: `${formatDayHeading(due).replace(' · Today', '')} · ${formatTimeHHMM(due)}`,
      title: task.title,
      shortTitle: isOverdue ? `${task.title} (Overdue)` : `${task.title} ${formatTimeHHMM(due)}`,
      subjectId: task.subjectId,
      subjectLabel,
      subjectColorHex: subj?.colorHex || task.subjectColorHex,
      cardClass: pillClass,
      status: task.status,
      statusLabel: task.isCompleted
        ? 'Completed'
        : isOverdue
          ? 'Overdue'
          : task.status === 'in_progress'
            ? 'In Progress'
            : 'Pending',
      isOverdue,
      isCompleted: task.isCompleted,
      location: 'Task Submission',
      notes: task.description || '',
      route: `${WORKSPACE_ROUTES.TASKS}/${encodeURIComponent(task.id)}`,
      conflictWithIds: [],
      conflictText: '',
      source: task,
    });
  }

  return events;
}

/**
 * Detects overlapping timed events (sessions & exams) on the same calendar day (SRS BR-04)
 * and computes side-by-side lane geometry for conflict pairs.
 */
export function annotateScheduleConflicts(events) {
  const cloned = (Array.isArray(events) ? events : []).map((ev) => ({
    ...ev,
    conflictWithIds: [],
    conflictText: '',
    laneIndex: 0,
    laneCount: 1,
  }));

  const byDate = new Map();
  for (const ev of cloned) {
    if (ev.isAllDay || ev.status === 'completed') continue;
    if (!byDate.has(ev.dateKey)) byDate.set(ev.dateKey, []);
    byDate.get(ev.dateKey).push(ev);
  }

  const conflictPairs = [];

  for (const [, dayEvents] of byDate.entries()) {
    dayEvents.sort((a, b) => a.startMinutes - b.startMinutes || a.endMinutes - b.endMinutes);

    for (let i = 0; i < dayEvents.length; i += 1) {
      for (let j = i + 1; j < dayEvents.length; j += 1) {
        const a = dayEvents[i];
        const b = dayEvents[j];
        if (b.startMinutes < a.endMinutes) {
          const overlapMins = Math.min(a.endMinutes, b.endMinutes) - b.startMinutes;
          a.conflictWithIds.push(b.id);
          b.conflictWithIds.push(a.id);
          if (!a.conflictText) {
            a.conflictText = `Overlaps ${overlapMins} min with ${b.title} (${b.timeRangeLabel}). Reschedule one session to resolve.`;
          }
          if (!b.conflictText) {
            b.conflictText = `Overlaps ${overlapMins} min with ${a.title} (${a.timeRangeLabel}). Reschedule one session to resolve.`;
          }
          conflictPairs.push({
            id: `${a.id}__${b.id}`,
            dateKey: a.dateKey,
            dateTimeSummary: `${formatDayHeading(a.startDate).replace(' · Today', '')} · ${a.timeRangeLabel}`,
            firstEvent: a,
            secondEvent: b,
            overlapMinutes: overlapMins,
          });
        }
      }
    }

    // Assign simple side-by-side lanes for overlapping clusters
    for (const ev of dayEvents) {
      if (ev.conflictWithIds.length > 0) {
        const cluster = dayEvents.filter(
          (other) => other.id === ev.id || ev.conflictWithIds.includes(other.id)
        );
        cluster.sort((x, y) => x.startMinutes - y.startMinutes || x.id.localeCompare(y.id));
        const idx = cluster.findIndex((c) => c.id === ev.id);
        ev.laneIndex = Math.max(0, idx);
        ev.laneCount = Math.min(3, Math.max(2, cluster.length));
      }
    }
  }

  return {
    events: cloned,
    conflicts: conflictPairs,
  };
}

/**
 * Computes CSS top/height pixel positioning on the 08:00–20:00 grid (64px per hour).
 */
export function computeTimeBlockPosition(startMinutes, endMinutes) {
  const minGrid = GRID_START_HOUR * 60;
  const maxGrid = GRID_END_HOUR * 60;
  const clampedStart = Math.min(maxGrid - 30, Math.max(minGrid, startMinutes));
  const clampedEnd = Math.min(maxGrid, Math.max(clampedStart + 30, endMinutes));

  const topPx = Math.round(((clampedStart - minGrid) / 60) * HOUR_HEIGHT_PX);
  const heightPx = Math.max(44, Math.round(((clampedEnd - clampedStart) / 60) * HOUR_HEIGHT_PX));
  return { topPx, heightPx };
}

export function filterCalendarEvents(events, { kindFilter = 'all', subjectFilter = 'all' } = {}) {
  return (Array.isArray(events) ? events : []).filter((ev) => {
    if (kindFilter !== 'all' && ev.kind !== kindFilter) return false;
    if (subjectFilter !== 'all' && String(ev.subjectId ?? '') !== String(subjectFilter)) {
      return false;
    }
    return true;
  });
}
