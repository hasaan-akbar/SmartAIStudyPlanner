export const PUBLIC_ROUTES = {
  HOME: '/',
  FEATURES: '/features',
  HOW_IT_WORKS: '/how-it-works',
  PRICING: '/pricing',
  FAQ: '/faq',
  CONTACT: '/contact',
  LEGAL: '/legal',
  PRIVACY: '/legal#privacy',
  TERMS: '/legal#terms',
};

export const AUTH_ROUTES = {
  LOGIN: '/login',
  REGISTER: '/register',
  FORGOT_PASSWORD: '/forgot-password',
  RESET_PASSWORD: '/reset-password',
  VERIFY_EMAIL: '/verify-email',
  SESSION_EXPIRED: '/session-expired',
  UNAUTHORIZED: '/unauthorized',
};

export const ONBOARDING_ROUTES = {
  WELCOME: '/onboarding',
  PROFILE: '/onboarding/profile',
  SUBJECTS: '/onboarding/subjects',
  AVAILABILITY: '/onboarding/availability',
  GOALS: '/onboarding/goals',
  COMPLETE: '/onboarding/complete',
};

export const WORKSPACE_ROUTES = {
  DASHBOARD: '/dashboard',
  SUBJECTS: '/subjects',
  SUBJECTS_NEW: '/subjects/new',
  TASKS: '/tasks',
  TASKS_NEW: '/tasks/new',
  EXAMS: '/exams',
  EXAMS_NEW: '/exams/new',
  AVAILABILITY: '/availability',
  PLANNER: '/planner',
  PLANNER_GENERATE: '/planner/generate',
  CALENDAR: '/calendar',
  FOCUS: '/focus',
  ANALYTICS: '/analytics',
  NOTIFICATIONS: '/notifications',
  SEARCH: '/search',
  AI_ASSISTANT: '/ai-assistant',
  AI_RECOMMENDATIONS: '/ai-assistant/recommendations',
  AI_USAGE_LIMIT: '/ai-assistant/usage-limit',
  SETTINGS: '/settings/profile',
  SETTINGS_ACADEMIC: '/settings/academic',
  SETTINGS_SCHEDULE: '/settings/schedule',
  SETTINGS_NOTIFICATIONS: '/settings/notifications',
  SETTINGS_SECURITY: '/settings/security',
  SETTINGS_CONNECTED: '/settings/connected',
  SETTINGS_DATA_PRIVACY: '/settings/data-privacy',
  BILLING: '/billing',
  BILLING_UPGRADE: '/billing/upgrade',
  BILLING_COMPARE: '/billing/compare',
  BILLING_CHECKOUT: '/billing/checkout',
  BILLING_RESULT: '/billing/result',
  BILLING_HISTORY: '/billing/history',
  BILLING_MANAGE: '/billing/manage',
  BILLING_USAGE: '/billing/usage',
  BILLING_FEATURE_LOCKED: '/billing/feature-locked',
  BILLING_QUOTA_EXCEEDED: '/billing/quota-exceeded',
};

export const ADMIN_ROUTES = {
  LOGIN: '/admin/login',
  DASHBOARD: '/admin',
  USERS: '/admin/users',
  SUBSCRIPTIONS: '/admin/subscriptions',
  PLANS: '/admin/plans',
  FEATURES_QUOTAS: '/admin/features-quotas',
  AI_USAGE: '/admin/ai-usage',
  API_HEALTH: '/admin/api-health',
  SUPPORT: '/admin/support',
  AUDIT_LOG: '/admin/audit-log',
  SETTINGS: '/admin/settings',
};

export const PUBLIC_NAV_ITEMS = [
  { label: 'Features', to: PUBLIC_ROUTES.FEATURES },
  { label: 'How It Works', to: PUBLIC_ROUTES.HOW_IT_WORKS },
  { label: 'Pricing', to: PUBLIC_ROUTES.PRICING },
  { label: 'FAQ', to: PUBLIC_ROUTES.FAQ },
];

export const PUBLIC_FOOTER_GROUPS = [
  {
    heading: 'Product',
    colSpanClass: 'col-span-1 md:col-span-2',
    links: [
      { label: 'Features', to: PUBLIC_ROUTES.FEATURES },
      { label: 'How It Works', to: PUBLIC_ROUTES.HOW_IT_WORKS },
      { label: 'Pricing', to: PUBLIC_ROUTES.PRICING },
    ],
  },
  {
    heading: 'Workspace',
    colSpanClass: 'col-span-1 md:col-span-2',
    links: [
      { label: 'Student Login', to: AUTH_ROUTES.LOGIN },
      { label: 'Create Account', to: AUTH_ROUTES.REGISTER },
      { label: 'FAQ', to: PUBLIC_ROUTES.FAQ },
    ],
  },
  {
    heading: 'Legal',
    colSpanClass: 'col-span-2 md:col-span-3',
    links: [
      { label: 'Privacy Policy', to: PUBLIC_ROUTES.PRIVACY },
      { label: 'Terms of Service', to: PUBLIC_ROUTES.TERMS },
    ],
  },
];
