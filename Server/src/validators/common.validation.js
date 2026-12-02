/**
 * Shared request validation primitives and reusable schema helpers (NFR-SEC-03, SRS §12.1).
 *
 * Designed as zero-external-dependency structural validators so the initialized backend
 * runs cleanly with the currently installed package set. Can be wrapped or replaced by
 * `zod` once approved in Phase 2 dependency updates.
 */

export const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
export const HEX_COLOR_REGEX = /^#[0-9A-Fa-f]{6}$/;
export const TIME_24H_REGEX = /^([01]\d|2[0-3]):([0-5]\d)(:[0-5]\d)?$/;
export const DATE_ONLY_REGEX = /^\d{4}-\d{2}-\d{2}$/;

/**
 * Checks whether a value is a positive integer or positive integer string (e.g., MySQL ID).
 * @param {unknown} value
 * @returns {boolean}
 */
export function isPositiveId(value) {
  if (typeof value === 'number') {
    return Number.isInteger(value) && value > 0;
  }
  if (typeof value === 'string') {
    return /^[1-9]\d*$/.test(value.trim());
  }
  return false;
}

/**
 * Checks whether a string is a non-empty trimmed string within optional length bounds.
 * @param {unknown} value
 * @param {{ min?: number, max?: number }} [bounds]
 * @returns {boolean}
 */
export function isNonEmptyString(value, { min = 1, max = 500 } = {}) {
  if (typeof value !== 'string') return false;
  const trimmed = value.trim();
  return trimmed.length >= min && trimmed.length <= max;
}

/**
 * Checks whether a value is a valid normalized email address.
 * @param {unknown} value
 * @returns {boolean}
 */
export function isValidEmail(value) {
  return typeof value === 'string' && value.trim().length <= 255 && EMAIL_REGEX.test(value.trim());
}

/**
 * Checks whether a value is a valid ISO-8601 date/time string.
 * @param {unknown} value
 * @returns {boolean}
 */
export function isValidIsoDate(value) {
  if (typeof value !== 'string' || !value.trim()) return false;
  const parsed = new Date(value);
  return !Number.isNaN(parsed.getTime());
}

/**
 * Validates standard pagination and sorting query parameters with explicit sort allowlisting (SRS §12.1).
 * @param {Record<string, unknown>} query
 * @param {{ allowedSortFields?: string[], maxLimit?: number }} [options]
 * @returns {{ errors: Record<string, string>, normalized: { page: number, limit: number, sortBy: string | null, sortOrder: 'asc' | 'desc' } }}
 */
export function validatePaginationQuery(query = {}, { allowedSortFields = [], maxLimit = 100 } = {}) {
  const errors = {};
  const page = query.page !== undefined ? Number(query.page) : 1;
  const rawLimit = query.pageSize ?? query.page_size ?? query.limit;
  const limit = rawLimit !== undefined ? Number(rawLimit) : 20;
  const sortBy = query.sortBy ? String(query.sortBy).trim() : null;
  const sortOrder = query.sortOrder ? String(query.sortOrder).trim().toLowerCase() : 'desc';

  if (!Number.isInteger(page) || page < 1) {
    errors.page = 'Page must be a positive integer.';
  }
  if (!Number.isInteger(limit) || limit < 1 || limit > maxLimit) {
    errors.limit = `Limit must be an integer between 1 and ${maxLimit}.`;
  }
  if (sortBy && allowedSortFields.length > 0 && !allowedSortFields.includes(sortBy)) {
    errors.sortBy = `Sort field must be one of: ${allowedSortFields.join(', ')}.`;
  }
  if (!['asc', 'desc'].includes(sortOrder)) {
    errors.sortOrder = "Sort order must be either 'asc' or 'desc'.";
  }

  return {
    errors,
    normalized: {
      page: Number.isInteger(page) && page >= 1 ? page : 1,
      limit: Number.isInteger(limit) && limit >= 1 && limit <= maxLimit ? limit : 20,
      sortBy,
      sortOrder: sortOrder === 'asc' ? 'asc' : 'desc',
    },
  };
}

/**
 * Builds a validator descriptor for `:id` route parameters.
 * @param {string} [paramName]
 * @returns {{ params: (params: Record<string, unknown>) => Record<string, string> }}
 */
export function idParamSchema(paramName = 'id') {
  return {
    params(params = {}) {
      const errors = {};
      if (!isPositiveId(params[paramName])) {
        errors[paramName] = `${paramName} must be a valid positive numeric identifier.`;
      }
      return errors;
    },
  };
}

export default {
  EMAIL_REGEX,
  HEX_COLOR_REGEX,
  TIME_24H_REGEX,
  DATE_ONLY_REGEX,
  isPositiveId,
  isNonEmptyString,
  isValidEmail,
  isValidIsoDate,
  validatePaginationQuery,
  idParamSchema,
};
