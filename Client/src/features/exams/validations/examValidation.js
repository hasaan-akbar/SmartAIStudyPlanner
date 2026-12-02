/**
 * Canonical Examination Entity Validation, Strict Date/Time Validation, Calendar Grid & Summary Utilities
 * Aligns with SRS §11 (`exams` table: id, user_id, subject_id, title, starts_at, importance, location, notes)
 * and SRS BR-02 (consistent ISO UTC serialization + local calendar-day countdowns).
 */

export const EXAM_IMPORTANCE_OPTIONS = [
  { value: 'Quiz · Standard', shortLabel: 'Quiz', label: 'Quiz · Standard' },
  { value: 'Midterm · High', shortLabel: 'Midterm', label: 'Midterm · High' },
  { value: 'Final · High', shortLabel: 'Final', label: 'Final · High' },
];

export const EXAM_RANGE_FILTER_OPTIONS = [
  { value: 'upcoming', label: 'All upcoming dates' },
  { value: '7', label: 'Next 7 days (Imminent)' },
  { value: '14', label: 'Next 14 days' },
  { value: '30', label: 'Next 30 days' },
  { value: 'past', label: 'Past examinations' },
  { value: 'all', label: 'All exams (upcoming & past)' },
];

export const MIN_EXAM_TITLE_LENGTH = 2;
export const MAX_EXAM_TITLE_LENGTH = 160;
export const MAX_EXAM_LOCATION_LENGTH = 120;
export const MAX_EXAM_NOTES_LENGTH = 500;
export const MAX_SYLLABUS_TOPICS = 25;
export const MAX_SYLLABUS_TOPIC_LENGTH = 120;
export const MIN_VALID_EXAM_YEAR = 2000;
export const MAX_VALID_EXAM_YEAR = 2100;

/**
 * Strictly validates a YYYY-MM-DD date string (rejects calendar rollover like 2026-02-31
 * and out-of-range years) and optional HH:MM 24h time string.
 */
export function parseStrictExamDateAndTime(examDate, examTime = '09:00') {
  const cleanDate = String(examDate ?? '').trim();
  const dateMatch = /^(\d{4})-(\d{2})-(\d{2})$/.exec(cleanDate);
  if (!dateMatch) return null;

  const year = Number.parseInt(dateMatch[1], 10);
  const month = Number.parseInt(dateMatch[2], 10);
  const day = Number.parseInt(dateMatch[3], 10);

  if (year < MIN_VALID_EXAM_YEAR || year > MAX_VALID_EXAM_YEAR) return null;
  if (month < 1 || month > 12 || day < 1 || day > 31) return null;

  const cleanTime = String(examTime ?? '').trim() || '09:00';
  const timeMatch = /^(\d{2}):(\d{2})$/.exec(cleanTime);
  if (!timeMatch) return null;

  const hour = Number.parseInt(timeMatch[1], 10);
  const minute = Number.parseInt(timeMatch[2], 10);
  if (hour < 0 || hour > 23 || minute < 0 || minute > 59) return null;

  const constructed = new Date(year, month - 1, day, hour, minute, 0, 0);
  // Reject JS date rollover (e.g., Feb 30 rolling into March)
  if (
    constructed.getFullYear() !== year ||
    constructed.getMonth() !== month - 1 ||
    constructed.getDate() !== day
  ) {
    return null;
  }

  return constructed;
}

export function splitExamDateAndTime(rawStartsAt) {
  if (!rawStartsAt) return { examDate: '', examTime: '09:00' };
  const parsed = new Date(rawStartsAt);
  if (Number.isNaN(parsed.getTime())) return { examDate: '', examTime: '09:00' };
  const pad = (n) => String(n).padStart(2, '0');
  return {
    examDate: `${parsed.getFullYear()}-${pad(parsed.getMonth() + 1)}-${pad(parsed.getDate())}`,
    examTime: `${pad(parsed.getHours())}:${pad(parsed.getMinutes())}`,
  };
}

export function combineExamDateAndTime(examDate, examTime = '09:00') {
  const parsed = parseStrictExamDateAndTime(examDate, examTime);
  return parsed ? parsed.toISOString() : null;
}

/**
 * Computes consistent whole-day difference between today's local start-of-day and the exam's
 * local calendar date so countdown badges stay deterministic across timezones.
 */
export function computeDaysRemaining(rawStartsAt, now = new Date()) {
  if (!rawStartsAt) return null;
  const parsed = new Date(rawStartsAt);
  if (Number.isNaN(parsed.getTime())) return null;

  const startToday = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
  const startExamDay = new Date(
    parsed.getFullYear(),
    parsed.getMonth(),
    parsed.getDate()
  ).getTime();

  return Math.round((startExamDay - startToday) / (1000 * 60 * 60 * 24));
}

export function isExamDateInPast(examDate, now = new Date()) {
  const parsed = parseStrictExamDateAndTime(examDate, '00:00');
  if (!parsed) return false;
  const startToday = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
  return parsed.getTime() < startToday;
}

export function formatExamDateTime(rawStartsAt, fallbackLabel = null) {
  if (fallbackLabel) return String(fallbackLabel);
  if (!rawStartsAt) return 'Date TBD';
  const parsed = new Date(rawStartsAt);
  if (Number.isNaN(parsed.getTime())) return String(rawStartsAt);
  try {
    return new Intl.DateTimeFormat('en-US', {
      month: 'short',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
      hour12: false,
    }).format(parsed);
  } catch {
    return String(rawStartsAt);
  }
}

export function formatExamShortDate(rawStartsAt) {
  if (!rawStartsAt) return '';
  const parsed = new Date(rawStartsAt);
  if (Number.isNaN(parsed.getTime())) return '';
  try {
    return new Intl.DateTimeFormat('en-US', {
      month: 'short',
      day: 'numeric',
      year: 'numeric',
    }).format(parsed);
  } catch {
    return '';
  }
}

export function toExamDateTimeLocal(rawStartsAt) {
  const { examDate, examTime } = splitExamDateAndTime(rawStartsAt);
  return examDate ? `${examDate}T${examTime}` : '';
}

export function normalizeExamImportance(raw) {
  const value = String(raw ?? '').trim();
  if (!value) return 'Midterm · High';
  const lower = value.toLowerCase();
  if (lower === 'high' || lower === 'final' || lower.startsWith('final')) return 'Final · High';
  if (lower === 'medium' || lower === 'midterm' || lower.startsWith('midterm')) {
    return 'Midterm · High';
  }
  if (lower === 'low' || lower === 'standard' || lower === 'quiz' || lower.startsWith('quiz')) {
    return 'Quiz · Standard';
  }
  return value;
}

export function normalizeSyllabusTopics(rawTopics) {
  if (!Array.isArray(rawTopics)) return [];
  const seen = new Set();
  const result = [];
  for (const item of rawTopics) {
    const label =
      typeof item === 'string'
        ? item.trim()
        : item && typeof item === 'object'
          ? String(item.title ?? item.name ?? '').trim()
          : '';
    if (!label) continue;
    const clipped = label.slice(0, MAX_SYLLABUS_TOPIC_LENGTH);
    const key = clipped.toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    result.push(clipped);
    if (result.length >= MAX_SYLLABUS_TOPICS) break;
  }
  return result;
}

/**
 * Prevents duplicate exam records with the same normalized title, subject, and calendar date.
 */
export function findDuplicateExam(values, existingExams = [], excludeId = null) {
  const list = Array.isArray(existingExams) ? existingExams : [];
  const candidateTitle = String(values?.title ?? '').trim().toLowerCase();
  const candidateSubject = String(values?.subjectId ?? '').trim();
  const candidateDate = values?.examDate
    ? String(values.examDate).trim()
    : values?.startsAt
      ? splitExamDateAndTime(values.startsAt).examDate
      : '';

  if (!candidateTitle || !candidateDate) return null;

  for (const exam of list) {
    if (!exam) continue;
    if (excludeId !== null && excludeId !== undefined && String(exam.id) === String(excludeId)) {
      continue;
    }

    const existingTitle = String(exam.title ?? '').trim().toLowerCase();
    const existingSubject = String(exam.subjectId ?? '').trim();
    const existingDate = exam.startsAt ? splitExamDateAndTime(exam.startsAt).examDate : '';

    if (
      candidateTitle === existingTitle &&
      candidateSubject === existingSubject &&
      candidateDate === existingDate
    ) {
      return {
        field: 'title',
        existing: exam,
        message: `An examination titled "${exam.title}" is already scheduled on ${candidateDate} for this subject.`,
      };
    }
  }

  return null;
}

/**
 * Validates Add / Edit Examination form inputs, strictly rejecting invalid calendar dates/times.
 */
export function validateExamForm(values, { existingExams = [], excludeId = null } = {}) {
  const errors = {};
  const title = String(values?.title ?? '').trim();
  const location = String(values?.location ?? '').trim();
  const notes = String(values?.notes ?? '');

  if (!title || title.length < MIN_EXAM_TITLE_LENGTH) {
    errors.title = `Please enter an exam title (at least ${MIN_EXAM_TITLE_LENGTH} characters).`;
  } else if (title.length > MAX_EXAM_TITLE_LENGTH) {
    errors.title = `Exam title must be ${MAX_EXAM_TITLE_LENGTH} characters or fewer.`;
  }

  const hasSplitDate = values?.examDate !== undefined;
  if (hasSplitDate) {
    const cleanDate = String(values.examDate ?? '').trim();
    const cleanTime = String(values.examTime ?? '').trim() || '09:00';
    if (!cleanDate) {
      errors.examDate = 'Please select an examination date.';
    } else if (!parseStrictExamDateAndTime(cleanDate, cleanTime)) {
      errors.examDate = `Please enter a valid date (${MIN_VALID_EXAM_YEAR}–${MAX_VALID_EXAM_YEAR}) and start time.`;
    }
  } else {
    const startsAt = String(values?.startsAt ?? '').trim();
    if (!startsAt) {
      errors.startsAt = 'Please select an exam date and time.';
    } else {
      const parsed = new Date(startsAt);
      if (
        Number.isNaN(parsed.getTime()) ||
        parsed.getFullYear() < MIN_VALID_EXAM_YEAR ||
        parsed.getFullYear() > MAX_VALID_EXAM_YEAR
      ) {
        errors.startsAt = 'Please enter a valid exam date and time.';
      }
    }
  }

  if (location.length > MAX_EXAM_LOCATION_LENGTH) {
    errors.location = `Location must be ${MAX_EXAM_LOCATION_LENGTH} characters or fewer.`;
  }

  if (notes.length > MAX_EXAM_NOTES_LENGTH) {
    errors.notes = `Notes must be ${MAX_EXAM_NOTES_LENGTH} characters or fewer.`;
  }

  if (Array.isArray(values?.syllabusTopics) && values.syllabusTopics.length > MAX_SYLLABUS_TOPICS) {
    errors.syllabusTopics = `You can attach at most ${MAX_SYLLABUS_TOPICS} syllabus topics.`;
  }

  if (!errors.title && !errors.examDate && !errors.startsAt && existingExams.length > 0) {
    const duplicate = findDuplicateExam(values, existingExams, excludeId);
    if (duplicate) {
      errors[duplicate.field] = duplicate.message;
    }
  }

  return {
    isValid: Object.keys(errors).length === 0,
    errors,
  };
}

/**
 * Serializes exam form values into SRS §11 `exams` payload with consistent ISO UTC `starts_at`.
 */
export function serializeExamPayload(values) {
  const title = String(values?.title ?? '').trim();
  const subjectId = values?.subjectId ? String(values.subjectId).trim() : null;
  const location = String(values?.location ?? '').trim();
  const notes = String(values?.notes ?? '').trim();

  let startsAtIso = null;
  if (values?.examDate !== undefined) {
    startsAtIso = combineExamDateAndTime(values.examDate, values.examTime);
  } else if (values?.startsAt) {
    const parsed = new Date(values.startsAt);
    if (!Number.isNaN(parsed.getTime())) {
      startsAtIso = parsed.toISOString();
    }
  }

  const syllabusTopics = Array.isArray(values?.syllabusTopics)
    ? normalizeSyllabusTopics(values.syllabusTopics)
    : undefined;

  return {
    title,
    subject_id: subjectId,
    subjectId,
    starts_at: startsAtIso,
    startsAt: startsAtIso,
    importance: normalizeExamImportance(values?.importance),
    location: location || null,
    notes: notes || null,
    ...(syllabusTopics !== undefined ? { syllabus_topics: syllabusTopics, syllabusTopics } : {}),
  };
}

/**
 * Filters and chronologically sorts exams by subject, search query, and date range (upcoming / imminent / past / all).
 */
export function filterAndSortExams(
  exams,
  { subjectFilter = 'all', rangeFilter = 'upcoming', searchQuery = '' } = {}
) {
  const list = Array.isArray(exams) ? exams : [];
  const cleanQuery = String(searchQuery ?? '').trim().toLowerCase();

  const filtered = list.filter((exam) => {
    if (subjectFilter !== 'all') {
      const matchesId = exam.subjectId && String(exam.subjectId) === String(subjectFilter);
      const matchesCode =
        exam.subjectCode && exam.subjectCode.toLowerCase() === String(subjectFilter).toLowerCase();
      if (!matchesId && !matchesCode) return false;
    }

    const days = exam.daysRemaining;
    if (rangeFilter === 'upcoming') {
      if (days !== null && days < 0) return false;
    } else if (rangeFilter === 'past') {
      if (days === null || days >= 0) return false;
    } else if (rangeFilter === '7' || rangeFilter === '14' || rangeFilter === '30') {
      const maxDays = Number.parseInt(rangeFilter, 10);
      if (days === null || days < 0 || days > maxDays) return false;
    }

    if (cleanQuery) {
      const haystack = [exam.title, exam.subjectCode, exam.subjectName, exam.location, exam.importance]
        .filter(Boolean)
        .join(' ')
        .toLowerCase();
      if (!haystack.includes(cleanQuery)) return false;
    }

    return true;
  });

  return [...filtered].sort((a, b) => {
    const aTime = a.startsAt ? new Date(a.startsAt).getTime() : Number.POSITIVE_INFINITY;
    const bTime = b.startsAt ? new Date(b.startsAt).getTime() : Number.POSITIVE_INFINITY;
    const safeA = Number.isNaN(aTime) ? Number.POSITIVE_INFINITY : aTime;
    const safeB = Number.isNaN(bTime) ? Number.POSITIVE_INFINITY : bTime;
    if (rangeFilter === 'past') return safeB - safeA;
    return safeA - safeB;
  });
}

/**
 * Computes overview strip statistics: next exam, imminent exams (<= 14 days), total upcoming & past, and date range label.
 */
export function computeExamsOverview(exams) {
  const list = Array.isArray(exams) ? exams : [];
  const upcoming = list
    .filter((ex) => ex.daysRemaining === null || ex.daysRemaining >= 0)
    .sort((a, b) => {
      const ta = a.startsAt ? new Date(a.startsAt).getTime() : Number.POSITIVE_INFINITY;
      const tb = b.startsAt ? new Date(b.startsAt).getTime() : Number.POSITIVE_INFINITY;
      return ta - tb;
    });

  const pastCount = list.length - upcoming.length;
  const imminent14 = upcoming.filter(
    (ex) => ex.daysRemaining !== null && ex.daysRemaining >= 0 && ex.daysRemaining <= 14
  );

  const imminentSubjects = Array.from(
    new Set(imminent14.map((ex) => ex.subjectLabel).filter(Boolean))
  ).slice(0, 3);

  const datedUpcoming = upcoming.filter(
    (ex) => ex.startsAt && !Number.isNaN(new Date(ex.startsAt).getTime())
  );
  let rangeLabel = '';
  if (datedUpcoming.length === 1) {
    rangeLabel = formatExamShortDate(datedUpcoming[0].startsAt);
  } else if (datedUpcoming.length > 1) {
    const first = formatExamShortDate(datedUpcoming[0].startsAt);
    const last = formatExamShortDate(datedUpcoming[datedUpcoming.length - 1].startsAt);
    rangeLabel = first === last ? first : `${first} – ${last}`;
  }

  return {
    nextExam: upcoming[0] || null,
    imminentCount: imminent14.length,
    imminentSubjectsLabel: imminentSubjects.join(' & '),
    upcomingCount: upcoming.length,
    pastCount,
    rangeLabel,
  };
}

/**
 * Builds a Monday-first calendar grid for a given year & 0-indexed month, mapping exams onto their local calendar day.
 */
export function buildMonthCalendarGrid(year, monthIndex, exams = []) {
  const firstDay = new Date(year, monthIndex, 1);
  const daysInMonth = new Date(year, monthIndex + 1, 0).getDate();
  const leadingBlanks = (firstDay.getDay() + 6) % 7;

  const examsByDay = new Map();
  let monthExamCount = 0;

  for (const exam of Array.isArray(exams) ? exams : []) {
    if (!exam?.startsAt) continue;
    const parsed = new Date(exam.startsAt);
    if (Number.isNaN(parsed.getTime())) continue;
    if (parsed.getFullYear() === year && parsed.getMonth() === monthIndex) {
      const day = parsed.getDate();
      if (!examsByDay.has(day)) examsByDay.set(day, []);
      examsByDay.get(day).push(exam);
      monthExamCount += 1;
    }
  }

  const cells = [];
  for (let i = 0; i < leadingBlanks; i += 1) {
    cells.push({ key: `blank-start-${i}`, day: null, exams: [] });
  }
  for (let day = 1; day <= daysInMonth; day += 1) {
    cells.push({
      key: `${year}-${monthIndex}-${day}`,
      day,
      exams: examsByDay.get(day) || [],
    });
  }

  const remainder = cells.length % 7;
  if (remainder !== 0) {
    for (let i = 0; i < 7 - remainder; i += 1) {
      cells.push({ key: `blank-end-${i}`, day: null, exams: [] });
    }
  }

  const monthLabel = new Intl.DateTimeFormat('en-US', {
    month: 'long',
    year: 'numeric',
  }).format(firstDay);

  return {
    year,
    monthIndex,
    monthLabel,
    monthExamCount,
    cells,
  };
}
