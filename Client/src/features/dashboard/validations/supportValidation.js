/**
 * Pure Contact & Support form validation, category constants, idempotency helper,
 * and backend response normalizer (Screen 50).
 */

export const SUPPORT_INQUIRY_CATEGORIES = [
  { value: 'account', label: 'Account & Login' },
  { value: 'planner', label: 'Study Planner & AI Suggestions' },
  { value: 'subjects', label: 'Subjects, Tasks & Exams' },
  { value: 'subscription', label: 'Subscriptions & Billing' },
  { value: 'technical', label: 'Technical Issue' },
  { value: 'general', label: 'General Feedback' },
];

export const VALID_SUPPORT_CATEGORY_VALUES = SUPPORT_INQUIRY_CATEGORIES.map((c) => c.value);

export const SUPPORT_FIELD_LIMITS = {
  fullNameMax: 120,
  emailMax: 254,
  subjectMin: 3,
  subjectMax: 160,
  messageMin: 10,
  messageMax: 3000,
};

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export function createSupportIdempotencyKey() {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return `sup_${crypto.randomUUID()}`;
  }
  const rand = Math.random().toString(36).slice(2, 12);
  return `sup_${Date.now()}_${rand}`;
}

export function validateSupportForm(values = {}) {
  const fullName = String(values.fullName ?? '').trim();
  const email = String(values.email ?? '').trim();
  const category = String(values.category ?? '').trim();
  const subject = String(values.subject ?? '').trim();
  const message = String(values.message ?? '').trim();

  const errors = {};

  if (!fullName) {
    errors.fullName = 'Please enter your full name.';
  } else if (fullName.length > SUPPORT_FIELD_LIMITS.fullNameMax) {
    errors.fullName = `Full name must be ${SUPPORT_FIELD_LIMITS.fullNameMax} characters or fewer.`;
  }

  if (!email || !EMAIL_REGEX.test(email)) {
    errors.email = 'Please enter a valid email address.';
  } else if (email.length > SUPPORT_FIELD_LIMITS.emailMax) {
    errors.email = `Email address must be ${SUPPORT_FIELD_LIMITS.emailMax} characters or fewer.`;
  }

  if (!category || !VALID_SUPPORT_CATEGORY_VALUES.includes(category)) {
    errors.category = 'Please select an inquiry category.';
  }

  if (!subject) {
    errors.subject = 'Please enter a subject for your inquiry.';
  } else if (subject.length < SUPPORT_FIELD_LIMITS.subjectMin) {
    errors.subject = `Subject must be at least ${SUPPORT_FIELD_LIMITS.subjectMin} characters.`;
  } else if (subject.length > SUPPORT_FIELD_LIMITS.subjectMax) {
    errors.subject = `Subject must be ${SUPPORT_FIELD_LIMITS.subjectMax} characters or fewer.`;
  }

  if (message.length < SUPPORT_FIELD_LIMITS.messageMin) {
    errors.message = `Please include details about your inquiry (at least ${SUPPORT_FIELD_LIMITS.messageMin} characters).`;
  } else if (message.length > SUPPORT_FIELD_LIMITS.messageMax) {
    errors.message = `Detailed message must be ${SUPPORT_FIELD_LIMITS.messageMax} characters or fewer.`;
  }

  return {
    isValid: Object.keys(errors).length === 0,
    errors,
    sanitized: {
      fullName,
      email,
      category,
      subject,
      message,
    },
  };
}

/**
 * Builds the backend POST /api/v1/support/requests payload, attaching authenticated user
 * association when available (complementing the Authorization header).
 */
export function buildSupportRequestPayload({
  fullName,
  email,
  category,
  subject,
  message,
  authenticatedUser = null,
}) {
  const payload = {
    full_name: fullName,
    email,
    category,
    subject,
    message,
  };

  if (authenticatedUser?.id !== undefined && authenticatedUser?.id !== null) {
    const normalizedId = String(authenticatedUser.id).trim();
    if (normalizedId) {
      payload.user_id = normalizedId;
    }
  }

  return payload;
}

export function normalizeSupportSubmissionResponse(rawPayload, fallbackEmail = '') {
  const root =
    rawPayload && typeof rawPayload === 'object'
      ? rawPayload.data && typeof rawPayload.data === 'object'
        ? rawPayload.data
        : rawPayload
      : {};

  const ticketId = String(
    root.ticket_id ?? root.ticketId ?? root.reference_id ?? root.referenceId ?? root.id ?? ''
  ).trim();

  const email = String(root.email ?? fallbackEmail ?? '').trim();
  const status = String(root.status ?? 'received').trim().toLowerCase();

  return {
    ticketId: ticketId || null,
    email,
    status,
    submittedAt: root.created_at ?? root.createdAt ?? new Date().toISOString(),
  };
}
