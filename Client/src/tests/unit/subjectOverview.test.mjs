import assert from 'node:assert/strict';
import test from 'node:test';
import {
  formatDurationMinutes,
  normalizeSubjectOverviewPayload,
} from '../../features/subjects/services/subjectsService.js';
import {
  normalizeTask,
  normalizeTasksResponse,
} from '../../features/tasks/services/tasksService.js';
import { normalizeApiError } from '../../services/api/errorNormalizer.js';

test('formatDurationMinutes formats minutes into readable hour/minute labels', () => {
  assert.equal(formatDurationMinutes(90), '1h 30m');
  assert.equal(formatDurationMinutes(60), '1h');
  assert.equal(formatDurationMinutes(45), '45m');
  assert.equal(formatDurationMinutes(0), '0m');
});

test('normalizeTask and normalizeTasksResponse map SRS task records consistently', () => {
  const tasks = normalizeTasksResponse({
    tasks: [
      { id: 1, subject_id: 10, title: 'PS 4', status: 'pending', priority: 'high' },
      { id: 2, subject_id: 10, title: 'Lab 2', status: 'completed', completed_at: '2026-11-22' },
      { id: 3, subject_id: 10, title: 'Overdue HW', status: 'overdue' },
    ],
  });

  assert.equal(tasks.length, 3);
  assert.equal(tasks[0].subjectId, '10');
  assert.equal(tasks[1].isCompleted, true);
  assert.equal(tasks[2].isOverdue, true);
  assert.equal(normalizeTask({ title: 'No ID' }), null);
});

test('normalizeSubjectOverviewPayload normalizes subject, tasks, exams, topics, sessions, and history', () => {
  const overview = normalizeSubjectOverviewPayload({
    data: {
      subject: {
        id: 'cs-301',
        name: 'Algorithms & Complexity',
        code: 'CS 301',
        difficulty: 'Intensive',
        target_minutes: 360,
        color: 'teal',
        status: 'active',
      },
      tasks: [{ id: 't1', title: 'Problem Set 4', status: 'pending' }],
      exams: [{ id: 'e1', title: 'Midterm 2', days_remaining: 6, location: 'Room 204' }],
      topics: [
        { id: 'tp1', title: 'Divide & Conquer', status: 'completed' },
        { id: 'tp2', title: 'Dynamic Programming', status: 'in_progress' },
      ],
      study_sessions: [
        { id: 'ss1', title: 'DP Practice', actual_minutes: 90, status: 'completed' },
      ],
      study_history: {
        range_label: 'Nov 3 – Nov 30, 2026',
        weeks: [
          { label: 'Wk 10', hours: 5.8 },
          { label: 'Wk 11', hours: 4.5, is_current: true },
        ],
      },
    },
  });

  assert.ok(overview);
  assert.equal(overview.subject.id, 'cs-301');
  assert.equal(overview.tasks.length, 1);
  assert.equal(overview.exams[0].daysRemaining, 6);
  assert.equal(overview.topics.length, 2);
  assert.equal(overview.sessions[0].durationLabel, '1h 30m');
  assert.equal(overview.studyHistory.totalHours, 10.3);
  assert.equal(overview.weeklyProgress.loggedHours, 4.5);
  assert.equal(overview.weeklyProgress.targetHours, 6);
  assert.equal(overview.weeklyProgress.percent, 75);
  assert.equal(normalizeSubjectOverviewPayload(null), null);
});

test('normalizeApiError distinguishes missing subject (SUBJECT_NOT_FOUND) from missing endpoint and maps tasks errors', () => {
  const missingSubject = normalizeApiError(
    { response: { status: 404, data: { code: 'SUBJECT_NOT_FOUND' } } },
    'subjects'
  );
  assert.equal(missingSubject.code, 'SUBJECT_NOT_FOUND');
  assert.equal(missingSubject.title, 'Subject not found');

  const missingEndpoint = normalizeApiError({ response: { status: 404, data: {} } }, 'subjects');
  assert.equal(missingEndpoint.code, 'ENDPOINT_NOT_AVAILABLE');

  const taskNotFound = normalizeApiError(
    { response: { status: 404, data: { code: 'TASK_NOT_FOUND' } } },
    'tasks'
  );
  assert.equal(taskNotFound.code, 'TASK_NOT_FOUND');

  const taskNetwork = normalizeApiError({ message: 'Network Error' }, 'tasks');
  assert.equal(taskNetwork.code, 'NETWORK_ERROR');
  assert.equal(taskNetwork.title, 'Tasks service unavailable');
});
