import assert from 'node:assert/strict';
import test from 'node:test';
import { normalizeTask } from '../../features/tasks/services/tasksService.js';
import {
  combineDueDateAndTime,
  computeTasksSummary,
  filterAndSortTasks,
  findDuplicateTask,
  formatTaskDuration,
  normalizeSubtasks,
  paginateTasks,
  serializeTaskPayload,
  splitDueDateAndTime,
  validateTaskForm,
} from '../../features/tasks/validations/taskValidation.js';
import { normalizeApiError } from '../../services/api/errorNormalizer.js';

test('formatTaskDuration formats minutes consistently for task tables', () => {
  assert.equal(formatTaskDuration(45), '45m');
  assert.equal(formatTaskDuration(60), '1h 00m');
  assert.equal(formatTaskDuration(75), '1h 15m');
  assert.equal(formatTaskDuration(0), '—');
});

test('splitDueDateAndTime and combineDueDateAndTime round-trip cleanly', () => {
  const iso = combineDueDateAndTime('2026-12-03', '18:30');
  assert.ok(iso);
  const split = splitDueDateAndTime(iso);
  assert.equal(split.dueDate, '2026-12-03');
  assert.equal(split.dueTime, '18:30');
  assert.equal(combineDueDateAndTime('', '23:59'), null);
});

test('normalizeSubtasks normalizes snake_case and sorts by sort_order', () => {
  const subtasks = normalizeSubtasks([
    { id: 2, title: 'Step 2', is_completed: false, sort_order: 2 },
    { id: 1, title: 'Step 1', is_completed: true, sort_order: 0 },
    { id: 3, title: '   ', is_completed: false, sort_order: 1 },
  ]);
  assert.equal(subtasks.length, 2);
  assert.equal(subtasks[0].title, 'Step 1');
  assert.equal(subtasks[0].isCompleted, true);
  assert.equal(subtasks[1].title, 'Step 2');
});

test('validateTaskForm enforces title, required due date, duration bounds, and duplicate detection', () => {
  const invalid = validateTaskForm(
    {
      title: 'A',
      dueDate: '',
      estimatedMinutes: 5,
      description: 'x'.repeat(550),
    },
    { requireDueDate: true }
  );
  assert.equal(invalid.isValid, false);
  assert.ok(invalid.errors.title);
  assert.ok(invalid.errors.dueDate);
  assert.ok(invalid.errors.estimatedMinutes);
  assert.ok(invalid.errors.description);

  const existing = [
    {
      id: 't1',
      subjectId: 'cs301',
      title: 'Problem Set 4',
      dueAt: combineDueDateAndTime('2026-12-03', '23:59'),
    },
  ];

  const dup = validateTaskForm(
    {
      title: 'problem set 4',
      subjectId: 'cs301',
      dueDate: '2026-12-03',
      dueTime: '18:00',
      estimatedMinutes: 90,
    },
    { existingTasks: existing, requireDueDate: true }
  );
  assert.equal(dup.isValid, false);
  assert.ok(dup.errors.title);

  // Editing the same task ID is permitted
  const validEdit = validateTaskForm(
    {
      title: 'Problem Set 4',
      subjectId: 'cs301',
      dueDate: '2026-12-03',
      dueTime: '23:59',
      estimatedMinutes: 90,
    },
    { existingTasks: existing, excludeId: 't1', requireDueDate: true }
  );
  assert.equal(validEdit.isValid, true);
  assert.equal(
    findDuplicateTask({ title: 'Different Task', subjectId: 'cs301', dueDate: '2026-12-03' }, existing),
    null
  );
});

test('serializeTaskPayload outputs SRS-aligned MySQL task and task_subtasks columns', () => {
  const payload = serializeTaskPayload({
    title: '  Problem Set 4  ',
    subjectId: 's-301',
    priority: 'High',
    dueDate: '2026-12-03',
    dueTime: '18:00',
    estimatedMinutes: '120',
    status: 'In Progress',
    description: 'Graph traversal proofs',
    subtasks: [
      { id: 'local-1', title: 'Write BFS proof', isCompleted: true },
      { id: 'st-9', title: 'Run benchmarks', isCompleted: false },
    ],
  });

  assert.equal(payload.title, 'Problem Set 4');
  assert.equal(payload.subject_id, 's-301');
  assert.equal(payload.priority, 'high');
  assert.equal(payload.estimated_minutes, 120);
  assert.equal(payload.status, 'in_progress');
  assert.ok(payload.due_at);
  assert.equal(payload.subtasks.length, 2);
  assert.equal(payload.subtasks[0].id, undefined);
  assert.equal(payload.subtasks[0].is_completed, true);
  assert.equal(payload.subtasks[0].sort_order, 0);
  assert.equal(payload.subtasks[1].id, 'st-9');
  assert.equal(payload.subtasks[1].sort_order, 1);
});

test('computeTasksSummary and filterAndSortTasks filter by status, subject, priority, due date, search, and sort order', () => {
  const now = new Date('2026-11-28T12:00:00.000Z');
  const list = [
    normalizeTask(
      {
        id: 't1',
        subject_id: 'cs340',
        subject_code: 'CS 340',
        title: 'ER Diagram Revision',
        due_at: '2026-11-25T23:59:00.000Z',
        priority: 'high',
        estimated_minutes: 75,
        status: 'pending',
      },
      { now }
    ),
    normalizeTask(
      {
        id: 't2',
        subject_id: 'cs301',
        subject_code: 'CS 301',
        title: 'Graph Traversal PS4',
        due_at: '2026-11-30T23:59:00.000Z',
        priority: 'high',
        estimated_minutes: 120,
        status: 'in_progress',
      },
      { now }
    ),
    normalizeTask(
      {
        id: 't3',
        subject_id: 'phil215',
        subject_code: 'PHIL 215',
        title: 'Ethics Essay',
        due_at: '2026-12-15T23:59:00.000Z',
        priority: 'low',
        estimated_minutes: 45,
        status: 'pending',
      },
      { now }
    ),
    normalizeTask(
      {
        id: 't4',
        subject_id: 'cs301',
        subject_code: 'CS 301',
        title: 'Greedy Lab',
        due_at: '2026-11-21T23:59:00.000Z',
        priority: 'medium',
        estimated_minutes: 60,
        status: 'completed',
      },
      { now }
    ),
  ];

  const summary = computeTasksSummary(list);
  assert.equal(summary.totalCount, 4);
  assert.equal(summary.activeCount, 3);
  assert.equal(summary.pendingCount, 2);
  assert.equal(summary.inProgressCount, 1);
  assert.equal(summary.completedCount, 1);
  assert.equal(summary.overdueCount, 1);

  assert.equal(filterAndSortTasks(list, { statusTab: 'in_progress', now }).length, 1);
  assert.equal(filterAndSortTasks(list, { dueFilter: 'overdue', now }).length, 1);
  assert.equal(filterAndSortTasks(list, { dueFilter: 'week', now }).length, 1);
  assert.equal(filterAndSortTasks(list, { subjectFilter: 'cs301', now }).length, 2);
  assert.equal(filterAndSortTasks(list, { searchQuery: 'ethics', now }).length, 1);

  const byDuration = filterAndSortTasks(list, { sortBy: 'duration-asc', now });
  assert.equal(byDuration[0].id, 't3');

  const byPriority = filterAndSortTasks(list, { sortBy: 'priority-desc', now });
  assert.equal(byPriority[0].priority, 'high');
  assert.equal(byPriority[byPriority.length - 1].priority, 'low');
});

test('paginateTasks slices pages accurately and clamps out-of-range page numbers', () => {
  const items = Array.from({ length: 23 }, (_, idx) => ({ id: String(idx + 1) }));
  const page1 = paginateTasks(items, 1, 10);
  assert.equal(page1.items.length, 10);
  assert.equal(page1.totalPages, 3);
  assert.equal(page1.startItem, 1);
  assert.equal(page1.endItem, 10);

  const page3 = paginateTasks(items, 99, 10);
  assert.equal(page3.currentPage, 3);
  assert.equal(page3.items.length, 3);
  assert.equal(page3.startItem, 21);
  assert.equal(page3.endItem, 23);
});

test('normalizeApiError maps tasks quota limit (402) and duplicate conflict (409) cleanly', () => {
  const quotaErr = normalizeApiError(
    { response: { status: 402, data: { code: 'TASK_LIMIT_REACHED' } } },
    'tasks'
  );
  assert.equal(quotaErr.code, 'QUOTA_EXCEEDED');

  const conflictErr = normalizeApiError({ response: { status: 409, data: {} } }, 'tasks');
  assert.equal(conflictErr.code, 'DUPLICATE_TASK');
});
