import assert from 'node:assert/strict';
import test from 'node:test';
import {
  detectPlanReviewConflicts,
  extractReviewSubjectLegend,
  groupSessionsIntoWeeks,
  normalizeReviewPlanDetails,
  updateDraftSessionSchedule,
} from '../../features/planner/validations/planReviewUtils.js';

test('normalizeReviewPlanDetails hydrates plan sessions, warnings, assumptions, rationale, and unscheduled tasks', () => {
  const plan = normalizeReviewPlanDetails({
    data: {
      plan_id: 'plan-77',
      title: 'Midterm Prep Plan',
      status: 'draft',
      generation_source: 'ai',
      version_no: 2,
      start_date: '2026-11-26',
      end_date: '2026-12-09',
      warnings: ['Thu evening blocked.'],
      assumptions: ['Max 4.5h/day cap applied.'],
      rationale_highlights: [
        { label: 'Overdue first', detail: 'ER Diagram scheduled Thu morning.' },
      ],
      sessions: [
        {
          session_id: 's1',
          subject_id: 'cs340',
          subject_code: 'CS 340',
          subject_name: 'Database Systems',
          subject_color: 'amber',
          title: 'ER Diagram Revision',
          starts_at: new Date(2026, 10, 26, 9, 0, 0).toISOString(),
          planned_minutes: 90,
          rationale: 'Marked overdue.',
        },
      ],
      unscheduled_items: [
        {
          task_id: 't5',
          title: 'Optional Reading',
          estimated_minutes: 60,
          reason: 'Omitted to keep 15 min breaks.',
        },
      ],
    },
  });

  assert.equal(plan.id, 'plan-77');
  assert.equal(plan.versionNo, 2);
  assert.equal(plan.sessions.length, 1);
  assert.equal(plan.sessions[0].subjectLabel, 'CS 340 · Database Systems');
  assert.equal(plan.warnings.length, 1);
  assert.equal(plan.assumptions.length, 1);
  assert.equal(plan.rationaleHighlights.length, 1);
  assert.equal(plan.unscheduledItems.length, 1);
});

test('detectPlanReviewConflicts flags hard draft overlaps, tight <15m buffers, and existing calendar collisions', () => {
  const at = (d, h, m = 0) => new Date(2026, 10, d, h, m, 0).toISOString();

  const draftSessions = [
    {
      id: 'd1',
      title: 'Algorithms Block',
      startsAt: at(26, 9, 0),
      endsAt: at(26, 10, 30),
      plannedMinutes: 90,
    },
    {
      id: 'd2',
      title: 'Overlapping Stats Block',
      startsAt: at(26, 10, 0),
      endsAt: at(26, 11, 0),
      plannedMinutes: 60,
    },
    {
      id: 'd3',
      title: 'Tight Turnaround Block',
      startsAt: at(26, 11, 5),
      endsAt: at(26, 12, 0),
      plannedMinutes: 55,
    },
    {
      id: 'd4',
      title: 'Friday Session',
      startsAt: at(27, 14, 0),
      endsAt: at(27, 15, 30),
      plannedMinutes: 90,
    },
  ];

  const existingCalendar = [
    {
      id: 'cal-1',
      title: 'Existing Lab Session',
      startsAt: at(27, 15, 0),
      endsAt: at(27, 16, 0),
      status: 'scheduled',
    },
    {
      id: 'cal-2',
      title: 'Completed Earlier Session',
      startsAt: at(27, 14, 0),
      endsAt: at(27, 15, 0),
      status: 'completed',
    },
  ];

  const analysis = detectPlanReviewConflicts(draftSessions, existingCalendar);
  assert.equal(analysis.hasHardOverlaps, true);
  assert.equal(analysis.hardOverlapSessionIds.has('d1'), true);
  assert.equal(analysis.hardOverlapSessionIds.has('d2'), true);
  assert.equal(analysis.hardOverlapSessionIds.has('d4'), true);
  assert.equal(analysis.conflictSessionIds.has('d3'), true);
  assert.equal(analysis.conflicts.some((c) => c.severity === 'warning'), true);
  assert.equal(analysis.conflicts.filter((c) => c.severity === 'error').length, 2);
});

test('groupSessionsIntoWeeks, extractReviewSubjectLegend, and updateDraftSessionSchedule organize and update edits cleanly', () => {
  const sessions = [
    {
      id: 's1',
      subjectId: '1',
      subjectLabel: 'CS 301 · Algorithms',
      subjectColor: 'teal',
      title: 'Graphs',
      startsAt: new Date(2026, 10, 26, 9, 0, 0).toISOString(),
      endsAt: new Date(2026, 10, 26, 10, 30, 0).toISOString(),
      plannedMinutes: 90,
    },
    {
      id: 's2',
      subjectId: '2',
      subjectLabel: 'MATH 240 · Linear Algebra',
      subjectColor: 'green',
      title: 'Eigenvalues',
      startsAt: new Date(2026, 11, 5, 10, 0, 0).toISOString(),
      endsAt: new Date(2026, 11, 5, 12, 0, 0).toISOString(),
      plannedMinutes: 120,
    },
  ];

  const weeks = groupSessionsIntoWeeks(sessions);
  assert.equal(weeks.length, 2);
  assert.equal(weeks[0].days.length, 1);
  assert.equal(weeks[1].days.length, 1);

  const legend = extractReviewSubjectLegend(sessions);
  assert.equal(legend.length, 2);
  assert.equal(legend[0].dotClass, 'bg-primary');
  assert.equal(legend[1].dotClass, 'bg-success');

  const updated = updateDraftSessionSchedule(sessions, 's1', {
    date: '2026-11-27',
    startTime: '14:00',
    plannedMinutes: 60,
  });
  assert.equal(updated[0].plannedMinutes, 60);
  assert.equal(new Date(updated[0].startsAt).getHours(), 14);
});
