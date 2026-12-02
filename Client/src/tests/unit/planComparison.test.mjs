import assert from 'node:assert/strict';
import test from 'node:test';
import {
  buildDetailedComparisonSections,
  COMPARISON_FILTER_CATEGORIES,
  mergeBackendPlanCatalog,
} from '../../app/constants/plans.js';

test('buildDetailedComparisonSections renders all 4 SRS categories and 10 comparison rows with zero bracket placeholders', () => {
  const sections = buildDetailedComparisonSections();
  assert.equal(COMPARISON_FILTER_CATEGORIES.length, 5);
  assert.equal(sections.length, 4);

  const totalRows = sections.reduce((acc, sec) => acc + sec.rows.length, 0);
  assert.equal(totalRows, 10);

  for (const sec of sections) {
    for (const row of sec.rows) {
      assert.equal(row.freeText.includes('['), false, `Bracket placeholder found in ${row.key}`);
      assert.equal(row.premiumText.includes('['), false, `Bracket placeholder found in ${row.key}`);
    }
  }
});

test('buildDetailedComparisonSections dynamically reflects live backend quota overrides', () => {
  const backendCatalog = mergeBackendPlanCatalog({
    data: {
      plans: [
        {
          plan_code: 'free',
          limits: {
            max_active_subjects: 4,
            max_active_tasks: 30,
            ai_generations_per_week: 2,
            history_window_days: 7,
          },
        },
        {
          plan_code: 'premium_monthly',
          amount_cents: 900,
          billing_cycle: 'monthly',
          limits: {
            max_active_subjects: 25,
            max_active_tasks: 500,
            ai_generations_per_week: 40,
            history_window_days: 365,
          },
        },
      ],
    },
  });

  const sections = buildDetailedComparisonSections(backendCatalog);
  const subjectsRow = sections[0].rows[0];
  const tasksRow = sections[0].rows[1];
  const aiRow = sections[1].rows[1];
  const historyRow = sections[2].rows[0];

  assert.match(subjectsRow.freeText, /4 active subjects/);
  assert.match(subjectsRow.premiumText, /25 active subjects/);
  assert.match(tasksRow.freeText, /30 active tasks/);
  assert.match(tasksRow.premiumText, /500 active tasks/);
  assert.match(aiRow.freeText, /2 generations \/ week/);
  assert.match(aiRow.premiumText, /40 generations \/ week/);
  assert.match(historyRow.freeText, /Last 7 days/);
  assert.match(historyRow.premiumText, /365 days/);
});
