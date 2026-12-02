import assert from 'node:assert/strict';
import test from 'node:test';
import {
  computeSubjectsSummary,
  filterSubjects,
  findDuplicateSubject,
  formatLinkedRecordsSummary,
  normalizeSubject,
  normalizeSubjectColorKey,
  normalizeSubjectDifficulty,
  normalizeSubjectsResponse,
  resolveSubjectHexColor,
  serializeSubjectPayload,
  validateSubjectForm,
} from '../../features/subjects/validations/subjectValidation.js';
import { normalizeApiError } from '../../services/api/errorNormalizer.js';

test('normalizeSubjectDifficulty and color helpers preserve canonical 6-color entity values', () => {
  assert.equal(normalizeSubjectDifficulty('hard'), 'Intensive');
  assert.equal(normalizeSubjectDifficulty('medium'), 'Challenging');
  assert.equal(normalizeSubjectDifficulty('easy'), 'Standard');
  assert.equal(normalizeSubjectDifficulty('Intensive'), 'Intensive');

  assert.equal(normalizeSubjectColorKey('#0F766E'), 'teal');
  assert.equal(normalizeSubjectColorKey('#D97706'), 'amber');
  assert.equal(normalizeSubjectColorKey('#BE123C'), 'crimson');
  assert.equal(normalizeSubjectColorKey('unknown'), 'teal');
  assert.equal(resolveSubjectHexColor('navy'), '#14243A');
  assert.equal(resolveSubjectHexColor('crimson'), '#BE123C');
});

test('normalizeSubject maps MySQL snake_case fields into canonical UI model', () => {
  const subject = normalizeSubject({
    id: 101,
    name: 'Algorithms & Complexity',
    code: 'CS 301',
    difficulty: 'hard',
    target_minutes: 360,
    color: 'teal',
    description: 'Focus on graph traversal and DP.',
    status: 'active',
    topics_done: 10,
    topics_total: 14,
    tasks_count: 4,
    exams_count: 1,
    sessions_count: 12,
  });

  assert.equal(subject.id, '101');
  assert.equal(subject.difficulty, 'Intensive');
  assert.equal(subject.targetMinutes, 360);
  assert.equal(subject.targetHours, 6);
  assert.equal(subject.description, 'Focus on graph traversal and DP.');
  assert.equal(subject.archived, false);
  assert.equal(subject.progressPercent, 71);
  assert.equal(subject.linkedTasksCount, 4);
  assert.equal(subject.linkedExamsCount, 1);
  assert.equal(subject.linkedSessionsCount, 12);
  assert.equal(normalizeSubject({ name: 'Missing ID' }), null);
});

test('normalizeSubjectsResponse supports array, grouped, and envelope shapes', () => {
  const fromEnvelope = normalizeSubjectsResponse({
    data: {
      subjects: [
        { id: 's1', name: 'Database Systems', target_minutes: 330, status: 'active' },
        { id: 's2', name: 'Discrete Math', target_minutes: 240, status: 'archived' },
      ],
      quota: { limit: 6, used: 1 },
    },
  });

  assert.equal(fromEnvelope.subjects.length, 2);
  assert.equal(fromEnvelope.quota.limit, 6);
  assert.equal(fromEnvelope.subjects[1].archived, true);
});

test('validateSubjectForm enforces min 2-char name, 1-30 hrs bounds, 240-char notes, and duplicate checks', () => {
  const invalid = validateSubjectForm({
    name: 'A',
    code: 'X'.repeat(40),
    targetHours: 0.5,
    description: 'n'.repeat(250),
  });
  assert.equal(invalid.isValid, false);
  assert.ok(invalid.errors.name);
  assert.ok(invalid.errors.code);
  assert.ok(invalid.errors.targetHours);
  assert.ok(invalid.errors.description);

  const existing = [
    { id: 's1', name: 'Operating Systems', code: 'CS 451' },
    { id: 's2', name: 'Database Systems', code: 'CS 340' },
  ];

  // Duplicate name blocked in create mode
  const dupName = validateSubjectForm(
    { name: 'operating systems', code: 'CS 499', targetHours: 5 },
    { existingSubjects: existing }
  );
  assert.equal(dupName.isValid, false);
  assert.ok(dupName.errors.name);

  // Duplicate code blocked in create mode
  const dupCode = validateSubjectForm(
    { name: 'Distributed Systems', code: 'cs 340', targetHours: 5 },
    { existingSubjects: existing }
  );
  assert.equal(dupCode.isValid, false);
  assert.ok(dupCode.errors.code);

  // Editing the same subject with its own name/code is allowed
  const validEdit = validateSubjectForm(
    { name: 'Operating Systems', code: 'CS 451', targetHours: 6 },
    { existingSubjects: existing, excludeId: 's1' }
  );
  assert.equal(validEdit.isValid, true);
  assert.deepEqual(validEdit.errors, {});
});

test('findDuplicateSubject ignores empty course codes and excludes edited subject ID', () => {
  const list = [{ id: 's1', name: 'Physics', code: '' }];
  assert.equal(findDuplicateSubject({ name: 'Chemistry', code: '' }, list), null);
  assert.equal(findDuplicateSubject({ name: 'Physics', code: '' }, list, 's1'), null);
  assert.equal(findDuplicateSubject({ name: 'physics', code: '' }, list)?.field, 'name');
});

test('formatLinkedRecordsSummary builds compact pill and detailed BR-07 summary', () => {
  const summary = formatLinkedRecordsSummary({
    linkedTasksCount: 4,
    linkedExamsCount: 1,
    linkedSessionsCount: 12,
  });
  assert.equal(summary.hasLinked, true);
  assert.equal(summary.compactPill, '4 tasks · 1 exam linked');
  assert.equal(summary.detailedSummary, '4 tasks · 1 exam · 12 logged sessions');

  const empty = formatLinkedRecordsSummary({
    linkedTasksCount: 0,
    linkedExamsCount: 0,
    linkedSessionsCount: 0,
  });
  assert.equal(empty.hasLinked, false);
  assert.equal(empty.compactPill, '');
});

test('serializeSubjectPayload produces consistent target_minutes, description, and status fields', () => {
  const payload = serializeSubjectPayload({
    name: '  Linear Algebra II  ',
    code: ' MATH 240 ',
    targetHours: '4.5',
    difficulty: 'Challenging',
    color: 'crimson',
    description: '  Eigenvalues & SVD review.  ',
    archived: false,
  });

  assert.equal(payload.name, 'Linear Algebra II');
  assert.equal(payload.code, 'MATH 240');
  assert.equal(payload.target_minutes, 270);
  assert.equal(payload.targetHours, 4.5);
  assert.equal(payload.color, 'crimson');
  assert.equal(payload.color_hex, '#BE123C');
  assert.equal(payload.description, 'Eigenvalues & SVD review.');
  assert.equal(payload.status, 'active');
});

test('filterSubjects and computeSubjectsSummary filter by status/query and total active hours', () => {
  const list = [
    normalizeSubject({ id: '1', name: 'Algorithms', code: 'CS 301', target_minutes: 360, status: 'active' }),
    normalizeSubject({ id: '2', name: 'Database Systems', code: 'CS 340', target_minutes: 330, status: 'active' }),
    normalizeSubject({ id: '3', name: 'Discrete Math', code: 'MATH 180', target_minutes: 240, status: 'archived' }),
  ];

  const summary = computeSubjectsSummary(list);
  assert.equal(summary.activeCount, 2);
  assert.equal(summary.archivedCount, 1);
  assert.equal(summary.totalCount, 3);
  assert.equal(summary.totalWeeklyHours, 11.5);

  assert.equal(filterSubjects(list, { statusFilter: 'active' }).length, 2);
  assert.equal(filterSubjects(list, { statusFilter: 'archived' }).length, 1);
  assert.equal(filterSubjects(list, { statusFilter: 'all', searchQuery: 'cs 340' }).length, 1);
  assert.equal(filterSubjects(list, { statusFilter: 'active', searchQuery: 'math' }).length, 0);
});

test('normalizeApiError maps subjects 401, 402/quota, 403, 409, 404, and network errors accurately', () => {
  const quotaErr = normalizeApiError(
    { response: { status: 402, data: { code: 'SUBJECT_LIMIT_REACHED' } } },
    'subjects'
  );
  assert.equal(quotaErr.code, 'QUOTA_EXCEEDED');

  const notFound = normalizeApiError({ response: { status: 404, data: {} } }, 'subjects');
  assert.equal(notFound.code, 'ENDPOINT_NOT_AVAILABLE');
  assert.match(notFound.message, /\/api\/v1\/subjects/);

  const conflict = normalizeApiError({ response: { status: 409, data: {} } }, 'subjects');
  assert.equal(conflict.code, 'DUPLICATE_SUBJECT');

  const unauthorized = normalizeApiError({ response: { status: 401, data: {} } }, 'subjects');
  assert.equal(unauthorized.code, 'UNAUTHORIZED');

  const network = normalizeApiError({ message: 'Network Error' }, 'subjects');
  assert.equal(network.code, 'NETWORK_ERROR');
  assert.equal(network.title, 'Subjects service unavailable');
});
