import {
  idParamSchema,
  isNonEmptyString,
  isPositiveId,
  validatePaginationQuery,
} from '../../validators/common.validation.js';
import { parseStrictIsoDate } from '../tasks/task.validation.js';

export const MIN_EXAM_TITLE_LENGTH = 2;
export const MAX_EXAM_TITLE_LENGTH = 160;
export const MAX_EXAM_LOCATION_LENGTH = 120;
export const MAX_EXAM_NOTES_LENGTH = 500;
export const MAX_SYLLABUS_TOPICS = 25;
export const MAX_SYLLABUS_TOPIC_LENGTH = 120;

export const ALLOWED_EXAM_RANGE_FILTERS = new Set(['all', 'upcoming', 'past', '7', '14', '30']);
export const ALLOWED_EXAM_SORT_FIELDS = Object.freeze([
  'starts_at',
  'title',
  'importance',
  'created_at',
  'updated_at',
]);

const EXAM_IMPORTANCE_ALIASES = Object.freeze({
  quiz: 'Quiz · Standard',
  'quiz · standard': 'Quiz · Standard',
  'quiz - standard': 'Quiz · Standard',
  standard: 'Quiz · Standard',
  low: 'Quiz · Standard',
  midterm: 'Midterm · High',
  'midterm · high': 'Midterm · High',
  'midterm - high': 'Midterm · High',
  medium: 'Midterm · High',
  final: 'Final · High',
  'final · high': 'Final · High',
  'final - high': 'Final · High',
  high: 'Final · High',
});

const DATE_ONLY_PATTERN = /^(\d{4})-(\d{2})-(\d{2})$/;
const TIME_24H_PATTERN = /^([01]\d|2[0-3]):([0-5]\d)(?::00)?$/;

function isPlainObject(value) {
  return Boolean(value) && typeof value === 'object' && !Array.isArray(value);
}

/**
 * Resolves exam importance / type into one of the canonical SRS/Stitch labels:
 * `'Quiz · Standard' | 'Midterm · High' | 'Final · High'`.
 * Returns `null` for unrecognized values.
 */
export function resolveExamImportance(raw) {
  if (typeof raw !== 'string') return null;
  const key = raw.trim().toLowerCase().replace(/\s+/g, ' ');
  return EXAM_IMPORTANCE_ALIASES[key] || null;
}

export function deriveExamTypeCode(importance) {
  const lower = String(importance || '').toLowerCase();
  if (lower.startsWith('final')) return 'final';
  if (lower.startsWith('quiz') || lower === 'low' || lower === 'standard') return 'quiz';
  return 'midterm';
}

/**
 * Parses either an ISO `starts_at` string OR separate `examDate` + optional `examTime`
 * while strictly rejecting calendar rollovers (e.g., `2026-02-30`) and years outside `2000..2100`.
 */
export function parseExamStartDateTime(body = {}) {
  const rawStartsAt = body.starts_at !== undefined ? body.starts_at : body.startsAt;
  if (rawStartsAt !== undefined && rawStartsAt !== null && String(rawStartsAt).trim() !== '') {
    return parseStrictIsoDate(String(rawStartsAt));
  }

  const rawDate = body.exam_date !== undefined ? body.exam_date : body.examDate;
  if (rawDate !== undefined && rawDate !== null && String(rawDate).trim() !== '') {
    const cleanDate = String(rawDate).trim();
    const dateMatch = DATE_ONLY_PATTERN.exec(cleanDate);
    if (!dateMatch) return null;

    const year = Number(dateMatch[1]);
    const month = Number(dateMatch[2]);
    const day = Number(dateMatch[3]);
    if (year < 2000 || year > 2100) return null;

    const rawTime = body.exam_time !== undefined ? body.exam_time : body.examTime;
    const cleanTime =
      rawTime === undefined || rawTime === null || String(rawTime).trim() === ''
        ? '09:00'
        : String(rawTime).trim();

    const timeMatch = TIME_24H_PATTERN.exec(cleanTime);
    if (!timeMatch) return null;

    const hour = Number(timeMatch[1]);
    const minute = Number(timeMatch[2]);
    const constructed = new Date(Date.UTC(year, month - 1, day, hour, minute, 0, 0));

    if (
      constructed.getUTCFullYear() !== year ||
      constructed.getUTCMonth() !== month - 1 ||
      constructed.getUTCDate() !== day
    ) {
      return null;
    }

    return constructed;
  }

  return null;
}

function normalizeSyllabusTopicsInput(rawTopics, errors) {
  if (!Array.isArray(rawTopics)) {
    errors.syllabus_topics = 'syllabus_topics must be an array of topic strings.';
    return undefined;
  }
  if (rawTopics.length > MAX_SYLLABUS_TOPICS) {
    errors.syllabus_topics = `Syllabus topics may contain at most ${MAX_SYLLABUS_TOPICS} entries.`;
    return undefined;
  }

  const seen = new Set();
  const normalized = [];

  rawTopics.forEach((item, idx) => {
    const label =
      typeof item === 'string'
        ? item.trim()
        : isPlainObject(item)
          ? String(item.title ?? item.name ?? '').trim()
          : '';
    if (!label) {
      errors[`syllabus_topics[${idx}]`] = 'Each syllabus topic must be a non-empty string.';
      return;
    }
    if (label.length > MAX_SYLLABUS_TOPIC_LENGTH) {
      errors[`syllabus_topics[${idx}]`] =
        `Each syllabus topic must be ${MAX_SYLLABUS_TOPIC_LENGTH} characters or fewer.`;
      return;
    }
    const key = label.toLowerCase();
    if (!seen.has(key)) {
      seen.add(key);
      normalized.push(label);
    }
  });

  return normalized;
}

export const examIdSchema = idParamSchema('id');

export const listExamsQuerySchema = {
  query(query = {}) {
    const rawRange =
      query.range ?? query.rangeFilter ?? (query.status ? String(query.status) : 'all');
    const range = String(rawRange || 'all').trim().toLowerCase();
    const defaultSortOrder = range === 'past' ? 'desc' : 'asc';

    const paginationCheck = validatePaginationQuery(
      {
        ...query,
        limit: query.limit ?? query.pageSize ?? query.page_size ?? 50,
        sortBy: query.sortBy ?? 'starts_at',
        sortOrder: query.sortOrder ?? defaultSortOrder,
      },
      {
        allowedSortFields: ALLOWED_EXAM_SORT_FIELDS,
        maxLimit: 100,
      }
    );

    const errors = { ...paginationCheck.errors };

    if (!ALLOWED_EXAM_RANGE_FILTERS.has(range)) {
      errors.range = 'Range filter must be one of: all, upcoming, past, 7, 14, 30.';
    }

    const rawSubjectId = query.subjectId ?? query.subject_id;
    let subjectId = null;
    if (rawSubjectId !== undefined && String(rawSubjectId).trim() !== '' && rawSubjectId !== 'all') {
      if (!isPositiveId(rawSubjectId)) {
        errors.subjectId = 'subjectId must be a valid positive numeric identifier.';
      } else {
        subjectId = Number(rawSubjectId);
      }
    }

    const rawType = query.type ?? query.examType ?? query.importance;
    let importance = null;
    if (rawType !== undefined && String(rawType).trim() !== '' && String(rawType).toLowerCase() !== 'all') {
      importance = resolveExamImportance(String(rawType));
      if (!importance) {
        errors.type = 'Exam type/importance must be quiz, midterm, or final.';
      }
    }

    const rawDateFrom = query.dateFrom ?? query.date_from ?? query.startsFrom ?? query.from;
    const rawDateTo = query.dateTo ?? query.date_to ?? query.startsTo ?? query.to;
    let dateFrom = null;
    let dateTo = null;

    if (rawDateFrom !== undefined && String(rawDateFrom).trim() !== '') {
      dateFrom = parseStrictIsoDate(String(rawDateFrom));
      if (!dateFrom) {
        errors.dateFrom = 'dateFrom must be a valid ISO-8601 date or timestamp.';
      } else if (DATE_ONLY_PATTERN.test(String(rawDateFrom).trim())) {
        // Start of day UTC for inclusive range start
        dateFrom = new Date(
          Date.UTC(dateFrom.getUTCFullYear(), dateFrom.getUTCMonth(), dateFrom.getUTCDate(), 0, 0, 0, 0)
        );
      }
    }

    if (rawDateTo !== undefined && String(rawDateTo).trim() !== '') {
      dateTo = parseStrictIsoDate(String(rawDateTo));
      if (!dateTo) {
        errors.dateTo = 'dateTo must be a valid ISO-8601 date or timestamp.';
      }
    }

    if (dateFrom && dateTo && dateFrom.getTime() > dateTo.getTime()) {
      errors.dateTo = 'dateTo must be on or after dateFrom.';
    }

    const rawSearch = query.search ?? query.q ?? '';
    const search = String(rawSearch).trim();
    if (search.length > 100) {
      errors.search = 'Search query must be 100 characters or fewer.';
    }

    return {
      errors,
      value: {
        page: paginationCheck.normalized.page,
        limit: paginationCheck.normalized.limit,
        sortBy: paginationCheck.normalized.sortBy || 'starts_at',
        sortOrder: paginationCheck.normalized.sortOrder || defaultSortOrder,
        range,
        subjectId,
        importance,
        dateFrom,
        dateTo,
        search: search || null,
      },
    };
  },
};

export const createExamSchema = {
  body(body = {}) {
    if (!isPlainObject(body)) {
      return { errors: { body: 'Request body must be a valid JSON object.' } };
    }

    const errors = {};

    const title = String(body.title ?? '').trim();
    if (!isNonEmptyString(title, { min: MIN_EXAM_TITLE_LENGTH, max: MAX_EXAM_TITLE_LENGTH })) {
      errors.title = `Examination title must be between ${MIN_EXAM_TITLE_LENGTH} and ${MAX_EXAM_TITLE_LENGTH} characters.`;
    }

    const rawSubjectId = body.subject_id !== undefined ? body.subject_id : body.subjectId;
    let subjectId = null;
    if (!isPositiveId(rawSubjectId)) {
      errors.subject_id = 'A valid subject_id is required for an examination.';
    } else {
      subjectId = Number(rawSubjectId);
    }

    const startsAt = parseExamStartDateTime(body);
    if (!startsAt) {
      errors.starts_at = 'A valid exam date and start time (2000–2100) is required.';
    }

    const rawImportance = body.importance ?? body.type ?? body.exam_type;
    let importance = 'Midterm · High';
    if (rawImportance !== undefined && rawImportance !== null && String(rawImportance).trim() !== '') {
      const resolved = resolveExamImportance(String(rawImportance));
      if (!resolved) {
        errors.importance = 'Importance/type must be Quiz · Standard, Midterm · High, or Final · High.';
      } else {
        importance = resolved;
      }
    }

    let location = null;
    if (body.location !== undefined && body.location !== null) {
      if (typeof body.location !== 'string') {
        errors.location = 'Location must be a string.';
      } else if (body.location.trim().length > MAX_EXAM_LOCATION_LENGTH) {
        errors.location = `Location must not exceed ${MAX_EXAM_LOCATION_LENGTH} characters.`;
      } else {
        location = body.location.trim() || null;
      }
    }

    let notes = null;
    const rawNotes = body.notes !== undefined ? body.notes : body.description;
    if (rawNotes !== undefined && rawNotes !== null) {
      if (typeof rawNotes !== 'string') {
        errors.notes = 'Notes must be a string.';
      } else if (rawNotes.trim().length > MAX_EXAM_NOTES_LENGTH) {
        errors.notes = `Notes must not exceed ${MAX_EXAM_NOTES_LENGTH} characters.`;
      } else {
        notes = rawNotes.trim() || null;
      }
    }

    let syllabusTopics = [];
    const rawTopics =
      body.syllabus_topics !== undefined ? body.syllabus_topics : body.syllabusTopics;
    if (rawTopics !== undefined && rawTopics !== null) {
      const parsed = normalizeSyllabusTopicsInput(rawTopics, errors);
      if (parsed !== undefined) {
        syllabusTopics = parsed;
      }
    }

    return {
      errors,
      value: {
        title,
        subject_id: subjectId,
        starts_at: startsAt,
        importance,
        location,
        notes,
        syllabus_topics: syllabusTopics,
      },
    };
  },
};

export const updateExamSchema = {
  params: examIdSchema.params,
  body(body = {}) {
    if (!isPlainObject(body)) {
      return { errors: { body: 'Request body must be a valid JSON object.' } };
    }

    const errors = {};
    const updates = {};

    if (body.title !== undefined) {
      const title = String(body.title ?? '').trim();
      if (!isNonEmptyString(title, { min: MIN_EXAM_TITLE_LENGTH, max: MAX_EXAM_TITLE_LENGTH })) {
        errors.title = `Examination title must be between ${MIN_EXAM_TITLE_LENGTH} and ${MAX_EXAM_TITLE_LENGTH} characters.`;
      } else {
        updates.title = title;
      }
    }

    const hasSubjectId = body.subject_id !== undefined || body.subjectId !== undefined;
    if (hasSubjectId) {
      const rawSubjectId = body.subject_id !== undefined ? body.subject_id : body.subjectId;
      if (!isPositiveId(rawSubjectId)) {
        errors.subject_id = 'subject_id must be a valid positive numeric identifier.';
      } else {
        updates.subject_id = Number(rawSubjectId);
      }
    }

    const hasDateField =
      body.starts_at !== undefined ||
      body.startsAt !== undefined ||
      body.exam_date !== undefined ||
      body.examDate !== undefined;
    if (hasDateField) {
      const parsed = parseExamStartDateTime(body);
      if (!parsed) {
        errors.starts_at = 'Exam date and start time must be a valid ISO-8601 date/time (2000–2100).';
      } else {
        updates.starts_at = parsed;
      }
    }

    const hasImportance =
      body.importance !== undefined || body.type !== undefined || body.exam_type !== undefined;
    if (hasImportance) {
      const rawImportance = body.importance ?? body.type ?? body.exam_type;
      const resolved = resolveExamImportance(String(rawImportance ?? ''));
      if (!resolved) {
        errors.importance = 'Importance/type must be Quiz · Standard, Midterm · High, or Final · High.';
      } else {
        updates.importance = resolved;
      }
    }

    if (body.location !== undefined) {
      if (body.location === null) {
        updates.location = null;
      } else if (typeof body.location !== 'string') {
        errors.location = 'Location must be a string.';
      } else if (body.location.trim().length > MAX_EXAM_LOCATION_LENGTH) {
        errors.location = `Location must not exceed ${MAX_EXAM_LOCATION_LENGTH} characters.`;
      } else {
        updates.location = body.location.trim() || null;
      }
    }

    const hasNotes = body.notes !== undefined || body.description !== undefined;
    if (hasNotes) {
      const rawNotes = body.notes !== undefined ? body.notes : body.description;
      if (rawNotes === null) {
        updates.notes = null;
      } else if (typeof rawNotes !== 'string') {
        errors.notes = 'Notes must be a string.';
      } else if (rawNotes.trim().length > MAX_EXAM_NOTES_LENGTH) {
        errors.notes = `Notes must not exceed ${MAX_EXAM_NOTES_LENGTH} characters.`;
      } else {
        updates.notes = rawNotes.trim() || null;
      }
    }

    const hasTopics = body.syllabus_topics !== undefined || body.syllabusTopics !== undefined;
    if (hasTopics) {
      const rawTopics =
        body.syllabus_topics !== undefined ? body.syllabus_topics : body.syllabusTopics;
      const parsed = normalizeSyllabusTopicsInput(rawTopics, errors);
      if (parsed !== undefined) {
        updates.syllabus_topics = parsed;
      }
    }

    if (Object.keys(errors).length === 0 && Object.keys(updates).length === 0) {
      errors.body = 'Provide at least one editable examination field to update.';
    }

    return {
      errors,
      value: updates,
    };
  },
};

export default {
  ALLOWED_EXAM_RANGE_FILTERS,
  ALLOWED_EXAM_SORT_FIELDS,
  resolveExamImportance,
  deriveExamTypeCode,
  parseExamStartDateTime,
  examIdSchema,
  listExamsQuerySchema,
  createExamSchema,
  updateExamSchema,
};
