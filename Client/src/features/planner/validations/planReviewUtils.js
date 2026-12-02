import { toLocalDateKey, formatTimeHHMM } from '../../calendar/services/calendarProjection.js';

/**
 * Pure Generated Study Plan Review Utilities (Screen 29)
 * Handles session week/day grouping, deterministic conflict detection (overlapping draft blocks,
 * conflicts with existing confirmed calendar sessions, tight buffers), draft editing, and metadata extraction.
 */

const SUBJECT_COLOR_PALETTE = [
  { key: 'teal', dotClass: 'bg-primary', cardClass: 'border-primary/25 bg-soft-teal/50 text-primary-navy' },
  { key: 'amber', dotClass: 'bg-warning', cardClass: 'border-warning/30 bg-soft-amber/50 text-on-soft-amber' },
  { key: 'navy', dotClass: 'bg-primary-navy', cardClass: 'border-border bg-surface-subtle text-primary-navy' },
  { key: 'green', dotClass: 'bg-success', cardClass: 'border-success/30 bg-soft-green/50 text-primary-navy' },
];

export function resolveReviewSubjectStyle(subjectKey, indexFallback = 0) {
  const key = String(subjectKey ?? '').toLowerCase();
  if (key === 'amber' || key === 'orange') return SUBJECT_COLOR_PALETTE[1];
  if (key === 'navy' || key === 'indigo') return SUBJECT_COLOR_PALETTE[2];
  if (key === 'green' || key === 'emerald') return SUBJECT_COLOR_PALETTE[3];
  if (key === 'teal') return SUBJECT_COLOR_PALETTE[0];
  return SUBJECT_COLOR_PALETTE[Math.abs(indexFallback) % SUBJECT_COLOR_PALETTE.length];
}

export function normalizeReviewPlanDetails(rawPayload) {
  const root =
    rawPayload && typeof rawPayload === 'object'
      ? rawPayload.plan && typeof rawPayload.plan === 'object'
        ? rawPayload.plan
        : rawPayload.data && typeof rawPayload.data === 'object'
          ? rawPayload.data
          : rawPayload
      : null;

  if (!root || typeof root !== 'object') return null;

  const id = root.id ?? root.plan_id ?? root.planId ?? null;
  if (id === null || id === undefined || String(id).trim() === '') return null;

  const rawSessions = Array.isArray(root.sessions)
    ? root.sessions
    : Array.isArray(root.proposed_sessions)
      ? root.proposed_sessions
      : [];

  const sessions = rawSessions
    .filter((s) => s && typeof s === 'object')
    .map((s, idx) => {
      const startsAt = s.starts_at ?? s.startsAt ?? null;
      const plannedMinutes =
        Number(s.planned_minutes ?? s.plannedMinutes ?? s.duration_minutes ?? s.durationMinutes ?? 60) ||
        60;
      let endsAt = s.ends_at ?? s.endsAt ?? null;
      if (!endsAt && startsAt) {
        const startMs = new Date(startsAt).getTime();
        if (!Number.isNaN(startMs)) {
          endsAt = new Date(startMs + plannedMinutes * 60000).toISOString();
        }
      }
      const subjectId = s.subject_id ?? s.subjectId ?? s.subject?.id ?? null;
      const subjectCode = String(s.subject_code ?? s.subjectCode ?? s.subject?.code ?? '').trim();
      const subjectName = String(s.subject_name ?? s.subjectName ?? s.subject?.name ?? '').trim();
      const subjectColor = String(
        s.subject_color ?? s.subjectColor ?? s.subject?.color ?? ''
      ).trim();
      const subjectLabel =
        subjectCode && subjectName
          ? `${subjectCode} · ${subjectName}`
          : subjectCode || subjectName || 'General Study';

      return {
        id: String(s.id ?? s.session_id ?? s.sessionId ?? `draft-sess-${idx}`),
        subjectId: subjectId !== null && subjectId !== undefined ? String(subjectId) : null,
        subjectCode,
        subjectName,
        subjectColor,
        subjectLabel,
        title: String(s.title ?? s.topic ?? 'Study Session').trim(),
        startsAt,
        endsAt,
        plannedMinutes,
        status: String(s.status ?? 'draft').trim().toLowerCase(),
        isExamAnchor: Boolean(s.is_exam_anchor ?? s.isExamAnchor ?? s.kind === 'exam'),
        location: String(s.location ?? '').trim(),
        priorityTag: String(s.priority_tag ?? s.priorityTag ?? s.tag ?? '').trim(),
        rationale: String(s.rationale ?? s.explanation ?? s.why ?? '').trim(),
      };
    })
    .sort((a, b) => {
      const ta = a.startsAt ? new Date(a.startsAt).getTime() : 0;
      const tb = b.startsAt ? new Date(b.startsAt).getTime() : 0;
      return ta - tb;
    });

  const rawUnscheduled = Array.isArray(root.unscheduled_items)
    ? root.unscheduled_items
    : Array.isArray(root.unscheduledItems)
      ? root.unscheduledItems
      : Array.isArray(root.unscheduled_tasks)
        ? root.unscheduled_tasks
        : [];

  const unscheduledItems = rawUnscheduled
    .filter((u) => u && typeof u === 'object')
    .map((u, idx) => ({
      id: String(u.id ?? u.task_id ?? u.taskId ?? `unsched-${idx}`),
      title: String(u.title ?? u.name ?? 'Unscheduled task').trim(),
      subjectLabel: String(u.subject_label ?? u.subjectLabel ?? u.subject_code ?? u.subjectCode ?? '').trim(),
      dueLabel: String(u.due_label ?? u.dueLabel ?? '').trim(),
      estimatedMinutes: Number(u.estimated_minutes ?? u.estimatedMinutes ?? 0) || 0,
      reason: String(
        u.reason ?? u.message ?? 'Deferred to stay within daily study capacity and availability.'
      ).trim(),
    }));

  const warnings = (Array.isArray(root.warnings) ? root.warnings : [])
    .map((w) => (typeof w === 'string' ? w.trim() : String(w?.message ?? w?.text ?? '').trim()))
    .filter(Boolean);

  const assumptions = (Array.isArray(root.assumptions) ? root.assumptions : [])
    .map((a) => (typeof a === 'string' ? a.trim() : String(a?.message ?? a?.text ?? '').trim()))
    .filter(Boolean);

  const rationaleHighlights = (
    Array.isArray(root.rationale_highlights ?? root.rationaleHighlights)
      ? root.rationale_highlights ?? root.rationaleHighlights
      : []
  )
    .map((item) => {
      if (typeof item === 'string') return { label: 'Priority rule', detail: item.trim() };
      return {
        label: String(item?.label ?? item?.title ?? 'Priority rule').trim(),
        detail: String(item?.detail ?? item?.description ?? item?.message ?? '').trim(),
      };
    })
    .filter((item) => item.detail);

  return {
    id: String(id),
    title: String(root.title ?? 'Generated Study Plan Draft').trim(),
    status: String(root.status ?? 'draft').trim().toLowerCase(),
    generationSource: String(root.generation_source ?? root.generationSource ?? 'ai')
      .trim()
      .toLowerCase(),
    versionNo: Number(root.version_no ?? root.versionNo ?? 1) || 1,
    startDate: String(root.start_date ?? root.startDate ?? '').slice(0, 10),
    endDate: String(root.end_date ?? root.endDate ?? '').slice(0, 10),
    sessions,
    unscheduledItems,
    warnings,
    assumptions,
    rationaleHighlights,
  };
}

/**
 * Deterministic scheduling conflict validator (SRS BR-04):
 * - Hard overlap: two draft sessions overlap each other, OR a draft session overlaps an existing confirmed session.
 * - Soft tight-buffer warning: < 15 minutes gap between adjacent sessions on the same day.
 */
export function detectPlanReviewConflicts(draftSessions = [], existingConfirmedSessions = []) {
  const conflicts = [];
  const conflictSessionIds = new Set();
  const hardOverlapSessionIds = new Set();

  const timedDrafts = (Array.isArray(draftSessions) ? draftSessions : [])
    .map((s) => {
      const startMs = s?.startsAt ? new Date(s.startsAt).getTime() : Number.NaN;
      const endMs = s?.endsAt
        ? new Date(s.endsAt).getTime()
        : !Number.isNaN(startMs)
          ? startMs + (s.plannedMinutes || 60) * 60000
          : Number.NaN;
      return { session: s, startMs, endMs, dateKey: !Number.isNaN(startMs) ? toLocalDateKey(new Date(startMs)) : '' };
    })
    .filter((x) => !Number.isNaN(x.startMs) && !Number.isNaN(x.endMs) && x.endMs > x.startMs)
    .sort((a, b) => a.startMs - b.startMs);

  // 1. Pairwise check among draft sessions (overlaps + tight buffers)
  for (let i = 0; i < timedDrafts.length; i += 1) {
    for (let j = i + 1; j < timedDrafts.length; j += 1) {
      const a = timedDrafts[i];
      const b = timedDrafts[j];
      if (a.dateKey !== b.dateKey) continue;

      if (b.startMs < a.endMs) {
        const overlapMins = Math.round((Math.min(a.endMs, b.endMs) - b.startMs) / 60000);
        conflictSessionIds.add(a.session.id);
        conflictSessionIds.add(b.session.id);
        hardOverlapSessionIds.add(a.session.id);
        hardOverlapSessionIds.add(b.session.id);
        conflicts.push({
          id: `overlap-${a.session.id}-${b.session.id}`,
          severity: 'error',
          dateKey: a.dateKey,
          sessionId: b.session.id,
          title: 'Overlapping study sessions',
          message: `"${a.session.title}" and "${b.session.title}" overlap by ${overlapMins} min on ${a.dateKey}. Edit or remove one session before approving.`,
        });
      } else {
        const gapMins = Math.round((b.startMs - a.endMs) / 60000);
        if (gapMins < 15) {
          conflictSessionIds.add(b.session.id);
          conflicts.push({
            id: `buffer-${a.session.id}-${b.session.id}`,
            severity: 'warning',
            dateKey: a.dateKey,
            sessionId: b.session.id,
            title: 'Tight session turnaround',
            message: `Only ${gapMins} min break between "${a.session.title}" and "${b.session.title}" on ${a.dateKey}.`,
          });
        }
      }
    }
  }

  // 2. Check draft sessions against existing confirmed calendar sessions
  const confirmed = (Array.isArray(existingConfirmedSessions) ? existingConfirmedSessions : [])
    .filter((c) => c && c.status !== 'completed' && c.startsAt)
    .map((c) => {
      const startMs = new Date(c.startsAt).getTime();
      const endMs = c.endsAt
        ? new Date(c.endsAt).getTime()
        : startMs + (c.plannedMinutes || 60) * 60000;
      return { session: c, startMs, endMs, dateKey: toLocalDateKey(new Date(startMs)) };
    })
    .filter((x) => !Number.isNaN(x.startMs) && !Number.isNaN(x.endMs));

  for (const draft of timedDrafts) {
    for (const existing of confirmed) {
      if (draft.dateKey !== existing.dateKey) continue;
      if (draft.session.id === existing.session.id) continue;
      if (draft.startMs < existing.endMs && existing.startMs < draft.endMs) {
        const overlapMins = Math.round(
          (Math.min(draft.endMs, existing.endMs) - Math.max(draft.startMs, existing.startMs)) / 60000
        );
        conflictSessionIds.add(draft.session.id);
        hardOverlapSessionIds.add(draft.session.id);
        conflicts.push({
          id: `existing-${draft.session.id}-${existing.session.id}`,
          severity: 'error',
          dateKey: draft.dateKey,
          sessionId: draft.session.id,
          title: 'Conflicts with existing calendar session',
          message: `"${draft.session.title}" overlaps existing confirmed session "${existing.session.title}" by ${overlapMins} min on ${draft.dateKey}.`,
        });
      }
    }
  }

  return {
    conflicts,
    conflictSessionIds,
    hardOverlapSessionIds,
    hasHardOverlaps: hardOverlapSessionIds.size > 0,
  };
}

/**
 * Groups draft sessions into 7-day week buckets and chronological day rows for readable review.
 */
export function groupSessionsIntoWeeks(sessions = []) {
  const dated = (Array.isArray(sessions) ? sessions : [])
    .filter((s) => s?.startsAt && !Number.isNaN(new Date(s.startsAt).getTime()))
    .sort((a, b) => new Date(a.startsAt).getTime() - new Date(b.startsAt).getTime());

  if (dated.length === 0) return [];

  const firstDate = new Date(dated[0].startsAt);
  const firstDayUtc = Date.UTC(firstDate.getFullYear(), firstDate.getMonth(), firstDate.getDate());
  const shortFmt = new Intl.DateTimeFormat('en-US', { month: 'short', day: 'numeric' });
  const dayHeadingFmt = new Intl.DateTimeFormat('en-US', {
    weekday: 'short',
    month: 'short',
    day: 'numeric',
  });

  const weeksMap = new Map();

  for (const sess of dated) {
    const start = new Date(sess.startsAt);
    const curUtc = Date.UTC(start.getFullYear(), start.getMonth(), start.getDate());
    const weekIndex = Math.max(0, Math.floor((curUtc - firstDayUtc) / (7 * 86400000)));
    const dateKey = toLocalDateKey(start);

    if (!weeksMap.has(weekIndex)) {
      weeksMap.set(weekIndex, {
        weekIndex,
        daysMap: new Map(),
      });
    }

    const weekBucket = weeksMap.get(weekIndex);
    if (!weekBucket.daysMap.has(dateKey)) {
      weekBucket.daysMap.set(dateKey, {
        dateKey,
        heading: dayHeadingFmt.format(start),
        totalMinutes: 0,
        sessions: [],
      });
    }

    const dayBucket = weekBucket.daysMap.get(dateKey);
    dayBucket.sessions.push(sess);
    dayBucket.totalMinutes += Number(sess.plannedMinutes || 0);
  }

  return Array.from(weeksMap.values())
    .sort((a, b) => a.weekIndex - b.weekIndex)
    .map((wk) => {
      const days = Array.from(wk.daysMap.values()).sort((a, b) => a.dateKey.localeCompare(b.dateKey));
      const firstKey = days[0].dateKey;
      const lastKey = days[days.length - 1].dateKey;
      const [fy, fm, fd] = firstKey.split('-').map(Number);
      const [ly, lm, ld] = lastKey.split('-').map(Number);
      const label =
        firstKey === lastKey
          ? shortFmt.format(new Date(fy, fm - 1, fd))
          : `${shortFmt.format(new Date(fy, fm - 1, fd))}–${shortFmt.format(new Date(ly, lm - 1, ld))}`;

      return {
        weekIndex: wk.weekIndex,
        label,
        days,
      };
    });
}

export function extractReviewSubjectLegend(sessions = []) {
  const seen = new Map();
  let idx = 0;
  for (const sess of Array.isArray(sessions) ? sessions : []) {
    const key = sess.subjectId || sess.subjectLabel;
    if (!key || seen.has(key)) continue;
    const style = resolveReviewSubjectStyle(sess.subjectColor, idx);
    seen.set(key, {
      key,
      label: sess.subjectLabel,
      ...style,
    });
    idx += 1;
  }
  return Array.from(seen.values());
}

export function updateDraftSessionSchedule(sessions, sessionId, { date, startTime, plannedMinutes }) {
  const start = new Date(`${date}T${startTime}:00`);
  if (Number.isNaN(start.getTime())) return null;
  const duration = Math.max(15, Math.min(240, Number(plannedMinutes) || 60));
  const end = new Date(start.getTime() + duration * 60000);

  return (Array.isArray(sessions) ? sessions : [])
    .map((s) =>
      s.id === sessionId
        ? {
            ...s,
            startsAt: start.toISOString(),
            endsAt: end.toISOString(),
            plannedMinutes: duration,
          }
        : s
    )
    .sort((a, b) => new Date(a.startsAt).getTime() - new Date(b.startsAt).getTime());
}

export function formatSessionTimeRange24h(startsAt, endsAt) {
  if (!startsAt) return '--:--';
  const startStr = formatTimeHHMM(startsAt);
  const endStr = endsAt ? formatTimeHHMM(endsAt) : '';
  return endStr ? `${startStr} – ${endStr}` : startStr;
}
