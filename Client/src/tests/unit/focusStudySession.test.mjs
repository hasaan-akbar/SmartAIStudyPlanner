import assert from 'node:assert/strict';
import test from 'node:test';
import {
  computeTimerSnapshot,
  createSessionSubmissionKey,
  formatCountdownMMSS,
  formatElapsedHuman,
  serializeSessionCompletionPayload,
} from '../../features/sessions/validations/focusTimerUtils.js';

test('computeTimerSnapshot uses reliable wall-clock epoch deltas across background throttling and pauses', () => {
  const startMs = 1_700_000_000_000;
  // Simulate 10 min completed in an earlier segment + 14m 18s in current active segment (even if interval slept)
  const snap = computeTimerSnapshot({
    plannedMinutes: 90,
    accumulatedElapsedMs: 10 * 60 * 1000,
    segmentStartedAtMs: startMs,
    nowMs: startMs + (14 * 60 + 18) * 1000,
  });

  assert.equal(snap.elapsedMs, (24 * 60 + 18) * 1000);
  assert.equal(snap.remainingMs, (65 * 60 + 42) * 1000);
  assert.equal(snap.isOvertime, false);
  assert.equal(snap.progressPercent, 27);
  assert.equal(formatCountdownMMSS(snap.remainingMs), '65:42');
  assert.equal(formatElapsedHuman(snap.elapsedMs), '24m 18s');
});

test('computeTimerSnapshot tracks overtime accurately without going negative', () => {
  const startMs = 1_700_000_000_000;
  const snap = computeTimerSnapshot({
    plannedMinutes: 25,
    accumulatedElapsedMs: 0,
    segmentStartedAtMs: startMs,
    nowMs: startMs + 30 * 60 * 1000,
  });

  assert.equal(snap.remainingMs, 0);
  assert.equal(snap.isOvertime, true);
  assert.equal(snap.overtimeMs, 5 * 60 * 1000);
  assert.equal(snap.progressPercent, 100);
  assert.equal(formatCountdownMMSS(snap.overtimeMs), '05:00');
  assert.equal(formatElapsedHuman(3665 * 1000), '1h 01m 05s');
});

test('createSessionSubmissionKey generates unique idempotency keys and serializeSessionCompletionPayload formats SRS fields', () => {
  const k1 = createSessionSubmissionKey('s-42');
  const k2 = createSessionSubmissionKey('s-42');
  assert.match(k1, /^sess-submit-s-42-/);
  assert.notEqual(k1, k2);

  const payload = serializeSessionCompletionPayload({
    elapsedMs: (24 * 60 + 18) * 1000,
    plannedMinutes: 90,
    notes: 'Completed BFS queue trace.',
    subjectId: 'cs301',
    taskId: 'task-4',
    title: 'Graph Traversal Prep',
  });

  assert.equal(payload.actual_minutes, 24);
  assert.equal(payload.actual_seconds, 1458);
  assert.equal(payload.planned_minutes, 90);
  assert.equal(payload.subject_id, 'cs301');
  assert.equal(payload.task_id, 'task-4');
  assert.equal(payload.status, 'completed');
  assert.equal(payload.notes, 'Completed BFS queue trace.');
});
