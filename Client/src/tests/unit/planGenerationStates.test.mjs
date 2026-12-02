import assert from 'node:assert/strict';
import test from 'node:test';
import {
  createGenerationIdempotencyKey,
  deriveGenerationSteps,
  formatDurationShort,
  formatPlannedHoursLabel,
  normalizeGeneratedPlanResponse,
} from '../../features/planner/validations/plannerConfigValidation.js';
import { normalizeApiError } from '../../services/api/errorNormalizer.js';

test('normalizeGeneratedPlanResponse handles async pending/processing job payloads with backend progress', () => {
  const asyncJob = normalizeGeneratedPlanResponse({
    data: {
      job_id: 'job-8841',
      request_id: 'req-991',
      status: 'processing',
      stage: 'scheduling',
      stage_message: 'Checking exam deadlines and capacity',
      progress_percent: 62,
    },
  });

  assert.equal(asyncJob.jobId, 'job-8841');
  assert.equal(asyncJob.requestId, 'req-991');
  assert.equal(asyncJob.isAsyncInProgress, true);
  assert.equal(asyncJob.stage, 'scheduling');
  assert.equal(asyncJob.progressPercent, 62);
});

test('normalizeGeneratedPlanResponse normalizes completed draft sessions, planned hours, unscheduled items, and warnings', () => {
  const draft = normalizeGeneratedPlanResponse({
    plan: {
      id: 404,
      title: 'Finals Preparation Draft',
      status: 'draft',
      generation_source: 'ai',
      version_no: 3,
      warnings: [{ message: 'Daily cap split CS 229 Problem Set 3 across two days.' }],
      sessions: [
        {
          session_id: 's1',
          subject_code: 'CS 229',
          title: 'Problem Set 3',
          starts_at: '2026-11-27T18:00:00.000Z',
          ends_at: '2026-11-27T19:50:00.000Z',
          planned_minutes: 110,
        },
        {
          session_id: 's2',
          subject_code: 'MATH 104',
          title: 'Proof Draft',
          starts_at: '2026-11-28T16:00:00.000Z',
          ends_at: '2026-11-28T17:40:00.000Z',
          planned_minutes: 100,
        },
      ],
      unscheduled_tasks: [
        {
          task_id: 't9',
          subject_code: 'BIO 110',
          title: 'Optional Chapter 7 Notes',
          estimated_minutes: 90,
          reason: 'Insufficient remaining availability within your 3h/day cap.',
        },
      ],
    },
  });

  assert.equal(draft.id, '404');
  assert.equal(draft.isAsyncInProgress, false);
  assert.equal(draft.sessionCount, 2);
  assert.equal(draft.totalPlannedMinutes, 210);
  assert.equal(formatPlannedHoursLabel(draft.totalPlannedMinutes), '3.5 hours');
  assert.equal(formatDurationShort(110), '1h 50m');
  assert.equal(draft.sessions[0].displayTitle, 'CS 229 · Problem Set 3');
  assert.equal(draft.unscheduledCount, 1);
  assert.equal(draft.unscheduledItems[0].subjectLabel, 'BIO 110');
  assert.equal(draft.warnings.length, 1);
});

test('deriveGenerationSteps strictly mirrors real backend stage without fabricating progress', () => {
  const pendingSteps = deriveGenerationSteps({ lifecycleState: 'pending', backendStage: '' });
  assert.deepEqual(
    pendingSteps.map((s) => s.state),
    ['active', 'waiting', 'waiting']
  );

  const schedulingSteps = deriveGenerationSteps({
    lifecycleState: 'processing',
    backendStage: 'scheduling',
  });
  assert.deepEqual(
    schedulingSteps.map((s) => s.state),
    ['done', 'active', 'waiting']
  );

  const doneSteps = deriveGenerationSteps({ lifecycleState: 'succeeded', backendStage: '' });
  assert.deepEqual(
    doneSteps.map((s) => s.state),
    ['done', 'done', 'done']
  );
});

test('createGenerationIdempotencyKey generates unique keys and timeout errors normalize cleanly', () => {
  const k1 = createGenerationIdempotencyKey();
  const k2 = createGenerationIdempotencyKey();
  assert.match(k1, /^plan-gen-/);
  assert.notEqual(k1, k2);

  const timeoutErr = normalizeApiError({ code: 'ECONNABORTED', request: {} }, 'planner');
  assert.equal(timeoutErr.code, 'REQUEST_TIMEOUT');
  assert.equal(timeoutErr.title, 'Request timed out');
});
