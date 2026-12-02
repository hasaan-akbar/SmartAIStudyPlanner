/**
 * Structured five-step student workflow & scheduling priority factors
 * for Screen 52 — How It Works Page (`/how-it-works`).
 * Strictly reflects implemented onboarding, academic setup, availability,
 * AI draft review, and focus progress tracking workflows.
 */

export const WORKFLOW_STEPS_CATALOG = [
  {
    stepNumber: 1,
    id: 'step-profile',
    accentTeal: false,
    title: 'Create your student profile',
    description:
      'Set up your academic workspace with your university term, degree program, and preferred study session length so every plan fits how you work.',
  },
  {
    stepNumber: 2,
    id: 'step-subjects',
    accentTeal: false,
    title: 'Add academic subjects, assignments and exams',
    description:
      'Enter your enrolled courses, break down key syllabus topics, and record upcoming assignment due dates and examination schedules.',
  },
  {
    stepNumber: 3,
    id: 'step-availability',
    accentTeal: false,
    title: 'Configure your weekly availability',
    description:
      'Block out lecture hours, part-time work, and personal commitments so study recommendations only land in windows you can realistically protect.',
  },
  {
    stepNumber: 4,
    id: 'step-ai-plan',
    accentTeal: true,
    title: 'Generate and review your personalized study plan',
    description:
      'AI recommendations are presented as editable suggestions—never locked in automatically. Review each proposed block, adjust times or subjects, and save only the schedule that works for you.',
  },
  {
    stepNumber: 5,
    id: 'step-progress',
    accentTeal: false,
    title: 'Track sessions and monitor academic progress',
    description:
      'Use the focus timer during study blocks, mark syllabus topics complete, and review weekly analytics to see how your actual effort aligns with upcoming deadlines.',
  },
];

export const PROFILE_SETUP_PREVIEW_FIELDS = [
  { label: 'Degree Program', value: 'B.S. Computer Science', tabular: false },
  { label: 'Current Term', value: 'Fall Semester 2026', tabular: false },
  { label: 'Default Focus Block', value: '60 minutes', tabular: true },
  { label: 'Plan Tier', value: 'Free Plan', tabular: false },
];

export const ENROLLED_SUBJECTS_PREVIEW = [
  {
    id: 'sub-cs301',
    title: 'CS 301 · Algorithms & Complexity',
    subtitle: '14 syllabus topics · Problem Set 4 due Nov 27',
    badgeLabel: 'Exam Dec 02',
    badgeClass: 'bg-soft-red text-on-soft-red',
  },
  {
    id: 'sub-math240',
    title: 'MATH 240 · Linear Algebra II',
    subtitle: '12 syllabus topics · 8 mastered',
    badgeLabel: 'On track',
    badgeClass: 'bg-soft-teal text-primary-navy',
  },
];

export const AVAILABILITY_PREVIEW_DAYS = [
  { day: 'Monday', window: '14:00 – 18:30', openLabel: '3.5 hrs open' },
  { day: 'Tuesday', window: '10:00 – 17:00', openLabel: '3.5 hrs open' },
  { day: 'Wednesday', window: '14:00 – 18:00', openLabel: '2.5 hrs open' },
  { day: 'Thursday', window: '09:30 – 16:30', openLabel: '3.5 hrs open' },
];

export const AI_DRAFT_PREVIEW_BLOCKS = [
  {
    id: 'draft-1',
    title: 'CS 301 · Dynamic Programming Review',
    meta: 'Wed, Nov 26 · 14:00 – 15:30 · Suggested for Dec 2 Exam',
  },
  {
    id: 'draft-2',
    title: "PHYS 202 · Gauss's Law Problem Set",
    meta: 'Wed, Nov 26 · 17:00 – 18:00 · Suggested',
  },
];

export const SCHEDULING_PRIORITY_FACTORS = [
  {
    key: 'proximity',
    icon: 'event_upcoming',
    title: 'Deadline & exam proximity',
    description:
      'Subjects with exams or major deliverables in the next 7–14 days receive higher weekly block allocation.',
  },
  {
    key: 'topic-load',
    icon: 'checklist',
    title: 'Remaining topic load',
    description:
      'Courses with more unmastered syllabus topics are scheduled earlier in the week to prevent last-minute cramming.',
  },
  {
    key: 'windows',
    icon: 'schedule',
    title: 'Your available windows',
    description:
      'Suggestions are placed strictly inside the daily hours and session lengths you configured in your availability.',
  },
  {
    key: 'overrides',
    icon: 'tune',
    title: 'Your manual overrides',
    description:
      'Every generated plan is a draft suggestion. Blocks you move, edit, or lock in remain under your control.',
  },
];
