/**
 * Centrally Managed Legal Information Content Catalog (Screen 54).
 *
 * IMPORTANT: Final counsel-approved Privacy Policy and Terms of Service copy has NOT yet been
 * supplied for Smart AI Study Planner. Each document explicitly declares `isApproved: false`
 * and identifies the required content scope awaiting legal review rather than presenting
 * fabricated legal wording as official policy.
 */

export const LEGAL_DOC_KEYS = {
  PRIVACY: 'privacy',
  TERMS: 'terms',
};

export const LEGAL_DOCUMENTS = {
  [LEGAL_DOC_KEYS.PRIVACY]: {
    key: LEGAL_DOC_KEYS.PRIVACY,
    tabLabel: 'Privacy Policy',
    title: 'Privacy Policy',
    isApproved: false,
    approvalBadge: 'Pending Legal Review · Draft Scope Outline',
    lastUpdatedLabel: 'Pending final counsel approval',
    pendingNotice:
      'Final, counsel-approved Privacy Policy text is not yet published. The sections below identify the required privacy disclosures awaiting formal legal review before production launch.',
    sections: [
      {
        id: 'priv-1',
        tocLabel: '1. Account Data',
        heading: '1. Account Data',
        requiredContentSummary:
          'Awaiting counsel-approved disclosure covering account registration details collected when a student creates a Smart AI Study Planner account (name, email address, authentication credentials, and subscription tier status).',
        subsections: [],
      },
      {
        id: 'priv-2',
        tocLabel: '2. Academic Information',
        heading: '2. Academic Information',
        requiredContentSummary:
          'Awaiting counsel-approved disclosure explaining how user-entered academic planning records are stored and processed strictly to deliver workspace functionality.',
        subsections: [
          {
            id: 'priv-2-1',
            tocLabel: '2.1 Subjects & Syllabus Topics',
            heading: '2.1 Subjects & Syllabus Topics',
            requiredContentSummary:
              'Awaiting counsel-approved wording detailing storage of course names, course codes, syllabus topics, and topic completion states.',
          },
          {
            id: 'priv-2-2',
            tocLabel: '2.2 Tasks, Exams & Study Logs',
            heading: '2.2 Tasks, Exams & Study Logs',
            requiredContentSummary:
              'Awaiting counsel-approved wording detailing storage of assignment due dates, examination dates, weekly availability preferences, saved timetables, and logged focus session durations.',
          },
        ],
      },
      {
        id: 'priv-3',
        tocLabel: '3. AI Provider Data Processing',
        heading: '3. AI Provider Data Processing',
        requiredContentSummary:
          'Awaiting counsel-approved disclosure specifying what minimum scheduling parameters (such as subject titles, deadlines, and available hours) are sent to the AI planning provider to generate study plan suggestions, along with applicable data-training and retention restrictions.',
        subsections: [],
      },
      {
        id: 'priv-4',
        tocLabel: '4. Data Retention',
        heading: '4. Data Retention',
        requiredContentSummary:
          'Awaiting counsel-approved retention schedule defining how long account records, study plans, and session logs are retained while an account is active and following account closure.',
        subsections: [],
      },
      {
        id: 'priv-5',
        tocLabel: '5. Security Measures',
        heading: '5. Security Measures',
        requiredContentSummary:
          'Awaiting counsel-approved summary of technical and organizational safeguards—such as encrypted transport, hashed credentials, and access controls—used to protect student records.',
        subsections: [],
      },
      {
        id: 'priv-6',
        tocLabel: '6. Account Deletion',
        heading: '6. Account Deletion',
        requiredContentSummary:
          'Awaiting counsel-approved explanation of how students can request or initiate permanent account deletion from Settings → Data & Privacy or via Support, and what data is removed upon confirmation.',
        subsections: [],
      },
    ],
  },

  [LEGAL_DOC_KEYS.TERMS]: {
    key: LEGAL_DOC_KEYS.TERMS,
    tabLabel: 'Terms of Service',
    title: 'Terms of Service',
    isApproved: false,
    approvalBadge: 'Pending Legal Review · Draft Scope Outline',
    lastUpdatedLabel: 'Pending final counsel approval',
    pendingNotice:
      'Final, counsel-approved Terms of Service text is not yet published. The sections below identify the required terms awaiting formal legal review before production launch.',
    sections: [
      {
        id: 'terms-1',
        tocLabel: '1. Account Responsibilities',
        heading: '1. Account Responsibilities',
        requiredContentSummary:
          'Awaiting counsel-approved language defining user responsibilities for maintaining accurate registration information, safeguarding login credentials, and activity occurring under a student account.',
        subsections: [],
      },
      {
        id: 'terms-2',
        tocLabel: '2. Acceptable Use',
        heading: '2. Acceptable Use',
        requiredContentSummary:
          'Awaiting counsel-approved acceptable use terms addressing unauthorized access, automated scraping, interference with platform stability, and misuse of AI planning endpoints.',
        subsections: [],
      },
      {
        id: 'terms-3',
        tocLabel: '3. Subscriptions & Plan Tiers',
        heading: '3. Subscriptions & Plan Tiers',
        requiredContentSummary:
          'Awaiting counsel-approved terms describing the Free and Premium plan tiers and clarifying that Premium upgrades apply to the existing student account.',
        subsections: [],
      },
      {
        id: 'terms-4',
        tocLabel: '4. Billing & Commercial Terms',
        heading: '4. Billing & Commercial Terms',
        requiredContentSummary:
          'Awaiting finalized, counsel-approved pricing, billing cycle, renewal, cancellation, and refund terms prior to commercial launch.',
        subsections: [],
      },
      {
        id: 'terms-5',
        tocLabel: '5. AI Limitations & User Control',
        heading: '5. AI Limitations & User Control',
        requiredContentSummary:
          'Awaiting counsel-approved terms clarifying that AI-generated study plans are automated scheduling suggestions only and that students remain responsible for verifying academic deadlines, exam dates, and saved schedules.',
        subsections: [],
      },
      {
        id: 'terms-6',
        tocLabel: '6. Service Availability',
        heading: '6. Service Availability',
        requiredContentSummary:
          'Awaiting counsel-approved provisions addressing planned maintenance windows, service updates, and availability disclaimers.',
        subsections: [],
      },
    ],
  },
};

export const LEGAL_DOCUMENT_ORDER = [LEGAL_DOC_KEYS.PRIVACY, LEGAL_DOC_KEYS.TERMS];

/**
 * Resolves the active legal document ('privacy' | 'terms') from URL hash, query param, or route default.
 */
export function resolveLegalDocumentFromLocation({
  hash = '',
  search = '',
  defaultDoc = LEGAL_DOC_KEYS.PRIVACY,
} = {}) {
  const normalizedHash = String(hash ?? '')
    .replace(/^#/, '')
    .trim()
    .toLowerCase();

  if (normalizedHash === 'terms' || normalizedHash.startsWith('terms-')) {
    return LEGAL_DOC_KEYS.TERMS;
  }
  if (normalizedHash === 'privacy' || normalizedHash.startsWith('priv-')) {
    return LEGAL_DOC_KEYS.PRIVACY;
  }

  const params = new URLSearchParams(search || '');
  const queryDoc = String(params.get('doc') ?? '')
    .trim()
    .toLowerCase();
  if (queryDoc === 'terms') return LEGAL_DOC_KEYS.TERMS;
  if (queryDoc === 'privacy') return LEGAL_DOC_KEYS.PRIVACY;

  return defaultDoc === LEGAL_DOC_KEYS.TERMS ? LEGAL_DOC_KEYS.TERMS : LEGAL_DOC_KEYS.PRIVACY;
}

/**
 * Filters sections (including nested subsections) within the active legal document.
 */
export function filterLegalSections(sections = [], searchQuery = '') {
  const normalized = String(searchQuery ?? '')
    .trim()
    .toLowerCase();
  if (!normalized) return sections;

  return sections.filter((section) => {
    const subsectionText = Array.isArray(section.subsections)
      ? section.subsections
          .map((sub) => `${sub.heading} ${sub.requiredContentSummary}`)
          .join(' ')
      : '';
    const searchable = `${section.heading} ${section.requiredContentSummary} ${subsectionText}`.toLowerCase();
    return searchable.includes(normalized);
  });
}
