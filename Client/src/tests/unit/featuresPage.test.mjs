import assert from 'node:assert/strict';
import test from 'node:test';
import {
  ANALYTICS_PREVIEW_SUBJECTS,
  DEADLINE_PREVIEW_ITEMS,
  FEATURE_JUMP_LINKS,
  FREE_VS_PREMIUM_HIGHLIGHTS,
  REMINDER_PREVIEW_CARDS,
  SUBJECT_PREVIEW_TOPICS,
  TIMETABLE_PREVIEW_DAYS,
  filterPreviewDeadlines,
} from '../../features/dashboard/validations/featuresCatalog.js';

test('FEATURE_JUMP_LINKS exposes all 5 Stitch anchor sections cleanly', () => {
  assert.deepEqual(
    FEATURE_JUMP_LINKS.map((l) => l.id),
    ['subject-management', 'deadlines', 'timetable', 'analytics', 'pricing-highlights']
  );
  for (const link of FEATURE_JUMP_LINKS) {
    assert.equal(link.href, `#${link.id}`);
  }
});

test('filterPreviewDeadlines filters sample deadlines between all and exams-only modes', () => {
  const allRows = filterPreviewDeadlines(DEADLINE_PREVIEW_ITEMS, 'all');
  assert.equal(allRows.length, 3);

  const examRows = filterPreviewDeadlines(DEADLINE_PREVIEW_ITEMS, 'exams');
  assert.equal(examRows.length, 1);
  assert.equal(examRows[0].deliverable, 'Algorithms Midterm');
  assert.equal(examRows[0].isExam, true);
});

test('feature showcase previews and Free vs Premium rows stay factual and placeholder-free', () => {
  assert.equal(SUBJECT_PREVIEW_TOPICS.length, 3);
  assert.equal(TIMETABLE_PREVIEW_DAYS.length, 4);
  assert.equal(ANALYTICS_PREVIEW_SUBJECTS.length, 3);
  assert.equal(REMINDER_PREVIEW_CARDS.length, 2);
  assert.equal(FREE_VS_PREMIUM_HIGHLIGHTS.length, 4);

  const combinedText = [
    ...SUBJECT_PREVIEW_TOPICS.map((t) => `${t.title} ${t.statusLabel}`),
    ...DEADLINE_PREVIEW_ITEMS.map((d) => `${d.deliverable} ${d.type} ${d.statusLabel}`),
    ...FREE_VS_PREMIUM_HIGHLIGHTS.map((r) => `${r.capability} ${r.free} ${r.premium}`),
  ].join(' ');

  assert.equal(/\[[^\]]+\]/.test(combinedText), false);
  assert.equal(/flashcards|quiz generator|voice tutor|mobile app/i.test(combinedText), false);
});
