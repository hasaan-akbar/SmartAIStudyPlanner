import assert from 'node:assert/strict';
import test from 'node:test';
import { normalizeTask } from '../../features/tasks/services/tasksService.js';
import { normalizeApiError } from '../../services/api/errorNormalizer.js';

test('normalizeTask hydrates embedded subtasks and scheduled study sessions for Task Detail', () => {
  const detail = normalizeTask({
    id: 'task-42',
    subject_id: 'cs-301',
    subject_code: 'CS 301',
    subject_name: 'Algorithms & Complexity',
    title: 'Problem Set 4: Graph Traversal',
    description: 'Complete BFS and DFS proofs.',
    due_at: '2026-11-25T23:59:00.000Z',
    priority: 'high',
    estimated_minutes: 120,
    status: 'in_progress',
    subtasks: [
      { id: 'st2', title: 'Implement DFS', is_completed: false, sort_order: 1 },
      { id: 'st1', title: 'Write BFS proof', is_completed: true, sort_order: 0 },
    ],
    study_sessions: [
      {
        id: 'sess-1',
        title: 'DFS Topological Sort Implementation',
        planned_minutes: 60,
        status: 'up_next',
      },
      {
        id: 'sess-2',
        title: 'Final Review',
        planned_minutes: 60,
        status: 'scheduled',
      },
    ],
  });

  assert.equal(detail.id, 'task-42');
  assert.equal(detail.status, 'in_progress');
  assert.equal(detail.isOverdue, true);
  assert.equal(detail.isCompleted, false);
  assert.equal(detail.subtasks.length, 2);
  assert.equal(detail.subtasks[0].id, 'st1');
  assert.equal(detail.subtasks[0].isCompleted, true);
  assert.equal(detail.sessions.length, 2);
  assert.equal(detail.sessions[0].isUpNext, true);
  assert.equal(detail.sessions[0].durationLabel, '1h 00m');
});

test('normalizeApiError maps deleted (410), missing (404), forbidden (403), and unauthorized (401) tasks accurately', () => {
  const deleted = normalizeApiError({ response: { status: 410, data: {} } }, 'tasks');
  assert.equal(deleted.code, 'TASK_DELETED');
  assert.equal(deleted.title, 'Task was deleted');

  const notFound = normalizeApiError(
    { response: { status: 404, data: { code: 'TASK_NOT_FOUND' } } },
    'tasks'
  );
  assert.equal(notFound.code, 'TASK_NOT_FOUND');

  const forbidden = normalizeApiError({ response: { status: 403, data: {} } }, 'tasks');
  assert.equal(forbidden.code, 'FORBIDDEN');

  const unauthorized = normalizeApiError({ response: { status: 401, data: {} } }, 'tasks');
  assert.equal(unauthorized.code, 'UNAUTHORIZED');
});
