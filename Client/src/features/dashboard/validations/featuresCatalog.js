/**
 * Structured product capabilities data for Screen 51 — Features Page (`/features`).
 * Strictly reflects implemented Smart AI Study Planner modules (Subjects, Tasks & Exams,
 * AI Study Planner & Calendar, Focus Timer & Analytics, Notifications, Free vs Premium).
 */

export const FEATURE_JUMP_LINKS = [
  { href: '#subject-management', id: 'subject-management', label: 'Subjects & Topics' },
  { href: '#deadlines', id: 'deadlines', label: 'Assignments & Exams' },
  { href: '#timetable', id: 'timetable', label: 'AI Timetable' },
  { href: '#analytics', id: 'analytics', label: 'Sessions & Analytics' },
  { href: '#pricing-highlights', id: 'pricing-highlights', label: 'Free vs Premium' },
];

export const SUBJECT_PREVIEW_TOPICS = [
  {
    id: 'topic-1',
    icon: 'check_circle',
    iconClass: 'text-success',
    title: 'Divide & Conquer Recurrences',
    titleClass: 'text-on-surface',
    rowBgClass: 'bg-surface',
    statusLabel: 'Mastered',
    badgeClass: 'bg-soft-green text-on-soft-green',
  },
  {
    id: 'topic-2',
    icon: 'radio_button_checked',
    iconClass: 'text-primary',
    title: 'Dynamic Programming & Memoization',
    titleClass: 'text-on-surface',
    rowBgClass: 'bg-background',
    statusLabel: 'In study plan',
    badgeClass: 'bg-soft-teal text-primary-navy',
  },
  {
    id: 'topic-3',
    icon: 'radio_button_unchecked',
    iconClass: 'text-text-secondary',
    title: 'NP-Completeness & Reductions',
    titleClass: 'text-text-secondary',
    rowBgClass: 'bg-surface',
    statusLabel: 'Upcoming',
    badgeClass: 'bg-surface-subtle text-text-secondary',
  },
];

export const DEADLINE_PREVIEW_ITEMS = [
  {
    id: 'dl-1',
    deliverable: 'Problem Set 4: Graphs',
    type: 'Assignment',
    isExam: false,
    due: 'Nov 27',
    statusLabel: 'Due tomorrow',
    badgeClass: 'bg-soft-amber text-on-soft-amber',
  },
  {
    id: 'dl-2',
    deliverable: 'Linear Regression Lab',
    type: 'Lab Report',
    isExam: false,
    due: 'Nov 29',
    statusLabel: 'In progress',
    badgeClass: 'bg-soft-teal text-primary-navy',
  },
  {
    id: 'dl-3',
    deliverable: 'Algorithms Midterm',
    type: 'Examination',
    isExam: true,
    due: 'Dec 02',
    statusLabel: 'Exam · 6d',
    badgeClass: 'bg-soft-red text-on-soft-red',
  },
];

export function filterPreviewDeadlines(items = DEADLINE_PREVIEW_ITEMS, mode = 'all') {
  if (mode === 'exams') {
    return items.filter((item) => item.isExam);
  }
  return items;
}

export const TIMETABLE_PREVIEW_DAYS = [
  {
    key: 'mon',
    label: 'Mon, Nov 24',
    isToday: false,
    blocks: [
      {
        course: 'CS 301 · 2h',
        courseClass: 'text-primary',
        topic: 'Graph Traversal Practice',
        time: '14:00 – 16:00',
        highlighted: false,
      },
      {
        course: 'MATH 240 · 1.5h',
        courseClass: 'text-primary-navy',
        topic: 'Vector Space Proofs',
        time: '17:00 – 18:30',
        highlighted: false,
      },
    ],
  },
  {
    key: 'tue',
    label: 'Tue, Nov 25',
    isToday: false,
    blocks: [
      {
        course: 'STAT 310 · 2h',
        courseClass: 'text-success',
        topic: 'Regression Lab Draft',
        time: '10:00 – 12:00',
        highlighted: false,
      },
      {
        course: 'PHIL 215 · 1.5h',
        courseClass: 'text-primary',
        topic: 'Reading & Outline',
        time: '15:30 – 17:00',
        highlighted: false,
      },
    ],
  },
  {
    key: 'wed',
    label: 'Wed, Nov 26',
    isToday: true,
    blocks: [
      {
        course: 'CS 301 · 1.5h',
        courseClass: 'text-primary',
        topic: 'Dynamic Programming',
        time: '14:00 – 15:30',
        highlighted: true,
      },
      {
        course: 'PHYS 202 · 1h',
        courseClass: 'text-primary-navy',
        topic: "Gauss's Law Review",
        time: '17:00 – 18:00',
        highlighted: false,
      },
    ],
  },
  {
    key: 'thu',
    label: 'Thu, Nov 27',
    isToday: false,
    blocks: [
      {
        course: 'CS 301 · 2h',
        courseClass: 'text-primary',
        topic: 'Midterm Mock Exam',
        time: '09:30 – 11:30',
        highlighted: false,
      },
      {
        course: 'MATH 240 · 1.5h',
        courseClass: 'text-primary-navy',
        topic: 'Eigenvalue Problems',
        time: '15:00 – 16:30',
        highlighted: false,
      },
    ],
  },
];

export const ANALYTICS_PREVIEW_SUBJECTS = [
  {
    id: 'an-cs301',
    name: 'CS 301 · Algorithms',
    hoursLabel: '6.5 / 8.0 hrs',
    percent: 81,
    barClass: 'bg-primary',
  },
  {
    id: 'an-math240',
    name: 'MATH 240 · Linear Algebra II',
    hoursLabel: '4.5 / 6.0 hrs',
    percent: 75,
    barClass: 'bg-primary-navy',
  },
  {
    id: 'an-stat310',
    name: 'STAT 310 · Applied Statistics',
    hoursLabel: '3.5 / 4.0 hrs',
    percent: 88,
    barClass: 'bg-success',
  },
];

export const REMINDER_PREVIEW_CARDS = [
  {
    id: 'rem-1',
    icon: 'event_upcoming',
    iconWrapClass: 'bg-soft-amber text-on-soft-amber',
    title: 'Assignment due tomorrow',
    detail: 'CS 301 Problem Set 4 · Nov 27, 23:59',
  },
  {
    id: 'rem-2',
    icon: 'schedule',
    iconWrapClass: 'bg-soft-teal text-primary-navy',
    title: 'Study block starting soon',
    detail: 'Dynamic Programming · 14:00 today',
  },
];

export const FREE_VS_PREMIUM_HIGHLIGHTS = [
  {
    key: 'subjects-deadlines',
    capability: 'Subjects, topics, assignments & exams',
    free: 'Included',
    premium: 'Included',
    premiumAccent: false,
  },
  {
    key: 'timetable-timer',
    capability: 'Weekly study timetable & focus timer',
    free: 'Included',
    premium: 'Included',
    premiumAccent: false,
  },
  {
    key: 'ai-planning',
    capability: 'AI-assisted study plan generation',
    free: 'Standard allowance',
    premium: 'Expanded access',
    premiumAccent: true,
  },
  {
    key: 'analytics',
    capability: 'Subject-level productivity analytics',
    free: 'Weekly summary',
    premium: 'Full breakdown',
    premiumAccent: true,
  },
];
