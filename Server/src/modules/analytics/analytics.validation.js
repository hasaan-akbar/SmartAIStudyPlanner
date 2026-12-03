import { isValidIanaTimezone } from '../../utils/dateUtils.js';
import {
  DATE_ONLY_REGEX,
  isPositiveId,
  isValidIsoDate,
} from '../../validators/common.validation.js';

export const ALLOWED_ANALYTICS_RANGES = Object.freeze(['7d', '30d', 'sem', 'custom']);
export const MAX_ANALYTICS_RANGE_DAYS = 366;

function isValidDateOrIso(value) {
  if (typeof value !== 'string' || !value.trim()) return false;
  const trimmed = value.trim();
  if (DATE_ONLY_REGEX.test(trimmed)) {
    const [y, m, d] = trimmed.split('-').map(Number);
    const dt = new Date(Date.UTC(y, m - 1, d));
    return dt.getUTCFullYear() === y && dt.getUTCMonth() === m - 1 && dt.getUTCDate() === d;
  }
  return isValidIsoDate(trimmed);
}

/**
 * Parses a YYYY-MM-DD or ISO-8601 boundary string into a UTC Date.
 * For date-only strings, `isEnd` stretches to 23:59:59.999 UTC so the end day is inclusive.
 */
export function parseBoundaryTimestamp(rawValue, { isEnd = false } = {}) {
  if (typeof rawValue !== 'string' || !rawValue.trim()) return null;
  const trimmed = rawValue.trim();
  if (DATE_ONLY_REGEX.test(trimmed)) {
    const [y, m, d] = trimmed.split('-').map(Number);
    return isEnd
      ? new Date(Date.UTC(y, m - 1, d, 23, 59, 59, 999))
      : new Date(Date.UTC(y, m - 1, d, 0, 0, 0, 0));
  }
  const dt = new Date(trimmed);
  return Number.isNaN(dt.getTime()) ? null : dt;
}

/**
 * Validation schema for GET /api/v1/analytics/progress (FR-DASH-02).
 */
export const progressAnalyticsQuerySchema = {
  query(query = {}) {
    const errors = {};

    const rawFrom = query.from !== undefined && String(query.from).trim() !== ''
      ? String(query.from).trim()
      : null;
    const rawTo = query.to !== undefined && String(query.to).trim() !== ''
      ? String(query.to).trim()
      : null;

    const hasRangeParam = query.range !== undefined && String(query.range).trim() !== '';
    let range = hasRangeParam
      ? String(query.range).trim().toLowerCase()
      : rawFrom || rawTo
        ? 'custom'
        : '30d';

    if (!ALLOWED_ANALYTICS_RANGES.includes(range)) {
      errors.range = `range must be one of: ${ALLOWED_ANALYTICS_RANGES.join(', ')}.`;
    }

    if ((rawFrom && !rawTo) || (!rawFrom && rawTo)) {
      errors.from = 'Both from and to must be supplied together when specifying a date window.';
    }

    if (rawFrom && !isValidDateOrIso(rawFrom)) {
      errors.from = 'from must be a valid YYYY-MM-DD date or ISO-8601 timestamp.';
    }
    if (rawTo && !isValidDateOrIso(rawTo)) {
      errors.to = 'to must be a valid YYYY-MM-DD date or ISO-8601 timestamp.';
    }

    if (range === 'custom' && (!rawFrom || !rawTo)) {
      errors.from = 'Custom range requires both from and to parameters.';
    }

    let fromDate = null;
    let toDate = null;
    if (rawFrom && rawTo && !errors.from && !errors.to) {
      fromDate = parseBoundaryTimestamp(rawFrom, { isEnd: false });
      toDate = parseBoundaryTimestamp(rawTo, { isEnd: true });
      if (!fromDate || !toDate) {
        errors.from = 'Unable to parse from/to date boundaries.';
      } else if (toDate.getTime() < fromDate.getTime()) {
        errors.to = 'to must be on or after from.';
      } else {
        const spanDays = (toDate.getTime() - fromDate.getTime()) / (24 * 60 * 60 * 1000);
        if (spanDays > MAX_ANALYTICS_RANGE_DAYS) {
          errors.to = `Date range cannot exceed ${MAX_ANALYTICS_RANGE_DAYS} days.`;
        }
      }
    }

    const rawSubjectId = query.subject_id ?? query.subjectId;
    let subjectId = null;
    if (
      rawSubjectId !== undefined &&
      String(rawSubjectId).trim() !== '' &&
      String(rawSubjectId).trim().toLowerCase() !== 'all'
    ) {
      if (!isPositiveId(rawSubjectId)) {
        errors.subject_id = 'subject_id must be a valid positive numeric identifier.';
      } else {
        subjectId = Number(rawSubjectId);
      }
    }

    let timezone = null;
    if (query.timezone !== undefined && String(query.timezone).trim() !== '') {
      const tz = String(query.timezone).trim();
      if (!isValidIanaTimezone(tz)) {
        errors.timezone = 'timezone must be a valid IANA timezone identifier.';
      } else {
        timezone = tz;
      }
    }

    return {
      errors,
      value: {
        range,
        from: fromDate ? fromDate.toISOString() : null,
        to: toDate ? toDate.toISOString() : null,
        subjectId,
        timezone,
      },
    };
  },
};

export default {
  ALLOWED_ANALYTICS_RANGES,
  MAX_ANALYTICS_RANGE_DAYS,
  parseBoundaryTimestamp,
  progressAnalyticsQuerySchema,
};
