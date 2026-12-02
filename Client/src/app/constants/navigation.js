import { ADMIN_ROUTES, WORKSPACE_ROUTES } from './routes.js';

export const WORKSPACE_PRIMARY_NAV = [
  {
    key: 'dashboard',
    label: 'Dashboard',
    to: WORKSPACE_ROUTES.DASHBOARD,
    icon: 'dashboard',
    end: true,
  },
  {
    key: 'planner',
    label: 'Study planner',
    to: WORKSPACE_ROUTES.PLANNER,
    icon: 'calendar_view_week',
  },
  {
    key: 'ai-assistant',
    label: 'AI Assistant',
    to: WORKSPACE_ROUTES.AI_ASSISTANT,
    icon: 'forum',
  },
  {
    key: 'subjects',
    label: 'Subjects',
    to: WORKSPACE_ROUTES.SUBJECTS,
    icon: 'menu_book',
  },
  {
    key: 'tasks',
    label: 'Tasks & Exams',
    to: WORKSPACE_ROUTES.TASKS,
    icon: 'assignment',
    showActiveTasksBadge: true,
  },
  {
    key: 'focus',
    label: 'Focus timer',
    to: WORKSPACE_ROUTES.FOCUS,
    icon: 'timer',
  },
  {
    key: 'analytics',
    label: 'Analytics',
    to: WORKSPACE_ROUTES.ANALYTICS,
    icon: 'bar_chart',
  },
];

export const WORKSPACE_ACCOUNT_NAV = [
  {
    key: 'availability',
    label: 'Availability',
    to: WORKSPACE_ROUTES.AVAILABILITY,
    icon: 'schedule',
  },
  {
    key: 'settings',
    label: 'Settings',
    to: WORKSPACE_ROUTES.SETTINGS,
    icon: 'settings',
  },
];

export const ADMIN_PRIMARY_NAV = [
  {
    key: 'overview',
    label: 'Overview',
    to: ADMIN_ROUTES.DASHBOARD,
    icon: 'monitoring',
    end: true,
  },
  {
    key: 'users',
    label: 'Users & Accounts',
    to: ADMIN_ROUTES.USERS,
    icon: 'group',
  },
  {
    key: 'subscriptions',
    label: 'Subscriptions',
    to: ADMIN_ROUTES.SUBSCRIPTIONS,
    icon: 'credit_card',
  },
  {
    key: 'plans',
    label: 'Plans & Pricing',
    to: ADMIN_ROUTES.PLANS,
    icon: 'sell',
  },
  {
    key: 'features-quotas',
    label: 'Features & Quotas',
    to: ADMIN_ROUTES.FEATURES_QUOTAS,
    icon: 'tune',
  },
  {
    key: 'ai-usage',
    label: 'AI Usage & Logs',
    to: ADMIN_ROUTES.AI_USAGE,
    icon: 'dns',
  },
  {
    key: 'api-health',
    label: 'API & Errors',
    to: ADMIN_ROUTES.API_HEALTH,
    icon: 'dns',
    showErrorBadge: true,
  },
  {
    key: 'support',
    label: 'Support Requests',
    to: ADMIN_ROUTES.SUPPORT,
    icon: 'support_agent',
  },
  {
    key: 'audit-log',
    label: 'Audit Log',
    to: ADMIN_ROUTES.AUDIT_LOG,
    icon: 'history',
  },
  {
    key: 'settings',
    label: 'System Settings',
    to: ADMIN_ROUTES.SETTINGS,
    icon: 'settings',
  },
];
