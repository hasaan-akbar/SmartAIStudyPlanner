/**
 * Pure Wall-Clock Focus Timer & Session Utilities (Screen 31)
 * All elapsed/remaining calculations derive strictly from epoch timestamps (`Date.now()`),
 * remaining accurate across background tab throttling, system sleep, and page reloads.
 */

export const FOCUS_DURATION_PRESETS = [25, 45, 60, 90];

export function computeTimerSnapshot({
  plannedMinutes = 60,
  accumulatedElapsedMs = 0,
  segmentStartedAtMs = null,
  nowMs = Date.now(),
}) {
  const safePlannedMins = Math.max(1, Number(plannedMinutes) || 60);
  const plannedDurationMs = safePlannedMins * 60 * 1000;
  const safeAccumulated = Math.max(0, Number(accumulatedElapsedMs) || 0);
  const activeDelta =
    typeof segmentStartedAtMs === 'number' && !Number.isNaN(segmentStartedAtMs)
      ? Math.max(0, nowMs - segmentStartedAtMs)
      : 0;

  const elapsedMs = safeAccumulated + activeDelta;
  const remainingMs = Math.max(0, plannedDurationMs - elapsedMs);
  const overtimeMs = Math.max(0, elapsedMs - plannedDurationMs);
  const isOvertime = elapsedMs > plannedDurationMs;
  const progressPercent = Math.min(100, Math.round((elapsedMs / plannedDurationMs) * 100));

  return {
    plannedDurationMs,
    elapsedMs,
    remainingMs,
    overtimeMs,
    isOvertime,
    progressPercent,
    actualMinutes: Math.max(1, Math.round(elapsedMs / 60000)),
  };
}

/**
 * Formats milliseconds as MM:SS (matching Stitch "65:42", "90:00", "00:00").
 */
export function formatCountdownMMSS(ms) {
  const totalSeconds = Math.max(0, Math.ceil((Number(ms) || 0) / 1000));
  const mins = Math.floor(totalSeconds / 60);
  const secs = totalSeconds % 60;
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

/**
 * Formats elapsed milliseconds as "24m 18s" or "1h 05m 12s".
 */
export function formatElapsedHuman(ms) {
  const totalSeconds = Math.max(0, Math.floor((Number(ms) || 0) / 1000));
  const hrs = Math.floor(totalSeconds / 3600);
  const mins = Math.floor((totalSeconds % 3600) / 60);
  const secs = totalSeconds % 60;

  if (hrs > 0) {
    return `${hrs}h ${String(mins).padStart(2, '0')}m ${String(secs).padStart(2, '0')}s`;
  }
  return `${mins}m ${String(secs).padStart(2, '0')}s`;
}

export function createSessionSubmissionKey(sessionId = 'adhoc') {
  const rand = Math.random().toString(36).slice(2, 10);
  return `sess-submit-${sessionId}-${Date.now()}-${rand}`;
}

export function serializeSessionCompletionPayload({
  elapsedMs,
  plannedMinutes,
  notes = '',
  startedAtIso = null,
  endedAtIso = new Date().toISOString(),
  subjectId = null,
  taskId = null,
  title = 'Focus Study Session',
}) {
  const elapsedSeconds = Math.max(0, Math.floor((Number(elapsedMs) || 0) / 1000));
  const actualMinutes = elapsedSeconds > 0 ? Math.max(1, Math.round(elapsedSeconds / 60)) : 0;
  const trimmedNotes = String(notes ?? '').trim();

  return {
    title: String(title || 'Focus Study Session').trim(),
    ...(subjectId ? { subject_id: subjectId, subjectId } : {}),
    ...(taskId ? { task_id: taskId, taskId } : {}),
    planned_minutes: Math.max(1, Number(plannedMinutes) || 60),
    plannedMinutes: Math.max(1, Number(plannedMinutes) || 60),
    actual_minutes: actualMinutes,
    actualMinutes,
    actual_seconds: elapsedSeconds,
    ...(startedAtIso ? { starts_at: startedAtIso, startsAt: startedAtIso } : {}),
    ends_at: endedAtIso,
    endsAt: endedAtIso,
    notes: trimmedNotes,
    status: 'completed',
  };
}
