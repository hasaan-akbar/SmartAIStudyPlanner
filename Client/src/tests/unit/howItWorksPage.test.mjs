import assert from 'node:assert/strict';
import test from 'node:test';
import {
  AI_DRAFT_PREVIEW_BLOCKS,
  AVAILABILITY_PREVIEW_DAYS,
  ENROLLED_SUBJECTS_PREVIEW,
  PROFILE_SETUP_PREVIEW_FIELDS,
  SCHEDULING_PRIORITY_FACTORS,
  WORKFLOW_STEPS_CATALOG,
} from '../../features/dashboard/validations/howItWorksCatalog.js';

test('WORKFLOW_STEPS_CATALOG covers all 5 ordered student workflow stages accurately', () => {
  assert.equal(WORKFLOW_STEPS_CATALOG.length, 5);
  assert.deepEqual(
    WORKFLOW_STEPS_CATALOG.map((s) => s.stepNumber),
    [1, 2, 3, 4, 5]
  );

  // Step 4 explicitly communicates editable AI draft suggestions rather than automatic lock-in
  const step4 = WORKFLOW_STEPS_CATALOG[3];
  assert.equal(step4.accentTeal, true);
  assert.match(step4.description, /editable suggestions/i);
  assert.match(step4.description, /never locked in automatically/i);
});

test('SCHEDULING_PRIORITY_FACTORS defines all 4 transparent scheduling inputs and preview data is complete', () => {
  assert.equal(SCHEDULING_PRIORITY_FACTORS.length, 4);
  assert.deepEqual(
    SCHEDULING_PRIORITY_FACTORS.map((f) => f.key),
    ['proximity', 'topic-load', 'windows', 'overrides']
  );

  assert.equal(PROFILE_SETUP_PREVIEW_FIELDS.length, 4);
  assert.equal(ENROLLED_SUBJECTS_PREVIEW.length, 2);
  assert.equal(AVAILABILITY_PREVIEW_DAYS.length, 4);
  assert.equal(AI_DRAFT_PREVIEW_BLOCKS.length, 2);
});

test('How It Works content contains no bracket placeholders or fabricated AI claims', () => {
  const text = [
    ...WORKFLOW_STEPS_CATALOG.map((s) => `${s.title} ${s.description}`),
    ...SCHEDULING_PRIORITY_FACTORS.map((f) => `${f.title} ${f.description}`),
  ].join(' ');

  assert.equal(/\[[^\]]+\]/.test(text), false);
  assert.equal(/guaranteed grade|predicts your gpa|auto-submits|reads your mind/i.test(text), false);
});
