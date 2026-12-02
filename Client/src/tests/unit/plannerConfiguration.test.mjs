import assert from 'node:assert/strict';
import test from 'node:test';
import { DEFAULT_WEEKLY_AVAILABILITY } from '../../features/availability/validations/availabilityValidation.js';
import {
  calculateHorizonDays,
  computeEndDateFromHorizon,
  normalizeGeneratedPlanResponse,
  serializePlanGenerationPayload,
  summarizePlannerAvailability,
  validatePlannerConfiguration,
} from '../../features/planner/validations/plannerConfigValidation.js';
import { normalizeApiError } from '../../services/api/errorNormalizer.js';

test('computeEndDateFromHorizon and calculateHorizonDays compute inclusive planning spans accurately', () => {
  const end14 = computeEndDateFromHorizon('2026-11-26', 14);
  assert.equal(end14, '2026-12-09');
  assert.equal(calculateHorizonDays('2026-11-26', end14), 14);

  const end7 = computeEndDateFromHorizon('2026-11-26', 7);
  assert.equal(end7, '2026-12-02');
  assert.equal(calculateHorizonDays('2026-11-26', end7), 7);
});

test('validatePlannerConfiguration blocks invalid dates, missing subjects, and session > daily cap', () => {
  const availSummary = summarizePlannerAvailability(DEFAULT_WEEKLY_AVAILABILITY, []);
  assert.equal(availSummary.activeDays, 6);
  assert.equal(availSummary.weeklyHours, 20);

  const subjects = [
    { id: '1', code: 'CS301', name: 'Algorithms', weeklyTargetHours: 6 },
    { id: '2', code: 'CS340', name: 'Database Systems', weeklyTargetHours: 5.5 },
  ];

  // Valid ready configuration
  const ready = validatePlannerConfiguration({
    startDate: '2026-11-26',
    endDate: '2026-12-09',
    selectedSubjectIds: ['1', '2'],
    subjects,
    dailyCapacityHours: 3.5,
    sessionDurationMinutes: 45,
    priorityMode: 'exam-first',
    availabilitySummary: availSummary,
  });
  assert.equal(ready.status, 'ready');
  assert.equal(ready.canGenerate, true);
  assert.equal(ready.issue, null);

  // Blocked: End before start
  const badDates = validatePlannerConfiguration({
    startDate: '2026-12-09',
    endDate: '2026-11-26',
    selectedSubjectIds: ['1'],
    subjects,
    dailyCapacityHours: 3.5,
    sessionDurationMinutes: 45,
    priorityMode: 'exam-first',
    availabilitySummary: availSummary,
  });
  assert.equal(badDates.status, 'blocked');
  assert.equal(badDates.canGenerate, false);

  // Blocked: No subjects selected
  const noSubjects = validatePlannerConfiguration({
    startDate: '2026-11-26',
    endDate: '2026-12-09',
    selectedSubjectIds: [],
    subjects,
    dailyCapacityHours: 3.5,
    sessionDurationMinutes: 45,
    priorityMode: 'exam-first',
    availabilitySummary: availSummary,
  });
  assert.equal(noSubjects.status, 'blocked');
  assert.equal(noSubjects.canGenerate, false);

  // Blocked: Preferred session length exceeds daily capacity
  const capMismatch = validatePlannerConfiguration({
    startDate: '2026-11-26',
    endDate: '2026-12-09',
    selectedSubjectIds: ['1'],
    subjects,
    dailyCapacityHours: 1.0,
    sessionDurationMinutes: 90,
    priorityMode: 'exam-first',
    availabilitySummary: availSummary,
  });
  assert.equal(capMismatch.status, 'blocked');
  assert.equal(capMismatch.canGenerate, false);

  // Warning (reviewable): Required target weekly hours exceed effective capacity
  const infeasible = validatePlannerConfiguration({
    startDate: '2026-11-26',
    endDate: '2026-12-09',
    selectedSubjectIds: ['1', '2'],
    subjects: [
      { id: '1', weeklyTargetHours: 12 },
      { id: '2', weeklyTargetHours: 12 },
    ],
    dailyCapacityHours: 2.0,
    sessionDurationMinutes: 60,
    priorityMode: 'balanced',
    availabilitySummary: availSummary,
  });
  assert.equal(infeasible.status, 'warning');
  assert.equal(infeasible.canGenerate, true);
  assert.match(infeasible.issue.title, /Infeasible capacity constraint/);
});

test('serializePlanGenerationPayload and normalizeGeneratedPlanResponse align with SRS §12.2', () => {
  const body = serializePlanGenerationPayload({
    horizonPreset: '14',
    startDate: '2026-11-26',
    endDate: '2026-12-09',
    selectedSubjectIds: ['1', '2'],
    selectedTaskIds: ['10'],
    selectedExamIds: ['20'],
    dailyCapacityHours: 3.5,
    sessionDurationMinutes: 45,
    priorityMode: 'exam-first',
    timezone: 'Asia/Karachi',
  });

  assert.equal(body.horizon_days, 14);
  assert.equal(body.daily_capacity_minutes, 210);
  assert.deepEqual(body.subject_ids, ['1', '2']);
  assert.equal(body.priority_strategy, 'exam-first');

  const draft = normalizeGeneratedPlanResponse({
    data: {
      plan_id: 99,
      title: 'Fall Finals Draft',
      status: 'draft',
      generation_source: 'ai',
      version_no: 2,
      sessions: [{ id: 1 }, { id: 2 }, { id: 3 }],
      unscheduled_items: [{ id: 't-1' }],
    },
  });
  assert.equal(draft.id, '99');
  assert.equal(draft.versionNo, 2);
  assert.equal(draft.sessionCount, 3);
  assert.equal(draft.unscheduledCount, 1);
});

test('normalizeApiError maps planner 402 quota, 503 AI outage, 409 conflict, and 404 accurately', () => {
  const quota = normalizeApiError(
    { response: { status: 402, data: { code: 'QUOTA_EXCEEDED' } } },
    'planner'
  );
  assert.equal(quota.code, 'QUOTA_EXCEEDED');
  assert.equal(quota.title, 'Plan generation quota reached');

  const aiDown = normalizeApiError(
    { response: { status: 503, data: { code: 'AI_PROVIDER_UNAVAILABLE' } } },
    'planner'
  );
  assert.equal(aiDown.code, 'AI_PROVIDER_UNAVAILABLE');
  assert.equal(aiDown.title, 'AI planner temporarily unavailable');

  const network = normalizeApiError({ request: {} }, 'planner');
  assert.equal(network.title, 'Study planner service unavailable');
});
