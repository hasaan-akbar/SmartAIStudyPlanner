import {
  idParamSchema,
  isNonEmptyString,
  isValidEmail,
  validatePaginationQuery,
} from '../../validators/common.validation.js';

export const ALLOWED_SUPPORT_CATEGORIES = Object.freeze([
  'account',
  'planner',
  'subjects',
  'subscription',
  'technical',
  'general',
]);

export const ALLOWED_SUPPORT_STATUS_FILTERS = Object.freeze([
  'ALL',
  'OPEN',
  'IN_PROGRESS',
  'RESOLVED',
]);

const FORBIDDEN_SUPPORT_FIELDS = Object.freeze([
  'status',
  'assigned_admin_id',
  'assignedAdminId',
  'internal_note',
  'internalNote',
  'triage_notes_json',
]);

// Basic abuse/spam heuristics (excessive raw URL spam or script tags)
const URL_REGEX = /https?:\/\/[^\s]+/gi;
const SCRIPT_TAG_REGEX = /<\s*script\b/i;

/**
 * Validation schemas for Contact Support submission and authenticated user support history
 * (Screen 50, SRS §12.2).
 */
export const supportTicketIdSchema = idParamSchema('ticketId');

export const createSupportRequestSchema = {
  body(body = {}) {
    const errors = {};
    if (!body || typeof body !== 'object' || Array.isArray(body)) {
      return { errors: { body: 'Request body must be a JSON object.' } };
    }

    // Silent/explicit honeypot abuse check
    const honeypot = body.website ?? body.honeypot ?? body.hp_field;
    if (honeypot !== undefined && String(honeypot).trim() !== '') {
      errors.website = 'Automated spam submission rejected.';
    }

    for (const field of FORBIDDEN_SUPPORT_FIELDS) {
      if (Object.prototype.hasOwnProperty.call(body, field) && body[field] !== undefined) {
        errors[field] = `Field '${field}' is server-managed and cannot be submitted.`;
      }
    }

    const fullName = String(body.full_name ?? body.fullName ?? '').trim();
    const email = String(body.email ?? '').trim().toLowerCase();
    const category = String(body.category ?? '').trim().toLowerCase();
    const subject = String(body.subject ?? '').trim();
    const message = String(body.message ?? '').trim();

    if (!isNonEmptyString(fullName, { min: 2, max: 120 })) {
      errors.full_name = 'Full name must be between 2 and 120 characters.';
    }

    if (!isValidEmail(email) || email.length > 254) {
      errors.email = 'Please provide a valid email address.';
    }

    if (!ALLOWED_SUPPORT_CATEGORIES.includes(category)) {
      errors.category = `Category must be one of: ${ALLOWED_SUPPORT_CATEGORIES.join(', ')}.`;
    }

    if (!isNonEmptyString(subject, { min: 3, max: 160 })) {
      errors.subject = 'Subject must be between 3 and 160 characters.';
    } else if (SCRIPT_TAG_REGEX.test(subject)) {
      errors.subject = 'Subject contains disallowed markup.';
    }

    if (!isNonEmptyString(message, { min: 10, max: 3000 })) {
      errors.message = 'Message must be between 10 and 3000 characters.';
    } else if (SCRIPT_TAG_REGEX.test(message)) {
      errors.message = 'Message contains disallowed markup.';
    } else {
      const urls = message.match(URL_REGEX) || [];
      if (urls.length > 5) {
        errors.message = 'Message contains too many links and was flagged as spam.';
      }
    }

    return {
      errors,
      value: {
        full_name: fullName,
        email,
        category,
        subject,
        message,
      },
    };
  },
};

export const listMySupportRequestsSchema = {
  query(query = {}) {
    const { errors, normalized } = validatePaginationQuery(query, {
      defaultLimit: 10,
      maxLimit: 50,
    });

    let status = 'ALL';
    if (query.status !== undefined && String(query.status).trim() !== '') {
      const normalizedStatus = String(query.status).trim().toUpperCase().replace(/[\s-]+/g, '_');
      if (!ALLOWED_SUPPORT_STATUS_FILTERS.includes(normalizedStatus)) {
        errors.status = `status must be one of: ${ALLOWED_SUPPORT_STATUS_FILTERS.join(', ')}.`;
      } else {
        status = normalizedStatus;
      }
    }

    return {
      errors,
      value: {
        page: normalized.page,
        limit: normalized.limit,
        status,
      },
    };
  },
};

export default {
  ALLOWED_SUPPORT_CATEGORIES,
  ALLOWED_SUPPORT_STATUS_FILTERS,
  supportTicketIdSchema,
  createSupportRequestSchema,
  listMySupportRequestsSchema,
};
