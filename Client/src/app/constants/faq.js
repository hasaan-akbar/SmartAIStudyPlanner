/**
 * Centrally Managed FAQ & Help Centre Content Catalog (Screen 49).
 * Single source of truth for Help Centre categories, popular shortcuts, and factual answers.
 * Strictly avoids invented legal policies, pricing promises, or unverified payment terms.
 */

export const FAQ_CATEGORIES = [
  { key: 'all', label: 'All Topics' },
  { key: 'getting-started', label: 'Getting Started' },
  { key: 'study-planning', label: 'Study Planning' },
  { key: 'ai-features', label: 'AI Features' },
  { key: 'tasks-exams', label: 'Tasks & Exams' },
  { key: 'subscriptions', label: 'Subscriptions' },
  { key: 'account-security', label: 'Account & Security' },
];

export const POPULAR_FAQ_SHORTCUTS = [
  {
    itemId: 'q-ai-control',
    label: 'Can I edit AI-generated study plans?',
  },
  {
    itemId: 'q-same-account',
    label: 'Does Premium keep my Free data?',
  },
  {
    itemId: 'q-availability',
    label: 'How do I set weekly study hours?',
  },
  {
    itemId: 'q-exams',
    label: 'How are exam dates prioritized?',
  },
];

export const FAQ_ITEMS = [
  {
    id: 'q-setup',
    category: 'getting-started',
    question: 'How do I set up my academic subjects and topics?',
    answerSegments: [
      { type: 'text', text: 'After creating your account, open ' },
      { type: 'strong', text: 'Subjects' },
      {
        type: 'text',
        text: ' from the left workspace sidebar and add each course you are enrolled in this term. Within each subject, you can list syllabus topics so your weekly plans and progress bars reflect real course units.',
      },
    ],
    keywords: ['subjects', 'courses', 'topics', 'syllabus', 'onboarding', 'setup'],
    defaultExpanded: true,
  },
  {
    id: 'q-profile-update',
    category: 'getting-started',
    question: 'Can I update my academic profile and preferences after onboarding?',
    answerSegments: [
      { type: 'text', text: 'Yes. Open ' },
      { type: 'strong', text: 'Settings' },
      {
        type: 'text',
        text: ' from the workspace sidebar to update your profile details, weekly schedule preferences, and notification choices whenever your semester routine changes.',
      },
    ],
    keywords: ['onboarding', 'profile', 'academic', 'settings', 'preferences'],
  },
  {
    id: 'q-availability',
    category: 'study-planning',
    question: 'How do I configure my weekly study availability?',
    answerSegments: [
      { type: 'text', text: 'In the ' },
      { type: 'strong', text: 'Availability' },
      { type: 'text', text: ' and ' },
      { type: 'strong', text: 'Study Planner' },
      {
        type: 'text',
        text: ' views, set your weekly study hour goal and mark the daily time windows you have open outside of lectures and personal commitments. Both manual timetables and AI suggestions respect these windows.',
      },
    ],
    keywords: ['availability', 'weekly study hours', 'timetable', 'schedule', 'time windows'],
  },
  {
    id: 'q-focus-sessions',
    category: 'study-planning',
    question: 'How do focus study sessions connect to my weekly progress?',
    answerSegments: [
      { type: 'text', text: 'Start a timed session from ' },
      { type: 'strong', text: 'Focus timer' },
      {
        type: 'text',
        text: ' or directly from a scheduled study block on your calendar. Completed session logs feed into your ',
      },
      { type: 'strong', text: 'Analytics' },
      {
        type: 'text',
        text: ' overview so you can compare planned study hours against actual completed time.',
      },
    ],
    keywords: ['focus', 'timer', 'sessions', 'analytics', 'progress', 'tracking'],
  },
  {
    id: 'q-ai-control',
    category: 'ai-features',
    question: 'Are AI-generated study plans final, or can I edit them?',
    answerSegments: [
      {
        type: 'text',
        text: 'AI study plans are always presented as editable draft suggestions. You can move blocks to different days, adjust durations, or swap topics before saving—and you can edit your saved schedule at any time.',
      },
    ],
    keywords: ['ai plan', 'edit', 'draft', 'regenerate', 'timetable', 'suggestions'],
  },
  {
    id: 'q-ai-quota',
    category: 'ai-features',
    question: 'What happens if I reach my AI plan generation quota?',
    answerSegments: [
      {
        type: 'text',
        text: 'Your core workspace remains available: you can still manage subjects, tasks, exams, focus sessions, and edit your calendar manually. You can check your current usage and quota reset schedule under ',
      },
      { type: 'strong', text: 'Settings → Plan & Billing → Usage & Quota Details' },
      { type: 'text', text: '.' },
    ],
    keywords: ['quota', 'limit', 'ai', 'usage', 'reset', 'free vs premium'],
  },
  {
    id: 'q-exams',
    category: 'tasks-exams',
    question: 'How does the planner prioritize upcoming exams and deadlines?',
    answerSegments: [
      {
        type: 'text',
        text: 'Upcoming examinations and due dates are weighted by proximity and remaining unmastered syllabus topics. Subjects with exams in the next two weeks are allocated earlier and more frequent study blocks.',
      },
    ],
    keywords: ['exams', 'deadlines', 'tasks', 'priority', 'midterms', 'finals'],
  },
  {
    id: 'q-same-account',
    category: 'subscriptions',
    question: 'If I upgrade to Premium, do I keep my Free account data?',
    answerSegments: [
      {
        type: 'text',
        text: 'Yes. Premium is an upgrade to your existing student account, not a separate account. All your courses, topics, deadlines, and logged study sessions stay intact.',
      },
    ],
    keywords: ['premium', 'free', 'upgrade', 'data', 'account', 'free vs premium'],
  },
  {
    id: 'q-manage-renewal',
    category: 'subscriptions',
    question: 'Where can I review my subscription status, invoices, or renewal settings?',
    answerSegments: [
      { type: 'text', text: 'Open ' },
      { type: 'strong', text: 'Settings → Plan & Billing' },
      {
        type: 'text',
        text: ' inside your workspace to view your current subscription status, compare Free and Premium features, check billing history, or manage auto-renewal settings.',
      },
    ],
    keywords: ['subscription', 'billing', 'invoices', 'renewal', 'cancel', 'history'],
  },
  {
    id: 'q-security',
    category: 'account-security',
    question: 'How can I update my email or reset my password?',
    answerSegments: [
      { type: 'text', text: 'Open ' },
      { type: 'strong', text: 'Settings' },
      {
        type: 'text',
        text: ' from the bottom of your student workspace sidebar to update your profile details or change your password. If you are locked out, use the password reset link on the Login page.',
      },
    ],
    keywords: ['email', 'password', 'reset', 'login', 'security', 'account'],
  },
  {
    id: 'q-privacy-sessions',
    category: 'account-security',
    question: 'How do I review active sessions or export my study data?',
    answerSegments: [
      { type: 'text', text: 'Visit ' },
      { type: 'strong', text: 'Settings → Security' },
      { type: 'text', text: ' to review and revoke active sessions, or open ' },
      { type: 'strong', text: 'Settings → Data & Privacy' },
      {
        type: 'text',
        text: ' to request an export of your account data or manage account deletion options.',
      },
    ],
    keywords: ['sessions', 'privacy', 'export', 'delete account', 'security'],
  },
];

export function getFaqAnswerPlainText(item) {
  if (!item || !Array.isArray(item.answerSegments)) return '';
  return item.answerSegments.map((seg) => seg.text || '').join('');
}

/**
 * Filters centrally managed FAQ items by category key and search query,
 * grouped in canonical category order.
 */
export function filterAndGroupFaqItems({
  items = FAQ_ITEMS,
  categories = FAQ_CATEGORIES,
  activeCategory = 'all',
  searchQuery = '',
} = {}) {
  const normalizedQuery = String(searchQuery ?? '')
    .trim()
    .toLowerCase();

  const categoryMap = new Map(
    categories
      .filter((c) => c.key !== 'all')
      .map((c) => [c.key, { key: c.key, label: c.label, items: [] }])
  );

  for (const item of items) {
    if (!item || !categoryMap.has(item.category)) continue;
    if (activeCategory !== 'all' && item.category !== activeCategory) continue;

    if (normalizedQuery) {
      const searchable = [
        item.question,
        getFaqAnswerPlainText(item),
        ...(Array.isArray(item.keywords) ? item.keywords : []),
        categoryMap.get(item.category).label,
      ]
        .join(' ')
        .toLowerCase();

      if (!searchable.includes(normalizedQuery)) {
        continue;
      }
    }

    categoryMap.get(item.category).items.push(item);
  }

  const groups = Array.from(categoryMap.values()).filter((g) => g.items.length > 0);
  const totalMatches = groups.reduce((sum, g) => sum + g.items.length, 0);

  return {
    groups,
    totalMatches,
  };
}
