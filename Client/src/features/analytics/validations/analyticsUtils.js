/**
 * Pure Progress & Study Analytics calculations, date-range bounds, and normalization (Screen 34).
 * All figures derive strictly from persisted backend records—never inventing dummy metrics.
 */

export const ANALYTICS_RANGE_OPTIONS = [
  { key: '7d', label: 'Last 7 days', days: 7 },
  { key: '30d', label: 'Last 30 days', days: 30 },
  { key: 'sem', label: 'Semester', days: 90 },
];

const SUBJECT_BAR_CLASSES = ['bg-primary', 'bg-warning', 'bg-primary-navy', 'bg-success'];

export function computeAnalyticsDateRange(rangeKey = '30d', now = new Date()) {
  const option =
    ANALYTICS_RANGE_OPTIONS.find((r) => r.key === rangeKey) || ANALYTICS_RANGE_OPTIONS[1];
  const end = new Date(now.getFullYear(), now.getMonth(), now.getDate(), 23, 59, 59, 999);
  const start = new Date(now.getFullYear(), now.getMonth(), now.getDate(), 0, 0, 0, 0);
  start.setDate(start.getDate() - (option.days - 1));

  const fmt = new Intl.DateTimeFormat('en-US', { month: 'short', day: 'numeric' });
  const label = `${fmt.format(start)} – ${fmt.format(end)}, ${end.getFullYear()}`;

  return {
    key: option.key,
    days: option.days,
    fromIso: start.toISOString(),
    toIso: end.toISOString(),
    startDate: start,
    endDate: end,
    label,
  };
}

function round1(val) {
  return Math.round((Number(val) || 0) * 10) / 10;
}

function resolveBarColorClass(colorKey, idx) {
  const key = String(colorKey ?? '').toLowerCase();
  if (key === 'teal') return 'bg-primary';
  if (key === 'amber') return 'bg-warning';
  if (key === 'navy' || key === 'indigo') return 'bg-primary-navy';
  if (key === 'green') return 'bg-success';
  return SUBJECT_BAR_CLASSES[idx % SUBJECT_BAR_CLASSES.length];
}

/**
 * Derives strictly factual insights grounded only in recorded sessions (never fabricated).
 */
export function deriveGroundedInsights(sessions = [], rangeLabel = '') {
  const insights = [];
  const recorded = Array.isArray(sessions) ? sessions : [];
  if (recorded.length === 0) return insights;

  const morning = recorded.filter((s) => {
    const d = s.startsAt ? new Date(s.startsAt) : null;
    return d && !Number.isNaN(d.getTime()) && d.getHours() < 12;
  });
  const evening = recorded.filter((s) => {
    const d = s.startsAt ? new Date(s.startsAt) : null;
    return d && !Number.isNaN(d.getTime()) && d.getHours() >= 18;
  });

  if (morning.length >= 2) {
    const morningDone = morning.filter((s) => s.status === 'completed').length;
    const rate = Math.round((morningDone / morning.length) * 100);
    const eveDone = evening.filter((s) => s.status === 'completed').length;
    const comparePart =
      evening.length > 0
        ? `, compared to ${eveDone} of ${evening.length} sessions started after 18:00.`
        : '.';
    insights.push({
      id: 'morning-completion',
      title: `Morning completion rate: ${rate}%`,
      detail: `${morningDone} of ${morning.length} sessions started before 12:00 were completed${comparePart}`,
    });
  }

  const skipped = recorded.filter((s) => s.status === 'skipped');
  if (skipped.length > 0) {
    insights.push({
      id: 'skipped-summary',
      title: `${skipped.length} skipped ${skipped.length === 1 ? 'session' : 'sessions'} recorded`,
      detail: `Review your recurring availability windows${
        rangeLabel ? ` for ${rangeLabel}` : ''
      } if these blocks consistently conflict with other commitments.`,
    });
  }

  const completed = recorded.filter((s) => s.status === 'completed');
  if (completed.length >= 2) {
    const totalActual = completed.reduce(
      (sum, s) => sum + (Number(s.actualMinutes || s.plannedMinutes) || 0),
      0
    );
    const totalPlanned = completed.reduce((sum, s) => sum + (Number(s.plannedMinutes) || 0), 0);
    const avgActual = Math.round(totalActual / completed.length);
    const avgPlanned = Math.round(totalPlanned / completed.length);
    const ratio = totalPlanned > 0 ? Math.round((totalActual / totalPlanned) * 100) : 100;
    insights.push({
      id: 'avg-session-length',
      title: `Average session length: ${avgActual} min`,
      detail: `Actual elapsed duration averaged ${ratio}% of your ${avgPlanned} min planned blocks across ${completed.length} completed sessions.`,
    });
  }

  return insights;
}

/**
 * Deterministically computes analytics metrics from raw persisted sessions & tasks
 * when backend returns raw records or partial analytics envelopes.
 */
export function computeAnalyticsFromRecords({
  sessions = [],
  tasks = [],
  subjects = [],
  rangeBounds,
}) {
  const fromMs = rangeBounds.startDate.getTime();
  const toMs = rangeBounds.endDate.getTime();

  const inRangeSessions = (Array.isArray(sessions) ? sessions : []).filter((s) => {
    if (!s?.startsAt) return false;
    const ms = new Date(s.startsAt).getTime();
    return !Number.isNaN(ms) && ms >= fromMs && ms <= toMs;
  });

  const inRangeTasks = (Array.isArray(tasks) ? tasks : []).filter((t) => {
    const refIso = t?.completedAt || t?.dueAt;
    if (!refIso) return true;
    const ms = new Date(refIso).getTime();
    return !Number.isNaN(ms) && ms >= fromMs && ms <= toMs;
  });

  const completedSessions = inRangeSessions.filter((s) => s.status === 'completed');
  const skippedSessions = inRangeSessions.filter((s) => s.status === 'skipped');
  const totalActualMinutes = completedSessions.reduce(
    (sum, s) => sum + (Number(s.actualMinutes || s.plannedMinutes) || 0),
    0
  );
  const totalHours = round1(totalActualMinutes / 60);
  const weeksCount = Math.max(1, rangeBounds.days / 7);
  const avgWeeklyHours = round1(totalHours / weeksCount);

  const denominator = completedSessions.length + skippedSessions.length;
  const sessionCompletionRate =
    denominator > 0 ? Math.round((completedSessions.length / denominator) * 100) : 0;

  const completedTasks = inRangeTasks.filter((t) => t.isCompleted || t.status === 'completed');
  const inProgressTasks = inRangeTasks.filter((t) => t.status === 'in_progress');
  const overdueTasks = inRangeTasks.filter((t) => t.isOverdue && !t.isCompleted);

  // Subject breakdown (planned vs actual)
  const subjectLookup = new Map((Array.isArray(subjects) ? subjects : []).map((s) => [String(s.id), s]));
  const bySubject = new Map();

  for (const sess of inRangeSessions) {
    const key = sess.subjectId ? String(sess.subjectId) : sess.subjectLabel || 'general';
    const meta = sess.subjectId ? subjectLookup.get(String(sess.subjectId)) : null;
    if (!bySubject.has(key)) {
      bySubject.set(key, {
        subjectId: sess.subjectId ? String(sess.subjectId) : null,
        label: meta
          ? meta.code
            ? `${meta.code} · ${meta.name}`
            : meta.name
          : sess.subjectLabel || 'General Study',
        shortLabel: meta?.code || sess.subjectCode || sess.subjectLabel || 'General',
        colorKey: meta?.color || sess.subjectColorKey || '',
        plannedMinutes: 0,
        actualMinutes: 0,
      });
    }
    const entry = bySubject.get(key);
    entry.plannedMinutes += Number(sess.plannedMinutes) || 0;
    if (sess.status === 'completed') {
      entry.actualMinutes += Number(sess.actualMinutes || sess.plannedMinutes) || 0;
    }
  }

  const subjectDistribution = Array.from(bySubject.values())
    .sort((a, b) => b.actualMinutes - a.actualMinutes || b.plannedMinutes - a.plannedMinutes)
    .map((entry, idx) => {
      const actualHours = round1(entry.actualMinutes / 60);
      const plannedHours = round1(entry.plannedMinutes / 60);
      const sharePercent =
        totalActualMinutes > 0 ? Math.round((entry.actualMinutes / totalActualMinutes) * 100) : 0;
      return {
        subjectId: entry.subjectId,
        label: entry.label,
        shortLabel: entry.shortLabel,
        barColorClass: resolveBarColorClass(entry.colorKey, idx),
        actualHours,
        plannedHours,
        sharePercent,
      };
    });

  // Weekly trend & history buckets (7-day buckets spanning rangeBounds)
  const numBuckets = Math.max(1, Math.ceil(rangeBounds.days / 7));
  const shortFmt = new Intl.DateTimeFormat('en-US', { month: 'short', day: 'numeric' });
  const weeklyBuckets = Array.from({ length: numBuckets }, (_, i) => {
    const bStart = new Date(rangeBounds.startDate);
    bStart.setDate(bStart.getDate() + i * 7);
    const bEnd = new Date(bStart);
    bEnd.setDate(bEnd.getDate() + 6);
    if (bEnd.getTime() > toMs) bEnd.setTime(toMs);
    bEnd.setHours(23, 59, 59, 999);

    return {
      key: `wk-${i}`,
      label: `${shortFmt.format(bStart)}–${shortFmt.format(bEnd)}`,
      startMs: bStart.getTime(),
      endMs: bEnd.getTime(),
      plannedMinutes: 0,
      actualMinutes: 0,
      completedSessions: 0,
      totalSessions: 0,
      completedTasks: 0,
    };
  });

  for (const sess of inRangeSessions) {
    const ms = new Date(sess.startsAt).getTime();
    const bucket = weeklyBuckets.find((b) => ms >= b.startMs && ms <= b.endMs);
    if (!bucket) continue;
    bucket.totalSessions += 1;
    bucket.plannedMinutes += Number(sess.plannedMinutes) || 0;
    if (sess.status === 'completed') {
      bucket.completedSessions += 1;
      bucket.actualMinutes += Number(sess.actualMinutes || sess.plannedMinutes) || 0;
    }
  }

  for (const task of completedTasks) {
    const refIso = task.completedAt || task.dueAt;
    if (!refIso) continue;
    const ms = new Date(refIso).getTime();
    const bucket = weeklyBuckets.find((b) => ms >= b.startMs && ms <= b.endMs);
    if (bucket) bucket.completedTasks += 1;
  }

  const weeklyTrend = weeklyBuckets.map((b) => ({
    key: b.key,
    label: b.label,
    plannedHours: round1(b.plannedMinutes / 60),
    actualHours: round1(b.actualMinutes / 60),
    completedSessions: b.completedSessions,
    totalSessions: b.totalSessions,
    completedTasks: b.completedTasks,
  }));

  return {
    rangeLabel: rangeBounds.label,
    summary: {
      totalHours,
      avgWeeklyHours,
      completedSessions: completedSessions.length,
      skippedSessions: skippedSessions.length,
      sessionCompletionRate,
      completedTasks: completedTasks.length,
      totalTasks: inRangeTasks.length,
      inProgressTasks: inProgressTasks.length,
      overdueTasks: overdueTasks.length,
    },
    weeklyTrend,
    weeklyHistory: [...weeklyTrend].reverse(),
    subjectDistribution,
    insights: deriveGroundedInsights(inRangeSessions, rangeBounds.label),
  };
}

/**
 * Normalizes backend GET /api/v1/analytics/progress payload into a canonical analytics model.
 */
export function normalizeAnalyticsResponse(rawPayload, rangeBounds) {
  const root =
    rawPayload && typeof rawPayload === 'object'
      ? rawPayload.data && typeof rawPayload.data === 'object'
        ? rawPayload.data
        : rawPayload
      : null;

  if (!root || typeof root !== 'object') return null;

  // If server returned raw records instead of pre-aggregated series, aggregate deterministically
  if (Array.isArray(root.sessions) && !root.summary && !Array.isArray(root.weekly_trend)) {
    return computeAnalyticsFromRecords({
      sessions: root.sessions,
      tasks: root.tasks || [],
      subjects: root.subjects || [],
      rangeBounds,
    });
  }

  const s = root.summary && typeof root.summary === 'object' ? root.summary : root;
  const totalHours = round1(
    s.total_hours ?? s.totalHours ?? (Number(s.total_minutes ?? s.totalMinutes ?? 0) / 60)
  );
  const completedSessions = Number(s.completed_sessions ?? s.completedSessions ?? 0) || 0;
  const skippedSessions = Number(s.skipped_sessions ?? s.skippedSessions ?? 0) || 0;
  const denom = completedSessions + skippedSessions;
  const sessionCompletionRate =
    s.session_completion_rate ?? s.sessionCompletionRate ??
    (denom > 0 ? Math.round((completedSessions / denom) * 100) : 0);

  const rawTrend = Array.isArray(root.weekly_trend)
    ? root.weekly_trend
    : Array.isArray(root.weeklyTrend)
      ? root.weeklyTrend
      : Array.isArray(root.weeks)
        ? root.weeks
        : [];

  const weeklyTrend = rawTrend.map((w, idx) => ({
    key: String(w.key ?? w.week_key ?? `wk-${idx}`),
    label: String(w.label ?? w.week_label ?? `Week ${idx + 1}`).trim(),
    plannedHours: round1(w.planned_hours ?? w.plannedHours ?? 0),
    actualHours: round1(w.actual_hours ?? w.actualHours ?? 0),
    completedSessions: Number(w.completed_sessions ?? w.completedSessions ?? 0) || 0,
    totalSessions: Number(w.total_sessions ?? w.totalSessions ?? 0) || 0,
    completedTasks: Number(w.completed_tasks ?? w.completedTasks ?? 0) || 0,
  }));

  const rawSubjects = Array.isArray(root.subject_distribution)
    ? root.subject_distribution
    : Array.isArray(root.subjectDistribution)
      ? root.subjectDistribution
      : Array.isArray(root.subjects)
        ? root.subjects
        : [];

  const subjectDistribution = rawSubjects.map((sub, idx) => {
    const actualHours = round1(sub.actual_hours ?? sub.actualHours ?? 0);
    const plannedHours = round1(sub.planned_hours ?? sub.plannedHours ?? 0);
    const sharePercent =
      sub.share_percent ?? sub.sharePercent ??
      (totalHours > 0 ? Math.round((actualHours / totalHours) * 100) : 0);
    const label = String(
      sub.label ?? (sub.code && sub.name ? `${sub.code} · ${sub.name}` : sub.name || 'Subject')
    ).trim();
    return {
      subjectId: sub.subject_id ?? sub.subjectId ?? sub.id ?? null,
      label,
      shortLabel: String(sub.short_label ?? sub.shortLabel ?? sub.code ?? label).trim(),
      barColorClass: resolveBarColorClass(sub.color ?? sub.color_key, idx),
      actualHours,
      plannedHours,
      sharePercent,
    };
  });

  const rawInsights = Array.isArray(root.insights) ? root.insights : [];
  const insights = rawInsights
    .map((ins, idx) => ({
      id: String(ins.id ?? `ins-${idx}`),
      title: String(ins.title ?? '').trim(),
      detail: String(ins.detail ?? ins.description ?? ins.message ?? '').trim(),
    }))
    .filter((ins) => ins.title && ins.detail);

  return {
    rangeLabel: String(root.range_label ?? root.rangeLabel ?? rangeBounds.label).trim(),
    summary: {
      totalHours,
      avgWeeklyHours: round1(
        s.avg_weekly_hours ?? s.avgWeeklyHours ?? totalHours / Math.max(1, rangeBounds.days / 7)
      ),
      completedSessions,
      skippedSessions,
      sessionCompletionRate: Number(sessionCompletionRate) || 0,
      completedTasks: Number(s.completed_tasks ?? s.completedTasks ?? 0) || 0,
      totalTasks: Number(s.total_tasks ?? s.totalTasks ?? 0) || 0,
      inProgressTasks: Number(s.in_progress_tasks ?? s.inProgressTasks ?? 0) || 0,
      overdueTasks: Number(s.overdue_tasks ?? s.overdueTasks ?? 0) || 0,
    },
    weeklyTrend,
    weeklyHistory: [...weeklyTrend].reverse(),
    subjectDistribution,
    insights,
  };
}

/**
 * Matches Stitch insufficient-history threshold: requires at least 2 completed focus sessions
 * (or recorded hours + tasks) to present meaningful trends.
 */
export function hasSufficientAnalyticsHistory(analytics) {
  if (!analytics?.summary) return false;
  return analytics.summary.completedSessions >= 2;
}
