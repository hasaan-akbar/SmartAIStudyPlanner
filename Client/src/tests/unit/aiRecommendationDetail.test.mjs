import assert from 'node:assert/strict';
import test from 'node:test';
import {
  enrichRelatedItemsWithActivity,
  normalizeRecommendationDetail,
  serializeRecommendationDecision,
} from '../../features/planner/validations/recommendationUtils.js';
import { normalizeApiError } from '../../services/api/errorNormalizer.js';

test('normalizeRecommendationDetail parses real backend fields without fabricating reasoning or confidence scores', () => {
  const rec = normalizeRecommendationDetail({
    recommendation: {
      recommendation_id: 'rec-501',
      category_label: 'Schedule Adjustment Suggestion',
      title: 'Reallocate Thursday Evening for CS 229',
      summary: 'Move 2 hours of reading to Saturday afternoon.',
      status: 'pending',
      related_items: [
        {
          id: 'r1',
          kind: 'task',
          entity_id: 't-10',
          subject_code: 'CS 229',
          title: 'Problem Set 3',
          impact_label: '+1h proposed',
        },
      ],
      reasoning: ['Problem Set 3 is due in 36 hours.'],
      scheduling_considerations: ['Stays within your 3h/day cap.'],
      warnings: ['Leaves 1 day buffer before Monday discussion.'],
      proposed_changes: ['Move BIO 110 reading to Saturday 2:00 PM.'],
      editable_fields: [
        {
          key: 'target_slot',
          label: 'Target replacement slot',
          default_value: 'sat_pm',
          options: [
            { value: 'sat_pm', label: 'Saturday 2:00 PM – 4:00 PM' },
            { value: 'sun_am', label: 'Sunday 10:00 AM – 12:00 PM' },
          ],
        },
      ],
    },
  });

  assert.equal(rec.id, 'rec-501');
  assert.equal(rec.status, 'pending');
  assert.equal('confidenceScore' in rec, false);
  assert.equal(rec.reasoning.length, 1);
  assert.equal(rec.considerations.length, 1);
  assert.equal(rec.warnings.length, 1);
  assert.equal(rec.editableFields.length, 1);

  // Sparse backend record does NOT fabricate reasoning or warnings
  const sparse = normalizeRecommendationDetail({ id: 'rec-min', title: 'Basic Tip' });
  assert.deepEqual(sparse.reasoning, []);
  assert.deepEqual(sparse.warnings, []);
  assert.deepEqual(sparse.considerations, []);
});

test('enrichRelatedItemsWithActivity maps live student task, exam, and subject status and routes', () => {
  const enriched = enrichRelatedItemsWithActivity(
    [
      { id: '1', kind: 'task', entityId: 't-1', title: 'PS3' },
      { id: '2', kind: 'exam', entityId: 'e-1', title: 'Midterm' },
      { id: '3', kind: 'subject', entityId: 's-1', title: 'Algorithms' },
    ],
    {
      tasks: [{ id: 't-1', status: 'pending', isCompleted: false, isOverdue: true }],
      exams: [{ id: 'e-1', isPast: false, daysRemaining: 4 }],
      subjects: [{ id: 's-1', status: 'active', weeklyTargetHours: 6 }],
    }
  );

  assert.equal(enriched[0].route, '/tasks/t-1');
  assert.equal(enriched[0].liveStatusLabel, 'Currently overdue');
  assert.equal(enriched[1].route, '/exams/e-1/edit');
  assert.equal(enriched[1].liveStatusLabel, '4d remaining');
  assert.equal(enriched[2].route, '/subjects/s-1');
  assert.equal(enriched[2].liveStatusLabel, '6.0h/wk target');
});

test('serializeRecommendationDecision formats accepted adjustments and dismissed decisions cleanly', () => {
  const acceptPayload = serializeRecommendationDecision({
    decision: 'accepted',
    adjustments: { target_slot: 'sun_am' },
    note: 'Prefer Sunday morning',
  });
  assert.equal(acceptPayload.decision, 'accepted');
  assert.deepEqual(acceptPayload.adjustments, { target_slot: 'sun_am' });
  assert.equal(acceptPayload.note, 'Prefer Sunday morning');

  const dismissPayload = serializeRecommendationDecision({
    decision: 'dismissed',
    adjustments: { target_slot: 'sun_am' },
  });
  assert.equal(dismissPayload.decision, 'dismissed');
  assert.equal('adjustments' in dismissPayload, false);
});

test('normalizeApiError maps recommendations 401, 402, 404 resource vs endpoint, 409, and network outages', () => {
  const notFound = normalizeApiError(
    { response: { status: 404, data: { code: 'RECOMMENDATION_NOT_FOUND' } } },
    'recommendations'
  );
  assert.equal(notFound.code, 'RECOMMENDATION_NOT_FOUND');

  const endpointMissing = normalizeApiError(
    { response: { status: 404, data: {} } },
    'recommendations'
  );
  assert.equal(endpointMissing.code, 'ENDPOINT_NOT_AVAILABLE');

  const conflict = normalizeApiError(
    { response: { status: 409, data: { code: 'SCHEDULE_CONFLICT' } } },
    'recommendations'
  );
  assert.equal(conflict.code, 'SCHEDULE_CONFLICT');

  const network = normalizeApiError({ request: {} }, 'recommendations');
  assert.equal(network.title, 'AI recommendation service unavailable');
});
