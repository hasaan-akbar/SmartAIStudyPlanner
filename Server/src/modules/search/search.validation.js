export const MAX_SEARCH_QUERY_LENGTH = 120;
export const ALLOWED_SEARCH_TYPES = Object.freeze([
  'all',
  'subjects',
  'tasks',
  'exams',
  'sessions',
]);

const TYPE_ALIASES = Object.freeze({
  all: 'all',
  subject: 'subjects',
  subjects: 'subjects',
  task: 'tasks',
  tasks: 'tasks',
  exam: 'exams',
  exams: 'exams',
  session: 'sessions',
  sessions: 'sessions',
  study_session: 'sessions',
  study_sessions: 'sessions',
});

/**
 * Validation schema for Global Workspace Search (`GET /api/v1/search`).
 */
export const globalSearchQuerySchema = {
  query(query = {}) {
    const errors = {};

    const rawQ = query.q !== undefined ? String(query.q) : '';
    const trimmedQ = rawQ.replace(/\s+/g, ' ').trim();
    if (trimmedQ.length > MAX_SEARCH_QUERY_LENGTH) {
      errors.q = `Search query must not exceed ${MAX_SEARCH_QUERY_LENGTH} characters.`;
    }

    const rawType = String(query.type ?? 'all').trim().toLowerCase();
    const mappedType = TYPE_ALIASES[rawType];
    if (!mappedType || !ALLOWED_SEARCH_TYPES.includes(mappedType)) {
      errors.type = `type must be one of: ${ALLOWED_SEARCH_TYPES.join(', ')}.`;
    }

    const rawScope = String(query.scope ?? '').trim().toLowerCase();
    if (rawScope && rawScope !== 'all') {
      errors.scope = "scope must be 'all' when provided.";
    }

    let limit = 20;
    if (query.limit !== undefined && String(query.limit).trim() !== '') {
      const parsed = Number(query.limit);
      if (!Number.isInteger(parsed) || parsed < 1 || parsed > 50) {
        errors.limit = 'limit must be an integer between 1 and 50.';
      } else {
        limit = parsed;
      }
    }

    return {
      errors,
      value: {
        q: trimmedQ,
        type: mappedType || 'all',
        showAll: rawScope === 'all',
        limit,
      },
    };
  },
};

export default {
  MAX_SEARCH_QUERY_LENGTH,
  ALLOWED_SEARCH_TYPES,
  globalSearchQuerySchema,
};
