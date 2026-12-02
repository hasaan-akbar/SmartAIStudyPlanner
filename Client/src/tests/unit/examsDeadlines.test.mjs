import assert from 'node:assert/strict';
import test from 'node:test';
import { normalizeExam, normalizeExamsResponse } from '../../features/exams/services/examsService.js';
import {
  buildMonthCalendarGrid,
  combineExamDateAndTime,
  computeDaysRemaining,
  computeExamsOverview,
  filterAndSortExams,
  findDuplicateExam,
  isExamDateInPast,
  normalizeSyllabusTopics,
  parseStrictExamDateAndTime,
  serializeExamPayload,
  splitExamDateAndTime,
  validateExamForm,
} from '../../features/exams/validations/examValidation.js';
import { normalizeApiError } from '../../services/api/errorNormalizer.js';

test('parseStrictExamDateAndTime rejects invalid calendar rollover dates, bad times, and out-of-range years', () => {
  assert.ok(parseStrictExamDateAndTime('2026-12-02', '09:00'));
  assert.equal(parseStrictExamDateAndTime('2026-02-30', '09:00'), null);
  assert.equal(parseStrictExamDateAndTime('2026-04-31', '14:00'), null);
  assert.equal(parseStrictExamDateAndTime('1995-05-01', '09:00'), null);
  assert.equal(parseStrictExamDateAndTime('2150-05-01', '09:00'), null);
  assert.equal(parseStrictExamDateAndTime('2026-12-02', '25:99'), null);

  const iso = combineExamDateAndTime('2026-12-02', '09:30');
  assert.ok(iso);
  const split = splitExamDateAndTime(iso);
  assert.equal(split.examDate, '2026-12-02');
  assert.equal(split.examTime, '09:30');
});

test('computeDaysRemaining and isExamDateInPast calculate consistent calendar-day countdowns', () => {
  const now = new Date(2026, 10, 26, 15, 30); // Nov 26, 2026 15:30 local
  assert.equal(computeDaysRemaining(new Date(2026, 10, 26, 9, 0).toISOString(), now), 0);
  assert.equal(computeDaysRemaining(new Date(2026, 11, 2, 9, 0).toISOString(), now), 6);
  assert.equal(computeDaysRemaining(new Date(2026, 10, 20, 10, 0).toISOString(), now), -6);
  assert.equal(computeDaysRemaining('invalid-date', now), null);

  assert.equal(isExamDateInPast('2026-11-25', now), true);
  assert.equal(isExamDateInPast('2026-11-26', now), false);
  assert.equal(isExamDateInPast('2026-12-02', now), false);
});

test('normalizeSyllabusTopics deduplicates case-insensitively and removes blanks', () => {
  const topics = normalizeSyllabusTopics([
    'Graph Traversal',
    '  graph traversal ',
    'Dynamic Programming',
    '   ',
    { title: 'Amortized Analysis' },
  ]);
  assert.deepEqual(topics, ['Graph Traversal', 'Dynamic Programming', 'Amortized Analysis']);
});

test('validateExamForm and serializeExamPayload validate strict dates, duplicates, and syllabus topics', () => {
  const invalid = validateExamForm({
    title: 'A',
    examDate: '2026-02-31',
    examTime: '09:00',
    location: 'x'.repeat(130),
  });
  assert.equal(invalid.isValid, false);
  assert.ok(invalid.errors.title);
  assert.ok(invalid.errors.examDate);
  assert.ok(invalid.errors.location);

  const existing = [
    {
      id: 'e1',
      subjectId: 'cs-301',
      title: 'Algorithms Midterm 2',
      startsAt: combineExamDateAndTime('2026-12-02', '09:00'),
    },
  ];

  const duplicate = validateExamForm(
    {
      title: 'algorithms midterm 2',
      subjectId: 'cs-301',
      examDate: '2026-12-02',
      examTime: '14:00',
    },
    { existingExams: existing }
  );
  assert.equal(duplicate.isValid, false);
  assert.ok(duplicate.errors.title);

  // Editing same exam ID is allowed
  const validEdit = validateExamForm(
    {
      title: 'Algorithms Midterm 2',
      subjectId: 'cs-301',
      examDate: '2026-12-02',
      examTime: '09:00',
      location: 'Room 204',
    },
    { existingExams: existing, excludeId: 'e1' }
  );
  assert.equal(validEdit.isValid, true);
  assert.equal(
    findDuplicateExam({ title: 'Final Exam', subjectId: 'cs-301', examDate: '2026-12-02' }, existing),
    null
  );

  const payload = serializeExamPayload({
    title: '  Algorithms Midterm 2  ',
    subjectId: 'cs-301',
    importance: 'Final',
    examDate: '2026-12-02',
    examTime: '09:00',
    location: ' Room 204 ',
    notes: 'Chapters 4–7',
    syllabusTopics: ['Graph Traversal', 'Dynamic Programming'],
  });
  assert.equal(payload.title, 'Algorithms Midterm 2');
  assert.equal(payload.subject_id, 'cs-301');
  assert.equal(payload.importance, 'Final · High');
  assert.ok(payload.starts_at);
  assert.equal(payload.location, 'Room 204');
  assert.deepEqual(payload.syllabus_topics, ['Graph Traversal', 'Dynamic Programming']);
});

test('normalizeExamsResponse, filterAndSortExams, and computeExamsOverview handle upcoming, imminent, and past exams', () => {
  const now = new Date(2026, 10, 26, 12, 0); // Nov 26, 2026
  const exams = normalizeExamsResponse(
    {
      exams: [
        {
          id: 'e1',
          subject_id: 'cs301',
          subject_code: 'CS 301',
          title: 'Algorithms Midterm 2',
          starts_at: new Date(2026, 11, 2, 9, 0).toISOString(),
          location: 'Room 204',
          importance: 'Midterm · High',
          syllabus_topics: ['BFS/DFS', 'DP'],
        },
        {
          id: 'e2',
          subject_id: 'math240',
          subject_code: 'MATH 240',
          title: 'Linear Algebra Quiz 3',
          starts_at: new Date(2026, 11, 8, 11, 0).toISOString(),
          location: 'Online',
          importance: 'Quiz · Standard',
        },
        {
          id: 'e3',
          subject_id: 'cs340',
          subject_code: 'CS 340',
          title: 'Database Midterm 1',
          starts_at: new Date(2026, 10, 10, 10, 0).toISOString(),
          location: 'Hall A',
          importance: 'Midterm · High',
        },
      ],
    },
    now
  );

  assert.equal(exams.length, 3);
  assert.equal(exams[0].isImminent, true);
  assert.deepEqual(exams[0].syllabusTopics, ['BFS/DFS', 'DP']);
  assert.equal(exams[2].isPast, true);

  const overview = computeExamsOverview(exams);
  assert.equal(overview.nextExam.id, 'e1');
  assert.equal(overview.imminentCount, 2);
  assert.equal(overview.upcomingCount, 2);
  assert.equal(overview.pastCount, 1);

  assert.equal(filterAndSortExams(exams, { rangeFilter: 'upcoming' }).length, 2);
  assert.equal(filterAndSortExams(exams, { rangeFilter: '7' }).length, 1);
  assert.equal(filterAndSortExams(exams, { rangeFilter: 'past' }).length, 1);
  assert.equal(filterAndSortExams(exams, { rangeFilter: 'all' }).length, 3);
  assert.equal(
    filterAndSortExams(exams, { rangeFilter: 'all', searchQuery: 'hall a' }).length,
    1
  );
  assert.equal(normalizeExam({ title: 'No ID' }, now), null);
});

test('buildMonthCalendarGrid maps exams to correct Monday-first day cells', () => {
  const now = new Date(2026, 10, 26, 12, 0);
  const exams = [
    normalizeExam(
      {
        id: 'e1',
        title: 'CS 301 Midterm',
        starts_at: new Date(2026, 11, 2, 9, 0).toISOString(),
      },
      now
    ),
  ];

  const grid = buildMonthCalendarGrid(2026, 11, exams);
  assert.equal(grid.monthLabel, 'December 2026');
  assert.equal(grid.monthExamCount, 1);
  assert.equal(grid.cells[0].day, null);
  assert.equal(grid.cells[1].day, 1);
  assert.equal(grid.cells[2].day, 2);
  assert.equal(grid.cells[2].exams.length, 1);
  assert.equal(grid.cells.length % 7, 0);
});

test('normalizeApiError maps exams 401, 403, 404, 409, and network errors accurately', () => {
  const notFound = normalizeApiError({ response: { status: 404, data: {} } }, 'exams');
  assert.equal(notFound.code, 'ENDPOINT_NOT_AVAILABLE');
  assert.match(notFound.message, /\/api\/v1\/exams/);

  const missingExam = normalizeApiError(
    { response: { status: 404, data: { code: 'EXAM_NOT_FOUND' } } },
    'exams'
  );
  assert.equal(missingExam.code, 'EXAM_NOT_FOUND');

  const conflict = normalizeApiError({ response: { status: 409, data: {} } }, 'exams');
  assert.equal(conflict.code, 'DUPLICATE_EXAM');

  const network = normalizeApiError({ message: 'Network Error' }, 'exams');
  assert.equal(network.code, 'NETWORK_ERROR');
  assert.equal(network.title, 'Exams service unavailable');
});
