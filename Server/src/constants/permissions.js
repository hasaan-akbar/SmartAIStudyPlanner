import { ROLES } from './roles.js';

/**
 * Fine-grained authorization permission constants (SRS §4.1, §7, §8).
 * Used alongside role checks in authorize middleware.
 */
export const PERMISSIONS = Object.freeze({
  // Learner Workspace Permissions (strictly self-scoped via BR-01)
  PROFILE_READ_OWN: 'profile:read:own',
  PROFILE_WRITE_OWN: 'profile:write:own',
  ACCOUNT_DELETE_OWN: 'account:delete:own',
  SUBJECTS_MANAGE_OWN: 'subjects:manage:own',
  TASKS_MANAGE_OWN: 'tasks:manage:own',
  EXAMS_MANAGE_OWN: 'exams:manage:own',
  AVAILABILITY_MANAGE_OWN: 'availability:manage:own',
  PLANNER_MANAGE_OWN: 'planner:manage:own',
  SESSIONS_MANAGE_OWN: 'sessions:manage:own',
  CALENDAR_READ_OWN: 'calendar:read:own',
  ANALYTICS_READ_OWN: 'analytics:read:own',
  NOTIFICATIONS_MANAGE_OWN: 'notifications:manage:own',
  BILLING_MANAGE_OWN: 'billing:manage:own',
  AI_USE_OWN: 'ai:use:own',

  // Administrator Governance Permissions (audited via BR-15)
  ADMIN_DASHBOARD_READ: 'admin:dashboard:read',
  ADMIN_USERS_READ: 'admin:users:read',
  ADMIN_USERS_MODERATE: 'admin:users:moderate',
  ADMIN_PLANS_MANAGE: 'admin:plans:manage',
  ADMIN_QUOTAS_MANAGE: 'admin:quotas:manage',
  ADMIN_SUBSCRIPTIONS_READ: 'admin:subscriptions:read',
  ADMIN_SUBSCRIPTIONS_OVERRIDE: 'admin:subscriptions:override',
  ADMIN_AI_LOGS_READ: 'admin:ai_logs:read',
  ADMIN_AUDIT_LOGS_READ: 'admin:audit_logs:read',
  ADMIN_SUPPORT_MANAGE: 'admin:support:manage',
  ADMIN_SETTINGS_MANAGE: 'admin:settings:manage',
});

export const ROLE_PERMISSIONS = Object.freeze({
  [ROLES.STUDENT]: Object.freeze([
    PERMISSIONS.PROFILE_READ_OWN,
    PERMISSIONS.PROFILE_WRITE_OWN,
    PERMISSIONS.ACCOUNT_DELETE_OWN,
    PERMISSIONS.SUBJECTS_MANAGE_OWN,
    PERMISSIONS.TASKS_MANAGE_OWN,
    PERMISSIONS.EXAMS_MANAGE_OWN,
    PERMISSIONS.AVAILABILITY_MANAGE_OWN,
    PERMISSIONS.PLANNER_MANAGE_OWN,
    PERMISSIONS.SESSIONS_MANAGE_OWN,
    PERMISSIONS.CALENDAR_READ_OWN,
    PERMISSIONS.ANALYTICS_READ_OWN,
    PERMISSIONS.NOTIFICATIONS_MANAGE_OWN,
    PERMISSIONS.BILLING_MANAGE_OWN,
    PERMISSIONS.AI_USE_OWN,
  ]),
  [ROLES.ADMIN]: Object.freeze([
    PERMISSIONS.ADMIN_DASHBOARD_READ,
    PERMISSIONS.ADMIN_USERS_READ,
    PERMISSIONS.ADMIN_USERS_MODERATE,
    PERMISSIONS.ADMIN_PLANS_MANAGE,
    PERMISSIONS.ADMIN_QUOTAS_MANAGE,
    PERMISSIONS.ADMIN_SUBSCRIPTIONS_READ,
    PERMISSIONS.ADMIN_SUBSCRIPTIONS_OVERRIDE,
    PERMISSIONS.ADMIN_AI_LOGS_READ,
    PERMISSIONS.ADMIN_AUDIT_LOGS_READ,
    PERMISSIONS.ADMIN_SUPPORT_MANAGE,
    PERMISSIONS.ADMIN_SETTINGS_MANAGE,
  ]),
});

/**
 * Resolves the permission list granted to a role.
 * @param {string} role
 * @returns {readonly string[]}
 */
export function getPermissionsForRole(role) {
  if (!role) return Object.freeze([]);
  return ROLE_PERMISSIONS[String(role).toUpperCase()] || Object.freeze([]);
}

export default PERMISSIONS;
